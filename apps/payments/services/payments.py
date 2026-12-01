from ..domain import PaymentRequest, PaymentResponse
from ..providers.base import PaymentProvider

class PaymentService:
    def __init__(self, provider: PaymentProvider):
        self.provider = provider

    def new_reference(self, payout_id: int) -> str:
        return self.provider.reference_for(payout_id)

    def process_payment(self, request: PaymentRequest) -> PaymentResponse:
        return self.provider.send(request)

    @property
    def supports_status_check(self) -> bool:
        return self.provider.supports_status_check

    def request_status_check(self, request: PaymentRequest) -> str | None:
        return self.provider.request_status_check(request)