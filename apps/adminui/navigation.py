"""Sidebar structure.

Sections are built from the models the *current user may actually see*
(``AdminSite.get_app_list`` already filters by permissions). Models that are not
listed below are never dropped: they fall into a trailing "Other" section.
"""
from django.urls import reverse
from django.utils.safestring import mark_safe


def _icon(path):
    return mark_safe(
        '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" '
        'stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
        f"{path}</svg>"
    )


ICONS = {
    "grid": _icon('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'),
    "file": _icon('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h6"/>'),
    "shield": _icon('<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/>'),
    "wallet": _icon('<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18"/><path d="M16 14.5h2"/>'),
    "users": _icon('<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16 5.2a3.2 3.2 0 0 1 0 5.6M18 14.4c1.8.7 3 2.5 3 5.6"/>'),
    "activity": _icon('<path d="M3 12h4l3-8 4 16 3-8h4"/>'),
    "more": _icon('<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>'),
}

# (section title, icon, [(app_label, ObjectName, optional label override), ...])
SECTIONS = [
    ("Claims Management", "file", [
        ("claims", "Claim", "Claims"),
        ("claims", "SupportingDocument", "Supporting Documents"),
        ("claims", "DocumentRequest", "Document Requests"),
    ]),
    ("Insurance", "shield", [
        ("policies", "Policy", "Policies"),
        ("policies", "Vehicle", "Vehicles"),
        ("policies", "VehicleImage", "Vehicle Images"),
        ("insurers", "Insurer", "Insurers"),
        ("insurers", "InsurerMembership", "Insurer Memberships"),
    ]),
    ("Payments", "wallet", [
        ("payouts", "Payout", "Payouts"),
    ]),
    ("Users & Access", "users", [
        ("accounts", "User", "Users"),
        ("accounts", "Profile", "Client Profiles"),
        ("accounts", "OfficerProfile", "Officers"),
        ("auth", "Group", "Roles & Permissions"),
    ]),
    ("System", "activity", [
        ("auditlog", "LogEntry", "Audit Log"),
        ("token_blacklist", "OutstandingToken", None),
        ("token_blacklist", "BlacklistedToken", None),
    ]),
]


def build_nav(app_list, request):
    """Return the sidebar structure for ``request.user`` as a list of dicts."""
    path = request.path
    models = {}
    for app in app_list:
        for m in app["models"]:
            models[(app["app_label"], m["object_name"])] = m

    def item(m, label=None):
        url = m.get("admin_url")
        return {
            "label": label or m["name"],
            "url": url,
            "add_url": m.get("add_url"),
            "active": bool(url) and path.startswith(url),
        }

    sections, used = [], set()
    dash_url = reverse("admin:index")
    sections.append({
        "title": "Overview",
        "icon": ICONS["grid"],
        "items": [{"label": "Dashboard", "url": dash_url, "add_url": None, "active": path == dash_url}],
        "open": path == dash_url,
    })

    for title, icon, entries in SECTIONS:
        items = []
        for app_label, object_name, label in entries:
            m = models.get((app_label, object_name))
            if m and m.get("admin_url"):
                items.append(item(m, label))
                used.add((app_label, object_name))
        if items:
            sections.append({
                "title": title, "icon": ICONS[icon], "items": items,
                "open": any(i["active"] for i in items),
            })

    leftovers = [
        item(m) for key, m in models.items()
        if key not in used and m.get("admin_url")
    ]
    if leftovers:
        sections.append({
            "title": "Other", "icon": ICONS["more"], "items": leftovers,
            "open": any(i["active"] for i in leftovers),
        })
    return sections
