from django.contrib import admin
from django.db.models import Count
from django.urls import reverse
from django.utils.html import format_html

from apps.adminui.badges import (
    CLAIM_STATUS_TONES, DOCREQ_STATUS_TONES, PRIORITY_TONES, SEVERITY_TONES,
    PAYOUT_STATUS_TONES, badge, choice_badge,
)

from .models import Claim, ClaimPolicy, DocumentRequest, SupportingDocument


class ReadOnlyInlineMixin:
    """Inline used purely to *inspect* related records from the claim page."""
    extra = 0
    can_delete = False
    show_change_link = True

    def has_add_permission(self, request, obj=None):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


class ClaimPolicyInline(ReadOnlyInlineMixin, admin.TabularInline):
    model = ClaimPolicy
    fields = ("policy", "vehicle", "created_at")
    readonly_fields = fields
    verbose_name_plural = "Linked policies"


class SupportingDocumentInline(ReadOnlyInlineMixin, admin.TabularInline):
    model = SupportingDocument
    fields = ("document_type", "file", "uploaded_at")
    readonly_fields = fields
    verbose_name_plural = "Supporting documents"


class DocumentRequestInline(ReadOnlyInlineMixin, admin.TabularInline):
    model = DocumentRequest
    fields = ("description", "requested_by", "status_badge", "created_at", "fulfilled_at")
    readonly_fields = fields
    verbose_name_plural = "Document requests"

    @admin.display(description="Status")
    def status_badge(self, obj):
        return choice_badge(obj, "status", DOCREQ_STATUS_TONES)


@admin.register(Claim)
class ClaimAdmin(admin.ModelAdmin):
    list_display = (
        "claim_ref", "claimant", "vehicle", "insurer", "status_badge", "queue",
        "priority_badge", "assigned_officer", "estimated_cost", "claim_date",
    )
    list_display_links = ("claim_ref",)
    list_filter = (
        "status", "queue", "priority", "severity", "insurer",
        ("assigned_officer", admin.RelatedOnlyFieldListFilter),
        "has_injury", "third_party_involved", "multi_policy_flag", "claim_date",
    )
    search_fields = (
        "id", "user__email", "user__profile__first_name", "user__profile__last_name",
        "vehicle__registration_number", "assigned_officer__email", "insurer__name",
    )
    date_hierarchy = "claim_date"
    ordering = ("-id",)
    list_per_page = 25
    list_select_related = ("user", "vehicle", "insurer", "assigned_officer")
    autocomplete_fields = ("user", "vehicle", "insurer", "assigned_officer")
    inlines = (ClaimPolicyInline, SupportingDocumentInline, DocumentRequestInline)
    readonly_fields = ("claim_summary", "payout_summary", "claim_date", "created_at", "updated_at")

    fieldsets = (
        ("Overview", {"fields": ("claim_summary", "payout_summary")}),
        ("Claim", {"fields": (
            "user", "vehicle", "insurer", "status", "queue", "priority", "severity", "assigned_officer",
        )}),
        ("Incident", {"fields": (
            "incident_date", "description", "vehicles_involved", "has_injury",
            "third_party_involved", "severe_structural_damage",
        )}),
        ("Financials", {"fields": ("estimated_cost", "approved_amount")}),
        ("Decision", {"fields": ("decision_source", "decision_reason", "multi_policy_flag")}),
        ("Timestamps", {"classes": ("collapse",), "fields": ("claim_date", "created_at", "updated_at")}),
    )

    def get_queryset(self, request):
        return super().get_queryset(request).annotate(
            _docs=Count("documents", distinct=True),
        )

    @admin.display(description="Claim", ordering="id")
    def claim_ref(self, obj):
        return f"#{obj.pk}"

    @admin.display(description="Claimant", ordering="user__email")
    def claimant(self, obj):
        return obj.user.email

    @admin.display(description="Status", ordering="status")
    def status_badge(self, obj):
        return choice_badge(obj, "status", CLAIM_STATUS_TONES)

    @admin.display(description="Priority", ordering="priority")
    def priority_badge(self, obj):
        return choice_badge(obj, "priority", PRIORITY_TONES)

    @admin.display(description="Summary")
    def claim_summary(self, obj):
        if not obj.pk:
            return "Save the claim to see its summary."
        docs = getattr(obj, "_docs", None)
        if docs is None:
            docs = obj.documents.count()
        return format_html(
            '<dl class="zk-summary">'
            "<div><dt>Status</dt><dd>{}</dd></div>"
            "<div><dt>Severity</dt><dd>{}</dd></div>"
            "<div><dt>Officer</dt><dd>{}</dd></div>"
            "<div><dt>Documents</dt><dd>{}</dd></div>"
            "<div><dt>Estimated cost</dt><dd>{}</dd></div>"
            "<div><dt>Approved amount</dt><dd>{}</dd></div>"
            "</dl>",
            choice_badge(obj, "status", CLAIM_STATUS_TONES),
            choice_badge(obj, "severity", SEVERITY_TONES),
            obj.assigned_officer.email if obj.assigned_officer_id else "Unassigned",
            docs,
            obj.estimated_cost,
            obj.approved_amount if obj.approved_amount is not None else "-",
        )

    @admin.display(description="Payout")
    def payout_summary(self, obj):
        payout = getattr(obj, "payout", None) if obj.pk else None
        if payout is None:
            return "No payout for this claim."
        meta = payout._meta
        url = reverse(f"admin:{meta.app_label}_{meta.model_name}_change", args=[payout.pk])
        return format_html(
            '<a href="{}">Payout #{}</a> &middot; {} &middot; {} {} &middot; {}',
            url, payout.pk, choice_badge(payout, "status", PAYOUT_STATUS_TONES),
            payout.amount, payout.get_method_display(),
            f"{payout.attempts} attempt{'s' if payout.attempts != 1 else ''}",
        )


@admin.register(SupportingDocument)
class SupportingDocumentAdmin(admin.ModelAdmin):
    list_display = ("id", "claim", "document_type", "file", "uploaded_at")
    list_filter = ("document_type", "uploaded_at")
    search_fields = ("claim__id", "document_type", "claim__user__email")
    date_hierarchy = "uploaded_at"
    list_select_related = ("claim",)
    autocomplete_fields = ("claim",)
    readonly_fields = ("uploaded_at",)
    ordering = ("-uploaded_at",)
    list_per_page = 25


@admin.register(DocumentRequest)
class DocumentRequestAdmin(admin.ModelAdmin):
    list_display = ("id", "claim", "requested_by", "status_badge", "created_at", "fulfilled_at")
    list_filter = ("status", "created_at")
    search_fields = ("claim__id", "requested_by__email", "description")
    date_hierarchy = "created_at"
    list_select_related = ("claim", "requested_by")
    autocomplete_fields = ("claim", "requested_by")
    filter_horizontal = ("documents",)
    readonly_fields = ("created_at",)
    ordering = ("-created_at",)
    list_per_page = 25

    @admin.display(description="Status", ordering="status")
    def status_badge(self, obj):
        return choice_badge(obj, "status", DOCREQ_STATUS_TONES)
