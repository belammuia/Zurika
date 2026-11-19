from rest_framework import generics
from rest_framework.permissions import IsAdminUser, IsAuthenticated
from rest_framework.views import APIView
from rest_framework.response import Response
from .serializers import CustomRegistrationSerializer, CustomUserProfileSerializer
from django.contrib.auth import get_user_model
from ..models import Profile
from apps.core.permissions import IsAdmin


User = get_user_model()

class CustomRegistrationView(generics.CreateAPIView):
    permission_classes = [IsAdmin]
    serializer_class = CustomRegistrationSerializer

class CustomGetCurrentUserView(generics.RetrieveAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = CustomUserProfileSerializer

    def retrieve(self, request, *args, **kwargs):
        user = request.user
        profile = getattr(user, "profile", None)
        officer_profile = getattr(user, "officer_profile", None)
        source = profile or officer_profile
        return Response({
            "id": user.pk,
            "email": user.email,
            "role": user.role,
            "first_name": source.first_name if source else "",
            "last_name": source.last_name if source else "",
            "phone_number": getattr(profile, "phone_number", "") if profile else "",
        })


        


