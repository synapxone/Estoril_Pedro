from rest_framework import serializers
from .models import Tenant, UserProfile
from django.contrib.auth.models import User


class TenantSerializer(serializers.ModelSerializer):
    """Serializer para Agências/Tenants"""
    
    class Meta:
        model = Tenant
        fields = [
            'id', 'nome', 'slug', 'email', 'telefone', 'website',
            'morada', 'cidade', 'codigo_postal', 'pais', 'logo',
            'nif', 'is_active', 'plano', 'max_agenciados',
            'max_propostas_mes', 'max_users', 'data_criacao', 'data_expiracao'
        ]
        read_only_fields = ['id', 'is_active', 'plano', 'max_agenciados', 'max_propostas_mes', 'max_users', 'data_criacao', 'data_expiracao']


class UserSerializer(serializers.ModelSerializer):
    """Serializer para User (Django built-in)"""
    
    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'first_name', 'last_name', 'is_active']
        read_only_fields = ['id']


class PermissoesResumoSerializer(serializers.Serializer):
    """Permissões do colaborador (incluído no /me)."""
    role_tipo = serializers.CharField()
    dashboard_ver = serializers.BooleanField()
    agenciados_ver = serializers.BooleanField()
    agenciados_criar = serializers.BooleanField()
    agenciados_editar = serializers.BooleanField()
    agenciados_eliminar = serializers.BooleanField()
    propostas_ver = serializers.BooleanField()
    propostas_criar = serializers.BooleanField()
    propostas_editar = serializers.BooleanField()
    propostas_eliminar = serializers.BooleanField()
    pagamentos_ver = serializers.BooleanField()
    pagamentos_criar = serializers.BooleanField()
    inscricoes_ver = serializers.BooleanField()
    inscricoes_editar = serializers.BooleanField()
    aniversarios_ver = serializers.BooleanField()
    ver_valores_financeiros = serializers.BooleanField()
    ver_dados_pessoais = serializers.BooleanField()
    ver_pagamentos_efetuados = serializers.BooleanField()
    exportar_dados = serializers.BooleanField()
    ativo = serializers.BooleanField()


class UserProfileSerializer(serializers.ModelSerializer):
    """Serializer para Perfis de Utilizadores"""
    user = UserSerializer(read_only=True)
    tenant_nome = serializers.CharField(source='tenant.nome', read_only=True)
    permissoes = serializers.SerializerMethodField()

    class Meta:
        model = UserProfile
        fields = [
            'id', 'user', 'tenant', 'tenant_nome', 'telefone', 'foto',
            'role', 'notificacoes_email', 'idioma', 'data_criacao', 'ultimo_acesso',
            'permissoes',
        ]
        read_only_fields = ['id', 'tenant', 'tenant_nome', 'role', 'permissoes', 'data_criacao', 'ultimo_acesso']

    def get_permissoes(self, obj):
        if hasattr(obj.user, 'permissoes'):
            return PermissoesResumoSerializer(obj.user.permissoes).data
        # Sem registo de permissões → acesso mínimo (apenas leitura dashboard)
        return {
            'role_tipo': 'visualizador',
            'dashboard_ver': True,
            'agenciados_ver': False, 'agenciados_criar': False,
            'agenciados_editar': False, 'agenciados_eliminar': False,
            'propostas_ver': False, 'propostas_criar': False,
            'propostas_editar': False, 'propostas_eliminar': False,
            'pagamentos_ver': False, 'pagamentos_criar': False,
            'inscricoes_ver': False, 'inscricoes_editar': False,
            'aniversarios_ver': False,
            'ver_valores_financeiros': False, 'ver_dados_pessoais': False,
            'ver_pagamentos_efetuados': False, 'exportar_dados': False,
            'ativo': True,
        }


class UserRegistrationSerializer(serializers.ModelSerializer):
    """Serializer para registo de novos utilizadores"""
    password = serializers.CharField(write_only=True, min_length=8)
    password_confirm = serializers.CharField(write_only=True, min_length=8)

    class Meta:
        model = User
        fields = ['username', 'email', 'password', 'password_confirm', 'first_name', 'last_name']

    def validate(self, data):
        if data['password'] != data['password_confirm']:
            raise serializers.ValidationError("As passwords não coincidem")
        return data

    def create(self, validated_data):
        validated_data.pop('password_confirm')
        password = validated_data.pop('password')

        user = User.objects.create_user(**validated_data)
        user.set_password(password)
        user.save()

        # Determinar tenant server-side (primeiro tenant activo)
        tenant = Tenant.objects.filter(is_active=True).first()
        if not tenant:
            tenant = Tenant.objects.first()

        UserProfile.objects.create(
            user=user,
            tenant=tenant,
        )

        return user