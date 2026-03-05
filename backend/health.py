import time

from django.db import connection
from django.http import JsonResponse
from django.views.decorators.http import require_http_methods


@require_http_methods(["GET", "HEAD"])
def health_check(request):
    """
    Unauthenticated health check for UptimeRobot / load balancers.
    Returns 200 if the database is reachable, 503 otherwise.
    Cache failure is non-critical (returns 200 with degraded component).
    """
    start = time.monotonic()
    components = {}

    # ── Database ──────────────────────────────────────────────────
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
        components["database"] = "healthy"
    except Exception:
        components["database"] = "unhealthy"

    # ── Cache (Redis) ─────────────────────────────────────────────
    try:
        from django_redis import get_redis_connection
        conn = get_redis_connection("default")
        conn.set("_health", "ok", ex=5)
        raw = conn.get("_health")
        if raw in ("ok", b"ok"):
            components["cache"] = "healthy"
        else:
            components["cache"] = "degraded"
    except Exception:
        components["cache"] = "degraded"

    elapsed_ms = round((time.monotonic() - start) * 1000, 1)

    db_ok = components["database"] == "healthy"
    status = "healthy" if db_ok else "degraded"
    http_status = 200 if db_ok else 503

    return JsonResponse(
        {
            "status": status,
            "components": components,
            "response_time_ms": elapsed_ms,
        },
        status=http_status,
    )
