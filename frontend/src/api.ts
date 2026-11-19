
import type { ClaimRecord, UserRole } from './types';

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '';

export interface ZurikaUser {
  id: number;
  email: string;
  role: UserRole;
  first_name: string;
  last_name: string;
  phone_number?: string;
}

export interface ApiClaim {
  id: number;
  user: number;
  vehicle: number;
  claim_date: string;
  incident_date: string;
  description: string;
  severity: string;
  priority: string;
  status: string;
  estimated_cost: string | number;
  vehicles_involved: number;
  has_injury: boolean;
  third_party_involved: boolean;
  severe_structural_damage: boolean;
  queue: string;
  assigned_officer?: { name: string; title: string } | null;
  multi_policy_flag: boolean;
  decision_source?: string;
  decision_reason?: string;
  can_decide?: boolean;
  payout_status?: string | null;
}

export interface ApiVehicle {
  id: number;
  name: string;
  registration_number: string;
}

export interface ApiPolicy {
  id: number;
  vehicle: number;
  policy_number: string;
  policy_type: string;
  status: string;
  start_date: string;
  end_date: string;
  insurer_name?: string;
}

export function getAccessToken() {
  return localStorage.getItem('zurika-access-token');
}

export function clearSession() {
  localStorage.removeItem('zurika-access-token');
  localStorage.removeItem('zurika-refresh-token');
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  authenticated = true
): Promise<T> {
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
    const refresh = localStorage.getItem('zurika-refresh-token');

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
        const tokenBody = await refreshed.json() as {
          access: string;
          refresh?: string;
        };

        localStorage.setItem('zurika-access-token', tokenBody.access);

        if (tokenBody.refresh) {
          localStorage.setItem('zurika-refresh-token', tokenBody.refresh);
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
      // Keep the default status message.
    }

    throw new Error(message);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export async function login(email: string, password: string) {
  const tokens = await request<{
    access: string;
    refresh: string;
  }>(
    '/api/auth/v1/token/',
    {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    },
    false
  );

  localStorage.setItem('zurika-access-token', tokens.access);
  localStorage.setItem('zurika-refresh-token', tokens.refresh);

  return getCurrentUser();
}

export function getCurrentUser() {
  return request<ZurikaUser>('/api/auth/v1/me/');
}

export function logout() {
  clearSession();
}

export function getClaims(assignedOnly = false) {
  const endpoint = assignedOnly
    ? '/api/v1/claims/assigned/'
    : '/api/v1/claims/';

  return request<ApiClaim[]>(endpoint);
}

export function getVehicles() {
  return request<ApiVehicle[]>('/api/v1/vehicles/');
}

export function getPolicies() {
  return request<ApiPolicy[]>('/api/v1/policies/');
}

export async function submitClaim(input: {
  vehicle: number;
  incident_date: string;
  description: string;
  estimated_cost: number;
  vehicles_involved: number;
  has_injury: boolean;
  third_party_involved: boolean;
  severe_structural_damage: boolean;
  documents: File[];
}) {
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

  return request<ApiClaim>('/api/v1/claims/', {
    method: 'POST',
    body,
  });
}

function formatDate(value: string): string {
  if (!value) return 'Not available';

  const date = new Date(`${value.slice(0, 10)}T00:00:00`);

  if (Number.isNaN(date.getTime())) return 'Not available';

  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatDateTime(value: string): string {
  if (!value) return 'Not available';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return 'Not available';

  return date.toLocaleString('en-GB');
}

function mapStatus(status: string): ClaimRecord['status'] {
  const normalized = status.toLowerCase();

  const statusMap: Record<string, ClaimRecord['status']> = {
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

  return statusMap[normalized] || 'Submitted';
}

function mapPriority(priority: string): ClaimRecord['priority'] {
  const normalized = priority.toLowerCase();

  const priorityMap: Record<string, ClaimRecord['priority']> = {
    urgent: 'High',
    high: 'High',
    normal: 'Medium',
    medium: 'Medium',
    low: 'Low',
  };

  return priorityMap[normalized] || 'Medium';
}

function mapQueue(queue: string): string {
  const queueMap: Record<string, string> = {
    fast_track: 'Fast-track',
    officer: 'Claims Officer',
    senior: 'Senior Officer',
    audit: 'Fraud / Audit',
  };

  return queueMap[queue] || queue || 'Unassigned';
}

export function mapApiClaim(
  claim: ApiClaim,
  vehicles: ApiVehicle[] = []
): ClaimRecord {
  const vehicle = vehicles.find(item => item.id === claim.vehicle);

  const officer = claim.assigned_officer;

  return {
    id: `TC-${claim.id}`,
    backendId: claim.id,

    // The claims API supplies a user ID, not customer contact details.
    claimant: String(claim.user),
    initials: 'U',

    // Vehicle details come from the separate vehicles endpoint.
    vehicle: vehicle?.name || `Vehicle #${claim.vehicle}`,
    registration: vehicle?.registration_number || 'Not available',

    // These details are not returned by ClaimReadSerializer.
    incidentType: '',
    insurer: '',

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

    officer: officer?.name || 'Unassigned',
    officerTeam: officer?.title || 'Not assigned',
    comments: claim.decision_reason || '',
    canDecide: claim.can_decide,

    decisionSource: claim.decision_source,
    payoutStatus: claim.payout_status,

    // Documents are retrieved separately from the documents endpoint.
    photos: [],
  };
}

export function reviewClaim(
  id: number,
  decision: 'approved' | 'rejected',
  reason: string
) {
  return request<ApiClaim>(`/api/v1/claims/${id}/review/`, {
    method: 'POST',
    body: JSON.stringify({ decision, reason }),
  });
}

export function uploadClaimDocument(claimId: number, file: File) {
  const body = new FormData();

  body.append('claim', String(claimId));
  body.append('document_type', 'accident_photos');
  body.append('file', file);

  return request('/api/v1/documents/', {
    method: 'POST',
    body,
  });
}
