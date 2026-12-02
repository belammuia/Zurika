from django.db import transaction
from ..models import Claim, Payout,PayoutAttempt
from decimal import Decimal
from ..domain import PaymentRequest
from ..models import PaymentDestination

@transaction.atomic
def create_payout(claim):
    from ..tasks import send_payout

    if not claim.insurer_id:
        raise ValueError("Claim has no insurer assigned.")

    if not claim.insurer.is_active:
        raise ValueError("Insurer is inactive.")

    if claim.status != Claim.Status.APPROVED:
        raise ValueError("Claim must be approved before payout.")

    if not claim.approved_amount or claim.approved_amount <= 0:
        raise ValueError("Approved amount must be greater than zero.")

    method = choose_method(claim.approved_amount)

    destination = PaymentDestination.objects.filter(
        claimant=claim.user,
        method=method,
        is_default=True,
        verification_status=PaymentDestination.VerificationStatus.VERIFIED,
    ).first()

    if not destination:
        if method == Payout.Payment_Method.MPESA:
            phone_number = claim.user.profile.phone_number

            if not phone_number:
                raise ValueError("No M-Pesa phone number found for claimant.")

            destination = PaymentDestination.objects.create(
                claimant=claim.user,
                method=method,
                beneficiary_name=f"{claim.user.profile.first_name} {claim.user.profile.last_name}".strip(),
                mpesa_phone_number=phone_number,
                is_default=True,
                verification_status=PaymentDestination.VerificationStatus.VERIFIED,
            )
        elif method == Payout.Payment_Method.BANK:
            from django.conf import settings

            if not getattr(settings, "FAKE_BANK_AUTO_DESTINATION", False):
                raise ValueError("No verified default bank destination found.")

            destination = PaymentDestination.objects.create(
                claimant=claim.user,
                method=method,
                beneficiary_name=(
                    f"{claim.user.profile.first_name} "
                    f"{claim.user.profile.last_name}"
                ).strip(),
                bank_name="FAKE BANK",
                account_number=f"FAKE-{claim.user_id}-{claim.pk}",
                is_default=True,
                verification_status=PaymentDestination.VerificationStatus.VERIFIED,
            )

    payout, created = Payout.objects.get_or_create(
        claim=claim,
        defaults={
            "amount": claim.approved_amount,
            "method": method,
            "destination": (
                destination.mpesa_phone_number
                if method == Payout.Payment_Method.MPESA
                else destination.account_number
            ),
        },
    )

    if created:
        transaction.on_commit(lambda: send_payout.delay(payout.pk))

    return payout

@transaction.atomic
def settle_payout(provider_ref, success, reason=""):
    """Called by the provider callback, or by the fake provider."""

    payout = (
        Payout.objects
        .select_for_update()
        .get(provider_ref=provider_ref)
    )

    attempt = (
        PayoutAttempt.objects
        .select_for_update()
        .filter(
            payout=payout,
            provider_ref=provider_ref,
        )
        .first()
    )

    if payout.status in (Payout.Status.PAID, Payout.Status.FAILED):
        return payout

    payout.status = (
        Payout.Status.PAID if success else Payout.Status.FAILED
    )
    payout.failure_reason = "" if success else str(reason)[:255]

    payout.save(
        update_fields=["status", "failure_reason", "updated_at"]
    )

    if attempt:
        attempt.status = (
            PayoutAttempt.Status.SUCCESS
            if success
            else PayoutAttempt.Status.FAILED
        )
        attempt.failure_reason = "" if success else str(reason)[:255]
        attempt.save(
            update_fields=["status", "failure_reason", "updated_at"]
        )

    if success:
        from ..tasks import send_payout_success_email

        transaction.on_commit(
            lambda: send_payout_success_email.delay(payout.pk)
        )

    return payout


@transaction.atomic
def retry_failed_payout(payout_id):
    payout = (
        Payout.objects
        .select_for_update(of=("self",))
        .select_related("claim__insurer")
        .get(pk=payout_id)
        )

    if payout.status != Payout.Status.FAILED:
        raise ValueError("ONly claims that have failed can be retried")
    
    if payout.claim.status != Claim.Status.APPROVED:
        raise ValueError("The claim is no longer approved.")

    if not payout.claim.insurer_id or not payout.claim.insurer.is_active:
        raise ValueError("The insurer is missing or inactive.")

    prev_attempt = (
        payout
        .payment_attempts
        .order_by("-attempt_number")
        .first()
        )
    if not prev_attempt:
        raise ValueError("No previous attempts exist")

    if prev_attempt.status != PayoutAttempt.Status.FAILED:
        raise ValueError("The previous attempt is not confirmed as failed.")

    payout.status = Payout.Status.PENDING
    payout.failure_reason = ""

    payout.save(
        update_fields=["status", "failure_reason", "updated_at"]
    )

    from ..tasks import send_payout

    transaction.on_commit(
        lambda: send_payout.delay(payout.pk)
    )

    return payout

MPESA_LIMIT = Decimal("250000")


def choose_method(amount):
    if amount <= MPESA_LIMIT:
        return Payout.Payment_Method.MPESA
    return Payout.Payment_Method.BANK


def build_request(payout) -> PaymentRequest:
    if payout.method == Payout.Payment_Method.MPESA:
        return PaymentRequest(
            reference=payout.provider_ref,
            amount=payout.amount,
            phone_number=payout.destination,
        )
    return PaymentRequest(
        reference=payout.provider_ref,
        amount=payout.amount,
        account_number=payout.destination,
    )


def _transition(payout_id, allowed_from, status, attempt_status, reason):
    with transaction.atomic():
        payout = Payout.objects.select_for_update().get(pk=payout_id)
        if payout.status not in allowed_from:
            return payout 
        payout.status = status
        payout.failure_reason = str(reason)[:255]
        payout.save(update_fields=["status", "failure_reason", "updated_at"])
        PayoutAttempt.objects.filter(
            payout=payout, provider_ref=payout.provider_ref
        ).update(status=attempt_status, failure_reason=str(reason)[:255])
        return payout


def mark_failed(payout_id, reason):
    return _transition(
        payout_id,
        (Payout.Status.PENDING, Payout.Status.PROCESSING),
        Payout.Status.FAILED,
        PayoutAttempt.Status.FAILED,
        reason,
    )


def mark_unknown(payout_id, reason):
    return _transition(
        payout_id,
        (Payout.Status.PROCESSING,),
        Payout.Status.UNKNOWN,
        PayoutAttempt.Status.UNKNOWN,
        reason,
    )