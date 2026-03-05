"""
Cria ColaboradorPermissoes para todos os users existentes que não tenham.
Mapeia UserProfile.role → role_tipo e aplica template de permissões.
"""
from django.core.management.base import BaseCommand
from django.contrib.auth.models import User
from accounts.permissions_models import ColaboradorPermissoes

# Mapeamento do role antigo → role_tipo novo
ROLE_MAP = {
    'admin': 'admin',
    'manager': 'booker',
    'staff': 'visualizador',
}

# Templates de permissões por role_tipo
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


class Command(BaseCommand):
    help = 'Cria ColaboradorPermissoes para todos os users existentes sem registo de permissões.'

    def handle(self, *args, **options):
        created = 0
        skipped = 0

        for user in User.objects.select_related('profile').all():
            if ColaboradorPermissoes.objects.filter(user=user).exists():
                skipped += 1
                continue

            if not hasattr(user, 'profile'):
                skipped += 1
                continue

            profile = user.profile
            role_tipo = ROLE_MAP.get(profile.role, 'visualizador')
            template = ROLE_TEMPLATES.get(role_tipo, ROLE_TEMPLATES['visualizador'])

            perms = ColaboradorPermissoes(
                user=user,
                tenant=profile.tenant,
                role_tipo=role_tipo,
                ativo=user.is_active,
                password_temporaria=False,
            )

            for field, value in template.items():
                setattr(perms, field, value)

            perms.save()
            created += 1

        self.stdout.write(
            self.style.SUCCESS(f'Done. Created: {created} | Skipped: {skipped}')
        )
