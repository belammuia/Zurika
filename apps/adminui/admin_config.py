from django.contrib.admin.apps import AdminConfig


class ZurikaAdminConfig(AdminConfig):
    """Replaces ``django.contrib.admin`` so ``admin.site`` is a ZurikaAdminSite.

    Kept out of ``apps.py`` so Django's automatic AppConfig discovery for the
    ``apps.adminui`` entry does not see two default configs.
    """

    default_site = "apps.adminui.sites.ZurikaAdminSite"
