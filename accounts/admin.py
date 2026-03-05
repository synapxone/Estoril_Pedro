from django.contrib import admin
from .models import Tenant, UserProfile


@admin.register(Tenant)
class TenantAdmin(admin.ModelAdmin):
    list_display = ['nome', 'slug', 'email', 'plano', 'is_active', 'data_criacao']
    list_filter = ['plano', 'is_active', 'pais']
    search_fields = ['nome', 'email', 'nif']
    prepopulated_fields = {'slug': ('nome',)}


@admin.register(UserProfile)
class UserProfileAdmin(admin.ModelAdmin):
    list_display = ['user', 'tenant', 'role', 'telefone']
    list_filter = ['role', 'tenant']
    search_fields = ['user__username', 'user__email', 'telefone']