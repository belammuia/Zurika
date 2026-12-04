import logging
from datetime import timedelta

from celery import shared_task
from django.conf import settings
from django.core.mail import send_mail
from django.db import transaction
from django.db.models import Q
from django.utils import timezone

from .container import get_payment_service, status_check_methods
from .domain import PayoutOutcome, ProviderRejected, ProviderUncertain
from .models import Payout, PayoutAttempt
from .services.payouts import (
    build_request,
    choose_method,
    mark_failed,
    mark_unknown,
    settle_payout,
)

logger = logging.getLogger(__name__)

STATUS_QUERY_INTERVAL = timedelta(minutes=15)
STATUS_QUERY_MAX_ATTEMPTS = 5
STATUS_QUERY_AGE = timedelta(minutes=10)


@shared_task
def send_payout(payout_id):
    with transaction.atomic():
        payout = (
            Payout.objects
            .select_for_update(of=("self",))
            .select_related("claim__insurer")
            .get(pk=payout_id)
        )

        if payout.status != Payout.Status.PENDING:
            return

        if not payout.claim.insurer_id:
            mark_failed(payout.pk, "Claim has no assigned insurer.")
            return

        if not payout.claim.insurer.is_active:
            mark_failed(payout.pk, "Insurer is inactive.")
            return
        
        try:
            service = get_payment_service(payout.method)
        except ProviderRejected as exc:
            payout.save(update_fields=["method", "updated_at"])
            mark_failed(payout.pk, exc)
            return

        payout.status = Payout.Status.PROCESSING
        payout.attempts += 1
        payout.provider_ref = service.new_reference(payout.pk)

        PayoutAttempt.objects.create(
            payout=payout,
            attempt_number=payout.attempts,
            provider_ref=payout.provider_ref,
            status=PayoutAttempt.Status.PROCESSING,
        )

        payout.save(
            update_fields=[
                "method", "status", "attempts", "provider_ref", "updated_at",
            ]
        )

    try:
        response = service.process_payment(build_request(payout))
    except ProviderRejected as exc:
        mark_failed(payout.pk, exc)
        return
    except ProviderUncertain as exc:
        logger.exception("Uncertain payout outcome for payout %s", payout.pk)
        mark_unknown(payout.pk, exc)
        return

    if response.status == PayoutOutcome.PAID:
        settle_payout(payout.provider_ref, success=True)
    elif response.status == PayoutOutcome.FAILED:
        mark_failed(payout.pk, response.message)
    elif response.status == PayoutOutcome.UNKNOWN:
        mark_unknown(payout.pk, response.message)

@shared_task
def fake_settle(provider_ref, success):
    settle_payout(
        provider_ref,
        success=success,
        reason="" if success else "Simulated bank decline",
    )


@shared_task
def reconcile_uncertain_payouts():
    now = timezone.now()
    cutoff = now - STATUS_QUERY_AGE
    retry_before = now - STATUS_QUERY_INTERVAL
    methods = status_check_methods()

    eligible = Payout.objects.filter(
        method__in=methods,
        status__in=[Payout.Status.PROCESSING, Payout.Status.UNKNOWN],
        updated_at__lt=cutoff,
        status_query_attempts__lt=STATUS_QUERY_MAX_ATTEMPTS,
        claim__insurer__is_active=True,
    ).exclude(
        claim__insurer__isnull=True,
    ).filter(
        Q(last_status_query_at__isnull=True)
        | Q(last_status_query_at__lt=retry_before)
    )

    for payout_id in eligible.values_list("pk", flat=True).iterator():
        # Claim this attempt before making the external request.
        with transaction.atomic():
            payout = (
                Payout.objects.select_for_update()
                .filter(pk=payout_id)
                .first()
            )

            if payout is None:
                continue
            if payout.status not in (
                Payout.Status.PROCESSING, Payout.Status.UNKNOWN
            ):
                continue
            if payout.method not in methods:
                continue
            if payout.status_query_attempts >= STATUS_QUERY_MAX_ATTEMPTS:
                continue
            if payout.updated_at >= cutoff:
                continue
            if (
                payout.last_status_query_at
                and payout.last_status_query_at >= retry_before
            ):
                continue
            if not payout.provider_ref:
                logger.error(
                    "Payout %s has no provider reference; "
                    "manual reconciliation required.",
                    payout.pk,
                )
                continue

            payout.status_query_attempts += 1
            payout.last_status_query_at = now
            payout.save(
                update_fields=[
                    "status_query_attempts", "last_status_query_at", "updated_at",
                ]
            )

        try:
            service = get_payment_service(payout.method)
            query_ref = service.request_status_check(build_request(payout))

            if not query_ref:
                logger.error(
                    "Status query for payout %s returned no reference.",
                    payout.pk,
                )
                continue

            updated = Payout.objects.filter(
                pk=payout.pk,
                status__in=[Payout.Status.PROCESSING, Payout.Status.UNKNOWN],
            ).update(status_query_ref=query_ref)

            if updated:
                logger.info("Status query submitted for payout %s.", payout.pk)

        except ProviderRejected as exc:
            logger.warning(
                "Status query submission failed for payout %s: %s",
                payout.pk,
                exc,
            )

@shared_task
def recover_stuck_payouts():
    cutoff = timezone.now() - STATUS_QUERY_AGE

    pending_ids = Payout.objects.filter(
        status=Payout.Status.PENDING,
        created_at__lt=cutoff,
        claim__insurer__is_active=True,
    ).exclude(
        claim__insurer__isnull=True,
    ).values_list("pk", flat=True)

    for payout_id in pending_ids.iterator():
        send_payout.delay(payout_id)

    stuck = Payout.objects.filter(
        status=Payout.Status.PROCESSING,
        updated_at__lt=cutoff,
        claim__insurer__is_active=True,
    ).exclude(
        claim__insurer__isnull=True,
    )

    for payout in stuck.iterator():
        logger.warning(
            "Payout %s for insurer %s stuck in processing since %s",
            payout.pk,
            payout.claim.insurer_id,
            payout.updated_at,
        )


@shared_task
def send_payout_success_email(payout_id):
    try:
        payout = Payout.objects.select_related("claim__user").get(pk=payout_id)
    except Payout.DoesNotExist:
        logger.error("Payout %s does not exist", payout_id)
        return

    if payout.status != Payout.Status.PAID:
        return

    recipient = payout.claim.user.email

    if not recipient:
        logger.warning("No email address for payout %s", payout.pk)
        return

    send_mail(
        subject="Your insurance payout has been completed",
        message=(
            f"Your payout of KSh {payout.amount} "
            "has been completed successfully.\n\n"
            f"Payout reference: {payout.provider_ref}\n"
            "Thank you."
        ),
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[recipient],
        fail_silently=False,
    )
