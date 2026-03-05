from django.db import models
from django.db.models import JSONField
from talents.models import UserInfo


class PropostaFig(models.Model):
    """
    Modelo para Propostas/Projetos de Figuração
    """

    # Relacionamento com tenant
    tenant = models.ForeignKey('accounts.Tenant', on_delete=models.CASCADE, related_name='propostas')

    # Informação Básica
    nome = models.CharField(max_length=255, verbose_name="Nome da Proposta")
    produtora = models.CharField(max_length=255, blank=True, verbose_name="Nome da Produtora")
    descricao = models.TextField(blank=True, verbose_name="Descrição")

    # Identificação externa (Bubble.io)
    unique_id_bubble = models.CharField(max_length=255, blank=True, verbose_name="ID Único Bubble")
    id_pasta_principal = models.CharField(max_length=255, blank=True, verbose_name="ID Pasta Principal")

    # Google Drive
    DRIVE_ESTADO_CHOICES = [
        ('pendente', 'Pendente'),
        ('criada', 'Criada'),
        ('erro', 'Erro'),
    ]
    drive_pasta_id = models.CharField(max_length=200, blank=True, verbose_name="ID Pasta Drive")
    drive_pasta_url = models.URLField(blank=True, verbose_name="URL Pasta Drive")
    drive_estado = models.CharField(max_length=20, choices=DRIVE_ESTADO_CHOICES, default='pendente', verbose_name="Estado Pasta Drive")

    # Estado
    ESTADO_CHOICES = [
        ('aguardar_inf', 'Aguardar INF Filmagem'),
        ('aguardar_selecao', 'Aguardar Seleção'),
        ('em_producao', 'Em Produção'),
        ('faturado', 'Faturado'),
        ('fecho_enviado', 'Fecho Enviado'),
        ('filmagem_concluida', 'Filmagem Concluida'),
        ('pago_concluido', 'Pago / Concluido'),
        ('sem_selecionados', 'Sem Selecionados'),
        # Legacy
        ('orcamento', 'Orçamento'),
        ('pre_selecao', 'Pré-Seleção'),
        ('selecao', 'Seleção'),
        ('confirmado', 'Confirmado'),
        ('concluido', 'Concluído'),
        ('cancelado', 'Cancelado'),
    ]
    estado = models.CharField(max_length=30, choices=ESTADO_CHOICES, default='aguardar_inf')

    TIPO_PROPOSTA_CHOICES = [
        ('figuracao', 'Figuração'),
        ('casting', 'Casting'),
    ]
    tipo_proposta = models.CharField(
        max_length=20, choices=TIPO_PROPOSTA_CHOICES, default='figuracao',
    )

    # Cachets gerais (legado / compat.)
    cachet_agenciado = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    cachet_em_tipo_1 = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    cachet_em_tipo_2 = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)

    # Extras / estado
    email_enviado = models.CharField(max_length=20, blank=True)
    composite = models.TextField(blank=True)
    fotos = models.TextField(blank=True)
    comprovativo_pagamento = models.TextField(blank=True)
    pdf_fecho = models.TextField(blank=True)
    pdf_fecho_pro = models.TextField(blank=True)
    participantes_adicionados = models.CharField(max_length=20, blank=True)
    selecionados = models.TextField(blank=True)

    # Pagamentos
    agenciado_pago = models.CharField(max_length=50, blank=True)
    agenciados_todos_pagos = models.CharField(max_length=50, blank=True)
    todos_user_infos_pagaram = models.CharField(max_length=50, blank=True)
    data_pagamento = models.CharField(max_length=100, blank=True, verbose_name="Data do Pagamento")
    data_ultimo_pagamento = models.CharField(max_length=100, blank=True)
    ultimo_valor_pago = models.CharField(max_length=100, blank=True)
    finance_valor_agenciados_pago = models.CharField(max_length=100, blank=True)
    valor_total_pago_c_iva = models.CharField(max_length=100, blank=True)

    # Financeiro / notas
    observacoes_financeiro = models.TextField(blank=True)
    facturas_notas = models.TextField(blank=True)
    lucro_total_em = models.CharField(max_length=100, blank=True)
    total_lucro_em = models.CharField(max_length=100, blank=True)

    # Faturas — datas e totais gerais
    data_pagamento_faturas = models.CharField(max_length=100, blank=True)
    total_valor_iva_todas_faturas = models.CharField(max_length=100, blank=True)
    total_valor_recebido_todas_faturas = models.CharField(max_length=100, blank=True)

    # Fatura 1
    nome_factura_1 = models.CharField(max_length=255, blank=True)
    data_emissao_factura_1 = models.CharField(max_length=100, blank=True)
    valor_s_iva_factura_1 = models.CharField(max_length=50, blank=True)
    valor_iva_factura_1 = models.CharField(max_length=50, blank=True)
    valor_total_factura_1 = models.CharField(max_length=50, blank=True)
    total_valor_iva_fatura_1 = models.CharField(max_length=50, blank=True)
    total_valor_recebido_fatura_1 = models.CharField(max_length=50, blank=True)

    # Fatura 2
    nome_factura_2 = models.CharField(max_length=255, blank=True)
    data_emissao_factura_2 = models.CharField(max_length=100, blank=True)
    valor_s_iva_factura_2 = models.CharField(max_length=50, blank=True)
    valor_iva_factura_2 = models.CharField(max_length=50, blank=True)
    valor_total_factura_2 = models.CharField(max_length=50, blank=True)
    total_valor_iva_fatura_2 = models.CharField(max_length=50, blank=True)
    total_valor_recebido_fatura_2 = models.CharField(max_length=50, blank=True)

    # Fatura 3
    nome_factura_3 = models.CharField(max_length=255, blank=True)
    data_emissao_factura_3 = models.CharField(max_length=100, blank=True)
    valor_s_iva_factura_3 = models.CharField(max_length=50, blank=True)
    valor_iva_factura_3 = models.CharField(max_length=50, blank=True)
    valor_total_factura_3 = models.CharField(max_length=50, blank=True)
    total_valor_iva_fatura_3 = models.CharField(max_length=50, blank=True)
    total_valor_recebido_fatura_3 = models.CharField(max_length=50, blank=True)

    # Fatura 4
    nome_factura_4 = models.CharField(max_length=255, blank=True)
    data_emissao_factura_4 = models.CharField(max_length=100, blank=True)
    valor_s_iva_factura_4 = models.CharField(max_length=50, blank=True)
    valor_iva_factura_4 = models.CharField(max_length=50, blank=True)
    valor_total_factura_4 = models.CharField(max_length=50, blank=True)
    total_valor_iva_fatura_4 = models.CharField(max_length=50, blank=True)
    total_valor_recebido_fatura_4 = models.CharField(max_length=50, blank=True)

    # Crowds (pagamentos externos)
    crowd1_data = models.CharField(max_length=100, blank=True)
    crowd1_quem_foi = models.CharField(max_length=255, blank=True)
    crowd1_valor = models.CharField(max_length=50, blank=True)
    crowd2_data = models.CharField(max_length=100, blank=True)
    crowd2_quem_foi = models.CharField(max_length=255, blank=True)
    crowd2_valor = models.CharField(max_length=50, blank=True)
    crowd3_data = models.CharField(max_length=100, blank=True)
    crowd3_quem_foi = models.CharField(max_length=255, blank=True)
    crowd3_valor = models.CharField(max_length=50, blank=True)

    # Totais calculados (todos os campos total_* do JSON original)
    totais = JSONField(default=dict, blank=True)

    # JSON original completo (backup fiel ao Bubble)
    dados_raw = JSONField(default=dict, blank=True)

    # Datas
    data_criacao = models.DateTimeField(auto_now_add=True)
    data_atualizacao = models.DateTimeField(auto_now=True)
    data_criacao_original = models.DateTimeField(null=True, blank=True)
    data_modificacao_original = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'propostas_fig'
        verbose_name = 'Proposta'
        verbose_name_plural = 'Propostas'
        ordering = ['-data_criacao']

    def __str__(self):
        return f"{self.nome} - {self.produtora}"


class DiaFilmagem(models.Model):
    """
    Dias de filmagem de uma proposta (até 4 dias, vindo do Bubble)
    """
    proposta = models.ForeignKey(PropostaFig, on_delete=models.CASCADE, related_name='dias_filmagem')

    numero_dia = models.IntegerField(verbose_name="Dia Nº")
    data_filmagem = models.DateField(null=True, blank=True, verbose_name="Data de Filmagem")
    data_retorno = models.DateField(null=True, blank=True, verbose_name="Data Limite Retorno")

    # Cachets
    cachet_agenciado = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    cachet_em = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    cachet_crowd = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    cachet_crowd_em = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)

    # Tipo do dia
    tipo = models.CharField(max_length=100, blank=True)

    # Horas extra
    hora_extra = models.CharField(max_length=20, blank=True)
    hora_extra_backup = models.CharField(max_length=20, blank=True)
    hora_extra_crowd = models.CharField(max_length=20, blank=True)
    num_horas_extra = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    num_horas_extra_backup = models.CharField(max_length=20, blank=True)
    num_horas_extra_crowd = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    valor_hora_extra = models.CharField(max_length=50, blank=True)
    valor_hora_extra_em = models.CharField(max_length=50, blank=True)
    valor_hora_extra_crowd = models.CharField(max_length=50, blank=True)
    valor_hora_extra_crowd_em = models.CharField(max_length=50, blank=True)
    valor_horas_extra_crowd = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)

    # Notas
    cachet_nota = models.TextField(blank=True)

    # Checks de datas
    data_check = models.CharField(max_length=20, blank=True)
    data_check_crowd = models.CharField(max_length=20, blank=True)

    # Listas de participantes (emails separados por vírgula)
    agenciados_pre_selecao = models.TextField(blank=True)
    agenciados_escolhidos = models.TextField(blank=True)
    agenciados_foi = models.TextField(blank=True)
    agenciados_sos = models.TextField(blank=True)
    backups = models.TextField(blank=True)
    crowds_lista = models.TextField(blank=True)
    sos_nao_agenciados = models.TextField(blank=True)

    # Totais por dia (campos total_*_dia{n}_* do JSON)
    totais = JSONField(default=dict, blank=True)

    class Meta:
        db_table = 'dia_filmagem'
        ordering = ['numero_dia']
        unique_together = ['proposta', 'numero_dia']

    def __str__(self):
        return f"Dia {self.numero_dia} - {self.data_filmagem or 'sem data'}"


class CrowdDia(models.Model):
    """
    Crowds (responsáveis) atribuídos a um dia específico
    """
    dia_filmagem = models.ForeignKey(DiaFilmagem, on_delete=models.CASCADE, related_name='crowds')
    user_info = models.ForeignKey(UserInfo, on_delete=models.CASCADE, related_name='crowd_dias')

    cachet_crowd = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    cachet_em = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    num_horas_extra = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    valor_horas_extra = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)

    class Meta:
        db_table = 'crowd_dia'

    def __str__(self):
        return f"{self.user_info.nome_artistico} - Dia {self.dia_filmagem.numero_dia}"


class AgenciadoDia(models.Model):
    """
    Agenciados atribuídos a um dia de filmagem
    """
    dia_filmagem = models.ForeignKey(DiaFilmagem, on_delete=models.CASCADE, related_name='agenciados')
    user_info = models.ForeignKey(UserInfo, on_delete=models.CASCADE, related_name='participacoes_dias')

    ESTADO_CHOICES = [
        ('pre_selecao', 'Pré-Seleção'),
        ('selecionado', 'Selecionado'),
        ('escolhido', 'Escolhido pelo Cliente'),
        ('foi_filmagem', 'Foi à Filmagem'),
        ('backup', 'Backup'),
    ]
    estado = models.CharField(max_length=20, choices=ESTADO_CHOICES, default='pre_selecao')

    cachet_agenciado = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    cachet_em_tipo_1 = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    cachet_em_tipo_2 = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)

    num_horas_extra = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    valor_horas_extra = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)

    is_backup = models.BooleanField(default=False)
    foi_filmagem = models.BooleanField(default=False)

    data_adicao = models.DateTimeField(auto_now_add=True)
    data_atualizacao = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'agenciado_dia'
        unique_together = ['dia_filmagem', 'user_info']

    def __str__(self):
        return f"{self.user_info.nome_artistico} - Dia {self.dia_filmagem.numero_dia} ({self.get_estado_display()})"


class AgenciadoHoraExtra(models.Model):
    """Horas extra de um agenciado num dia de filmagem."""
    dia_filmagem = models.ForeignKey(DiaFilmagem, on_delete=models.CASCADE, related_name='horas_extra_agenciados')
    user_info = models.ForeignKey(UserInfo, on_delete=models.CASCADE, related_name='horas_extra_dias')
    numero_horas_extra = models.DecimalField(max_digits=5, decimal_places=2)
    valor_hora_extra = models.DecimalField(max_digits=10, decimal_places=2)

    @property
    def valor_total(self):
        return self.numero_horas_extra * self.valor_hora_extra

    class Meta:
        db_table = 'agenciado_hora_extra'
        unique_together = ['dia_filmagem', 'user_info']

    def __str__(self):
        return f"{self.user_info.nome_artistico} — {self.numero_horas_extra}h × €{self.valor_hora_extra}"


class CrowdHoraExtra(models.Model):
    """Horas extra de um crowd num dia de filmagem."""
    dia_filmagem = models.ForeignKey(DiaFilmagem, on_delete=models.CASCADE, related_name='horas_extra_crowds')
    user_info = models.ForeignKey(UserInfo, on_delete=models.CASCADE, related_name='horas_extra_crowd_dias')
    numero_horas_extra = models.DecimalField(max_digits=5, decimal_places=2)
    valor_hora_extra = models.DecimalField(max_digits=10, decimal_places=2)

    @property
    def valor_total(self):
        return self.numero_horas_extra * self.valor_hora_extra

    class Meta:
        db_table = 'crowd_hora_extra'
        unique_together = ['dia_filmagem', 'user_info']

    def __str__(self):
        return f"{self.user_info.nome_artistico} — {self.numero_horas_extra}h × €{self.valor_hora_extra}"


class NotaProposta(models.Model):
    """Notas sobre a proposta"""
    proposta = models.ForeignKey(PropostaFig, on_delete=models.CASCADE, related_name='notas')
    texto = models.TextField()
    data_criacao = models.DateTimeField(auto_now_add=True)
    criado_por = models.ForeignKey('auth.User', on_delete=models.SET_NULL, null=True)

    class Meta:
        db_table = 'nota_proposta'
        ordering = ['-data_criacao']

    def __str__(self):
        return f"Nota - {self.proposta.nome}"


class EmailPropostaData(models.Model):
    """Histórico de emails enviados relacionados com a proposta"""
    proposta = models.ForeignKey(PropostaFig, on_delete=models.CASCADE, related_name='emails_enviados')

    destinatarios = models.TextField()
    assunto = models.CharField(max_length=255)
    corpo = models.TextField()

    data_envio = models.DateTimeField(auto_now_add=True)
    enviado_por = models.ForeignKey('auth.User', on_delete=models.SET_NULL, null=True)

    class Meta:
        db_table = 'email_proposta_data'
        ordering = ['-data_envio']

    def __str__(self):
        return f"Email: {self.assunto} - {self.data_envio}"


class FaturaCliente(models.Model):
    """Faturas emitidas ao cliente por proposta (sem limite de faturas)."""
    tenant = models.ForeignKey('accounts.Tenant', on_delete=models.CASCADE)
    proposta = models.ForeignKey(PropostaFig, on_delete=models.CASCADE, related_name='faturas_cliente')
    numero_fatura = models.CharField(max_length=255, verbose_name="Nº Fatura")
    data_emissao = models.DateField(verbose_name="Data de Emissão")
    valor_sem_iva = models.DecimalField(max_digits=12, decimal_places=2, verbose_name="Valor s/ IVA")
    TAXA_IVA_CHOICES = [(0, '0%'), (23, '23%')]
    taxa_iva = models.IntegerField(choices=TAXA_IVA_CHOICES, default=23, verbose_name="Taxa IVA")
    valor_iva = models.DecimalField(max_digits=12, decimal_places=2, editable=False, default=0, verbose_name="Valor IVA")
    valor_total = models.DecimalField(max_digits=12, decimal_places=2, editable=False, default=0, verbose_name="Valor Total")
    criado_em = models.DateTimeField(auto_now_add=True)
    criado_por = models.ForeignKey('auth.User', on_delete=models.SET_NULL, null=True, blank=True)

    class Meta:
        db_table = 'fatura_cliente'
        ordering = ['criado_em']

    def save(self, *args, **kwargs):
        from decimal import Decimal
        self.valor_iva = self.valor_sem_iva * Decimal(self.taxa_iva) / Decimal(100)
        self.valor_total = self.valor_sem_iva + self.valor_iva
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.numero_fatura} — {self.valor_total}€"
