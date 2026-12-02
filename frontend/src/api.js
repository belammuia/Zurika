const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '';

const ACCESS_TOKEN_KEY = 'zurika-access-token';
const REFRESH_TOKEN_KEY = 'zurika-refresh-token';

export function getAccessToken() {
  return localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function clearSession() {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
}

async function request(path, options = {}, authenticated = true) {
  const headers = new Headers(options.headers);

  if (!(options.body instanceof FormData) && options.body) {
    headers.set('Content-Type', 'application/json');
  }

  if (authenticated) {
    const token = getAccessToken();
    if (token) headers.set('Authorization', `Bearer ${token}`);
  }

  let response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 401 && authenticated) {
    const refresh = localStorage.getItem(REFRESH_TOKEN_KEY);

    if (refresh) {
      const refreshed = await fetch(
        `${API_BASE}/api/auth/v1/token/refresh/`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh }),
        }
      );

      if (refreshed.ok) {
        const tokenBody = await refreshed.json();

        localStorage.setItem(ACCESS_TOKEN_KEY, tokenBody.access);

        if (tokenBody.refresh) {
          localStorage.setItem(REFRESH_TOKEN_KEY, tokenBody.refresh);
        }

        headers.set('Authorization', `Bearer ${tokenBody.access}`);

        response = await fetch(`${API_BASE}${path}`, {
          ...options,
          headers,
        });
      } else {
        clearSession();
      }
    }
  }

  if (!response.ok) {
    let message = `Request failed (${response.status}).`;

    try {
      const body = await response.json();

      message =
        Object.entries(body)
          .map(([key, value]) =>
            `${key}: ${
              Array.isArray(value) ? value.join(', ') : String(value)
            }`
          )
          .join(' · ') || message;
    } catch {
     
    }

    throw new Error(message);
  }

  if (response.status === 204) {
    return undefined;
  }

  return response.json();
}

export async function login(email, password) {
  const tokens = await request(
    '/api/auth/v1/token/',
    {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    },
    false
  );

  localStorage.setItem(ACCESS_TOKEN_KEY, tokens.access);
  localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refresh);

  return getCurrentUser();
}

export function getCurrentUser() {
  return request('/api/auth/v1/me/');
}

export function getClaims(assignedOnly = false) {
  const endpoint = assignedOnly
    ? '/api/v1/claims/assigned/'
    : '/api/v1/claims/';

  return request(endpoint);
}

export function getVehicles() {
  return request('/api/v1/vehicles/');
}

export function getPolicies() {
  return request('/api/v1/policies/');
}

export async function submitClaim(input) {
  const body = new FormData();

  body.append('vehicle', String(input.vehicle));
  body.append('incident_date', input.incident_date);
  body.append('description', input.description);
  body.append('estimated_cost', String(input.estimated_cost));
  body.append('vehicles_involved', String(input.vehicles_involved));
  body.append('has_injury', String(input.has_injury));
  body.append('third_party_involved', String(input.third_party_involved));
  body.append(
    'severe_structural_damage',
    String(input.severe_structural_damage)
  );

  input.documents.forEach(file => {
    body.append('documents', file);
  });

  return request('/api/v1/claims/', {
    method: 'POST',
    body,
  });
}

export function reviewClaim(id, decision, reason) {
  return request(`/api/v1/claims/${id}/review/`, {
    method: 'POST',
    body: JSON.stringify({ decision, reason }),
  });
}

function formatDate(value) {
  if (!value) return 'Not available';

  const date = new Date(`${value.slice(0, 10)}T00:00:00`);

  if (Number.isNaN(date.getTime())) return 'Not available';

  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatDateTime(value) {
  if (!value) return 'Not available';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return 'Not available';

  return date.toLocaleString('en-GB');
}

const STATUS_MAP = {
  submitted: 'Submitted',
  under_review: 'Under review',
  flagged: 'Under review',
  approved: 'Approved',
  rejected: 'Rejected',
  awaiting_information: 'More info requested',
  more_info_requested: 'More info requested',
  assessment: 'Assessment',
  closed: 'Closed',
};

const PRIORITY_MAP = {
  urgent: 'High',
  high: 'High',
  normal: 'Medium',
  medium: 'Medium',
  low: 'Low',
};

const QUEUE_MAP = {
  fast_track: 'Fast-track',
  officer: 'Claims Officer',
  senior: 'Senior Officer',
  audit: 'Fraud / Audit',
};

function mapStatus(status) {
  return STATUS_MAP[status.toLowerCase()] || 'Submitted';
}

function mapPriority(priority) {
  return PRIORITY_MAP[priority.toLowerCase()] || 'Medium';
}

function mapQueue(queue) {
  return QUEUE_MAP[queue] || queue || 'Unassigned';
}

export function mapApiClaim(claim, vehicles = []) {
  const vehicle = vehicles.find(item => item.id === claim.vehicle);

  return {
    id: `TC-${claim.id}`,
    backendId: claim.id,

    claimant: String(claim.user),

    vehicle: vehicle?.name || `Vehicle #${claim.vehicle}`,
    registration: vehicle?.registration_number || 'Not available',

    incidentType: '',

    incidentDate: formatDate(claim.incident_date),
    description: claim.description,
    submitted: formatDateTime(claim.claim_date),
    amount: Number(claim.estimated_cost),

    status: mapStatus(claim.status),
    priority: mapPriority(claim.priority),
    queue: mapQueue(claim.queue),

    severity: claim.severity,
    vehiclesInvolved: claim.vehicles_involved,
    injury: claim.has_injury,
    thirdParty: claim.third_party_involved,
    severeStructuralDamage: claim.severe_structural_damage,
    multiPolicyFlag: claim.multi_policy_flag,

    officer: claim.assigned_officer?.name || 'Unassigned',
    canDecide: claim.can_decide,

    decisionSource: claim.decision_source,
    payoutStatus: claim.payout_status,

    photos: [],
  };
}
