from django.db import models
from django.contrib.auth.models import User


class ColaboradorPermissoes(models.Model):
    """
    Permissões granulares por colaborador.
    OneToOneField → User, estende o UserProfile com controlo de acesso fino.
    """
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='permissoes')
    tenant = models.ForeignKey('accounts.Tenant', on_delete=models.CASCADE, related_name='permissoes_colaboradores')

    # ── Role type ──
    ROLE_CHOICES = [
        ('admin', 'Administrador'),
        ('booker', 'Booker'),
        ('financeiro', 'Financeiro'),
        ('visualizador', 'Visualizador'),
        ('custom', 'Personalizado'),
    ]
    role_tipo = models.CharField(max_length=20, choices=ROLE_CHOICES, default='visualizador')

    # ── Permissões por módulo (CRUD) ──
    # Dashboard
    dashboard_ver = models.BooleanField(default=True)

    # Agenciados
    agenciados_ver = models.BooleanField(default=False)
    agenciados_criar = models.BooleanField(default=False)
    agenciados_editar = models.BooleanField(default=False)
    agenciados_eliminar = models.BooleanField(default=False)

    # Propostas
    propostas_ver = models.BooleanField(default=False)
    propostas_criar = models.BooleanField(default=False)
    propostas_editar = models.BooleanField(default=False)
    propostas_eliminar = models.BooleanField(default=False)

    # Pagamentos
    pagamentos_ver = models.BooleanField(default=False)
    pagamentos_criar = models.BooleanField(default=False)

    # Inscrições
    inscricoes_ver = models.BooleanField(default=False)
    inscricoes_editar = models.BooleanField(default=False)

    # Aniversários
    aniversarios_ver = models.BooleanField(default=False)

    # ── Campos sensíveis ──
    ver_valores_financeiros = models.BooleanField(default=False)
    ver_dados_pessoais = models.BooleanField(default=False)
    ver_pagamentos_efetuados = models.BooleanField(default=False)
    exportar_dados = models.BooleanField(default=False)

    # ── Conta ──
    ativo = models.BooleanField(default=True)
    password_temporaria = models.BooleanField(default=True)
    data_criacao = models.DateTimeField(auto_now_add=True)
    criado_por = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='colaboradores_criados',
    )
    ultimo_acesso = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'colaborador_permissoes'
        verbose_name = 'Permissões de Colaborador'
        verbose_name_plural = 'Permissões de Colaboradores'

    def __str__(self):
        return f"Permissões: {self.user.get_full_name() or self.user.username} ({self.role_tipo})"

    def is_admin(self):
        return self.role_tipo == 'admin'

    def has_module_permission(self, modulo, acao):
        """Verifica se tem permissão para módulo + ação."""
        if self.role_tipo == 'admin':
            return True
        return getattr(self, f'{modulo}_{acao}', False)


class AuditLog(models.Model):
    """
    Registo imutável de auditoria. Sem update nem delete.
    """
    colaborador = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True,
        related_name='audit_logs', db_index=True,
    )
    colaborador_nome = models.CharField(max_length=255, blank=True)
    tenant = models.ForeignKey(
        'accounts.Tenant', on_delete=models.SET_NULL, null=True,
        related_name='audit_logs',
    )
    timestamp = models.DateTimeField(auto_now_add=True, db_index=True)
    acao = models.CharField(max_length=30, db_index=True)
    modulo = models.CharField(max_length=30, db_index=True)

    # Objecto afetado
    objeto_tipo = models.CharField(max_length=100, blank=True)
    objeto_id = models.IntegerField(null=True, blank=True)
    objeto_descricao = models.CharField(max_length=500, blank=True)

    # Snapshots antes/depois
    dados_anteriores = models.JSONField(default=dict, blank=True)
    dados_novos = models.JSONField(default=dict, blank=True)

    # Request metadata
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    user_agent = models.TextField(blank=True)
    detalhe = models.TextField(blank=True)

    class Meta:
        db_table = 'audit_log'
        verbose_name = 'Registo de Auditoria'
        verbose_name_plural = 'Registos de Auditoria'
        ordering = ['-timestamp']
        indexes = [
            models.Index(fields=['colaborador', 'timestamp']),
            models.Index(fields=['modulo', 'acao']),
            models.Index(fields=['tenant', 'timestamp']),
        ]

    def __str__(self):
        return f"[{self.timestamp}] {self.colaborador_nome} — {self.acao} — {self.modulo}"
