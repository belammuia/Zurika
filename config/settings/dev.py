import os
from .base import *  

DEBUG = True
ALLOWED_HOSTS = ["*"]
EMAIL_BACKEND = "django.core.mail.backends.console.EmailBackend"

FAKE_PAYMENTS_ENABLED = True       
FAKE_BANK_AUTO_SETTLE = True     

CSRF_TRUSTED_ORIGINS = [
    "http://localhost:8080",
    "http://127.0.0.1:8080",
    "http://localhost:8001",
]

FAKE_BANK_AUTO_DESTINATION = True

