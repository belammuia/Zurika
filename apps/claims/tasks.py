
from celery import shared_task
from django.db.models import Case, IntegerField, Value, When

from .models import Claim
from .services.routing import assign_claim, NoAvailableOfficerError
import logging

from celery import shared_task
from django.conf import settings
from django.core.mail import send_mail

from .models import Claim

logger = logging.getLogger(__name__)


@shared_task
def assign_pending_claims():
    priority_rank = Case(
        When(priority=Claim.Priority.URGENT, then=Value(0)),
        When(priority=Claim.Priority.HIGH, then=Value(1)),
        When(priority=Claim.Priority.NORMAL, then=Value(2)),
        default=Value(3),
        output_field=IntegerField(),
    )

    pending = (
        Claim.objects.filter(
            assigned_officer__isnull=True,
            status=Claim.Status.SUBMITTED,
            queue__in=[
                Claim.Queue.OFFICER,
                Claim.Queue.SENIOR,
            ],
            insurer__isnull=False,
            insurer__is_active=True,
        )
        .select_related("insurer")
        .annotate(rank=priority_rank)
        .order_by("rank", "claim_date", "id")
    )

    exhausted_queues = set()
    assigned = 0

    for claim in pending:
        queue_key = (claim.insurer_id, claim.queue)

        if queue_key in exhausted_queues:
            continue

        try:
            assign_claim(claim)
            assigned += 1

        except NoAvailableOfficerError:
            exhausted_queues.add(queue_key)

        except ValueError:
            continue

    return f"Assigned {assigned} pending claims."

@shared_task(
    autoretry_for=(Exception,),
    retry_backoff=True,
    retry_kwargs={"max_retries": 3},
)
def send_claim_rejection_email(claim_id):
    try:
        claim = Claim.objects.select_related("user").get(pk=claim_id)
    except Claim.DoesNotExist:
        logger.error("Claim %s does not exist", claim_id)
        return

    if claim.status != Claim.Status.REJECTED:
        return

    recipient = claim.user.email

    if not recipient:
        logger.warning("No email address for claim %s", claim_id)
        return

    send_mail(
        subject="Update on your insurance claim",
        message=(
            f"Dear {claim.user},\n\n"
            f"Your insurance claim (Reference: {claim.pk}) "
            "has been rejected.\n\n"
            f"Reason for rejection:\n{claim.decision_reason}\n\n"
            "If you need clarification, please contact your insurer.\n\n"
            "Regards,\nZurika Claims Team"
        ),
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[recipient],
        fail_silently=False,
    )