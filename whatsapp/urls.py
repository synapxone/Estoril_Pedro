from django.urls import path
from . import views

urlpatterns = [
    # Existing
    path('enviar-dia/', views.enviar_dia, name='whatsapp-enviar-dia'),
    path('mensagens/', views.listar_mensagens, name='whatsapp-mensagens'),
    path('respostas/', views.listar_respostas, name='whatsapp-respostas'),
path('webhook/', views.webhook, name='whatsapp-webhook'),
    # New
    path('modelos/', views.modelos_list_create, name='whatsapp-modelos'),
    path('modelos/<int:pk>/', views.modelos_detail, name='whatsapp-modelos-detail'),
    path('webhook-config/', views.webhook_config, name='whatsapp-webhook-config'),
    path('variaveis/', views.variaveis_disponiveis, name='whatsapp-variaveis'),
    path('templates/', views.templates_list_create, name='whatsapp-templates'),
    path('templates/<int:pk>/', views.templates_detail, name='whatsapp-templates-detail'),
]
