
from rest_framework import permissions, viewsets
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser

from ..models import Claim, SupportingDocument, DocumentRequest
from .serializers import (
    ClaimReadSerializer,
    ClaimSubmissionSerializer,
    SupportingDocumentSerializer,
    ClaimReviewSerializer,
    DocumentRequestCreateSerializer,
    DocumentRequestReadSerializer
)
from apps.core.permissions import IsClient, IsOfficerOrAbove
from ..services.processing import review_claim
from rest_framework.decorators import action
from rest_framework.response import Response
from django.http import FileResponse
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound
from django.db import transaction
from django.utils import timezone
from rest_framework import serializers, status


class ClaimViewSet(viewsets.ModelViewSet):
    queryset = Claim.objects.all()
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    http_method_names = ["get", "post", "head", "options"]

    def get_permissions(self):
        if self.action in ("review", "assigned", "request_information"):
            return [permissions.IsAuthenticated(), IsOfficerOrAbove()]

        if self.action in  ("create", "upload_additional_documents"):
            return [permissions.IsAuthenticated(), IsClient()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        user = self.request.user

        qs = Claim.objects.select_related(
            "user",
            "vehicle",
            "insurer",
        ).prefetch_related("documents")

        if user.role == "client":
            return qs.filter(user=user)

        if user.role in ("claims_officer", "senior_officer", "admin"):
            insurer_ids = user.insurer_memberships.filter(
                is_active=True,
                insurer__is_active=True,
            ).values_list("insurer_id", flat=True)

            return qs.filter(insurer_id__in=insurer_ids)

        return Claim.objects.none()

    def get_serializer_class(self):
        if self.action == "create":
            return ClaimSubmissionSerializer
        return ClaimReadSerializer

    @action(detail=False, methods=["get"])
    def assigned(self, request):
        claims = self.get_queryset().filter(assigned_officer=request.user)
        serializer = self.get_serializer(claims, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=["post"])
    def review(self, request, pk=None):
        claim = self.get_object()

        serializer = ClaimReviewSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        claim = review_claim(
            claim,
            request.user,
            serializer.validated_data["decision"],
            serializer.validated_data["reason"],
        )
        return Response(
            ClaimReadSerializer(claim, context={"request": request}).data
        )
    @action(
        detail=True,
        methods=["post"],
        url_path="request-information",
    )
    def request_information(self, request, pk=None):
        claim = self.get_object()

        if claim.status in (
            Claim.Status.APPROVED,
            Claim.Status.REJECTED,
        ):
            return Response(
                {"detail": "Cannot request documents for a completed claim."},
                status=400,
            )

        serializer = DocumentRequestCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        document_request = DocumentRequest.objects.create(
            claim=claim,
            requested_by=request.user,
            description=serializer.validated_data["description"],
        )

        claim.status = Claim.Status.AWAITING_INFORMATION
        claim.save(update_fields=["status", "updated_at"])

        return Response(
            DocumentRequestReadSerializer(document_request).data,
            status=201,
        )
    @action(
        detail=True,
        methods=["get"],
        url_path="document-requests",
    )
    def document_requests(self, request, pk=None):
        claim = self.get_object()

        requests = DocumentRequest.objects.filter(
            claim=claim
        ).select_related(
            "requested_by"
        ).prefetch_related(
            "documents"
        ).order_by("-created_at")

        serializer = DocumentRequestReadSerializer(
            requests,
            many=True,
        )

        return Response(serializer.data)

    @action(
    detail=True,
    methods=["post"],
    url_path="upload-additional-documents",
    )
    @transaction.atomic
    def upload_additional_documents(self, request, pk=None):
        claim = self.get_object()

        if claim.user_id != request.user.id:
            return Response(
                {"detail": "You can only upload documents for your own claims."},
                status=status.HTTP_403_FORBIDDEN,
            )

        request_id = request.data.get("request_id")
        files = request.FILES.getlist("files")

        if not request_id:
            return Response(
                {"detail": "A document request ID is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not files:
            return Response(
                {"detail": "Upload at least one document."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            document_request = DocumentRequest.objects.select_for_update().get(
                pk=request_id,
                claim=claim,
                status=DocumentRequest.Status.PENDING,
            )
        except DocumentRequest.DoesNotExist:
            return Response(
                {"detail": "Pending document request not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        uploaded_documents = []

        for uploaded_file in files:
            serializer = SupportingDocumentSerializer(
                data={
                    "claim": claim.pk,
                    "document_type": "accident_photos",
                    "file": uploaded_file,
                },
                context={"request": request},
            )
            serializer.is_valid(raise_exception=True)

            document = SupportingDocument.objects.create(
                claim=claim,
                document_type="accident_photos",
                file=uploaded_file,
            )

            uploaded_documents.append(document)

        document_request.documents.add(*uploaded_documents)
        document_request.status = DocumentRequest.Status.FULFILLED
        document_request.fulfilled_at = timezone.now()
        document_request.save(update_fields=["status", "fulfilled_at"])

        has_pending_requests = DocumentRequest.objects.filter(
            claim=claim,
            status=DocumentRequest.Status.PENDING,
        ).exists()

        if not has_pending_requests:
            claim.status = Claim.Status.SUBMITTED
            claim.save(update_fields=["status", "updated_at"])

        return Response(
            DocumentRequestReadSerializer(document_request).data,
            status=status.HTTP_200_OK,
        )

class SupportingDocumentViewSet(viewsets.ModelViewSet):
    queryset = SupportingDocument.objects.all()
    serializer_class = SupportingDocumentSerializer
    parser_classes = [
        MultiPartParser,
        FormParser,
        JSONParser,
    ]
    http_method_names = ["get", "post", "head", "options"]

    def get_permissions(self):
        if self.action == "create":
            return [
                permissions.IsAuthenticated(),
                IsClient(),
            ]

        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        user = self.request.user

        qs = SupportingDocument.objects.select_related(
            "claim",
            "claim__insurer",
            "claim__user",
        )

        if user.role == "client":
            return qs.filter(claim__user=user)

        if user.role in ("claims_officer", "senior_officer", "admin"):
            insurer_ids = user.insurer_memberships.filter(
                is_active=True,
                insurer__is_active=True,
            ).values_list("insurer_id", flat=True)

            return qs.filter(claim__insurer_id__in=insurer_ids)

        return SupportingDocument.objects.none()

    @action(detail=True, methods=["get"], url_path="file")
    def file(self, request, pk=None):
        document = self.get_object()

        try:
            file_handle = document.file.open("rb")
        except (FileNotFoundError, OSError):
            raise NotFound("Supporting document was not found.")

        return FileResponse(
            file_handle,
            content_type="application/octet-stream",
            as_attachment=False,
            filename=document.file.name.split("/")[-1],
        )
