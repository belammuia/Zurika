const kes = new Intl.NumberFormat('en-KE', {
  style: 'currency',
  currency: 'KES',
  maximumFractionDigits: 0,
});

export function money(amount) {
  return kes.format(amount);
}

// Payout statuses come from the backend as lowercase codes
// (pending | processing | paid | unknown | failed).
export function formatPayoutStatus(status) {
  if (!status) return 'Not available';
  if (status === 'unknown') return 'Reconciliation required';
  return status.charAt(0).toUpperCase() + status.slice(1);
}
