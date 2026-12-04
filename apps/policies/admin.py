from django.contrib import admin
from django.db.models import Count

from apps.adminui.badges import POLICY_STATUS_TONES, choice_badge

from .models import Policy, Vehicle, VehicleImage


@admin.register(Vehicle)
class VehicleAdmin(admin.ModelAdmin):
    list_display = ("registration_number", "name", "owner", "policy_count", "claim_count", "created_at")
    list_display_links = ("registration_number",)
    list_filter = ("created_at",)
    search_fields = ("owner__email", "name", "registration_number")
    date_hierarchy = "created_at"
    ordering = ("-created_at",)
    list_per_page = 25
    list_select_related = ("owner",)
    autocomplete_fields = ("owner",)
    readonly_fields = ("created_at", "updated_at")

    def get_queryset(self, request):
        return super().get_queryset(request).annotate(
            _policies=Count("policies", distinct=True),
            _claims=Count("claims", distinct=True),
        )

    @admin.display(description="Policies", ordering="_policies")
    def policy_count(self, obj):
        return obj._policies

    @admin.display(description="Claims", ordering="_claims")
    def claim_count(self, obj):
        return obj._claims


@admin.register(VehicleImage)
class VehicleImageAdmin(admin.ModelAdmin):
    list_display = ("id", "vehicle", "created_at")
    search_fields = ("vehicle__registration_number",)
    list_select_related = ("vehicle",)
    autocomplete_fields = ("vehicle",)
    readonly_fields = ("created_at", "updated_at")


@admin.register(Policy)
class PolicyAdmin(admin.ModelAdmin):
    list_display = (
        "policy_number", "user", "vehicle", "insurer", "policy_type",
        "status_badge", "start_date", "end_date", "coverage_limit",
    )
    list_display_links = ("policy_number",)
    list_filter = ("status", "policy_type", "insurer", "end_date")
    search_fields = (
        "user__email", "vehicle__registration_number", "policy_number", "insurer__name",
    )
    date_hierarchy = "start_date"
    ordering = ("-start_date", "-id")
    list_per_page = 25
    list_select_related = ("user", "vehicle", "insurer")
    autocomplete_fields = ("user", "vehicle", "insurer")
    readonly_fields = ("created_at", "updated_at")
    fieldsets = (
        ("Policy", {"fields": ("policy_number", "policy_type", "status", "insurer")}),
        ("Holder & vehicle", {"fields": ("user", "vehicle")}),
        ("Coverage", {"fields": ("coverage_limit", "start_date", "end_date")}),
        ("Timestamps", {"classes": ("collapse",), "fields": ("created_at", "updated_at")}),
    )

    @admin.display(description="Status", ordering="status")
    def status_badge(self, obj):
        return choice_badge(obj, "status", POLICY_STATUS_TONES)
