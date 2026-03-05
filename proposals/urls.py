from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    PropostaFigViewSet, DiaFilmagemViewSet, AgenciadoDiaViewSet,
    CrowdDiaViewSet, NotaPropostaViewSet, EmailPropostaDataViewSet,
    AgenciadoHoraExtraViewSet, CrowdHoraExtraViewSet, FaturaClienteViewSet,
)

router = DefaultRouter()
router.register(r'propostas', PropostaFigViewSet, basename='proposta')
router.register(r'dias-filmagem', DiaFilmagemViewSet, basename='diafilmagem')
router.register(r'agenciados-dia', AgenciadoDiaViewSet, basename='agenciadodia')
router.register(r'crowds-dia', CrowdDiaViewSet, basename='crowddia')
router.register(r'notas', NotaPropostaViewSet, basename='notaproposta')
router.register(r'emails', EmailPropostaDataViewSet, basename='emailproposta')
router.register(r'agenciados-hora-extra', AgenciadoHoraExtraViewSet, basename='agenciadohoraextra')
router.register(r'crowds-hora-extra', CrowdHoraExtraViewSet, basename='crowdhoraextra')
router.register(r'faturas-cliente', FaturaClienteViewSet, basename='faturacliente')

urlpatterns = [
    path('', include(router.urls)),
]