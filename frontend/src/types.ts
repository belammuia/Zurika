
export type UserRole = 'client' | 'claims_officer' | 'senior_officer' | 'admin';

export type ClaimStatus =
  | 'Submitted'
  | 'Under review'
  | 'More info requested'
  | 'Assessment'
  | 'Approved'
  | 'Rejected'
  | 'Closed';

export type Priority = 'High' | 'Medium' | 'Low';

export interface ClaimRecord {
  id: string;
  backendId?: number;

  claimant: string;
  initials: string;
  vehicle: string;
  registration: string;

  incidentDate: string;
  incidentType: string;
  description: string;
  submitted: string;
  amount: number;

  status: ClaimStatus;
  priority: Priority;
  queue: string;

  insurer: string;
  injury: boolean;
  thirdParty: boolean;

  officer: string;
  officerTeam: string;
  comments: string;
  photos: string[];

  // Fields returned by the claims API
  severity?: string;
  vehiclesInvolved?: number;
  severeStructuralDamage?: boolean;
  multiPolicyFlag?: boolean;
  decisionSource?: string;
  canDecide?: boolean;
  payoutStatus?: string | null;

  // Legacy mock-data fields; not displayed as API data
  email?: string;
  policyNumber?: string;
  incidentTime?: string;
  location?: string;
  policeReport?: string;
}

export interface NavItem {
  label: string;
  path: string;
  icon: string;
}

export interface RoutingRule {
  order: number;
  condition: string;
  description: string;
  priority: Priority;
  team: string;
  enabled: boolean;
}
