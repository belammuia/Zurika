"""Dashboard data. Every figure comes from a database query; nothing is hardcoded.

Each block is only built when the user has permission to view the underlying
model, so a restricted staff account never sees counts (or claimant e-mails)
for data it cannot open in the admin.
"""
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.db.models import Count, Q, Sum
from django.db.models.functions import TruncDate
from django.urls import reverse
from django.utils import timezone

from apps.claims.models import Claim
from apps.payments.models import Payout
from apps.policies.models import Policy

from .badges import CLAIM_STATUS_TONES

User = get_user_model()
TREND_DAYS = 14
RECENT_LIMIT = 8
ACTIVITY_LIMIT = 10


def can_view(user, model):
    meta = model._meta
    return user.has_perm(f"{meta.app_label}.view_{meta.model_name}") or user.has_perm(
        f"{meta.app_label}.change_{meta.model_name}"
    )


def _admin_url(model, **query):
    meta = model._meta
    url = reverse(f"admin:{meta.app_label}_{meta.model_name}_changelist")
    if query:
        url += "?" + "&".join(f"{k}={v}" for k, v in query.items())
    return url


def _claims_block(user):
    Status = Claim.Status
    counts = Claim.objects.aggregate(
        total=Count("id"),
        submitted=Count("id", filter=Q(status=Status.SUBMITTED)),
        under_review=Count("id", filter=Q(status=Status.UNDER_REVIEW)),
        approved=Count("id", filter=Q(status=Status.APPROVED)),
        rejected=Count("id", filter=Q(status=Status.REJECTED)),
        flagged=Count("id", filter=Q(status=Status.FLAGGED)),
        awaiting=Count("id", filter=Q(status=Status.AWAITING_INFORMATION)),
        unassigned=Count(
            "id",
            filter=Q(assigned_officer__isnull=True, status__in=[Status.SUBMITTED, Status.UNDER_REVIEW]),
        ),
    )

    # Status breakdown (only statuses that have claims, in workflow order).
    total = counts["total"]
    breakdown = []
    for value, label in Status.choices:
        key = {
            Status.SUBMITTED: "submitted", Status.UNDER_REVIEW: "under_review",
            Status.FLAGGED: "flagged", Status.APPROVED: "approved",
            Status.REJECTED: "rejected", Status.AWAITING_INFORMATION: "awaiting",
        }[value]
        n = counts[key]
        breakdown.append({
            "label": label, "count": n, "tone": CLAIM_STATUS_TONES.get(value, "neutral"),
            "pct": round(n * 100 / total, 1) if total else 0,
            "url": _admin_url(Claim, status__exact=value),
        })

    # Claims received per day over the last TREND_DAYS days (zero-filled).
    today = timezone.localdate()
    start = today - timedelta(days=TREND_DAYS - 1)
    per_day = dict(
        Claim.objects.filter(claim_date__date__gte=start)
        .annotate(day=TruncDate("claim_date"))
        .values_list("day")
        .annotate(n=Count("id"))
        .order_by()
    )
    days = [start + timedelta(days=i) for i in range(TREND_DAYS)]
    values = [per_day.get(d, 0) for d in days]
    peak = max(values) if values else 0
    trend = [
        {
            "date": d, "count": v,
            "height": (max(round(v * 100 / peak), 4) if v else 0) if peak else 0,
        }
        for d, v in zip(days, values)
    ]

    recent = list(
        Claim.objects.select_related("user", "vehicle", "assigned_officer").order_by("-claim_date", "-id")[:RECENT_LIMIT]
    )
    for c in recent:
        c.tone = CLAIM_STATUS_TONES.get(c.status, "neutral")
        c.admin_url = reverse("admin:claims_claim_change", args=[c.pk])

    return {
        "counts": counts,
        "breakdown": breakdown,
        "trend": trend,
        "trend_total": sum(values),
        "trend_days": TREND_DAYS,
        "recent": recent,
        "urls": {
            "all": _admin_url(Claim),
            "pending": _admin_url(Claim, status__exact=Status.SUBMITTED),
            "review": _admin_url(Claim, status__exact=Status.UNDER_REVIEW),
            "approved": _admin_url(Claim, status__exact=Status.APPROVED),
            "rejected": _admin_url(Claim, status__exact=Status.REJECTED),
            "flagged": _admin_url(Claim, status__exact=Status.FLAGGED),
            "awaiting": _admin_url(Claim, status__exact=Status.AWAITING_INFORMATION),
        },
    }


def _policies_block(user):
    today = timezone.localdate()
    agg = Policy.objects.aggregate(
        total=Count("id"),
        active=Count("id", filter=Q(status=Policy.Status.ACTIVE)),
        expiring=Count(
            "id",
            filter=Q(
                status=Policy.Status.ACTIVE,
                end_date__gte=today,
                end_date__lte=today + timedelta(days=30),
            ),
        ),
    )
    agg["url"] = _admin_url(Policy)
    agg["active_url"] = _admin_url(Policy, status__exact=Policy.Status.ACTIVE)
    return agg


def _payouts_block(user):
    S = Payout.Status
    agg = Payout.objects.aggregate(
        total=Count("id"),
        paid=Count("id", filter=Q(status=S.PAID)),
        in_flight=Count("id", filter=Q(status__in=[S.PENDING, S.PROCESSING])),
        attention=Count("id", filter=Q(status__in=[S.FAILED, S.UNKNOWN])),
        paid_amount=Sum("amount", filter=Q(status=S.PAID)),
    )
    agg["paid_amount"] = agg["paid_amount"] or 0
    agg["url"] = _admin_url(Payout)
    agg["attention_url"] = _admin_url(Payout, status__exact=S.FAILED)
    return agg


def _people_block(user):
    Role = User.Role
    return User.objects.aggregate(
        clients=Count("id", filter=Q(role=Role.CLIENT)),
        officers=Count(
            "id",
            filter=Q(role__in=[Role.OFFICER, Role.SENIOR_OFFICER], is_active=True),
        ),
    )


def _activity_block(user):
    from auditlog.models import LogEntry

    return list(
        LogEntry.objects.select_related("actor", "content_type").order_by("-timestamp")[:ACTIVITY_LIMIT]
    )


def build_dashboard(user):
    """Return only the blocks ``user`` is allowed to see."""
    data = {}
    if can_view(user, Claim):
        data["claims"] = _claims_block(user)
    if can_view(user, Policy):
        data["policies"] = _policies_block(user)
    if can_view(user, Payout):
        data["payouts"] = _payouts_block(user)
    if can_view(user, User):
        data["people"] = _people_block(user)
        data["people_url"] = _admin_url(User)
    try:
        from auditlog.models import LogEntry

        if can_view(user, LogEntry):
            data["activity"] = _activity_block(user)
    except Exception:  # auditlog not installed/migrated: hide the panel
        pass
    return data
