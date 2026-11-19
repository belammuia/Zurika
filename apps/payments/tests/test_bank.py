from unittest.mock import patch

from django.test import TestCase, override_settings

from apps.payments.models import BankBeneficiary, Payout
from apps.payments.providers.bank.base import BankTransferResponse, TransferStatus
from apps.payments.providers.bank.fake import FakeBankProvider
from apps.payments.tasks import send_payout

from .helpers import make_payout


def bank_payout():
    payout = make_payout(amount="300000.00")   # above the M-Pesa limit -> bank
    payout.bank_beneficiary = BankBeneficiary.objects.create(
        beneficiary_name="Test Garage",
        account_number="0011223344",
        bank_name="KCB",
        bank_code="01",
    )
    payout.save(update_fields=["bank_beneficiary"])
    return payout


def bank_says(status, message=""):
    return patch.object(
        FakeBankProvider,
        "send_transfer",
        return_value=BankTransferResponse(status=status, message=message),
    )


@override_settings(BANK_PROVIDER="fake")
class BankPayoutTests(TestCase):
    def test_successful_transfer_ends_paid(self):
        payout = bank_payout()
        send_payout(payout.pk)
        payout.refresh_from_db()
        self.assertEqual(payout.method, Payout.Payment_Method.BANK)
        self.assertEqual(payout.status, Payout.Status.PAID)
        self.assertTrue(payout.provider_ref.startswith("bank-"))

    def test_rejected_transfer_marks_failed(self):
        payout = bank_payout()
        with bank_says(TransferStatus.FAILED, "insufficient funds"):
            send_payout(payout.pk)
        payout.refresh_from_db()
        self.assertEqual(payout.status, Payout.Status.FAILED)
        self.assertEqual(payout.failure_reason, "insufficient funds")

    def test_pending_transfer_stays_processing(self):
        payout = bank_payout()
        with bank_says(TransferStatus.PENDING):
            send_payout(payout.pk)
        payout.refresh_from_db()
        self.assertEqual(payout.status, Payout.Status.PROCESSING)

    def test_unknown_transfer_is_marked_unknown(self):
        payout = bank_payout()
        with bank_says(TransferStatus.UNKNOWN, "timeout"):
            send_payout(payout.pk)
        payout.refresh_from_db()
        self.assertEqual(payout.status, Payout.Status.UNKNOWN)

    def test_missing_beneficiary_fails_cleanly(self):
        payout = make_payout(amount="300000.00")
        send_payout(payout.pk)
        payout.refresh_from_db()
        self.assertEqual(payout.status, Payout.Status.FAILED)
        self.assertIn("beneficiary", payout.failure_reason.lower())


@override_settings(BANK_PROVIDER="")
class BankNotConfiguredTests(TestCase):
    def test_unconfigured_bank_fails_cleanly(self):
        payout = bank_payout()
        send_payout(payout.pk)
        payout.refresh_from_db()
        self.assertEqual(payout.status, Payout.Status.FAILED)
        self.assertIn("not configured", payout.failure_reason)
