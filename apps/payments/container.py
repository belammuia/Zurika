from functools import lru_cache

from .models import Payout
from .providers.fake import FakeBankProvider
from .providers.mpesa import MpesaProvider
from .services.payments import PaymentService
from .domain import ProviderRejected


@lru_cache(maxsize=1)
def _services() -> dict:
    return {
        Payout.Payment_Method.MPESA: PaymentService(MpesaProvider()),
        Payout.Payment_Method.BANK: PaymentService(FakeBankProvider()),
    }


def get_payment_service(method) -> PaymentService:
    try:
        return _services()[method]
    
    except KeyError:
        raise ProviderRejected(f"No provider configured for {method}")
    
def status_check_methods():
    return [m for m, s in _services().items() if s.supports_status_check]