# apps/payments/domain.py
from dataclasses import dataclass, field
from decimal import Decimal
from enum import Enum


class ProviderRejected(Exception):
    """The provider definitely did not send the money."""


class ProviderUncertain(Exception):
    """The request may have been accepted. Never retry blindly."""


class PayoutOutcome(str, Enum):
    PENDING = 'pending'
    PAID = "paid"
    FAILED = "failed"
    UNKNOWN = "unknown"


@dataclass(frozen=True)
class PaymentRequest:
    reference: str
    amount: Decimal
    beneficiary_name: str = ""
    phone_number: str | None = None
    account_number: str | None = None
    bank_code: str = ""
    bank_branch: str = ""


@dataclass(frozen=True)
class PaymentResponse:
    status: PayoutOutcome
    message: str = ""
    raw: dict = field(default_factory=dict)