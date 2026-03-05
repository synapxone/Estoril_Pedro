from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from .models import Tenant, UserProfile
from .serializers import TenantSerializer, UserProfileSerializer, UserRegistrationSerializer
from django.contrib.auth.models import User


class TenantViewSet(viewsets.ModelViewSet):
    """
    API endpoints para Agências/Tenants
    GET /api/tenants/ - Listar todas as agências
    POST /api/tenants/ - Criar nova agência (admin)
    GET /api/tenants/{id}/ - Detalhes de uma agência
    PUT /api/tenants/{id}/ - Atualizar agência (admin)
    DELETE /api/tenants/{id}/ - Eliminar agência (admin)
    """
    queryset = Tenant.objects.all()
    serializer_class = TenantSerializer
    permission_classes = [IsAuthenticated]
    http_method_names = ['get', 'head', 'options', 'put', 'patch', 'post', 'delete']

    def check_permissions(self, request):
        super().check_permissions(request)
        if request.method not in ('GET', 'HEAD', 'OPTIONS') and not request.user.is_staff:
            self.permission_denied(request, message='Apenas administradores podem modificar tenants.')

    def get_queryset(self):
        """Filtrar por tenant do utilizador se não for admin"""
        user = self.request.user
        if user.is_superuser:
            return Tenant.objects.all()
        
        # Utilizadores normais só vêem o seu tenant
        if hasattr(user, 'profile'):
            return Tenant.objects.filter(id=user.profile.tenant.id)
        return Tenant.objects.none()
    
    @action(detail=True, methods=['get'])
    def stats(self, request, pk=None):
        """Estatísticas da agência"""
        tenant = self.get_object()
        return Response({
            'total_agenciados': tenant.agenciados.count(),
            'total_propostas': tenant.propostas.count(),
            'total_users': tenant.users.count(),
            'agenciados_ativos': tenant.agenciados.filter(status='approved').count(),
            'propostas_ativas': tenant.propostas.exclude(estado='cancelado').count(),
        })


class UserProfileViewSet(viewsets.ModelViewSet):
    """
    API endpoints para Perfis de Utilizadores
    """
    queryset = UserProfile.objects.all()
    serializer_class = UserProfileSerializer
    permission_classes = [IsAuthenticated]
    
    def get_queryset(self):
        """Filtrar por tenant do utilizador"""
        user = self.request.user
        if user.is_superuser:
            return UserProfile.objects.all()
        
        if hasattr(user, 'profile'):
            return UserProfile.objects.filter(tenant=user.profile.tenant)
        return UserProfile.objects.none()
    
    @action(detail=False, methods=['get'])
    def me(self, request):
        """Retorna o perfil do utilizador autenticado"""
        if hasattr(request.user, 'profile'):
            serializer = self.get_serializer(request.user.profile)
            return Response(serializer.data)
        return Response({'detail': 'Perfil não encontrado'}, status=status.HTTP_404_NOT_FOUND)


class AuthViewSet(viewsets.ViewSet):
    """
    Endpoints de autenticação.
    Registo restrito a administradores autenticados.
    """
    permission_classes = [IsAuthenticated]

    @action(detail=False, methods=['post'])
    def register(self, request):
        """Registo de novo utilizador (apenas admin)"""
        if not request.user.is_superuser:
            return Response(
                {'error': 'Apenas administradores podem registar utilizadores.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        serializer = UserRegistrationSerializer(data=request.data)
        if serializer.is_valid():
            user = serializer.save()
            return Response({
                'message': 'Utilizador criado com sucesso',
                'username': user.username,
                'email': user.email
            }, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)