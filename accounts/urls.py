from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import TenantViewSet, UserProfileViewSet, AuthViewSet

router = DefaultRouter()
router.register(r'tenants', TenantViewSet, basename='tenant')
router.register(r'profiles', UserProfileViewSet, basename='userprofile')
router.register(r'auth', AuthViewSet, basename='auth')

urlpatterns = [
    path('', include(router.urls)),
]