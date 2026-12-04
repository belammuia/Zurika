import os
from .base import *  

DEBUG = True
ALLOWED_HOSTS = ["*"]
EMAIL_BACKEND = "django.core.mail.backends.smtp.EmailBackend"

EMAIL_HOST = "mailpit"
EMAIL_PORT = 1025

EMAIL_USE_TLS = False
EMAIL_USE_SSL = False

DEFAULT_FROM_EMAIL = "Zurika <noreply@zurika.local>"
SERVER_EMAIL = DEFAULT_FROM_EMAIL

FAKE_PAYMENTS_ENABLED = True       
FAKE_BANK_AUTO_SETTLE = True     

CSRF_TRUSTED_ORIGINS = [
    "http://localhost:8080",
    "http://127.0.0.1:8080",
    "http://localhost:8001",
]

FAKE_BANK_AUTO_DESTINATION = True

