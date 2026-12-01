# apps/payments/api/fake_views.py
import logging

from django.conf import settings
from rest_framework import status
from rest_framework.exceptions import NotFound
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from ...models import Payout
from ...services.payouts import mark_unknown, settle_payout

logger = logging.getLogger(__name__)

OUTCOMES = {"paid", "failed", "unknown"}


class FakeBankResultView(APIView):
    """Simulated bank callback.

    POST {"reference": "<payout.provider_ref>",
          "outcome": "paid" | "failed" | "unknown",
          "reason": "optional"}
    """

    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):
        if not getattr(settings, "FAKE_PAYMENTS_ENABLED", settings.DEBUG):
            raise NotFound()

        reference = request.data.get("reference")
        outcome = str(request.data.get("outcome", "")).lower()
        reason = request.data.get("reason", "")

        if not reference or outcome not in OUTCOMES:
            return Response(
                {"detail": "Need 'reference' and 'outcome' (paid, failed, unknown)."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            if outcome == "unknown":
                payout = Payout.objects.get(provider_ref=reference)
                payout = mark_unknown(payout.pk, reason or "Simulated timeout")
            else:
                payout = settle_payout(
                    reference,
                    success=(outcome == "paid"),
                    reason=reason or "Simulated bank decline",
                )
        except Payout.DoesNotExist:
            logger.warning("Fake bank callback for unknown reference %s", reference)
            return Response(
                {"detail": "Unknown reference."},
                status=status.HTTP_404_NOT_FOUND,
            )

        return Response({"reference": reference, "payout_status": payout.status})