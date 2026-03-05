"""
Middleware para capturar request metadata (IP, User-Agent) e injetar no request.
Também atualiza ultimo_acesso no ColaboradorPermissoes a cada request autenticado.
"""
import threading
from django.utils import timezone

# Thread-local para guardar request info acessível em qualquer parte do código
_thread_locals = threading.local()


def get_current_request():
    """Retorna o request corrente (se disponível via middleware)."""
    return getattr(_thread_locals, 'request', None)


class AuditRequestMiddleware:
    """
    Middleware que:
    1. Guarda o request em thread-local (para acesso em signals, etc.)
    2. Atualiza ultimo_acesso de ColaboradorPermissoes (max 1x por minuto)
    """

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        _thread_locals.request = request

        response = self.get_response(request)

        # Atualizar ultimo_acesso se user autenticado
        if hasattr(request, 'user') and request.user.is_authenticated:
            self._update_ultimo_acesso(request.user)

        # Limpar thread-local
        _thread_locals.request = None

        return response

    @staticmethod
    def _update_ultimo_acesso(user):
        """Atualiza ultimo_acesso no máximo 1x por minuto para não sobrecarregar DB."""
        if not hasattr(user, 'permissoes'):
            return

        perms = user.permissoes
        now = timezone.now()

        if perms.ultimo_acesso is None or (now - perms.ultimo_acesso).total_seconds() > 60:
            perms.ultimo_acesso = now
            perms.save(update_fields=['ultimo_acesso'])
