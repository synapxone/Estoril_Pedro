from django.utils import timezone
from rest_framework import viewsets, filters, status
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.throttling import AnonRateThrottle
from django_filters.rest_framework import DjangoFilterBackend

from .models import Projeto, ImagemProjeto, MensagemContacto
from .serializers import (
    ProjetoListSerializer,
    ProjetoDetailSerializer,
    ProjetoCreateUpdateSerializer,
    ImagemProjetoSerializer,
    MensagemContactoSerializer,
    ContactoPublicoSerializer,
)


class ContactoThrottle(AnonRateThrottle):
    rate = '10/hour'
    scope = 'contacto'


# ─── Authenticated ViewSets ───────────────────────────────────────────────────


class ProjetoViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['em_destaque', 'na_galeria', 'tipo', 'universo', 'ativo']
    search_fields = ['nome', 'descricao']
    ordering_fields = ['criado_em', 'nome', 'ordem_destaque']
    ordering = ['-criado_em']

    def get_queryset(self):
        user = self.request.user
        if user.is_superuser:
            return Projeto.objects.all()
        if hasattr(user, 'profile'):
            return Projeto.objects.filter(tenant=user.profile.tenant)
        return Projeto.objects.none()

    def get_serializer_class(self):
        if self.action == 'list':
            return ProjetoListSerializer
        if self.action in ('create', 'update', 'partial_update'):
            return ProjetoCreateUpdateSerializer
        return ProjetoDetailSerializer

    def perform_create(self, serializer):
        user = self.request.user
        if hasattr(user, 'profile'):
            serializer.save(tenant=user.profile.tenant, criado_por=user)
        else:
            serializer.save(criado_por=user)

    @action(detail=True, methods=['post'])
    def toggle_destaque(self, request, pk=None):
        projeto = self.get_object()
        if not projeto.em_destaque:
            # Check max 8
            count = Projeto.objects.filter(
                tenant=projeto.tenant, em_destaque=True,
            ).exclude(pk=projeto.pk).count()
            if count >= 8:
                return Response(
                    {'detail': 'Máximo de 8 projetos em destaque atingido.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        projeto.em_destaque = not projeto.em_destaque
        if not projeto.em_destaque:
            projeto.ordem_destaque = None
        projeto.save()
        return Response(ProjetoDetailSerializer(projeto).data)

    @action(detail=True, methods=['post'])
    def toggle_galeria(self, request, pk=None):
        projeto = self.get_object()
        projeto.na_galeria = not projeto.na_galeria
        projeto.save()
        return Response(ProjetoDetailSerializer(projeto).data)

    @action(detail=True, methods=['post', 'delete', 'patch'], parser_classes=[MultiPartParser, FormParser])
    def imagens(self, request, pk=None):
        projeto = self.get_object()

        if request.method == 'POST':
            # Upload new image(s)
            files = request.FILES.getlist('imagem')
            imagem_url = request.data.get('imagem_url')
            legenda = request.data.get('legenda', '')
            principal = request.data.get('imagem_principal', 'false').lower() == 'true'
            ordem = projeto.imagens.count()

            created = []
            if files:
                for f in files:
                    img = ImagemProjeto.objects.create(
                        projeto=projeto,
                        imagem=f,
                        legenda=legenda,
                        imagem_principal=principal and len(created) == 0,
                        ordem=ordem,
                    )
                    created.append(img)
                    ordem += 1
            elif imagem_url:
                img = ImagemProjeto.objects.create(
                    projeto=projeto,
                    imagem_url=imagem_url,
                    legenda=legenda,
                    imagem_principal=principal,
                    ordem=ordem,
                )
                created.append(img)

            return Response(
                ImagemProjetoSerializer(created, many=True, context={'request': request}).data,
                status=status.HTTP_201_CREATED,
            )

        if request.method == 'DELETE':
            imagem_id = request.data.get('imagem_id') or request.query_params.get('imagem_id')
            if not imagem_id:
                return Response(
                    {'detail': 'imagem_id é obrigatório.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            try:
                img = projeto.imagens.get(pk=imagem_id)
                img.delete()
                return Response(status=status.HTTP_204_NO_CONTENT)
            except ImagemProjeto.DoesNotExist:
                return Response(
                    {'detail': 'Imagem não encontrada.'},
                    status=status.HTTP_404_NOT_FOUND,
                )

        if request.method == 'PATCH':
            imagem_id = request.data.get('imagem_id')
            if not imagem_id:
                return Response(
                    {'detail': 'imagem_id é obrigatório.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            try:
                img = projeto.imagens.get(pk=imagem_id)
            except ImagemProjeto.DoesNotExist:
                return Response(
                    {'detail': 'Imagem não encontrada.'},
                    status=status.HTTP_404_NOT_FOUND,
                )

            if 'ordem' in request.data:
                img.ordem = int(request.data['ordem'])
            if 'imagem_principal' in request.data:
                val = request.data['imagem_principal']
                is_principal = val if isinstance(val, bool) else str(val).lower() == 'true'
                if is_principal:
                    projeto.imagens.update(imagem_principal=False)
                img.imagem_principal = is_principal
            if 'legenda' in request.data:
                img.legenda = request.data['legenda']
            img.save()
            return Response(ImagemProjetoSerializer(img, context={'request': request}).data)


class MensagemContactoViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    http_method_names = ['get', 'patch', 'head', 'options']
    serializer_class = MensagemContactoSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['estado']
    search_fields = ['nome', 'email', 'assunto']
    ordering_fields = ['recebida_em']
    ordering = ['-recebida_em']

    def get_queryset(self):
        user = self.request.user
        if user.is_staff or user.is_superuser:
            return MensagemContacto.objects.all()
        return MensagemContacto.objects.none()

    @action(detail=True, methods=['post'])
    def marcar_lida(self, request, pk=None):
        mensagem = self.get_object()
        mensagem.estado = 'lida'
        mensagem.lida_em = timezone.now()
        mensagem.lida_por = request.user
        mensagem.save()
        return Response(MensagemContactoSerializer(mensagem).data)


# ─── Public Views ─────────────────────────────────────────────────────────────


class ProjetosDestaqueView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        from accounts.models import Tenant
        tenant = Tenant.objects.first()
        if not tenant:
            return Response([])

        projetos = Projeto.objects.filter(
            tenant=tenant,
            em_destaque=True,
            ativo=True,
        ).order_by('ordem_destaque', '-criado_em')[:8]

        data = ProjetoDetailSerializer(projetos, many=True, context={'request': request}).data
        return Response(data)


class ProjetosGaleriaView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        from accounts.models import Tenant
        tenant = Tenant.objects.first()
        if not tenant:
            return Response([])

        projetos = Projeto.objects.filter(
            tenant=tenant,
            na_galeria=True,
            ativo=True,
        ).order_by('-criado_em')

        data = ProjetoDetailSerializer(projetos, many=True, context={'request': request}).data
        return Response(data)


class ProjetosAtivosView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        from accounts.models import Tenant
        tenant = Tenant.objects.first()
        if not tenant:
            return Response([])

        projetos = Projeto.objects.filter(
            tenant=tenant,
            ativo=True,
        ).order_by('-criado_em')

        data = ProjetoDetailSerializer(projetos, many=True, context={'request': request}).data
        return Response(data)


class ContactoPublicoView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ContactoThrottle]

    def post(self, request):
        serializer = ContactoPublicoSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        # Get client IP
        x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
        if x_forwarded_for:
            ip = x_forwarded_for.split(',')[0].strip()
        else:
            ip = request.META.get('REMOTE_ADDR')

        serializer.save(ip_origem=ip)
        return Response(
            {'detail': 'Mensagem enviada com sucesso! Entraremos em contacto brevemente.'},
            status=status.HTTP_201_CREATED,
        )
