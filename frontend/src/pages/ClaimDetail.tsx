
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useWorkspace } from '../App';
import { money } from '../data/mock-data';
import type { ClaimStatus, ClaimRecord } from '../types';
import { reviewClaim } from '../api';
import { PriorityPill, StatusPill, Toast } from '../components/ui';

export default function ClaimDetail() {
  const { id } = useParams();
  const { role, claims, refreshClaims } = useWorkspace();
  const claim = claims.find(record => record.id === id);
  const customer = role === 'client';

  const [comment, setComment] = useState('');
  const [toast, setToast] = useState('');

  if (!claim) {
    return (
      <div className="page-wrap">
        <div className="panel">
          <h1 className="panel-title">Claim not found</h1>
          <Link to="/claims" className="text-link">Back to claims</Link>
        </div>
      </div>
    );
  }

  const currentClaim = claim;

  async function updateClaim(status: ClaimStatus) {
    if (!comment.trim()) {
      setToast('Add an officer comment before recording this decision.');
      return;
    }

    if (
      !currentClaim.backendId ||
      (status !== 'Approved' && status !== 'Rejected')
    ) {
      setToast('This action is not available through the current backend API.');
      return;
    }

    if (currentClaim.canDecide === false) {
      setToast('You are not authorised to make a decision on this claim.');
      return;
    }

    try {
      await reviewClaim(
        currentClaim.backendId,
        status === 'Approved' ? 'approved' : 'rejected',
        comment.trim()
      );

      await refreshClaims();
      setToast(`Claim ${currentClaim.backendId} updated successfully.`);
      setComment('');
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Unable to update this claim.');
    }
  }

  return (
    <div className="page-wrap">
      <Link to="/claims" className="back-link">
        ← &nbsp; {customer ? 'My Claims' : 'Claims Queue'}
      </Link>

      <div className="claim-title-row">
        <div>
          <h1 className="page-title">{claim.id}</h1>
          <p className="page-subtitle">
            {claim.vehicle} · Submitted {claim.submitted}
          </p>
        </div>
        <StatusPill status={claim.status} />
      </div>

      {customer ? (
        <div className="detail-layout">
          <div className="detail-main">
            <section className="panel">
              <div className="panel-heading">
                <h2 className="panel-title">Claim summary</h2>
              </div>

              <div className="detail-grid">
                <DetailField label="Vehicle" value={claim.vehicle} />
                <DetailField label="Vehicle plate" value={claim.registration} />
                <DetailField label="Incident date" value={claim.incidentDate} />
                <DetailField label="Estimated damage (KSh)" value={money(claim.amount)} />
                <DetailField label="Priority" value={claim.priority} />
                <DetailField label="Injury involved" value={claim.injury ? 'Yes' : 'No'} />
                <DetailField label="Third party involved" value={claim.thirdParty ? 'Yes' : 'No'} />
              </div>

              <div className="detail-description">
                <span className="detail-label">Incident description</span>
                <p>{claim.description}</p>
              </div>
            </section>

            <EvidencePanel claim={claim} />
          </div>

          <aside className="detail-aside">
            <ProgressPanel claim={claim} />
          </aside>
        </div>
      ) : (
        <div className="staff-review-layout">
          <div className="detail-main">
            <section className="panel">
              <div className="panel-heading">
                <div>
                  <h2 className="panel-title">Claim details</h2>
                  <p className="panel-subtitle">
                    Information returned by the claims API
                  </p>
                </div>
              </div>

              <div className="detail-grid">
                <DetailField label="Claimant ID" value={`User #${claim.claimant}`} />
                <DetailField label="Insured vehicle" value={claim.vehicle} />
                <DetailField label="Vehicle plate" value={claim.registration} />
                <DetailField label="Estimated damage (KSh)" value={money(claim.amount)} />
                <DetailField label="Incident date" value={claim.incidentDate} />
                <DetailField label="Severity" value={claim.severity || 'Not provided'} />
                <DetailField label="Priority" value={claim.priority} />
                <DetailField label="Queue" value={claim.queue} />
                <DetailField label="Vehicles involved" value={String(claim.vehiclesInvolved ?? 'Not provided')} />
                <DetailField label="Injury involved" value={claim.injury ? 'Yes' : 'No'} />
                <DetailField label="Third party involved" value={claim.thirdParty ? 'Yes' : 'No'} />
                <DetailField
                  label="Severe structural damage"
                  value={claim.severeStructuralDamage === undefined ? 'Not provided' : claim.severeStructuralDamage ? 'Yes' : 'No'}
                />
                <DetailField
                  label="Multiple policies"
                  value={claim.multiPolicyFlag ? 'Yes' : 'No'}
                />
                <DetailField label="Assigned officer" value={claim.officer} />
                <DetailField label="Decision source" value={claim.decisionSource || 'Not decided'} />
                <DetailField label="Payout status" value={claim.payoutStatus || 'Not available'} />
              </div>
            </section>

            <section className="panel">
              <h2 className="panel-title">Incident description</h2>
              <p className="long-description">{claim.description}</p>
            </section>

            <EvidencePanel claim={claim} />
          </div>

          <aside className="review-aside">
            <section className="panel triage-panel">
              <div className="panel-heading">
                <h2 className="panel-title">Automated Triage Result</h2>
                <span className="metric-icon">⑂</span>
              </div>

              <div className="triage-line">
                <span>Auto-assigned priority</span>
                <PriorityPill priority={claim.priority} />
              </div>

              <div className="triage-line">
                <span>Auto-routed team</span>
                <strong>{claim.queue}</strong>
              </div>

              <div className="triage-line">
                <span>Severity</span>
                <strong>{claim.severity || 'Not provided'}</strong>
              </div>
            </section>

            <section className="panel action-panel">
              <h2 className="panel-title">Take action</h2>
              <p className="panel-subtitle">
                Assigned to {claim.officer}
              </p>

              <label className="field action-comment">
                <span>Officer comment <b>*</b></span>
                <textarea
                  rows={4}
                  value={comment}
                  onChange={event => setComment(event.target.value)}
                  placeholder="Add a comment explaining your decision."
                />
              </label>

              <p className="field-hint">
                Comments are submitted with your decision.
              </p>

              {claim.canDecide === false ? (
                <p className="field-hint">
                  You cannot decide this claim with your current assignment or claim status.
                </p>
              ) : (
                <div className="action-pair">
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => updateClaim('Approved')}
                  >
                    ✓ &nbsp; Approve
                  </button>

                  <button
                    type="button"
                    className="btn-danger"
                    onClick={() => updateClaim('Rejected')}
                  >
                    × &nbsp; Reject
                  </button>
                </div>
              )}

              <p className="action-footnote">
                Decisions are submitted to the backend review endpoint.
              </p>
            </section>
          </aside>
        </div>
      )}

      <Toast message={toast} onClose={() => setToast('')} />
    </div>
  );
}

function DetailField({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div>
      <span className="detail-label">{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function EvidencePanel({ claim }: { claim: ClaimRecord }) {
  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2 className="panel-title">Supporting evidence</h2>
          <p className="panel-subtitle">
            Supporting documents are retrieved separately from claim records.
          </p>
        </div>
      </div>

      {claim.photos.length ? (
        <div className="photo-grid">
          {claim.photos.map(photo => (
            <figure key={photo}>
              <img src={`/assets/${photo}`} alt={photo} />
              <figcaption>{photo}</figcaption>
            </figure>
          ))}
        </div>
      ) : (
        <p className="panel-subtitle">
          No supporting evidence is currently available in this view.
        </p>
      )}
    </section>
  );
}

function ProgressPanel({ claim }: { claim: ClaimRecord }) {
  return (
    <section className="panel">
      <h2 className="panel-title">Claim status</h2>
      <p className="panel-subtitle">
        Current status returned by the claims API
      </p>
      <StatusPill status={claim.status} />
      <p className="panel-subtitle mt-3">
        Submitted: {claim.submitted}
      </p>
    </section>
  );
}
