from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    UserInfoViewSet, DepartamentoViewSet, EtiquetaViewSet,
    NotaViewSet, TrabalhoRealizadoViewSet, IdiomaViewSet,
    PagamentoEfetuadoViewSet, EmailLogViewSet
)

router = DefaultRouter()
router.register(r'agenciados', UserInfoViewSet, basename='userinfo')
router.register(r'departamentos', DepartamentoViewSet, basename='departamento')
router.register(r'etiquetas', EtiquetaViewSet, basename='etiqueta')
router.register(r'notas', NotaViewSet, basename='nota')
router.register(r'trabalhos', TrabalhoRealizadoViewSet, basename='trabalho')
router.register(r'idiomas', IdiomaViewSet, basename='idioma')
router.register(r'pagamentos', PagamentoEfetuadoViewSet, basename='pagamento')
router.register(r'emails/historico', EmailLogViewSet, basename='emaillog')

urlpatterns = [
    path('', include(router.urls)),
]