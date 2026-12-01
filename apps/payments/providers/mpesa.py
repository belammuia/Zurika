# apps/payments/providers/mpesa.py
import uuid

import requests
from django.conf import settings

from apps.payments.domain import (
    PaymentRequest,
    PaymentResponse,
    PayoutOutcome,
    ProviderRejected,
    ProviderUncertain,
)

from .base import PaymentProvider


SANDBOX_URL = "https://sandbox.safaricom.co.ke"
PRODUCTION_URL = "https://api.safaricom.co.ke"


def normalize_phone(phone: str) -> str:
    p = phone.strip().replace(" ", "").lstrip("+")
    if p.startswith("0"):
        return "254" + p[1:]
    if len(p) == 9 and p[0] in "71":
        return "254" + p
    return p


class MpesaProvider(PaymentProvider):
    supports_status_check = True

    @property
    def base(self):
        if getattr(settings, "MPESA_ENV", "sandbox") == "production":
            return PRODUCTION_URL
        return SANDBOX_URL

    def reference_for(self, payout_id):
        return f"claims-{payout_id}-{uuid.uuid4().hex[:12]}"

    def _callback_url(self, name):
        root = settings.MPESA_CALLBACK_BASE_URL.rstrip("/")
        return f"{root}/api/v1/payouts/mpesa/{name}/{settings.MPESA_CALLBACK_SECRET}/"

    def _get_access_token(self):
        try:
            r = requests.get(
                f"{self.base}/oauth/v1/generate",
                params={"grant_type": "client_credentials"},
                auth=(settings.MPESA_CONSUMER_KEY, settings.MPESA_CONSUMER_SECRET),
                timeout=20,
            )
            r.raise_for_status()
            return r.json()["access_token"]
        except (requests.RequestException, KeyError, ValueError) as exc:
            raise ProviderRejected("Could not authenticate with M-Pesa") from exc

    def send(self, request: PaymentRequest) -> PaymentResponse:
        if not request.phone_number:
            raise ProviderRejected("M-Pesa payout needs a phone number")

        token = self._get_access_token()

        payload = {
            "OriginatorConversationID": request.reference,
            "InitiatorName": settings.MPESA_INITIATOR_NAME,
            "SecurityCredential": settings.MPESA_SECURITY_CREDENTIAL,
            "CommandID": "BusinessPayment",
            "Amount": int(request.amount),
            "PartyA": settings.MPESA_SHORTCODE,
            "PartyB": normalize_phone(request.phone_number),
            "Remarks": f"Payout {request.reference}",
            "QueueTimeOutURL": self._callback_url("timeout"),
            "ResultURL": self._callback_url("result"),
            "Occasion": request.reference,
        }

        try:
            r = requests.post(
                f"{self.base}/mpesa/b2c/v3/paymentrequest",
                json=payload,
                headers={"Authorization": f"Bearer {token}"},
                timeout=50,
            )
        except requests.RequestException as exc:
            raise ProviderUncertain("M-Pesa request outcome unknown") from exc

        if 400 <= r.status_code < 500:
            raise ProviderRejected(r.text[:200])
        if r.status_code >= 500:
            raise ProviderUncertain(f"M-Pesa server error {r.status_code}")

        try:
            data = r.json()
        except ValueError as exc:
            raise ProviderUncertain("M-Pesa returned an unreadable response") from exc

        if str(data.get("ResponseCode")) != "0":
            raise ProviderRejected(
                data.get("ResponseDescription", "Rejected by M-Pesa")
            )
        
        return PaymentResponse(
            status=PayoutOutcome.PENDING,
            message=data.get("ResponseDescription", ""),
            raw=data,
        )

    def request_status_check(self, request: PaymentRequest) -> str | None:
        """Submit an async status query. The answer arrives on status-result."""
        payload = {
            "Initiator": settings.MPESA_INITIATOR_NAME,
            "SecurityCredential": settings.MPESA_SECURITY_CREDENTIAL,
            "CommandID": "TransactionStatusQuery",
            "OriginalConversationID": request.reference,
            "PartyA": settings.MPESA_SHORTCODE,
            "IdentifierType": "4",
            "ResultURL": self._callback_url("status-result"),
            "QueueTimeOutURL": self._callback_url("status-timeout"),
            "Remarks": f"Reconcile {request.reference}",
            "Occasion": request.reference,
        }

        try:
            r = requests.post(
                f"{self.base}/mpesa/transactionstatus/v1/query",
                json=payload,
                headers={"Authorization": f"Bearer {self._get_access_token()}"},
                timeout=20,
            )
            r.raise_for_status()
            data = r.json()
        except (requests.RequestException, ValueError) as exc:
            raise ProviderRejected("Could not submit transaction status query") from exc

        if str(data.get("ResponseCode")) != "0":
            raise ProviderRejected(
                data.get("ResponseDescription", "Safaricom rejected the status query")
            )

        return data.get("OriginatorConversationID")