from django.apps import AppConfig


class TalentsConfig(AppConfig):
    name = 'talents'

    def ready(self):
        import talents.signals  # noqa: F401
