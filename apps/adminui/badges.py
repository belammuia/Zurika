"""Small helpers that render coloured status pills in ModelAdmin list views."""
from django.utils.html import format_html

# Tone names map to CSS classes in zurika-admin.css (.zb-<tone>).
CLAIM_STATUS_TONES = {
    "submitted": "info",
    "under_review": "warning",
    "flagged": "danger",
    "approved": "success",
    "rejected": "danger",
    "awaiting_information": "neutral",
}
PRIORITY_TONES = {"low": "neutral", "normal": "info", "high": "warning", "urgent": "danger"}
SEVERITY_TONES = {"minor": "neutral", "medium": "info", "high": "warning", "critical": "danger"}
POLICY_STATUS_TONES = {"active": "success", "expired": "neutral", "cancelled": "danger"}
PAYOUT_STATUS_TONES = {
    "pending": "info",
    "processing": "warning",
    "paid": "success",
    "unknown": "danger",
    "failed": "danger",
}
DOCREQ_STATUS_TONES = {"pending": "warning", "fulfilled": "success", "cancelled": "neutral"}
ATTEMPT_STATUS_TONES = {"processing": "warning", "success": "success", "failed": "danger", "unknown": "danger"}
AVAILABILITY_TONES = {"available": "success", "busy": "warning"}
ROLE_TONES = {"client": "neutral", "claims_officer": "info", "senior_officer": "info", "admin": "accent"}


def badge(label, tone="neutral"):
    if not label:
        return "-"
    return format_html('<span class="zb zb-{}">{}</span>', tone, label)


def choice_badge(obj, field, tones):
    """Badge for a field with choices, using the human readable label."""
    value = getattr(obj, field)
    if not value:
        return "-"
    label = getattr(obj, f"get_{field}_display")()
    return badge(label, tones.get(value, "neutral"))


def mask(value, keep=4):
    """Mask all but the last ``keep`` characters of a sensitive string."""
    value = (value or "").strip()
    if not value:
        return "-"
    if len(value) <= keep:
        return "•" * len(value)
    return "•" * (len(value) - keep) + value[-keep:]
