
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useWorkspace } from '../context/useWorkspace';
import { ROLES } from '../constants/roles';
import { formatPayoutStatus, money } from '../utils/format';
import {
  reviewClaim,
  getSupportingDocumentFile,
  getDocumentRequests,
  requestMoreInformation,
  uploadAdditionalDocuments,
} from '../api';
import { PriorityPill, StatusPill, Toast } from '../components/ui';

export default function ClaimDetail() {
  const { id } = useParams();
  const { role, claims, refreshClaims } = useWorkspace();

  const claim = claims.find(record => record.id === id);
  const customer = role === ROLES.CUSTOMER;

  const [comment, setComment] = useState('');
  const [toast, setToast] = useState('');
  const [busy, setBusy] = useState(false);
  const [decisionRecorded, setDecisionRecorded] = useState(false);

  const [documentRequests, setDocumentRequests] = useState([]);
  const [requestDescription, setRequestDescription] = useState('');
  const [selectedFiles, setSelectedFiles] = useState({});

  useEffect(() => {
    if (!claim?.backendId) return;

    let active = true;

    getDocumentRequests(claim.backendId)
      .then(data => {
        if (active) {
          setDocumentRequests(
            Array.isArray(data) ? data : data.results || []
          );
        }
      })
      .catch(error => {
        if (active) {
          setToast(error.message || 'Unable to load document requests.');
        }
      });

    return () => {
      active = false;
    };
  }, [claim?.backendId]);

  if (!claim) {
    return (
      <div className="page-wrap">
        <div className="panel">
          <h1 className="panel-title">Claim not found</h1>
          <Link to="/claims" className="text-link">
            Back to claims
          </Link>
        </div>
      </div>
    );
  }

  async function decide(decision) {
    if (busy) return;

    if (!comment.trim()) {
      setToast('Add an officer comment before recording this decision.');
      return;
    }

    if (!claim.backendId) {
      setToast('This action is not available for this claim.');
      return;
    }

    if (claim.canDecide === false) {
      setToast('You are not authorised to make a decision on this claim.');
      return;
    }

    setBusy(true);

    try {
      await reviewClaim(claim.backendId, decision, comment.trim());

      setComment('');
      setDecisionRecorded(true);

      await refreshClaims();
      setToast(`Claim ${claim.id} ${decision}.`);
    } catch (error) {
      setToast(
        error instanceof Error
          ? error.message
          : 'Unable to update this claim.'
      );
    } finally {
      setBusy(false);
    }
  }

  async function submitDocumentRequest() {
    if (!requestDescription.trim() || busy) return;

    setBusy(true);

    try {
      await requestMoreInformation(
        claim.backendId,
        requestDescription.trim()
      );

      setRequestDescription('');

      const updated = await getDocumentRequests(claim.backendId);
      setDocumentRequests(
        Array.isArray(updated) ? updated : updated.results || []
      );

      await refreshClaims();

      setToast('Additional document request sent.');
    } catch (error) {
      setToast(error.message || 'Unable to submit document request.');
    } finally {
      setBusy(false);
    }
  }

  async function submitAdditionalDocuments(requestId) {
    const files = selectedFiles[requestId];

    if (!files?.length || busy) {
      setToast('Select at least one image to upload.');
      return;
    }

    setBusy(true);

    try {
      await uploadAdditionalDocuments(
        claim.backendId,
        requestId,
        Array.from(files)
      );

      setSelectedFiles(previous => ({
        ...previous,
        [requestId]: [],
      }));

      const updated = await getDocumentRequests(claim.backendId);
      setDocumentRequests(
        Array.isArray(updated) ? updated : updated.results || []
      );

      await refreshClaims();

      setToast('Additional documents uploaded successfully.');
    } catch (error) {
      setToast(error.message || 'Unable to upload documents.');
    } finally {
      setBusy(false);
    }
  }

  const decided =
    claim.status === 'Approved' || claim.status === 'Rejected';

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
                <DetailField
                  label="Estimated damage (KSh)"
                  value={money(claim.amount)}
                />
                <DetailField label="Priority" value={claim.priority} />
                <DetailField
                  label="Injury involved"
                  value={claim.injury ? 'Yes' : 'No'}
                />
                <DetailField
                  label="Third party involved"
                  value={claim.thirdParty ? 'Yes' : 'No'}
                />
              </div>

              <div className="detail-description">
                <span className="detail-label">Incident description</span>
                <p>{claim.description}</p>
              </div>
            </section>

            <EvidencePanel claim={claim} />

            <DocumentWorkflowPanel
              customer={customer}
              documentRequests={documentRequests}
              requestDescription={requestDescription}
              setRequestDescription={setRequestDescription}
              selectedFiles={selectedFiles}
              setSelectedFiles={setSelectedFiles}
              loading={busy}
              onRequest={submitDocumentRequest}
              onUpload={submitAdditionalDocuments}
            />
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
                <DetailField
                  label="Claimant ID"
                  value={`User #${claim.claimant}`}
                />
                <DetailField label="Insured vehicle" value={claim.vehicle} />
                <DetailField label="Vehicle plate" value={claim.registration} />
                <DetailField
                  label="Estimated damage (KSh)"
                  value={money(claim.amount)}
                />
                <DetailField label="Incident date" value={claim.incidentDate} />
                <DetailField
                  label="Severity"
                  value={claim.severity || 'Not provided'}
                />
                <DetailField label="Priority" value={claim.priority} />
                <DetailField label="Queue" value={claim.queue} />
                <DetailField
                  label="Vehicles involved"
                  value={String(claim.vehiclesInvolved ?? 'Not provided')}
                />
                <DetailField
                  label="Injury involved"
                  value={claim.injury ? 'Yes' : 'No'}
                />
                <DetailField
                  label="Third party involved"
                  value={claim.thirdParty ? 'Yes' : 'No'}
                />
                <DetailField
                  label="Severe structural damage"
                  value={
                    claim.severeStructuralDamage === undefined
                      ? 'Not provided'
                      : claim.severeStructuralDamage
                        ? 'Yes'
                        : 'No'
                  }
                />
                <DetailField
                  label="Multiple policies"
                  value={claim.multiPolicyFlag ? 'Yes' : 'No'}
                />
                <DetailField
                  label="Assigned officer"
                  value={claim.officer}
                />
                <DetailField
                  label="Decision source"
                  value={claim.decisionSource || 'Not decided'}
                />
                <DetailField
                  label="Payout status"
                  value={formatPayoutStatus(claim.payoutStatus)}
                />
              </div>
            </section>

            <section className="panel">
              <h2 className="panel-title">Incident description</h2>
              <p className="long-description">{claim.description}</p>
            </section>

            <EvidencePanel claim={claim} />

            <DocumentWorkflowPanel
              customer={customer}
              documentRequests={documentRequests}
              requestDescription={requestDescription}
              setRequestDescription={setRequestDescription}
              selectedFiles={selectedFiles}
              setSelectedFiles={setSelectedFiles}
              loading={busy}
              onRequest={submitDocumentRequest}
              onUpload={submitAdditionalDocuments}
            />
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

              {decisionRecorded && decided && (
                <div className="notice notice-info" role="status">
                  <span className="notice-icon">✓</span>
                  <div>
                    <strong>
                      Claim {claim.id} is now {claim.status}
                    </strong>
                    {claim.status === 'Approved' && (
                      <p>
                        Payout status:{' '}
                        {formatPayoutStatus(claim.payoutStatus)}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {claim.canDecide === false ? (
                <p className="field-hint">
                  {decided
                    ? `This claim has been ${claim.status.toLowerCase()}.`
                    : 'You cannot decide this claim with your current assignment or claim status.'}
                </p>
              ) : (
                <>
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

                  <div className="action-pair">
                    <button
                      type="button"
                      className="btn-primary"
                      disabled={busy}
                      onClick={() => decide('approved')}
                    >
                      ✓ &nbsp; Approve
                    </button>

                    <button
                      type="button"
                      className="btn-danger"
                      disabled={busy}
                      onClick={() => decide('rejected')}
                    >
                      × &nbsp; Reject
                    </button>
                  </div>
                </>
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

function DetailField({ label, value }) {
  return (
    <div>
      <span className="detail-label">{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function EvidencePanel({ claim }) {
  const [files, setFiles] = useState({});
  const [loading, setLoading] = useState({});
  const [errors, setErrors] = useState({});

  const documents = claim.documents || [];

  useEffect(() => {
    return () => {
      Object.values(files).forEach(url => URL.revokeObjectURL(url));
    };
  }, [files]);

  async function loadDocument(document) {
    if (files[document.id] || loading[document.id]) return;

    setLoading(previous => ({
      ...previous,
      [document.id]: true,
    }));

    try {
      const blob = await getSupportingDocumentFile(document.id);
      const url = URL.createObjectURL(blob);

      setFiles(previous => ({
        ...previous,
        [document.id]: url,
      }));

      setErrors(previous => ({
        ...previous,
        [document.id]: '',
      }));
    } catch (error) {
      setErrors(previous => ({
        ...previous,
        [document.id]:
          error.message || 'Unable to load this document.',
      }));
    } finally {
      setLoading(previous => ({
        ...previous,
        [document.id]: false,
      }));
    }
  }

  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2 className="panel-title">Supporting evidence</h2>
          <p className="panel-subtitle">
            Documents submitted with this claim.
          </p>
        </div>
      </div>

      {documents.length > 0 ? (
        <div className="photo-grid">
          {documents.map(document => (
            <figure key={document.id}>
              {files[document.id] ? (
                <img
                  src={files[document.id]}
                  alt={`Supporting document ${document.id}`}
                />
              ) : (
                <div className="evidence-placeholder">
                  <span>
                    {loading[document.id]
                      ? 'Loading document...'
                      : 'Document preview'}
                  </span>

                  <button
                    type="button"
                    className="btn-primary"
                    disabled={loading[document.id]}
                    onClick={() => loadDocument(document)}
                  >
                    {loading[document.id] ? 'Loading...' : 'View document'}
                  </button>
                </div>
              )}

              <figcaption>
                {(document.documentType || 'Supporting document')
                  .replaceAll('_', ' ')}
              </figcaption>

              {errors[document.id] && (
                <p className="field-hint">{errors[document.id]}</p>
              )}
            </figure>
          ))}
        </div>
      ) : (
        <p className="panel-subtitle">
          No supporting evidence has been uploaded.
        </p>
      )}
    </section>
  );
}

function DocumentWorkflowPanel({
  customer,
  documentRequests,
  requestDescription,
  setRequestDescription,
  selectedFiles,
  setSelectedFiles,
  loading,
  onRequest,
  onUpload,
}) {
  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2 className="panel-title">Additional information</h2>
          <p className="panel-subtitle">
            Document requests and responses for this claim.
          </p>
        </div>
      </div>

      {!customer && (
        <div className="document-request-form">
          <label className="field">
            <span>Request additional documents</span>
            <textarea
              rows={3}
              value={requestDescription}
              onChange={event => setRequestDescription(event.target.value)}
              placeholder="Explain which documents the claimant needs to provide."
            />
          </label>

          <button
            type="button"
            className="btn-primary"
            disabled={loading || !requestDescription.trim()}
            onClick={onRequest}
          >
            {loading ? 'Sending...' : 'Request information'}
          </button>
        </div>
      )}

      <div className="document-request-list">
        {documentRequests.length === 0 ? (
          <p className="panel-subtitle">
            No additional document requests have been made.
          </p>
        ) : (
          documentRequests.map(item => (
            <div className="document-request-item" key={item.id}>
              <div className="document-request-header">
                <strong>Request #{item.id}</strong>
                <span className={`request-status ${item.status}`}>
                  {item.status}
                </span>
              </div>

              <p>{item.description}</p>

              <small>
                Requested: {new Date(item.created_at).toLocaleString()}
              </small>

              {item.fulfilled_at && (
                <small>
                  Fulfilled: {new Date(item.fulfilled_at).toLocaleString()}
                </small>
              )}

              <p className="field-hint">
                {item.documents?.length || 0} document(s) submitted
              </p>

              {customer && item.status === 'pending' && (
                <div className="additional-upload">
                  <label className="field">
                    <span>Upload requested documents</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={event =>
                        setSelectedFiles(previous => ({
                          ...previous,
                          [item.id]: event.target.files,
                        }))
                      }
                    />
                  </label>

                  <button
                    type="button"
                    className="btn-primary"
                    disabled={
                      loading || !(selectedFiles[item.id]?.length)
                    }
                    onClick={() => onUpload(item.id)}
                  >
                    {loading ? 'Uploading...' : 'Submit documents'}
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </section>
  );
}

function ProgressPanel({ claim }) {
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
