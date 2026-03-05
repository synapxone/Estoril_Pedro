from django.db import models
from django.contrib.auth.models import User


class Tenant(models.Model):
    """
    Modelo para Multi-Tenancy (cada agência é um tenant)
    Cada agência tem os seus próprios agenciados e propostas isolados
    """
    
    # Informação da Agência
    nome = models.CharField(max_length=255, verbose_name="Nome da Agência")
    slug = models.SlugField(max_length=100, unique=True, verbose_name="Identificador Único")
    
    # Contactos
    email = models.EmailField()
    telefone = models.CharField(max_length=20, blank=True)
    website = models.URLField(blank=True)
    
    # Morada
    morada = models.TextField(blank=True)
    cidade = models.CharField(max_length=100, blank=True)
    codigo_postal = models.CharField(max_length=20, blank=True)
    pais = models.CharField(max_length=100, default='Portugal')
    
    # Logo
    logo = models.ImageField(upload_to='tenants/logos/', null=True, blank=True)
    
    # Informação Fiscal
    nif = models.CharField(max_length=50, blank=True, verbose_name="NIF da Agência")
    
    # Configurações
    is_active = models.BooleanField(default=True)
    
    # Plano (para eventual billing)
    PLANO_CHOICES = [
        ('trial', 'Trial'),
        ('basic', 'Básico'),
        ('professional', 'Profissional'),
        ('enterprise', 'Enterprise'),
    ]
    plano = models.CharField(max_length=20, choices=PLANO_CHOICES, default='trial')
    
    # Limites (baseado no plano)
    max_agenciados = models.IntegerField(default=100)
    max_propostas_mes = models.IntegerField(default=50)
    max_users = models.IntegerField(default=3)
    
    # Datas
    data_criacao = models.DateTimeField(auto_now_add=True)
    data_expiracao = models.DateField(null=True, blank=True)
    
    class Meta:
        db_table = 'tenant'
        verbose_name = 'Agência'
        verbose_name_plural = 'Agências'
        ordering = ['nome']
    
    def __str__(self):
        return self.nome


class UserProfile(models.Model):
    """
    Perfil do utilizador (funcionários da agência)
    Cada user pertence a um tenant
    """
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile')
    tenant = models.ForeignKey(Tenant, on_delete=models.CASCADE, related_name='users')
    
    # Informação adicional
    telefone = models.CharField(max_length=20, blank=True)
    foto = models.ImageField(upload_to='users/fotos/', null=True, blank=True)
    
    # Permissões
    ROLE_CHOICES = [
        ('admin', 'Administrador'),
        ('manager', 'Gestor'),
        ('staff', 'Colaborador'),
    ]
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default='staff')
    
    # Preferências
    notificacoes_email = models.BooleanField(default=True)
    idioma = models.CharField(max_length=10, default='pt')
    
    # Datas
    data_criacao = models.DateTimeField(auto_now_add=True)
    ultimo_acesso = models.DateTimeField(auto_now=True)
    
    class Meta:
        db_table = 'user_profile'
        verbose_name = 'Perfil de Utilizador'
        verbose_name_plural = 'Perfis de Utilizadores'
    
    def __str__(self):
        return f"{self.user.get_full_name() or self.user.username} - {self.tenant.nome}"


# Importar modelos de permissões/auditoria para que o Django os descubra
from .permissions_models import ColaboradorPermissoes, AuditLog  # noqa: E402, F401