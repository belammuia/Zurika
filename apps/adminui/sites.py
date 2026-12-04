from django.contrib import admin

from .dashboard import build_dashboard
from .navigation import build_nav


class ZurikaAdminSite(admin.AdminSite):
    site_header = "Zurika"
    site_title = "Zurika Admin"
    index_title = "Dashboard"

    def each_context(self, request):
        context = super().each_context(request)
        context["zk_chrome"] = False
        if context.get("has_permission"):
            context["nav_sections"] = build_nav(context["available_apps"], request)
            context["zk_chrome"] = True
        return context

    def index(self, request, extra_context=None):
        extra_context = {
            "title": "Dashboard",
            "dashboard": build_dashboard(request.user),
            **(extra_context or {}),
        }
        return super().index(request, extra_context)
