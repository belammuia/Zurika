import { Link } from 'react-router-dom';
import { useWorkspace } from '../context/useWorkspace';
import { ROLES } from '../constants/roles';
import { money } from '../utils/format';
import { ClaimTable, PageHeader, PriorityPill, StatusPill } from '../components/ui';

function Metric({ label, value, foot, icon }) {
  return <article className="metric-card"><div className="metric-top"><span>{label}</span><span className="metric-icon">{icon}</span></div><div className="metric-value">{value}</div><div className="metric-foot">{foot}</div></article>;
}

export default function Dashboard() {
  const { role, claims, user, loading, error } = useWorkspace();
  const active = claims.filter(claim => !['Approved', 'Rejected', 'Closed'].includes(claim.status));
  const approved = claims.filter(claim => claim.status === 'Approved');
  const pendingDocs = claims.filter(claim => claim.status === 'More info requested');
  const highPriority = claims.filter(claim => claim.priority === 'High');
  const displayName = [user?.first_name, user?.last_name].filter(Boolean).join(' ') || user?.email || 'there';
  const customer = role === ROLES.CUSTOMER;

  return <div className="page-wrap">
    <PageHeader eyebrow="ZURIKA CLAIMS WORKSPACE" title={`Welcome, ${displayName}`} subtitle={customer ? 'Here is the latest information available for your motor claims.' : 'A live overview of claims returned by the claims service.'} action={customer ? <Link to="/claims/new" className="btn-primary">＋ &nbsp; File a New Claim</Link> : <Link to="/claims" className="btn-primary">Open claims queue →</Link>} />
    {error && <div className="notice notice-warning" role="alert">{error}</div>}
    {loading ? <p>Loading your claims…</p> : <>
      <div className="metric-grid three">
        <Metric label={customer ? 'Active Claims' : 'Open Claims'} value={String(active.length)} foot="Not yet approved or rejected" icon="▣" />
        <Metric label="Approved" value={String(approved.length)} foot="Approved claims in this result set" icon="✓" />
        <Metric label="Awaiting Documents" value={String(pendingDocs.length)} foot="Claims waiting for more information" icon="▤" />
      </div>
      {pendingDocs.length > 0 && <div className="notice notice-warning"><span className="notice-icon">!</span><div><strong>Some claims need more information</strong><p>Open the relevant claim to review its current status.</p></div><Link to={`/claims/${pendingDocs[0].id}`} className="btn-outline small">View claim</Link></div>}
      <div className="dashboard-split">
        <section className="panel"><div className="panel-heading"><div><h2 className="panel-title">{customer ? 'Your recent claims' : 'High-priority claims'}</h2><p className="panel-subtitle">Data returned by the Zurika claims API</p></div><Link to="/claims" className="text-link">View all claims</Link></div>
          {(customer ? claims : highPriority).slice(0, 5).map(claim => <div className="assigned-item" key={claim.id}><div><strong>{claim.id} · {claim.vehicle}</strong><span>{claim.incidentDate} · {money(claim.amount)}</span><div className="tag-row"><PriorityPill priority={claim.priority} /><StatusPill status={claim.status} /></div></div><Link to={`/claims/${claim.id}`} className="text-link">{customer ? 'View' : 'Review'}</Link></div>)}
          {(customer ? claims : highPriority).length === 0 && <p className="panel-subtitle">No claims are available yet.</p>}
        </section>
        <section className="panel"><h2 className="panel-title">Claims status</h2><p className="panel-subtitle">Counts based on the claims currently returned by the API</p>
          <div className="settlement-row"><span>Submitted / under review</span><strong>{active.length}</strong></div>
          <div className="settlement-row"><span>Approved</span><strong>{approved.length}</strong></div>
          <div className="settlement-row"><span>Rejected</span><strong>{claims.filter(claim => claim.status === 'Rejected').length}</strong></div>
          <div className="settlement-row"><span>Awaiting documents</span><strong>{pendingDocs.length}</strong></div>
        </section>
      </div>
      <section className="panel table-panel mt-4"><div className="panel-heading"><div><h2 className="panel-title">Latest claims</h2><p className="panel-subtitle">Most recent claims available to your account</p></div><Link to="/claims" className="text-link">View all claims</Link></div><ClaimTable rows={claims.slice(0, 5)} customer={customer} /></section>
    </>}
  </div>;
}
