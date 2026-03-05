"""
URLs para endpoints de administração.
/api/admin/colaboradores/
/api/admin/auditoria/
"""
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .admin_views import ColaboradorViewSet, AuditLogViewSet

router = DefaultRouter()
router.register(r'colaboradores', ColaboradorViewSet, basename='colaborador')
router.register(r'auditoria', AuditLogViewSet, basename='auditoria')

urlpatterns = [
    path('', include(router.urls)),
]
