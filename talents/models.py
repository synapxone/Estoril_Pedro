from django.db import models
from django.contrib.auth.models import User


class UserInfo(models.Model):
    """
    Modelo principal para Agenciados (Atores/Figurantes)
    Equivalente ao User_Info do Bubble.io
    """
    
    # Relacionamento com tenant (multi-agency)
    tenant = models.ForeignKey('accounts.Tenant', on_delete=models.CASCADE, related_name='agenciados')
    
    # Estado e Gestão
    STATUS_CHOICES = [
        ('draft', 'Rascunho'),
        ('pending', 'Necessita de Aprovação'),
        ('approved', 'Aprovado'),
        ('inactive', 'Inativo'),
    ]
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='draft')
    
    inscricao_confirmada = models.BooleanField(default=False)
    indisponivel_ate = models.DateField(null=True, blank=True)
    composite_aprovado = models.BooleanField(default=False)
    
    # Géneros
    GENERO_CHOICES = [
    ('Masculino', 'Masculino'),
    ('Feminino', 'Feminino'),
    ('Nao-binario', 'Não-binário'),
    ]

    # Etnias
    ETNIA_CHOICES = [
    ('Asiatico', 'Asiático'),
    ('Latino', 'Latino'),
    ('Africano', 'Africano'),
    ('Caucasiano', 'Caucasiano'),
    ('Indiano_Medio_Oriente', 'Indiano / Médio Oriente'),
    ]

    # Tipo de Cabelo
    TIPO_CABELO_CHOICES = [
    ('Afro', 'Afro'),
    ('Careca', 'Careca'),
    ('Encaracolado', 'Encaracolado'),
    ('Liso', 'Liso'),
    ('Ondulado', 'Ondulado'),
    ('Rastas', 'Rastas'),
    ('Trancas', 'Tranças'),
    ]

    # Cor do Cabelo
    COR_CABELO_CHOICES = [
    ('Branco', 'Branco'),
    ('Careca', 'Careca'),
    ('Castanho', 'Castanho'),
    ('Colorido', 'Colorido (Ex azul, rosa, laranja ou platinado)'),
    ('Grisalho', 'Grisalho'),
    ('Loiro', 'Loiro'),
    ('Ruivo', 'Ruivo'),
    ('Preto', 'Preto'),
    ('Vermelho', 'Vermelho'),
    ]

    # Cor dos Olhos
    COR_OLHOS_CHOICES = [
    ('Azuis', 'Azuis'),
    ('Castanhos', 'Castanhos'),
    ('Cinzentos', 'Cinzentos'),
    ('Mel', 'Mel'),
    ('Verdes', 'Verdes'),
    ('Pretos', 'Pretos'),
    ]

    # Tamanho Sapato
    SAPATO_CHOICES = [(str(n), str(n)) for n in [15,18,20,22,25,28,30,32,34,35,36,37,38,39,40,41,42,43,44,45,46,47]] + [('48+', '48+')]

    # Tamanho Roupa (Camisa/Casaco)
    ROUPA_CHOICES = [
    ('XXS', 'XXS'), ('XS', 'XS'), ('S', 'S'), ('M', 'M'),
    ('L', 'L'), ('XL', 'XL'), ('XXL', 'XXL'), ('XXXL', 'XXXL'),
    ]

    # Tamanho Calça
    CALCA_CHOICES = [
    ('Menor_32', 'Menor que 32'), ('34', '34'), ('36', '36'),
    ('38', '38'), ('40', '40'), ('42', '42'), ('44', '44'),
    ('46', '46'), ('48', '48'), ('50', '50'), ('52', '52'), ('54+', '54+'),
    ]

    # Alimentação
    ALIMENTACAO_CHOICES = [
    ('Omnivoro', 'Omnívoro/a'),
    ('Pescetariano', 'Pescetariano/a'),
    ('Vegetariano', 'Vegetariano/a'),
    ('Vegan', 'Vegan'),
    ('Flexitariano', 'Flexitariano/a'),
    ('Macrobiotico', 'Macrobiótico'),
    ]

    # Como conheceu
    COMO_CONHECEU_CHOICES = [
    ('Instagram', 'Instagram'),
    ('Facebook', 'Facebook'),
    ('Amigos_Familiares', 'Amigos ou Familiares'),
    ('Google', 'Google'),
    ('Recomendacao_Equipa', 'Recomendação da Nossa Equipa'),
    ('Outros', 'Outros'),
    ]

    # Tipo Identificação
    TIPO_ID_CHOICES = [
    ('AR', 'AR - Autorização de Residência'),
    ('CC', 'CC - Cartão Cidadão'),
    ('Passaporte', 'Passaporte'),
    ]

    # Informação Pessoal Básica
    nome_completo = models.CharField(max_length=255)
    nome_artistico = models.CharField(max_length=255, blank=True)
    data_nascimento = models.DateField(null=True, blank=True)
    idade = models.IntegerField(null=True, blank=True)
    genero = models.CharField(max_length=20, choices=GENERO_CHOICES, blank=True, null=True)
    
    # Contactos
    email = models.EmailField()
    telemovel = models.CharField(max_length=20, blank=True)
    whatsapp = models.CharField(max_length=20, blank=True)
    instagram = models.CharField(max_length=100, blank=True)
    
    # Morada
    morada = models.TextField(blank=True)
    localidade = models.CharField(max_length=255, blank=True)
    codigo_postal = models.CharField(max_length=20, blank=True)
    pais_residencia = models.CharField(max_length=100, blank=True)
    nacionalidade = models.CharField(max_length=100, blank=True)
    
    # Documentos
    nif = models.CharField(max_length=50, blank=True)
    nif_responsavel = models.CharField(max_length=50, blank=True)
    numero_identificacao = models.CharField(max_length=50, blank=True)
    tipo_identificacao = models.CharField(max_length=50, blank=True)
    iban = models.CharField(max_length=50, blank=True)
    
    # Campos adicionais
    como_conheceu_agencia = models.CharField(max_length=50, choices=COMO_CONHECEU_CHOICES, blank=True, null=True)
    tipo_identificacao = models.CharField(max_length=20, choices=TIPO_ID_CHOICES, blank=True, null=True)
    numero_identificacao = models.CharField(max_length=50, blank=True, null=True)
    nome_responsavel = models.CharField(max_length=200, blank=True, null=True)  # para menores
    nif_responsavel = models.CharField(max_length=20, blank=True, null=True)    # para menores
    outras_agencias = models.CharField(max_length=200, blank=True, null=True)
    outras_habilidades = models.TextField(blank=True, null=True)
    assinatura = models.ImageField(upload_to='assinaturas/', blank=True, null=True)
    data_inscricao = models.DateTimeField(auto_now_add=True, null=True)

    # Características Físicas
    altura = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)  # em cm
    peso = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)  # em kg
    
    # Tamanhos de Roupa
    camisa = models.CharField(max_length=10, choices=ROUPA_CHOICES, blank=True, null=True)
    camisa_menor = models.CharField(max_length=10, blank=True)
    casaco = models.CharField(max_length=10, choices=ROUPA_CHOICES, blank=True, null=True)
    casaco_menor = models.CharField(max_length=10, blank=True)
    calca = models.CharField(max_length=10, choices=CALCA_CHOICES, blank=True, null=True)
    calca_menor = models.CharField(max_length=10, blank=True)
    sapato = models.CharField(max_length=10, choices=SAPATO_CHOICES, blank=True, null=True)
    
    # Características de Cabelo/Olhos
    cor_olhos = models.CharField(max_length=20, choices=COR_OLHOS_CHOICES, blank=True, null=True)
    cor_cabelo = models.CharField(max_length=30, choices=COR_CABELO_CHOICES, blank=True, null=True)
    tipo_cabelo = models.CharField(max_length=30, choices=TIPO_CABELO_CHOICES, blank=True, null=True)

    
    # Tattoos e Piercings
    tem_tattoo = models.BooleanField(default=False)
    onde_tattoo = models.TextField(blank=True)
    tem_piercing = models.BooleanField(default=False)
    onde_piercing = models.TextField(blank=True)
    
    # Cartas de Condução
    carta_carro = models.BooleanField(default=False)
    carta_mota = models.BooleanField(default=False)
    carta_mota_125cc = models.BooleanField(default=False)
    carta_pesados = models.BooleanField(default=False)
    carta_patrao_local = models.BooleanField(default=False)
    
    # Imagens/Fotos
    foto_perfil = models.ImageField(upload_to='agenciados/perfil/', null=True, blank=True)
    composite = models.ImageField(upload_to='agenciados/composite/', null=True, blank=True)
    assinatura = models.ImageField(upload_to='agenciados/assinatura/', null=True, blank=True)
    
    # Fotos do formulário de inscrição (8 fotos)
    foto_rosto_sorriso = models.ImageField(upload_to='fotos/rosto_sorriso/', blank=True, null=True)
    foto_corpo_inteiro = models.ImageField(upload_to='fotos/corpo_inteiro/', blank=True, null=True)
    foto_rosto_serio = models.ImageField(upload_to='fotos/rosto_serio/', blank=True, null=True)
    foto_dia_a_dia_1 = models.ImageField(upload_to='fotos/dia_a_dia/', blank=True, null=True)
    foto_dia_a_dia_2 = models.ImageField(upload_to='fotos/dia_a_dia/', blank=True, null=True)
    foto_dia_a_dia_3 = models.ImageField(upload_to='fotos/dia_a_dia/', blank=True, null=True)
    foto_dia_a_dia_4 = models.ImageField(upload_to='fotos/dia_a_dia/', blank=True, null=True)
    foto_dia_a_dia_5 = models.ImageField(upload_to='fotos/dia_a_dia/', blank=True, null=True)

    # Validação de fotos
    foto1_validada = models.BooleanField(default=False)
    foto2_validada = models.BooleanField(default=False)
    foto3_validada = models.BooleanField(default=False)
    foto4_validada = models.BooleanField(default=False)
    foto5_validada = models.BooleanField(default=False)
    foto6_validada = models.BooleanField(default=False)
    foto7_validada = models.BooleanField(default=False)
    foto8_validada = models.BooleanField(default=False)
    foto_perfil_check = models.BooleanField(default=False)
    
    # PDF
    pdf_inscricao = models.FileField(upload_to='agenciados/pdfs/', null=True, blank=True)
    

    

    
    # Etnia
    etnia = models.CharField(max_length=50, choices=ETNIA_CHOICES, blank=True, null=True)
    etnia_vazio = models.BooleanField(default=False)
    
    

    # Outras Agências
    outra_agencia = models.CharField(max_length=255, blank=True)
    que_outra_agencia = models.CharField(max_length=255, blank=True)
    conhecer_agencia = models.TextField(blank=True)
    
    # Informação Financeira
    modo_pagamento = models.CharField(max_length=100, blank=True)
    observacoes_financeiro = models.TextField(blank=True)
    valor_ultimo_pagamento = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    
    # Alimentação e Alergias
    alimentacao = models.CharField(max_length=30, choices=ALIMENTACAO_CHOICES, blank=True, null=True)
    tem_alergia = models.CharField(max_length=255, blank=True)
    qual_alergia = models.TextField(blank=True)
    
    # Ocupação
    ocupacao = models.CharField(max_length=255, blank=True)
    
    # Horas Extra
    hora_extra_dia_1 = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    tem_hora_extra_dia_1 = models.BooleanField(default=False)
    hora_extra_dia_2 = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    hora_extra_dia_3 = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    hora_extra_dia_4 = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    hora_extra_dia_5 = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    hora_extra_dia_6 = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    hora_extra_dia_7 = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    
    # Amizade
    amigo_de = models.CharField(max_length=255, blank=True)
    
    # Numeração interna
    numeracao = models.IntegerField(null=True, blank=True)

    # Datas de sistema
    data_inscricao = models.DateField(auto_now_add=True)
    data_criacao = models.DateTimeField(auto_now_add=True)
    data_atualizacao = models.DateTimeField(auto_now=True)
    last_activity = models.DateTimeField(auto_now=True)
    data_rescisao = models.DateField(null=True, blank=True)
    email_fotos_data_envio = models.DateField(null=True, blank=True)
    
    # Campos calculados
    id_field = models.IntegerField(null=True, blank=True)
    temp_order = models.IntegerField(default=0)
    
    # Código país
    codigo_pais_telemovel = models.CharField(max_length=10, blank=True)
    codigo_pais_whatsapp = models.CharField(max_length=10, blank=True)
    
    # CP 3 e 4 dígitos
    cp_3digitos = models.CharField(max_length=3, blank=True)
    cp_4digitos = models.CharField(max_length=4, blank=True)
    
    # Listas de habilidades (texto concatenado para pesquisa rápida)
    lista_idiomas = models.TextField(blank=True)
    lista_lutas = models.TextField(blank=True)
    lista_dancas = models.TextField(blank=True)
    lista_desportos = models.TextField(blank=True)
    lista_musica = models.TextField(blank=True)
    lista_outras_habilidades = models.TextField(blank=True)

    # Submission ID
    submission_id = models.CharField(max_length=100, blank=True)
    session_id = models.CharField(max_length=100, blank=True)

    # Habilidade extra
    habilidade_outra = models.TextField(blank=True)

    # Estado / Disponibilidade (Bubble.io)
    ESTADO_CHOICES = [
        ('disponivel', 'Disponível'),
        ('indisponivel', 'Indisponível'),
        ('rescindido', 'Rescindido'),
        ('apagado', 'Apagado'),
        ('fazer_contacto', 'Fazer Contacto'),
        ('necessita_aprovacao', 'Necessita de Aprovação'),
    ]
    estado = models.CharField(max_length=30, choices=ESTADO_CHOICES, blank=True, default='disponivel')

    # Declaração de autorização de menores
    declaracao_autorizacao = models.BooleanField(default=False)

    # ID único do Bubble.io (para evitar duplicados na importação)
    bubble_unique_id = models.CharField(max_length=100, blank=True, db_index=True)

    # Listas denormalizadas de propostas (mantidas por signals)
    propostas_participadas = models.JSONField(default=list, blank=True)
    propostas_por_faturar  = models.JSONField(default=list, blank=True)
    propostas_faturadas    = models.JSONField(default=list, blank=True)

    # URL do PDF de inscrição (CDN externo)
    pdf_inscricao_url = models.CharField(max_length=500, blank=True)

    # Campos adicionais do formulário
    como_conheceu_agencia = models.CharField(max_length=50, choices=COMO_CONHECEU_CHOICES, blank=True, null=True)
    tipo_identificacao = models.CharField(max_length=20, choices=TIPO_ID_CHOICES, blank=True, null=True)
    nome_responsavel = models.CharField(max_length=200, blank=True, null=True)
    nif_responsavel = models.CharField(max_length=20, blank=True, null=True)
    outras_agencias = models.CharField(max_length=200, blank=True, null=True)
    outras_habilidades = models.TextField(blank=True, null=True)
    alimentacao = models.CharField(max_length=30, choices=ALIMENTACAO_CHOICES, blank=True, null=True)
    telemovel_codigo = models.CharField(max_length=5, default='+351', blank=True)
    whatsapp_codigo = models.CharField(max_length=5, default='+351', blank=True)
    
    class Meta:
        db_table = 'user_info'
        verbose_name = 'Agenciado'
        verbose_name_plural = 'Agenciados'
        ordering = ['-data_criacao']

def __str__(self):
    return f"{self.nome_artistico or self.nome_completo} (#{self.numeracao})"


class Departamento(models.Model):
    """Departamentos do agenciado (Atores, Figuração, etc)"""
    user_info = models.ForeignKey(UserInfo, on_delete=models.CASCADE, related_name='departamentos')
    nome = models.CharField(max_length=100)
    
    class Meta:
        db_table = 'departamento'
    
    def __str__(self):
        return self.nome


class Etiqueta(models.Model):
    """Tags/Etiquetas para organizar agenciados"""
    user_info = models.ForeignKey(UserInfo, on_delete=models.CASCADE, related_name='etiquetas')
    nome = models.CharField(max_length=100)
    
    class Meta:
        db_table = 'etiqueta'
    
    def __str__(self):
        return self.nome


class Nota(models.Model):
    """Notas sobre o agenciado"""
    user_info = models.ForeignKey(UserInfo, on_delete=models.CASCADE, related_name='notas')
    texto = models.TextField()
    data_criacao = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        db_table = 'nota'
        ordering = ['-data_criacao']
    
    def __str__(self):
        return f"Nota - {self.user_info.nome_artistico}"


class TrabalhoRealizado(models.Model):
    """Histórico de trabalhos realizados pelo agenciado"""
    user_info = models.ForeignKey(UserInfo, on_delete=models.CASCADE, related_name='trabalhos_realizados')
    descricao = models.CharField(max_length=500)
    data_criacao = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        db_table = 'trabalho_realizado'
        ordering = ['-data_criacao']
    
    def __str__(self):
        return self.descricao


class Idioma(models.Model):
    """Idiomas falados pelo agenciado"""
    user_info = models.ForeignKey(UserInfo, on_delete=models.CASCADE, related_name='idiomas_falas')
    nome = models.CharField(max_length=100)
    
    class Meta:
        db_table = 'idioma'
    
    def __str__(self):
        return self.nome


class HabilidadeDanca(models.Model):
    """Habilidades de dança"""
    user_info = models.ForeignKey(UserInfo, on_delete=models.CASCADE, related_name='habilidades_danca')
    tipo = models.CharField(max_length=100)
    
    class Meta:
        db_table = 'habilidade_danca'
    
    def __str__(self):
        return self.tipo


class HabilidadeDesporto(models.Model):
    """Habilidades desportivas"""
    user_info = models.ForeignKey(UserInfo, on_delete=models.CASCADE, related_name='habilidades_desporto')
    tipo = models.CharField(max_length=100)
    
    class Meta:
        db_table = 'habilidade_desporto'
    
    def __str__(self):
        return self.tipo


class HabilidadeLuta(models.Model):
    """Artes marciais e lutas"""
    user_info = models.ForeignKey(UserInfo, on_delete=models.CASCADE, related_name='habilidades_luta')
    tipo = models.CharField(max_length=100)
    
    class Meta:
        db_table = 'habilidade_luta'
    
    def __str__(self):
        return self.tipo


class HabilidadeMusica(models.Model):
    """Instrumentos musicais"""
    user_info = models.ForeignKey(UserInfo, on_delete=models.CASCADE, related_name='habilidades_musica')
    instrumento = models.CharField(max_length=100)
    
    class Meta:
        db_table = 'habilidade_musica'
    
    def __str__(self):
        return self.instrumento


class HabilidadeOutros(models.Model):
    """Outras habilidades"""
    user_info = models.ForeignKey(UserInfo, on_delete=models.CASCADE, related_name='habilidades_outros')
    tipo = models.CharField(max_length=100)
    
    class Meta:
        db_table = 'habilidade_outros'
    
    def __str__(self):
        return self.tipo


class PagamentoEfetuado(models.Model):
    """Histórico de pagamentos ao agenciado"""
    user_info = models.ForeignKey(UserInfo, on_delete=models.CASCADE, related_name='pagamentos_efetuados', null=True, blank=True)
    valor = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    data_pagamento = models.DateField(null=True, blank=True)
    descricao = models.TextField(blank=True)

    # Campos extra do Bubble.io
    nome_rv = models.CharField(max_length=255, blank=True)        # nome rv
    numero_rv = models.CharField(max_length=100, blank=True)      # numero rv
    data_rv = models.DateField(null=True, blank=True)             # data do recibo verde
    email_usuario = models.CharField(max_length=255, blank=True)  # usuario (email)
    propostas_a_pagar = models.TextField(blank=True)              # propostas a pagar (IDs separados por vírgula)
    bubble_unique_id = models.CharField(max_length=100, blank=True, db_index=True)

    class Meta:
        db_table = 'pagamento_efetuado'
        ordering = ['-data_pagamento']

    def __str__(self):
        return f"€{self.valor} - {self.data_pagamento}"


class RegistoPagamento(models.Model):
    """Registo detalhado de pagamentos"""
    user_info = models.ForeignKey(UserInfo, on_delete=models.CASCADE, related_name='registo_pagamentos')
    descricao = models.TextField()
    data_criacao = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        db_table = 'registo_pagamento'
    
    def __str__(self):
        return f"Registo - {self.user_info.nome_artistico}"


class UltimoPagamento(models.Model):
    """Últimos pagamentos recebidos"""
    user_info = models.ForeignKey(UserInfo, on_delete=models.CASCADE, related_name='ultimos_pagamentos')
    descricao = models.CharField(max_length=255)
    data_criacao = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'ultimo_pagamento'

    def __str__(self):
        return self.descricao


class EmailLog(models.Model):
    """Registo de emails enviados a agenciados"""
    ESTADO_CHOICES = [
        ('enviado', 'Enviado'),
        ('erro', 'Erro'),
    ]
    TIPO_CHOICES = [
        ('financeiro', 'Financeiro'),
        ('geral', 'Geral'),
    ]

    # Classificação
    tipo = models.CharField(max_length=20, choices=TIPO_CHOICES)

    # Destinatário
    agenciado = models.ForeignKey(
        UserInfo, on_delete=models.SET_NULL,
        null=True, blank=True, related_name='email_logs',
    )
    email_destino = models.EmailField(blank=True, default='')

    # Conteúdo
    assunto = models.CharField(max_length=500)
    proposta = models.ForeignKey(
        'proposals.PropostaFig', on_delete=models.SET_NULL,
        null=True, blank=True, related_name='email_logs',
    )

    # Campos específicos Financeiro
    valor_total = models.DecimalField(
        max_digits=10, decimal_places=2, blank=True, null=True,
    )
    data_participacao = models.DateField(null=True, blank=True)
    dados_enviados = models.JSONField(blank=True, null=True)

    # Campos específicos Geral
    mensagem = models.TextField(blank=True, null=True)

    # Metadados
    enviado_em = models.DateTimeField(auto_now_add=True)
    enviado_por = models.ForeignKey(
        User, on_delete=models.SET_NULL,
        null=True, blank=True, related_name='emails_enviados',
    )
    enviado_por_nome = models.CharField(max_length=200, blank=True, null=True)
    estado = models.CharField(
        max_length=20, choices=ESTADO_CHOICES, default='enviado',
    )
    erro_detalhe = models.TextField(blank=True, null=True)

    # Origem do registo
    importado_bubble = models.BooleanField(default=False)
    bubble_unique_id = models.CharField(
        max_length=100, null=True, blank=True, unique=True,
    )

    class Meta:
        db_table = 'email_log'
        ordering = ['-enviado_em']
        indexes = [
            models.Index(fields=['tipo']),
            models.Index(fields=['agenciado']),
            models.Index(fields=['proposta']),
            models.Index(fields=['enviado_em']),
        ]

    def __str__(self):
        nome = ''
        if self.agenciado:
            nome = self.agenciado.nome_artistico or self.agenciado.nome_completo
        else:
            nome = self.email_destino
        return f"{self.assunto} → {nome} ({self.estado})"