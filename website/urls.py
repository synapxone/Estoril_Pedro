from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    ProjetoViewSet,
    MensagemContactoViewSet,
    ProjetosDestaqueView,
    ProjetosGaleriaView,
    ProjetosAtivosView,
    ContactoPublicoView,
)

router = DefaultRouter()
router.register(r'projetos', ProjetoViewSet, basename='projeto')
router.register(r'mensagens', MensagemContactoViewSet, basename='mensagem')

# Public paths BEFORE router so 'destaque'/'galeria' aren't matched as PKs
urlpatterns = [
    path('projetos/destaque/', ProjetosDestaqueView.as_view(), name='projetos-destaque'),
    path('projetos/galeria/', ProjetosGaleriaView.as_view(), name='projetos-galeria'),
    path('projetos/ativos/', ProjetosAtivosView.as_view(), name='projetos-ativos'),
    path('contacto/', ContactoPublicoView.as_view(), name='contacto-publico'),
    path('', include(router.urls)),
]
