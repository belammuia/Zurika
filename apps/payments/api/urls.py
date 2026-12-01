from django.urls import path

from .views.mpesa_view import (
    MpesaResultView,
    MpesaTimeoutView,
    MpesaStatusResultView,
    MpesaStatusTimeoutView,
)

from .views.fake_bank_view import FakeBankResultView

urlpatterns = [
    path("mpesa/result/<str:secret>/", MpesaResultView.as_view()),
    path("mpesa/timeout/<str:secret>/", MpesaTimeoutView.as_view()),
    path(
        "mpesa/status-result/<str:secret>/",
        MpesaStatusResultView.as_view(),
    ),
    path(
        "mpesa/status-timeout/<str:secret>/",
        MpesaStatusTimeoutView.as_view(),
    ),

    path(
        "payouts/fake/result/",
        FakeBankResultView.as_view(),
    )
]