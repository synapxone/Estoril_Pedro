"""
Permission classes DRF para controlo de acesso granular.

ModulePermission — verifica ColaboradorPermissoes do user por módulo + ação.
IsAdminRole     — restringe acesso a admins.
"""
from rest_framework.permissions import BasePermission

# ── Mapeamento HTTP method → ação ──────────────────────────────────
METHOD_ACTION_MAP = {
    'GET': 'ver',
    'HEAD': 'ver',
    'OPTIONS': 'ver',
    'POST': 'criar',
    'PUT': 'editar',
    'PATCH': 'editar',
    'DELETE': 'eliminar',
}

# ── Templates de permissões por role_tipo ──────────────────────────
ROLE_TEMPLATES = {
    'admin': {},  # admin tem tudo via has_module_permission()
    'booker': {
        'dashboard_ver': True,
        'agenciados_ver': True, 'agenciados_criar': True,
        'agenciados_editar': True, 'agenciados_eliminar': False,
        'propostas_ver': True, 'propostas_criar': True,
        'propostas_editar': True, 'propostas_eliminar': False,
        'pagamentos_ver': False, 'pagamentos_criar': False,
        'inscricoes_ver': True, 'inscricoes_editar': True,
        'aniversarios_ver': True,
        'ver_valores_financeiros': False,
        'ver_dados_pessoais': True,
        'ver_pagamentos_efetuados': False,
        'exportar_dados': False,
    },
    'financeiro': {
        'dashboard_ver': True,
        'agenciados_ver': True, 'agenciados_criar': False,
        'agenciados_editar': False, 'agenciados_eliminar': False,
        'propostas_ver': True, 'propostas_criar': False,
        'propostas_editar': False, 'propostas_eliminar': False,
        'pagamentos_ver': True, 'pagamentos_criar': True,
        'inscricoes_ver': False, 'inscricoes_editar': False,
        'aniversarios_ver': False,
        'ver_valores_financeiros': True,
        'ver_dados_pessoais': True,
        'ver_pagamentos_efetuados': True,
        'exportar_dados': True,
    },
    'visualizador': {
        'dashboard_ver': True,
        'agenciados_ver': True, 'agenciados_criar': False,
        'agenciados_editar': False, 'agenciados_eliminar': False,
        'propostas_ver': True, 'propostas_criar': False,
        'propostas_editar': False, 'propostas_eliminar': False,
        'pagamentos_ver': False, 'pagamentos_criar': False,
        'inscricoes_ver': True, 'inscricoes_editar': False,
        'aniversarios_ver': True,
        'ver_valores_financeiros': False,
        'ver_dados_pessoais': False,
        'ver_pagamentos_efetuados': False,
        'exportar_dados': False,
    },
}


class ModulePermission(BasePermission):
    """
    Verifica permissões granulares por módulo.

    Requer que o ViewSet defina `module_name` (ex: 'agenciados', 'propostas').
    Mapeia o HTTP method para a ação correspondente e verifica contra
    ColaboradorPermissoes do user.

    Backward compat: se o user não tem registo de permissões, permite acesso
    total (graceful degradation durante transição).
    """
    message = 'Não tem permissão para aceder a este recurso.'

    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False

        # Superuser Django passa sempre
        if user.is_superuser:
            return True

        # Sem registo de permissões → bloquear (segurança)
        if not hasattr(user, 'permissoes'):
            return False

        perms = user.permissoes

        # Conta desativada → bloquear tudo
        if not perms.ativo:
            self.message = 'A sua conta está desativada. Contacte o administrador.'
            return False

        # Admin tem acesso total
        if perms.is_admin():
            return True

        # Obter module_name do ViewSet
        module_name = getattr(view, 'module_name', None)
        if not module_name:
            return False  # ViewSet sem module_name → bloquear por defeito

        # Mapear HTTP method → ação
        acao = METHOD_ACTION_MAP.get(request.method, 'ver')

        return perms.has_module_permission(module_name, acao)


class IsAdminRole(BasePermission):
    """
    Restringe acesso a utilizadores com role_tipo = 'admin'.
    Usado para endpoints de administração (/api/admin/).
    """
    message = 'Apenas administradores podem aceder a esta área.'

    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False

        if user.is_superuser:
            return True

        if not hasattr(user, 'permissoes'):
            return False

        return user.permissoes.is_admin()


class SensitiveFieldPermission(BasePermission):
    """
    Verifica se o user pode ver campos sensíveis.
    Usado como utility — não é permission class de ViewSet,
    mas sim consultado nos serializers via to_representation().
    """

    @staticmethod
    def can_see_financials(user):
        if user.is_superuser:
            return True
        if not hasattr(user, 'permissoes'):
            return False
        return user.permissoes.is_admin() or user.permissoes.ver_valores_financeiros

    @staticmethod
    def can_see_personal_data(user):
        if user.is_superuser:
            return True
        if not hasattr(user, 'permissoes'):
            return False
        return user.permissoes.is_admin() or user.permissoes.ver_dados_pessoais

    @staticmethod
    def can_see_payments(user):
        if user.is_superuser:
            return True
        if not hasattr(user, 'permissoes'):
            return False
        return user.permissoes.is_admin() or user.permissoes.ver_pagamentos_efetuados

    @staticmethod
    def can_export(user):
        if user.is_superuser:
            return True
        if not hasattr(user, 'permissoes'):
            return False
        return user.permissoes.is_admin() or user.permissoes.exportar_dados
