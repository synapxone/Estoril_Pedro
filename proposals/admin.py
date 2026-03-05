from django.contrib import admin
from .models import PropostaFig, DiaFilmagem, CrowdDia, AgenciadoDia, NotaProposta, EmailPropostaData


@admin.register(PropostaFig)
class PropostaFigAdmin(admin.ModelAdmin):
    list_display = ['nome', 'produtora', 'estado', 'tenant', 'data_criacao']
    list_filter = ['estado', 'tenant', 'data_criacao']
    search_fields = ['nome', 'produtora']


@admin.register(DiaFilmagem)
class DiaFilmagemAdmin(admin.ModelAdmin):
    list_display = ['proposta', 'numero_dia', 'data_filmagem']
    list_filter = ['data_filmagem']
    search_fields = ['proposta__nome']


@admin.register(CrowdDia)
class CrowdDiaAdmin(admin.ModelAdmin):
    list_display = ['user_info', 'dia_filmagem', 'cachet_crowd', 'cachet_em']
    search_fields = ['user_info__nome_artistico', 'dia_filmagem__proposta__nome']


@admin.register(AgenciadoDia)
class AgenciadoDiaAdmin(admin.ModelAdmin):
    list_display = ['user_info', 'dia_filmagem', 'estado', 'foi_filmagem', 'is_backup']
    list_filter = ['estado', 'foi_filmagem', 'is_backup']
    search_fields = ['user_info__nome_artistico', 'dia_filmagem__proposta__nome']


@admin.register(NotaProposta)
class NotaPropostaAdmin(admin.ModelAdmin):
    list_display = ['proposta', 'texto', 'data_criacao', 'criado_por']
    list_filter = ['data_criacao']
    search_fields = ['proposta__nome', 'texto']


@admin.register(EmailPropostaData)
class EmailPropostaDataAdmin(admin.ModelAdmin):
    list_display = ['proposta', 'assunto', 'data_envio', 'enviado_por']
    list_filter = ['data_envio']
    search_fields = ['proposta__nome', 'assunto', 'destinatarios']