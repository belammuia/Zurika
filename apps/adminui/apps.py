from django.apps import AppConfig


class AdminUIConfig(AppConfig):
    """Holds the admin templates and static assets (CSS/JS)."""

    name = "apps.adminui"
    label = "adminui"
    verbose_name = "Admin interface"
