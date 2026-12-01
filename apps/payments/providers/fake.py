import uuid

from django.conf import settings

from apps.payments.domain import (
    PaymentRequest,
    PaymentResponse,
    PayoutOutcome,
    ProviderRejected,
    ProviderUncertain,
)

from .base import PaymentProvider

SETTLE_DELAY_SECONDS = 3


class FakeBankProvider(PaymentProvider):
    """Simulated bank. The account number picks the scenario:

    FAIL...     -> rejected immediately (nothing sent)
    TIMEOUT...  -> uncertain (request may have gone through)
    DECLINE...  -> accepted, then settles as FAILED
    anything else -> accepted, then settles as PAID

    With FAKE_BANK_AUTO_SETTLE = False, nothing settles automatically:
    call POST /api/v1/payouts/fake/result/ yourself.
    """

    supports_status_check = False

    def reference_for(self, payout_id):
        return f"fake-{payout_id}-{uuid.uuid4().hex[:8]}"

    def send(self, request: PaymentRequest) -> PaymentResponse:
        from apps.payments.tasks import fake_settle 

        account = request.account_number
        if not account:
            raise ProviderRejected("Bank payout needs an account number")

        if account.startswith("FAIL"):
            raise ProviderRejected("Simulated rejection")

        if account.startswith("TIMEOUT"):
            raise ProviderUncertain("Simulated timeout")

        if getattr(settings, "FAKE_BANK_AUTO_SETTLE", True):
            success = not account.startswith("DECLINE")
            fake_settle.apply_async(
                (request.reference, success),
                countdown=SETTLE_DELAY_SECONDS,
            )

        return PaymentResponse(
            status=PayoutOutcome.PENDING,
            message="Accepted by fake bank",
        )