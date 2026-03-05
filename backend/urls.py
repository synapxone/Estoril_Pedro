import os
from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static
from rest_framework_simplejwt.views import TokenRefreshView, TokenBlacklistView
from accounts.admin_views import AuditedTokenObtainPairView
from talents.views import InscricaoPublicaView
from backend.health import health_check

ADMIN_URL = os.environ.get('DJANGO_ADMIN_URL', 'admin/')

urlpatterns = [
    # Health check (no auth — for UptimeRobot / load balancers)
    path('api/health/', health_check, name='health-check'),

    # Admin (path configurable via DJANGO_ADMIN_URL env var)
    path(ADMIN_URL, admin.site.urls),

    # API Authentication (JWT)
    path('api/token/', AuditedTokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('api/token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('api/token/logout/', TokenBlacklistView.as_view(), name='token_logout'),

    # Inscrição pública (sem autenticação)
    path('api/inscricao/', InscricaoPublicaView.as_view(), name='inscricao-publica'),

    # API Endpoints
    path('api/admin/', include('accounts.admin_urls')),
    path('api/accounts/', include('accounts.urls')),
    path('api/talents/', include('talents.urls')),
    path('api/proposals/', include('proposals.urls')),
    path('api/whatsapp/', include('whatsapp.urls')),
    path('api/website/', include('website.urls')),
]

# Servir ficheiros media em desenvolvimento
if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
    # Always serve /media/ locally in dev (even when Cloudinary MEDIA_URL is set)
    if not settings.MEDIA_URL.startswith('/media'):
        urlpatterns += static('/media/', document_root=settings.MEDIA_ROOT)
    urlpatterns += static(settings.STATIC_URL, document_root=settings.STATIC_ROOT)