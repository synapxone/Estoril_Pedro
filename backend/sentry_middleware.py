import sentry_sdk


class SentryTenantMiddleware:
    """
    Adds tenant_id, tenant_name, and user_id as Sentry tags
    so errors can be filtered per agency.
    Must be placed AFTER AuthenticationMiddleware.
    """

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if request.user and request.user.is_authenticated:
            sentry_sdk.set_user({"id": request.user.id})
            profile = getattr(request.user, "userprofile", None)
            if profile and profile.tenant:
                sentry_sdk.set_tag("tenant_id", profile.tenant.id)
                sentry_sdk.set_tag("tenant_name", str(profile.tenant))
        return self.get_response(request)
