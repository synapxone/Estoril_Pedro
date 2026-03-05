"""
Serializers para endpoints de administração de colaboradores e auditoria.
"""
from rest_framework import serializers
from django.contrib.auth.models import User
from .models import Tenant
from .permissions_models import ColaboradorPermissoes, AuditLog


class ColaboradorPermissoesSerializer(serializers.ModelSerializer):
    """Serializer completo de permissões (para /me e admin)."""
    class Meta:
        model = ColaboradorPermissoes
        fields = [
            'id', 'role_tipo',
            'dashboard_ver',
            'agenciados_ver', 'agenciados_criar', 'agenciados_editar', 'agenciados_eliminar',
            'propostas_ver', 'propostas_criar', 'propostas_editar', 'propostas_eliminar',
            'pagamentos_ver', 'pagamentos_criar',
            'inscricoes_ver', 'inscricoes_editar',
            'aniversarios_ver',
            'ver_valores_financeiros', 'ver_dados_pessoais',
            'ver_pagamentos_efetuados', 'exportar_dados',
            'ativo', 'password_temporaria',
            'data_criacao', 'ultimo_acesso',
        ]
        read_only_fields = ['id', 'data_criacao', 'ultimo_acesso']


class ColaboradorUserSerializer(serializers.ModelSerializer):
    """User básico para listagem de colaboradores."""
    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'first_name', 'last_name', 'is_active']
        read_only_fields = ['id']


class ColaboradorListSerializer(serializers.ModelSerializer):
    """Colaborador com info resumida para listagem."""
    user = ColaboradorUserSerializer(read_only=True)
    nome = serializers.SerializerMethodField()

    class Meta:
        model = ColaboradorPermissoes
        fields = [
            'id', 'user', 'nome', 'role_tipo', 'ativo',
            'data_criacao', 'ultimo_acesso',
        ]

    def get_nome(self, obj):
        return obj.user.get_full_name() or obj.user.username


class ColaboradorDetailSerializer(serializers.ModelSerializer):
    """Colaborador completo para detalhe/edição."""
    user = ColaboradorUserSerializer(read_only=True)
    nome = serializers.SerializerMethodField()
    criado_por_nome = serializers.SerializerMethodField()

    class Meta:
        model = ColaboradorPermissoes
        fields = [
            'id', 'user', 'tenant', 'nome', 'role_tipo',
            'dashboard_ver',
            'agenciados_ver', 'agenciados_criar', 'agenciados_editar', 'agenciados_eliminar',
            'propostas_ver', 'propostas_criar', 'propostas_editar', 'propostas_eliminar',
            'pagamentos_ver', 'pagamentos_criar',
            'inscricoes_ver', 'inscricoes_editar',
            'aniversarios_ver',
            'ver_valores_financeiros', 'ver_dados_pessoais',
            'ver_pagamentos_efetuados', 'exportar_dados',
            'ativo', 'password_temporaria',
            'data_criacao', 'ultimo_acesso',
            'criado_por', 'criado_por_nome',
        ]
        read_only_fields = ['id', 'data_criacao', 'ultimo_acesso', 'criado_por', 'criado_por_nome']

    def get_nome(self, obj):
        return obj.user.get_full_name() or obj.user.username

    def get_criado_por_nome(self, obj):
        if obj.criado_por:
            return obj.criado_por.get_full_name() or obj.criado_por.username
        return None


class ColaboradorCreateSerializer(serializers.Serializer):
    """Serializer para criação de novo colaborador (User + Permissões)."""
    username = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    first_name = serializers.CharField(max_length=150, required=False, default='')
    last_name = serializers.CharField(max_length=150, required=False, default='')
    password = serializers.CharField(write_only=True, min_length=6)
    role_tipo = serializers.ChoiceField(choices=ColaboradorPermissoes.ROLE_CHOICES)

    def validate_username(self, value):
        if User.objects.filter(username=value).exists():
            raise serializers.ValidationError('Este username já existe.')
        return value

    def validate_email(self, value):
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError('Este email já está registado.')
        return value


class AuditLogSerializer(serializers.ModelSerializer):
    """Serializer para registos de auditoria."""
    class Meta:
        model = AuditLog
        fields = [
            'id', 'colaborador', 'colaborador_nome', 'tenant',
            'timestamp', 'acao', 'modulo',
            'objeto_tipo', 'objeto_id', 'objeto_descricao',
            'dados_anteriores', 'dados_novos',
            'ip_address', 'user_agent', 'detalhe',
        ]
        read_only_fields = fields  # Imutável
