from django.contrib import admin
from .models import Projeto, ImagemProjeto, MensagemContacto


class ImagemProjetoInline(admin.TabularInline):
    model = ImagemProjeto
    extra = 1


@admin.register(Projeto)
class ProjetoAdmin(admin.ModelAdmin):
    list_display = ['nome', 'tipo', 'universo', 'em_destaque', 'na_galeria', 'ativo', 'criado_em']
    list_filter = ['tipo', 'universo', 'em_destaque', 'na_galeria', 'ativo']
    search_fields = ['nome', 'descricao']
    inlines = [ImagemProjetoInline]


@admin.register(MensagemContacto)
class MensagemContactoAdmin(admin.ModelAdmin):
    list_display = ['nome', 'email', 'assunto', 'estado', 'recebida_em']
    list_filter = ['estado']
    search_fields = ['nome', 'email', 'assunto']
    readonly_fields = ['recebida_em', 'ip_origem']
