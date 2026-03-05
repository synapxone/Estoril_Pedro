"""
ViewSets de administração: gestão de colaboradores + auditoria.
Protegidos por IsAdminRole.
"""
import csv
from django.http import HttpResponse
from django.contrib.auth.models import User
from django.utils.crypto import get_random_string
from rest_framework import viewsets, status, filters
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework_simplejwt.views import TokenObtainPairView
from django_filters.rest_framework import DjangoFilterBackend

from rest_framework.throttling import ScopedRateThrottle

from .models import UserProfile
from .permissions import IsAdminRole, ROLE_TEMPLATES
from .permissions_models import ColaboradorPermissoes, AuditLog
from .audit import create_audit_log
from .admin_serializers import (
    ColaboradorListSerializer, ColaboradorDetailSerializer,
    ColaboradorCreateSerializer, AuditLogSerializer,
)


class ColaboradorViewSet(viewsets.ModelViewSet):
    """
    CRUD de colaboradores (User + ColaboradorPermissoes).
    Apenas admin pode aceder.
    """
    permission_classes = [IsAuthenticated, IsAdminRole]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['user__first_name', 'user__last_name', 'user__username', 'user__email']
    ordering_fields = ['data_criacao', 'ultimo_acesso', 'user__first_name']
    ordering = ['-data_criacao']

    def get_queryset(self):
        user = self.request.user
        if user.is_superuser:
            return ColaboradorPermissoes.objects.select_related('user', 'criado_por').all()
        if hasattr(user, 'profile'):
            return (
                ColaboradorPermissoes.objects
                .filter(tenant=user.profile.tenant)
                .select_related('user', 'criado_por')
            )
        return ColaboradorPermissoes.objects.none()

    def get_serializer_class(self):
        if self.action == 'list':
            return ColaboradorListSerializer
        if self.action == 'create':
            return ColaboradorCreateSerializer
        return ColaboradorDetailSerializer

    def create(self, request, *args, **kwargs):
        """Cria User + UserProfile + ColaboradorPermissoes."""
        serializer = ColaboradorCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        tenant = request.user.profile.tenant

        # Criar User
        user = User.objects.create_user(
            username=data['username'],
            email=data['email'],
            password=data['password'],
            first_name=data.get('first_name', ''),
            last_name=data.get('last_name', ''),
        )

        # Criar UserProfile
        UserProfile.objects.create(
            user=user,
            tenant=tenant,
            role='staff',
        )

        # Criar ColaboradorPermissoes com template
        role_tipo = data['role_tipo']
        template = ROLE_TEMPLATES.get(role_tipo, ROLE_TEMPLATES['visualizador'])
        perms = ColaboradorPermissoes(
            user=user,
            tenant=tenant,
            role_tipo=role_tipo,
            ativo=True,
            password_temporaria=True,
            criado_por=request.user,
        )
        for field, value in template.items():
            setattr(perms, field, value)
        perms.save()

        # Audit log
        create_audit_log(
            user=request.user,
            acao='criar',
            modulo='colaboradores',
            objeto_tipo='Colaborador',
            objeto_id=perms.id,
            objeto_descricao=user.get_full_name() or user.username,
            dados_novos={'username': user.username, 'email': user.email, 'role_tipo': role_tipo},
            request=request,
        )

        result = ColaboradorDetailSerializer(perms).data
        return Response(result, status=status.HTTP_201_CREATED)

    def perform_update(self, serializer):
        instance = serializer.instance
        # Impedir que admin seja desativado
        if instance.is_admin() and not serializer.validated_data.get('ativo', True):
            from rest_framework.exceptions import ValidationError
            raise ValidationError({'ativo': 'Não é possível desativar um administrador.'})

        old_data = ColaboradorDetailSerializer(instance).data
        serializer.save()
        new_data = ColaboradorDetailSerializer(instance).data

        create_audit_log(
            user=self.request.user,
            acao='editar',
            modulo='colaboradores',
            objeto_tipo='Colaborador',
            objeto_id=instance.id,
            objeto_descricao=instance.user.get_full_name() or instance.user.username,
            dados_anteriores=old_data,
            dados_novos=new_data,
            request=self.request,
        )

    @action(detail=True, methods=['post'])
    def reset_password(self, request, pk=None):
        """Reset password de um colaborador (gera nova password temporária)."""
        colab = self.get_object()
        new_password = get_random_string(10)
        colab.user.set_password(new_password)
        colab.user.save()
        colab.password_temporaria = True
        colab.save(update_fields=['password_temporaria'])

        create_audit_log(
            user=request.user,
            acao='reset_password',
            modulo='colaboradores',
            objeto_tipo='Colaborador',
            objeto_id=colab.id,
            objeto_descricao=colab.user.get_full_name() or colab.user.username,
            request=request,
        )

        # Enviar password por email ao colaborador
        email_enviado = False
        if colab.user.email:
            try:
                from django.core.mail import send_mail
                from django.conf import settings as django_settings
                send_mail(
                    subject='Password temporária — Estoril Models',
                    message=f'A sua nova password temporária é: {new_password}\n\nPor favor altere-a após o primeiro login.',
                    from_email=django_settings.DEFAULT_FROM_EMAIL,
                    recipient_list=[colab.user.email],
                    fail_silently=True,
                )
                email_enviado = True
            except Exception:
                pass

        return Response({
            'password': new_password,
            'email_enviado': email_enviado,
            'message': 'Password alterada com sucesso.',
        })

    @action(detail=True, methods=['post'])
    def ativar(self, request, pk=None):
        """Ativar colaborador."""
        colab = self.get_object()
        colab.ativo = True
        colab.save(update_fields=['ativo'])
        colab.user.is_active = True
        colab.user.save(update_fields=['is_active'])

        create_audit_log(
            user=request.user,
            acao='ativar',
            modulo='colaboradores',
            objeto_tipo='Colaborador',
            objeto_id=colab.id,
            objeto_descricao=colab.user.get_full_name() or colab.user.username,
            request=request,
        )
        return Response({'message': 'Colaborador ativado.'})

    @action(detail=True, methods=['post'])
    def desativar(self, request, pk=None):
        """Desativar colaborador (soft delete)."""
        colab = self.get_object()
        if colab.is_admin():
            return Response(
                {'error': 'Não é possível desativar um administrador.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        colab.ativo = False
        colab.save(update_fields=['ativo'])
        colab.user.is_active = False
        colab.user.save(update_fields=['is_active'])

        create_audit_log(
            user=request.user,
            acao='desativar',
            modulo='colaboradores',
            objeto_tipo='Colaborador',
            objeto_id=colab.id,
            objeto_descricao=colab.user.get_full_name() or colab.user.username,
            request=request,
        )
        return Response({'message': 'Colaborador desativado.'})

    @action(detail=False, methods=['get'])
    def template(self, request):
        """Retorna template de permissões para um role_tipo."""
        role_tipo = request.query_params.get('role_tipo', 'visualizador')
        template = ROLE_TEMPLATES.get(role_tipo, ROLE_TEMPLATES['visualizador'])
        return Response({'role_tipo': role_tipo, 'permissoes': template})


class AuditLogViewSet(viewsets.ReadOnlyModelViewSet):
    """
    Visualização de registos de auditoria (imutável).
    Apenas admin pode aceder.
    """
    serializer_class = AuditLogSerializer
    permission_classes = [IsAuthenticated, IsAdminRole]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['colaborador', 'modulo', 'acao']
    search_fields = ['colaborador_nome', 'objeto_descricao', 'detalhe']
    ordering_fields = ['timestamp']
    ordering = ['-timestamp']

    def get_queryset(self):
        user = self.request.user
        qs = AuditLog.objects.all()
        if not user.is_superuser and hasattr(user, 'profile'):
            qs = qs.filter(tenant=user.profile.tenant)

        # Filtro por datas
        data_inicio = self.request.query_params.get('data_inicio')
        data_fim = self.request.query_params.get('data_fim')
        if data_inicio:
            qs = qs.filter(timestamp__date__gte=data_inicio)
        if data_fim:
            qs = qs.filter(timestamp__date__lte=data_fim)

        return qs

    @action(detail=False, methods=['get'])
    def por_colaborador(self, request):
        """Registos de auditoria de um colaborador específico."""
        colaborador_id = request.query_params.get('colaborador')
        if not colaborador_id:
            return Response({'error': 'Parâmetro colaborador é obrigatório.'}, status=400)
        qs = self.get_queryset().filter(colaborador_id=colaborador_id)[:100]
        serializer = self.get_serializer(qs, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['get'])
    def exportar_csv(self, request):
        """Exportar auditoria para CSV."""
        qs = self.filter_queryset(self.get_queryset())[:5000]
        response = HttpResponse(content_type='text/csv')
        response['Content-Disposition'] = 'attachment; filename="auditoria.csv"'
        writer = csv.writer(response)
        writer.writerow([
            'Data/Hora', 'Colaborador', 'Ação', 'Módulo',
            'Tipo Objeto', 'ID', 'Descrição', 'IP', 'Detalhe',
        ])
        for log in qs:
            writer.writerow([
                log.timestamp.strftime('%Y-%m-%d %H:%M:%S'),
                log.colaborador_nome,
                log.acao,
                log.modulo,
                log.objeto_tipo,
                log.objeto_id or '',
                log.objeto_descricao,
                log.ip_address or '',
                log.detalhe,
            ])
        return response


class AuditedTokenObtainPairView(TokenObtainPairView):
    """
    Extensão do TokenObtainPairView que regista login no AuditLog
    e atualiza ultimo_acesso.
    """
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'login'

    def post(self, request, *args, **kwargs):
        response = super().post(request, *args, **kwargs)
        username = request.data.get('username', '')

        if response.status_code == 200:
            try:
                user = User.objects.get(username=username)
                create_audit_log(
                    user=user,
                    acao='login',
                    modulo='auth',
                    objeto_tipo='User',
                    objeto_id=user.id,
                    objeto_descricao=user.get_full_name() or user.username,
                    request=request,
                )
                # Atualizar ultimo_acesso
                if hasattr(user, 'permissoes'):
                    from django.utils import timezone
                    user.permissoes.ultimo_acesso = timezone.now()
                    user.permissoes.save(update_fields=['ultimo_acesso'])
            except User.DoesNotExist:
                pass
        else:
            # Registar tentativa de login falhada
            try:
                user = User.objects.get(username=username)
                create_audit_log(
                    user=user,
                    acao='login_falhado',
                    modulo='auth',
                    objeto_tipo='User',
                    objeto_id=user.id,
                    objeto_descricao=user.get_full_name() or user.username,
                    request=request,
                    detalhe=f'Tentativa de login falhada para utilizador existente.',
                )
            except User.DoesNotExist:
                # Utilizador nao existe — registar com dados anonimos
                from .audit import get_client_ip
                ip = get_client_ip(request) if request else None
                from .permissions_models import AuditLog
                AuditLog.objects.create(
                    colaborador=None,
                    colaborador_nome=username[:150],
                    tenant=None,
                    acao='login_falhado',
                    modulo='auth',
                    objeto_tipo='User',
                    objeto_descricao=f'Utilizador desconhecido: {username[:50]}',
                    ip_address=ip,
                    detalhe='Tentativa de login com utilizador inexistente.',
                )

        return response
