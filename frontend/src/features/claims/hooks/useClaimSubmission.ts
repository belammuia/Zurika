
import { useEffect, useMemo, useState } from 'react';
import { useWorkspace } from '../../../App';
import {
  getPolicies,
  getVehicles,
  submitClaim,
  type ApiPolicy,
  type ApiVehicle,
} from '../../../api';

export interface ClaimFormData {
  vehicleId: string;
  incidentDate: string;
  estimatedCost: string;
  description: string;
  vehiclesInvolved: string;
  injury: boolean;
  thirdParty: boolean;
  severeDamage: boolean;
  files: File[];
  declaration: boolean;
}

const initialFormData: ClaimFormData = {
  vehicleId: '',
  incidentDate: '',
  estimatedCost: '',
  description: '',
  vehiclesInvolved: '1',
  injury: false,
  thirdParty: false,
  severeDamage: false,
  files: [],
  declaration: false,
};

export default function useClaimSubmission() {
  const { refreshClaims } = useWorkspace();

  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState<ClaimFormData>(initialFormData);
  const [vehicles, setVehicles] = useState<ApiVehicle[]>([]);
  const [policies, setPolicies] = useState<ApiPolicy[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [submittedId, setSubmittedId] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;

    Promise.all([getVehicles(), getPolicies()])
      .then(([vehicleRows, policyRows]) => {
        if (cancelled) return;

        setVehicles(vehicleRows);
        setPolicies(policyRows);

        if (vehicleRows.length) {
          setFormData(current => ({
            ...current,
            vehicleId: String(vehicleRows[0].id),
          }));
        }
      })
      .catch(err => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load vehicles and policies.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const selectedVehicle = useMemo(
    () => vehicles.find(vehicle => vehicle.id === Number(formData.vehicleId)),
    [vehicles, formData.vehicleId]
  );

  const eligiblePolicies = useMemo(
    () =>
      policies.filter(policy =>
        policy.status === 'active' &&
        policy.vehicle === Number(formData.vehicleId) &&
        (!formData.incidentDate ||
          (policy.start_date <= formData.incidentDate &&
            policy.end_date >= formData.incidentDate))
      ),
    [policies, formData.vehicleId, formData.incidentDate]
  );

  const selectedPolicy = eligiblePolicies[0];

  function updateField<K extends keyof ClaimFormData>(
    field: K,
    value: ClaimFormData[K]
  ) {
    setFormData(current => ({ ...current, [field]: value }));
    setError('');
  }

  function validateStepOne() {
    if (
      !formData.vehicleId ||
      !formData.incidentDate ||
      !formData.description.trim() ||
      Number(formData.estimatedCost) <= 0 ||
      Number(formData.vehiclesInvolved) < 1
    ) {
      setError('Please complete all required incident details.');
      return false;
    }

    if (!eligiblePolicies.length) {
      setError('No eligible active policy was found for this vehicle and date.');
      return false;
    }

    return true;
  }

  function validateStepTwo() {
    if (!formData.files.length) {
      setError('Please attach supporting evidence.');
      return false;
    }

    if (!formData.files.some(file => file.type.startsWith('image/'))) {
      setError('Please include at least one vehicle photo.');
      return false;
    }

    return true;
  }

  function nextStep() {
    const valid = step === 1 ? validateStepOne() : validateStepTwo();

    if (!valid) return;

    setError('');
    setStep(current => Math.min(current + 1, 3));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function previousStep() {
    setError('');
    setStep(current => Math.max(current - 1, 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function submit() {
    if (busy) return;

    if (!formData.declaration) {
      setError('Please confirm your declaration before submitting.');
      return;
    }

    if (!validateStepOne() || !validateStepTwo()) {
      setStep(1);
      return;
    }

    setBusy(true);
    setError('');

    try {
      const result = await submitClaim({
        vehicle: Number(formData.vehicleId),
        incident_date: formData.incidentDate,
        description: formData.description.trim(),
        estimated_cost: Number(formData.estimatedCost),
        vehicles_involved: Number(formData.vehiclesInvolved),
        has_injury: formData.injury,
        third_party_involved: formData.thirdParty,
        severe_structural_damage: formData.severeDamage,
        documents: formData.files,
      });

      await refreshClaims();
      setSubmittedId(result.id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to submit your claim.'
      );
    } finally {
      setBusy(false);
    }
  }

  return {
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
  };
}
