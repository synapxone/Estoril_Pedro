from django.db import models
from django.contrib.auth.models import User


class TemplateWhatsApp(models.Model):
    """Meta WhatsApp templates — global (sem tenant)."""
    nome = models.CharField(max_length=200, unique=True)
    descricao = models.TextField(blank=True)
    ativo = models.BooleanField(default=True)
    criado_em = models.DateTimeField(auto_now_add=True)
    criado_por = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True,
    )

    class Meta:
        db_table = 'template_whatsapp'
        ordering = ['nome']
        verbose_name = 'Template WhatsApp'

    def __str__(self):
        return self.nome


class ModeloMensagem(models.Model):
    tenant = models.ForeignKey(
        'accounts.Tenant', on_delete=models.CASCADE, related_name='modelos_mensagem'
    )
    nome = models.CharField(max_length=255)
    conteudo = models.TextField()
    is_oficial = models.BooleanField(default=False)
    meta_template_name = models.CharField(max_length=255, blank=True)
    criado_em = models.DateTimeField(auto_now_add=True)
    atualizado_em = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'modelo_mensagem'
        ordering = ['nome']
        unique_together = ('tenant', 'nome')

    def __str__(self):
        return self.nome


class WebhookConfig(models.Model):
    tenant = models.OneToOneField(
        'accounts.Tenant', on_delete=models.CASCADE, related_name='webhook_config'
    )
    url = models.URLField(blank=True)
    ativo = models.BooleanField(default=True)
    criado_em = models.DateTimeField(auto_now_add=True)
    atualizado_em = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'webhook_config'

    def __str__(self):
        return f"Webhook {self.tenant.nome}: {self.url or '(vazio)'}"


class MensagemWhatsApp(models.Model):
    ESTADO_CHOICES = [
        ('enviada', 'Enviada'),
        ('entregue', 'Entregue'),
        ('lida', 'Lida'),
        ('erro', 'Erro'),
    ]
    MODO_ENVIO_CHOICES = [
        ('livre', 'Modo Livre'),
        ('api', 'WhatsApp API'),
    ]
    GRUPO_CHOICES = [
        ('pre_selecao', 'Pre-Selecao'),
        ('escolhidos', 'Escolhidos pelo Cliente'),
    ]

    tenant = models.ForeignKey(
        'accounts.Tenant', on_delete=models.CASCADE, related_name='mensagens_whatsapp'
    )
    agenciado = models.ForeignKey(
        'talents.UserInfo', on_delete=models.CASCADE, related_name='mensagens_whatsapp'
    )
    proposta = models.ForeignKey(
        'proposals.PropostaFig', on_delete=models.CASCADE, related_name='mensagens_whatsapp'
    )
    dia_filmagem = models.ForeignKey(
        'proposals.DiaFilmagem', on_delete=models.CASCADE, related_name='mensagens_whatsapp'
    )
    numero_destino = models.CharField(max_length=30)
    template_sid = models.CharField(max_length=100, blank=True)
    twilio_message_sid = models.CharField(max_length=100, unique=True, blank=True, null=True)
    estado = models.CharField(max_length=10, choices=ESTADO_CHOICES, default='enviada')
    dados_enviados = models.JSONField(default=dict, blank=True)
    erro_detalhe = models.TextField(blank=True)
    enviada_em = models.DateTimeField(auto_now_add=True)
    enviada_por = models.ForeignKey(User, on_delete=models.SET_NULL, null=True)

    # New fields
    modo_envio = models.CharField(max_length=20, choices=MODO_ENVIO_CHOICES, default='livre')
    modelo_usado = models.ForeignKey(
        'ModeloMensagem', on_delete=models.SET_NULL, null=True, blank=True, related_name='mensagens'
    )
    texto_enviado = models.TextField(blank=True)
    grupo_destinatarios = models.CharField(max_length=30, choices=GRUPO_CHOICES, default='pre_selecao')

    class Meta:
        db_table = 'mensagem_whatsapp'
        ordering = ['-enviada_em']

    def __str__(self):
        nome = self.agenciado.nome_artistico or self.agenciado.nome_completo
        return f"WhatsApp → {nome} ({self.estado})"


class ConversaWhatsApp(models.Model):
    ESTADO_CHOICES = [
        ('aguarda_botao', 'Aguarda Botão'),
        ('aguarda_followup', 'Aguarda Follow-up'),
        ('completa', 'Completa'),
    ]
    STATUS_CHOICES = [
        ('sem_resposta', 'Sem Resposta'),
        ('disponivel', 'Disponível'),
        ('indisponivel', 'Indisponível'),
        ('disponivel_parcial', 'Disponível Parcialmente'),
    ]
    DRIVE_ESTADO_CHOICES = [
        ('pendente', 'Pendente'),
        ('criada', 'Criada'),
        ('erro', 'Erro'),
    ]

    tenant = models.ForeignKey(
        'accounts.Tenant', on_delete=models.CASCADE, related_name='conversas_whatsapp'
    )
    agenciado = models.ForeignKey(
        'talents.UserInfo', on_delete=models.CASCADE, related_name='conversas_whatsapp'
    )
    mensagem_original = models.ForeignKey(
        MensagemWhatsApp, on_delete=models.CASCADE, related_name='conversas'
    )
    proposta = models.ForeignKey(
        'proposals.PropostaFig', on_delete=models.SET_NULL, null=True, related_name='conversas_whatsapp'
    )
    dia_filmagem = models.ForeignKey(
        'proposals.DiaFilmagem', on_delete=models.SET_NULL, null=True, related_name='conversas_whatsapp'
    )
    estado = models.CharField(max_length=30, choices=ESTADO_CHOICES, default='aguarda_botao')
    status = models.CharField(max_length=30, choices=STATUS_CHOICES, blank=True)
    data_filmagem = models.CharField(max_length=50, blank=True)
    texto_limitacao = models.TextField(blank=True)
    respondido_em = models.DateTimeField(null=True, blank=True)

    # Google Drive
    drive_pasta_id = models.CharField(max_length=200, blank=True)
    drive_pasta_url = models.URLField(blank=True)
    drive_estado = models.CharField(max_length=20, choices=DRIVE_ESTADO_CHOICES, default='pendente')
    drive_erro = models.TextField(blank=True)
    drive_tentativas = models.IntegerField(default=0)

    criada_em = models.DateTimeField(auto_now_add=True)
    atualizada_em = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'conversa_whatsapp'
        ordering = ['-criada_em']

    def __str__(self):
        nome = self.agenciado.nome_artistico or self.agenciado.nome_completo
        return f"Conversa {nome} — {self.status or self.estado}"
