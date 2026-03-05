from django.db import models
from django.conf import settings


class Projeto(models.Model):
    TIPO_CHOICES = [
        ('publicidade', 'Publicidade'),
        ('novela', 'Novela'),
        ('filme', 'Filme'),
        ('serie', 'Série'),
        ('videoclipe', 'Videoclipe'),
        ('evento', 'Evento'),
        ('outro', 'Outro'),
    ]

    UNIVERSO_CHOICES = [
        ('nacional', 'Nacional'),
        ('internacional', 'Internacional'),
        ('mundial', 'Mundial'),
    ]

    tenant = models.ForeignKey(
        'accounts.Tenant',
        on_delete=models.CASCADE,
        related_name='website_projetos',
    )
    nome = models.CharField(max_length=255)
    descricao = models.TextField(blank=True, default='')
    tipo = models.CharField(max_length=20, choices=TIPO_CHOICES, default='publicidade')
    universo = models.CharField(max_length=20, choices=UNIVERSO_CHOICES, default='nacional')
    em_destaque = models.BooleanField(default=False)
    na_galeria = models.BooleanField(default=False)
    ativo = models.BooleanField(default=True)
    ordem_destaque = models.PositiveIntegerField(null=True, blank=True)
    criado_por = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='website_projetos_criados',
    )
    criado_em = models.DateTimeField(auto_now_add=True)
    atualizado_em = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'website_projetos'
        ordering = ['-criado_em']
        verbose_name = 'Projeto'
        verbose_name_plural = 'Projetos'

    def __str__(self):
        return self.nome


class ImagemProjeto(models.Model):
    projeto = models.ForeignKey(
        Projeto,
        on_delete=models.CASCADE,
        related_name='imagens',
    )
    imagem = models.ImageField(upload_to='projetos/', blank=True, null=True)
    imagem_url = models.URLField(max_length=500, blank=True, null=True)
    legenda = models.CharField(max_length=255, blank=True, default='')
    imagem_principal = models.BooleanField(default=False)
    ordem = models.PositiveIntegerField(default=0)
    criada_em = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'website_imagens_projeto'
        ordering = ['ordem']
        verbose_name = 'Imagem do Projeto'
        verbose_name_plural = 'Imagens do Projeto'

    def __str__(self):
        return f'{self.projeto.nome} - Imagem {self.ordem}'

    @property
    def url(self):
        if self.imagem_url:
            return self.imagem_url
        if self.imagem:
            return self.imagem.url
        return None


class MensagemContacto(models.Model):
    ESTADO_CHOICES = [
        ('nao_lida', 'Não Lida'),
        ('lida', 'Lida'),
        ('respondida', 'Respondida'),
        ('arquivada', 'Arquivada'),
    ]

    nome = models.CharField(max_length=255)
    email = models.EmailField()
    telefone = models.CharField(max_length=30, blank=True, default='')
    assunto = models.CharField(max_length=255)
    mensagem = models.TextField()
    estado = models.CharField(max_length=20, choices=ESTADO_CHOICES, default='nao_lida')
    recebida_em = models.DateTimeField(auto_now_add=True)
    lida_em = models.DateTimeField(null=True, blank=True)
    lida_por = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='mensagens_lidas',
    )
    ip_origem = models.GenericIPAddressField(null=True, blank=True)

    class Meta:
        db_table = 'website_mensagens_contacto'
        ordering = ['-recebida_em']
        verbose_name = 'Mensagem de Contacto'
        verbose_name_plural = 'Mensagens de Contacto'

    def __str__(self):
        return f'{self.nome} — {self.assunto}'
