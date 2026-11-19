import { Link } from 'react-router-dom';

const unavailable: Record<string, string> = {
  'Routing Rules': 'The backend currently applies routing during claim processing, but it does not expose routing-rule listing or editing endpoints.',
  'Approvals': 'Claim decisions are available from an individual claim when it is assigned to your account. A separate approvals queue endpoint is not available.',
  'Payouts': 'The backend contains payout processing and M-Pesa callback handlers, but no payout listing or management endpoint for this screen.',
  'Documents': 'Supporting documents can be uploaded during claim submission. A document library endpoint is not available in the current frontend integration.',
  'Team & access': 'The backend supports account registration, but no team directory or access-management endpoint is available here.',
  'Insurers': 'Insurer membership is used by backend permissions, but insurer administration endpoints are not exposed.',
  'Audit trail': 'Audit logging is enabled in the backend, but there is no audit-event browsing endpoint.',
  'Settings': 'Account settings endpoints are not available in the current backend.',
  'Help & support': 'For support, contact your insurer through its published support channels.',
};

export default function Workspace({ section }: { section: string }) {
  return <div className="page-wrap">
    <div className="panel">
      <div className="eyebrow">WORKSPACE</div>
      <h1 className="page-title">{section}</h1>
      <p className="page-subtitle">{unavailable[section] || 'This workspace is not connected to a backend endpoint yet.'}</p>
      <p className="panel-subtitle">This screen is intentionally not showing sample records as if they were live system data.</p>
      <Link to="/" className="text-link">← Back to dashboard</Link>
    </div>
  </div>;
}
