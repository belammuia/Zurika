from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from django.db.models import Count, Q
from auditlog.models import LogEntry
from auditlog.admin import LogEntryAdmin as BaseLogEntryAdmin

from apps.adminui.badges import AVAILABILITY_TONES, ROLE_TONES, badge, choice_badge

from .models import User, Profile, OfficerProfile


class ProfileInline(admin.StackedInline):
    model = Profile
    extra = 0
    max_num = 1
    can_delete = False
    fields = ("first_name", "last_name", "phone_number")
    verbose_name_plural = "Profile"


class OfficerProfileInline(admin.StackedInline):
    model = OfficerProfile
    extra = 0
    max_num = 1
    can_delete = False
    fields = ("first_name", "last_name", "availability")
    verbose_name_plural = "Officer profile"


@admin.register(User)
class CustomUserAdmin(BaseUserAdmin):
    list_display = (
        "email",
        "full_name",
        "role_badge",
        "is_staff",
        "is_active",
        "last_login",
        "created_at",
    )

    list_filter = (
        "role",
        "is_staff",
        "is_active",
        "is_superuser",
        "created_at",
    )

    search_fields = ("email", "profile__first_name", "profile__last_name")
    ordering = ("email",)
    list_per_page = 25
    list_select_related = ("profile",)
    date_hierarchy = "created_at"
    filter_horizontal = ("groups", "user_permissions")

    fieldsets = (
        (None, {"fields": ("email", "password")}),
        ("Role and access", {
            "fields": (
                "role",
                "is_active",
                "is_staff",
                "is_superuser",
                "groups",
                "user_permissions",
            )
        }),
        ("Important dates", {
            "fields": ("last_login", "created_at", "updated_at")
        }),
    )

    readonly_fields = (
        "created_at",
        "updated_at",
        "last_login",
    )

    add_fieldsets = (
        (None, {
            "classes": ("wide",),
            "fields": (
                "email",
                "role",
                "password1",
                "password2",
                "is_staff",
                "is_active",
            ),
        }),
    )

    def get_inlines(self, request, obj):
        # Profiles are edited once the user exists (the add form only creates the account).
        return (ProfileInline, OfficerProfileInline) if obj else ()

    @admin.display(description="Name")
    def full_name(self, obj):
        profile = getattr(obj, "profile", None)
        if profile and (profile.first_name or profile.last_name):
            return f"{profile.first_name} {profile.last_name}".strip()
        return "-"

    @admin.display(description="Role", ordering="role")
    def role_badge(self, obj):
        return choice_badge(obj, "role", ROLE_TONES)


@admin.register(Profile)
class ProfileAdmin(admin.ModelAdmin):
    list_display = (
        "first_name",
        "last_name",
        "user",
        "phone_number",
        "updated_at",
    )

    search_fields = (
        "first_name",
        "last_name",
        "user__email",
    )

    list_select_related = ("user",)
    list_per_page = 25
    autocomplete_fields = ("user",)
    readonly_fields = ("updated_at",)


@admin.register(OfficerProfile)
class OfficerProfileAdmin(admin.ModelAdmin):
    list_display = (
        "officer",
        "first_name",
        "last_name",
        "availability_badge",
        "open_claims",
    )
    list_filter = ("availability",)
    search_fields = ("officer__email", "first_name", "last_name")
    list_select_related = ("officer",)
    autocomplete_fields = ("officer",)
    list_per_page = 25

    def get_queryset(self, request):
        from apps.claims.models import Claim

        open_states = [Claim.Status.SUBMITTED, Claim.Status.UNDER_REVIEW, Claim.Status.AWAITING_INFORMATION]
        return super().get_queryset(request).annotate(
            _open=Count(
                "officer__assigned_claims",
                filter=Q(officer__assigned_claims__status__in=open_states),
            )
        )

    @admin.display(description="Availability", ordering="availability")
    def availability_badge(self, obj):
        return choice_badge(obj, "availability", AVAILABILITY_TONES)

    @admin.display(description="Open claims", ordering="_open")
    def open_claims(self, obj):
        return obj._open


admin.site.unregister(LogEntry)
admin.site.register(LogEntry, BaseLogEntryAdmin)
