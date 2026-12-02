export const ROLES = {
  CUSTOMER: 'client',
  OFFICER: 'claims_officer',
  SENIOR_OFFICER: 'senior_officer',
};

export const roleLabels = {
  [ROLES.CUSTOMER]: 'Customer',
  [ROLES.OFFICER]: 'Claims Officer',
  [ROLES.SENIOR_OFFICER]: 'Senior Claims Officer',
};

export function isSupportedRole(role) {
  return Object.hasOwn(roleLabels, role);
}

export function isOfficerRole(role) {
  return role === ROLES.OFFICER || role === ROLES.SENIOR_OFFICER;
}
