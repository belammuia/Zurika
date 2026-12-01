from abc import ABC,abstractmethod
from apps.payments.domain import (
    PaymentRequest, 
    PaymentResponse,
    ProviderRejected,
    ProviderUncertain
)

class PaymentProvider(ABC):
    support_status_check = False
    @abstractmethod
    def send(self, request:PaymentRequest) -> PaymentResponse:
       """Send money.

        Raise ProviderRejected if it was definitely not sent,
        ProviderUncertain if it may have been.
        """
    def request_status_check(self, request: PaymentRequest):
        """Optional return a query string or none"""
        raise NotImplementedError