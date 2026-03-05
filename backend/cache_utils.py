"""
Utilitários de cache tenant-aware para a API.

Usa o tenant_id do utilizador autenticado como parte da chave de cache,
garantindo que cada agência só vê os seus próprios dados em cache.
"""

import hashlib
import logging

from django.core.cache import cache

logger = logging.getLogger(__name__)


def get_tenant_id(request):
    """Extrai o tenant_id do request."""
    user = request.user
    if user.is_authenticated and hasattr(user, 'profile'):
        return user.profile.tenant_id
    return None


def invalidate_tenant_cache(prefix, tenant_id):
    """Invalida todas as chaves de cache de um tenant para um dado prefixo.

    Como não podemos fazer wildcard delete facilmente, usamos uma versão
    (counter) por tenant/prefixo. Ao incrementar, todas as chaves antigas
    ficam obsoletas.
    """
    if tenant_id is None:
        return
    version_key = f'{prefix}:t{tenant_id}:version'
    try:
        cache.incr(version_key)
    except ValueError:
        cache.set(version_key, 1, timeout=None)
    except Exception:
        logger.debug('Cache invalidation failed for %s', version_key)


def get_cache_version(prefix, tenant_id):
    """Retorna a versão atual do cache para um tenant/prefixo."""
    version_key = f'{prefix}:t{tenant_id}:version'
    try:
        return cache.get(version_key, 0)
    except Exception:
        return 0


def _hash_query(query_string):
    """Hash da query string para evitar injection e limitar o tamanho da chave."""
    return hashlib.sha256(query_string.encode()).hexdigest()[:16]


def cached_response(prefix, request, timeout=300, extra=''):
    """Tenta obter uma response em cache. Retorna (hit, data).

    Args:
        prefix: Prefixo do cache (ex: 'agenciados_list')
        request: Django request
        timeout: TTL em segundos
        extra: String extra para incluir na chave (ex: pk de um objecto)

    Retorna (True, cached_data) em cache hit, ou (False, cache_key) em miss.
    Retorna (False, None) quando o cache não deve ser usado (ex: superuser).
    """
    tenant_id = get_tenant_id(request)
    if tenant_id is None:
        # Superusers e users sem profile — nunca cachear
        return False, None

    try:
        version = get_cache_version(prefix, tenant_id)
        raw = request.META.get('QUERY_STRING', '')
        if extra:
            raw = f'{extra}:{raw}'
        query_hash = _hash_query(raw)
        key = f'{prefix}:t{tenant_id}:v{version}:{query_hash}'
        data = cache.get(key)
        if data is not None:
            return True, data
        return False, key
    except Exception:
        logger.debug('Cache lookup failed for %s', prefix)
        return False, None


def set_cached_response(key, data, timeout=300):
    """Guarda dados em cache com a chave gerada por cached_response."""
    if key is None:
        return
    try:
        cache.set(key, data, timeout=timeout)
    except Exception:
        logger.debug('Cache set failed for key %s', key)
