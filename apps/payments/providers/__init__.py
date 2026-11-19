from ..models import Payout
from .base import ProviderRejected
from .bank import get_bank_payout_provider
from .fake import FakeProvider
from .mpesa import MpesaProvider, SANDBOX_URL, PRODUCTION_URL


def get_provider(method):
    if method == Payout.Payment_Method.MPESA:
        return MpesaProvider()

    if method == Payout.Payment_Method.BANK:
        return get_bank_payout_provider()

    raise ProviderRejected(
        f"Unsupported payment method: {method}"
    )
