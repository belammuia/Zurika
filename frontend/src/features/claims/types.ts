import type { ApiPolicy, ApiVehicle } from '../../api';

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

export interface ClaimDetailsStepProps {
  vehicles: ApiVehicle[];
  eligiblePolicies: ApiPolicy[];
  selectedVehicle?: ApiVehicle;
  vehicleId: string;
  incidentDate: string;
  estimatedCost: string;
  description: string;
  vehiclesInvolved: string;
  onVehicleChange: (value: string) => void;
  onIncidentDateChange: (value: string) => void;
  onEstimatedCostChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  onVehiclesInvolvedChange: (value: string) => void;
}

export interface EvidenceStepProps {
  injury: boolean;
  thirdParty: boolean;
  severeDamage: boolean;
  files: File[];
  onInjuryChange: (value: boolean) => void;
  onThirdPartyChange: (value: boolean) => void;
  onSevereDamageChange: (value: boolean) => void;
  onFilesChange: (files: File[]) => void;
}

export interface ReviewStepProps {
  selectedVehicle?: ApiVehicle;
  selectedPolicy?: ApiPolicy;
  formData: ClaimFormData;
  onDeclarationChange: (value: boolean) => void;
}