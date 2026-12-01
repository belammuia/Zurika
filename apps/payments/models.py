
from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.db.models import Q

from apps.claims.models import Claim


class PaymentMethod(models.TextChoices):
    MPESA = "mpesa", "M-Pesa"
    BANK = "bank", "Bank"

class PaymentDestination(models.Model):

    class VerificationStatus(models.TextChoices):
        PENDING = "pending", "Pending"
        VERIFIED = "verified", "Verified"
        REJECTED = "rejected", "Rejected"

    claimant = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="payment_destinations",
        limit_choices_to={"role": "client"},
    )

    method = models.CharField(
        max_length=10,
        choices=PaymentMethod.choices,
    )

    beneficiary_name = models.CharField(max_length=150)

    mpesa_phone_number = models.CharField(
        max_length=15,
        blank=True,
    )

    bank_name = models.CharField(
        max_length=100,
        blank=True,
    )
    bank_code = models.CharField(
        max_length=20,
        blank=True,
    )
    branch_code = models.CharField(
        max_length=20,
        blank=True,
    )
    account_number = models.CharField(
        max_length=50,
        blank=True,
    )

    verification_status = models.CharField(
        max_length=10,
        choices=VerificationStatus.choices,
        default=VerificationStatus.PENDING,
    )

    is_default = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["claimant", "method"],
                condition=Q(is_default=True),
                name="unique_default_payment_destination",
            ),
        ]

    def clean(self):
        super().clean()

        errors = {}

        if self.method == PaymentMethod.MPESA:
            if not self.mpesa_phone_number:
                errors["mpesa_phone_number"] = (
                    "An M-Pesa phone number is required."
                )

            bank_fields = [
                "bank_name",
                "bank_code",
                "branch_code",
                "account_number",
            ]

            for field in bank_fields:
                if getattr(self, field):
                    errors[field] = (
                        "Bank details cannot be provided "
                        "for an M-Pesa destination."
                    )

        elif self.method == PaymentMethod.BANK:
            if not self.bank_name:
                errors["bank_name"] = "A bank name is required."

            if not self.account_number:
                errors["account_number"] = (
                    "A bank account number is required."
                )

            if self.mpesa_phone_number:
                errors["mpesa_phone_number"] = (
                    "An M-Pesa number cannot be provided "
                    "for a bank destination."
                )

        if errors:
            raise ValidationError(errors)

    def __str__(self):
        return (
            f"{self.claimant} - "
            f"{self.get_method_display()}"
        )

class Payout(models.Model):

    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        PROCESSING = "processing", "Processing"
        PAID = "paid", "Paid"
        UNKNOWN = "unknown", "Unknown - Reconciliation Required"
        FAILED = "failed", "Failed"

    Payment_Method = PaymentMethod

    claim = models.OneToOneField(
        Claim,
        on_delete=models.PROTECT,
        related_name="payout",
    )

    amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
    )

    method = models.CharField(
        max_length=10,
        choices=PaymentMethod.choices,
        default=PaymentMethod.MPESA,
    )
    destination = models.CharField(max_length=100)

    status = models.CharField(
        max_length=12,
        choices=Status.choices,
        default=Status.PENDING,
        db_index=True,
    )

    provider_ref = models.CharField(
        max_length=100,
        blank=True,
        db_index=True,
    )

    failure_reason = models.CharField(
        max_length=255,
        blank=True,
    )

    attempts = models.PositiveSmallIntegerField(default=0)

    status_query_ref = models.CharField(
        max_length=100,
        blank=True,
        db_index=True,
    )

    status_query_attempts = models.PositiveSmallIntegerField(default=0)

    last_status_query_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    payment_destination = models.ForeignKey(
        PaymentDestination,
        on_delete=models.PROTECT,
        related_name="payouts",
        null=True,
        blank=True
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Payout {self.pk} - {self.get_status_display()}"


class PayoutAttempt(models.Model):

    class Status(models.TextChoices):
        PROCESSING = "processing", "Processing"
        SUCCESS = "success", "Successful"
        FAILED = "failed", "Failed"
        UNKNOWN = "unknown", "Unknown"

    payout = models.ForeignKey(
        Payout,
        on_delete=models.PROTECT,
        related_name="payment_attempts",
    )

    attempt_number = models.PositiveSmallIntegerField()

    provider_ref = models.CharField(
        max_length=100,
        unique=True,
    )

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PROCESSING,
    )

    failure_reason = models.CharField(
        max_length=255,
        blank=True,
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["attempt_number"]

        constraints = [
            models.UniqueConstraint(
                fields=["payout", "attempt_number"],
                name="unique_payout_attempt_number",
            ),
        ]

    def __str__(self):
        return f"Payout {self.payout_id} - Attempt {self.attempt_number}"


