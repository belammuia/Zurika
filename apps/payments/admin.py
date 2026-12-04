from django.contrib import admin

from apps.adminui.badges import ATTEMPT_STATUS_TONES, PAYOUT_STATUS_TONES, choice_badge

from .models import Payout, PayoutAttempt


class PayoutAttemptInline(admin.TabularInline):
    """Read-only history of provider attempts for a payout."""
    model = PayoutAttempt
    extra = 0
    can_delete = False
    fields = ("attempt_number", "provider_ref", "status_badge", "failure_reason", "created_at")
    readonly_fields = fields
    verbose_name_plural = "Provider attempts"

    def has_add_permission(self, request, obj=None):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False

    @admin.display(description="Status")
    def status_badge(self, obj):
        return choice_badge(obj, "status", ATTEMPT_STATUS_TONES)


@admin.register(Payout)
class PayoutAdmin(admin.ModelAdmin):
    list_display = (
        "id", "claim", "method", "status_badge", "amount", "provider_ref", "attempts", "updated_at",
    )
    list_display_links = ("id",)
    list_filter = ("status", "method", "created_at")
    search_fields = ("provider_ref", "claim__id", "claim__user__email")
    date_hierarchy = "created_at"
    ordering = ("-created_at",)
    list_per_page = 25
    list_select_related = ("claim",)
    inlines = (PayoutAttemptInline,)
    readonly_fields = ("provider_ref", "attempts", "failure_reason", "created_at", "updated_at")
    fieldsets = (
        ("Payout", {"fields": ("claim", "amount", "method", "status")}),
        ("Destination", {"fields": ("destination", "payment_destination")}),
        ("Provider", {"fields": ("provider_ref", "attempts", "failure_reason")}),
        ("Status reconciliation", {"fields": (
            "status_query_ref", "status_query_attempts", "last_status_query_at",
        )}),
        ("Timestamps", {"classes": ("collapse",), "fields": ("created_at", "updated_at")}),
    )

    @admin.display(description="Status", ordering="status")
    def status_badge(self, obj):
        return choice_badge(obj, "status", PAYOUT_STATUS_TONES)
