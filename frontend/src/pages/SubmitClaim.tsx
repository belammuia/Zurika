
import { Link, useNavigate } from 'react-router-dom';
import useClaimSubmission from '../features/claims/hooks/useClaimSubmission';
import ClaimStepIndicator from '../features/claims/components/ClaimStepIndicator';
import ClaimDetailsStep from '../features/claims/components/ClaimDetailStep';
import EvidenceStep from '../features/claims/components/EvidenceStep';
import ReviewStep from '../features/claims/components/ReviewStep';

export default function SubmitClaim() {
  const navigate = useNavigate();

  const {
    step,
    formData,
    vehicles,
    eligiblePolicies,
    selectedVehicle,
    selectedPolicy,
    loading,
    busy,
    error,
    submittedId,
    updateField,
    nextStep,
    previousStep,
    submit,
  } = useClaimSubmission();

  if (submittedId !== null) {
    const submittedAt = new Date().toLocaleString('en-KE', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });

    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">

        {/* Success heading */}
        <div className="flex flex-col items-center text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-3xl font-bold text-emerald-700">
            ✓
          </div>

          <h1 className="text-2xl font-bold text-slate-900">
            Your claim has been received
          </h1>

          <p className="mt-2 text-sm leading-6 text-slate-500">
            Your claim has been successfully submitted and is awaiting review
            by our claims team.
          </p>
        </div>

        {/* Claim reference */}
        <div className="mt-8 rounded-lg border border-slate-200 bg-slate-50 p-5">
          <p className="text-sm text-slate-500">
            Your Claim Support Ticket Number
          </p>

          <p className="mt-2 text-xl font-bold text-slate-900">
            #{submittedId}
          </p>

          <div className="mt-4 flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-amber-500" />
            <span className="text-sm font-medium text-amber-700">
              Submitted · Awaiting review
            </span>
          </div>
        </div>

        {/* Submission details */}
        <div className="mt-6 space-y-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
              Submission date
            </p>
            <p className="mt-1 text-sm font-medium text-slate-800">
              {submittedAt}
            </p>
          </div>

          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
              Vehicle
            </p>
            <p className="mt-1 text-sm font-medium text-slate-800">
              {selectedVehicle?.name || 'Vehicle'}
              {selectedVehicle?.registration_number
                ? ` · ${selectedVehicle.registration_number}`
                : ''}
            </p>
          </div>

          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
              Policy number
            </p>
            <p className="mt-1 text-sm font-medium text-slate-800">
              {selectedPolicy?.policy_number || 'Not available'}
            </p>
          </div>
        </div>

        <div className="my-7 border-t border-slate-200" />

        {/* Next steps */}
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            What happens next?
          </h2>

          <p className="mt-2 text-sm leading-6 text-slate-500">
            A claims officer will review your submission and supporting
            evidence. They may contact you if additional information is
            required. You can track the progress of your claim from My Claims.
          </p>
        </div>

        {/* Actions */}
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link
            to="/claims"
            className="rounded-lg bg-blue-600 px-5 py-3 text-center text-sm font-semibold text-white hover:bg-blue-700"
          >
            View my claims →
          </Link>

          <Link
            to="/dashboard"
            className="rounded-lg border border-slate-300 px-5 py-3 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Back to dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <div>
        <p className="text-sm text-slate-500">
          Motor insurance / File a Claim
        </p>

        <h1 className="mt-2 text-2xl font-bold text-slate-900">
          File a Claim
        </h1>

        <p className="mt-1 text-sm text-slate-500">
          Complete the three steps below to submit your motor insurance claim.
        </p>
      </div>

      <ClaimStepIndicator currentStep={step} />

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        {loading ? (
          <p className="py-10 text-center text-sm text-slate-500">
            Loading your vehicles and policies...
          </p>
        ) : (
          <form
            onSubmit={event => {
              event.preventDefault();
              void submit();
            }}
          >
            {error && (
              <div
                role="alert"
                className="mb-6 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-800"
              >
                {error}
              </div>
            )}

            {step === 1 && (
              <ClaimDetailsStep
                vehicles={vehicles}
                eligiblePolicies={eligiblePolicies}
                selectedVehicle={selectedVehicle}
                vehicleId={formData.vehicleId}
                incidentDate={formData.incidentDate}
                estimatedCost={formData.estimatedCost}
                description={formData.description}
                vehiclesInvolved={formData.vehiclesInvolved}
                onVehicleChange={value => updateField('vehicleId', value)}
                onIncidentDateChange={value =>
                  updateField('incidentDate', value)
                }
                onEstimatedCostChange={value =>
                  updateField('estimatedCost', value)
                }
                onDescriptionChange={value =>
                  updateField('description', value)
                }
                onVehiclesInvolvedChange={value =>
                  updateField('vehiclesInvolved', value)
                }
              />
            )}

            {step === 2 && (
              <EvidenceStep
                injury={formData.injury}
                thirdParty={formData.thirdParty}
                severeDamage={formData.severeDamage}
                files={formData.files}
                onInjuryChange={value => updateField('injury', value)}
                onThirdPartyChange={value =>
                  updateField('thirdParty', value)
                }
                onSevereDamageChange={value =>
                  updateField('severeDamage', value)
                }
                onFilesChange={value => updateField('files', value)}
              />
            )}

            {step === 3 && (
              <ReviewStep
                selectedVehicle={selectedVehicle}
                selectedPolicy={selectedPolicy}
                formData={formData}
                onDeclarationChange={value =>
                  updateField('declaration', value)
                }
              />
            )}

            <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-5">
              {step === 1 ? (
                <button
                  type="button"
                  onClick={() => navigate('/claims')}
                  className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
              ) : (
                <button
                  type="button"
                  onClick={previousStep}
                  disabled={busy}
                  className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  ← Back
                </button>
              )}

              {step < 3 ? (
                <button
                  type="button"
                  onClick={nextStep}
                  className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  Continue →
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={busy || !formData.declaration}
                  className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busy ? 'Submitting…' : 'Submit claim'}
                </button>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
