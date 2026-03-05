from django.contrib import admin
from .models import (
    UserInfo, Departamento, Etiqueta, Nota, TrabalhoRealizado,
    Idioma, HabilidadeDanca, HabilidadeDesporto, HabilidadeLuta,
    HabilidadeMusica, HabilidadeOutros, PagamentoEfetuado,
    RegistoPagamento, UltimoPagamento
)


@admin.register(UserInfo)
class UserInfoAdmin(admin.ModelAdmin):
    list_display = ['numeracao', 'nome_artistico', 'nome_completo', 'email', 'status', 'tenant']
    list_filter = ['status', 'genero', 'tenant']
    search_fields = ['nome_artistico', 'nome_completo', 'email', 'numeracao']
    
    fieldsets = (
        ('Informação Básica', {
            'fields': ('tenant', 'numeracao', 'nome_completo', 'nome_artistico', 'data_nascimento', 'idade', 'genero')
        }),
        ('Contactos', {
            'fields': ('email', 'telemovel_codigo', 'telemovel', 'whatsapp_codigo', 'whatsapp', 'instagram')
        }),
        ('Morada', {
            'fields': ('morada', 'localidade', 'codigo_postal', 'pais_residencia', 'nacionalidade')
        }),
        ('Documentos e Identificação', {
            'fields': ('tipo_identificacao', 'numero_identificacao', 'nif', 'iban')
        }),
        ('Responsável (se menor)', {
            'fields': ('nome_responsavel', 'nif_responsavel'),
            'classes': ('collapse',)
        }),
            ('Características Físicas', {
            'fields': ('altura', 'peso', 'cor_olhos', 'cor_cabelo', 'tipo_cabelo', 'sapato', 'camisa', 'casaco', 'calca', 'alimentacao', 'tem_tattoo', 'onde_tattoo', 'tem_piercing', 'onde_piercing')
        }),
            ('Licenças', {
            'fields': ('carta_carro', 'carta_mota', 'carta_pesados')
        }),
        ('Informação Adicional', {
            'fields': ('ocupacao', 'outras_agencias', 'como_conheceu_agencia', 'outras_habilidades')
        }),
        ('Fotos', {
            'fields': (
                'foto_perfil',
                'foto_rosto_sorriso',
                'foto_corpo_inteiro',
                'foto_rosto_serio',
                'foto_dia_a_dia_1',
                'foto_dia_a_dia_2',
                'foto_dia_a_dia_3',
                'foto_dia_a_dia_4',
                'foto_dia_a_dia_5',
                'composite',
                'assinatura'
            )
        }),
        ('Financeiro', {
            'fields': ('modo_pagamento',),
            'classes': ('collapse',)
        }),
        ('Estado', {
            'fields': ('status', 'inscricao_confirmada', 'composite_aprovado')
        }),
        ('Datas', {
            'fields': ('data_criacao', 'data_atualizacao', 'data_inscricao'),
            'classes': ('collapse',)
        }),
)
    
    readonly_fields = ['idade', 'data_criacao', 'data_atualizacao', 'data_inscricao', 'numeracao']


@admin.register(Departamento)
class DepartamentoAdmin(admin.ModelAdmin):
    list_display = ['nome', 'user_info']
    search_fields = ['nome', 'user_info__nome_artistico']


@admin.register(Etiqueta)
class EtiquetaAdmin(admin.ModelAdmin):
    list_display = ['nome', 'user_info']
    search_fields = ['nome', 'user_info__nome_artistico']


@admin.register(Nota)
class NotaAdmin(admin.ModelAdmin):
    list_display = ['user_info', 'texto', 'data_criacao']
    list_filter = ['data_criacao']
    search_fields = ['texto', 'user_info__nome_artistico']


@admin.register(TrabalhoRealizado)
class TrabalhoRealizadoAdmin(admin.ModelAdmin):
    list_display = ['descricao', 'user_info', 'data_criacao']
    search_fields = ['descricao', 'user_info__nome_artistico']


# Registar outras tabelas de forma simples
admin.site.register(Idioma)
admin.site.register(HabilidadeDanca)
admin.site.register(HabilidadeDesporto)
admin.site.register(HabilidadeLuta)
admin.site.register(HabilidadeMusica)
admin.site.register(HabilidadeOutros)
admin.site.register(PagamentoEfetuado)
admin.site.register(RegistoPagamento)
admin.site.register(UltimoPagamento)