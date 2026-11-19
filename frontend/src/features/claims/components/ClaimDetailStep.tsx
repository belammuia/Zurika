
import type { ApiPolicy, ApiVehicle } from '../../../api';

interface Props {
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

const fieldClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100';

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-2 text-sm">
      <span className="font-semibold text-slate-600">{label}</span>
      {children}
    </label>
  );
}

export default function ClaimDetailsStep(props: Props) {
  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-slate-800">
          01. Incident details
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Tell us which insured vehicle was involved and what happened.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <Field label="Insured vehicle *">
          <select
            className={fieldClass}
            value={props.vehicleId}
            onChange={event => props.onVehicleChange(event.target.value)}
            required
          >
            <option value="">Select a vehicle</option>
            {props.vehicles.map(vehicle => (
              <option key={vehicle.id} value={vehicle.id}>
                {vehicle.name} · {vehicle.registration_number}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Date of incident *">
          <input
            className={fieldClass}
            type="date"
            value={props.incidentDate}
            onChange={event => props.onIncidentDateChange(event.target.value)}
            required
          />
        </Field>

        <Field label="Estimated damage (KSh) *">
          <input
            className={fieldClass}
            type="number"
            min="1"
            placeholder="e.g. 68500"
            value={props.estimatedCost}
            onChange={event => props.onEstimatedCostChange(event.target.value)}
            required
          />
        </Field>

        <Field label="Vehicles involved">
          <input
            className={fieldClass}
            type="number"
            min="1"
            value={props.vehiclesInvolved}
            onChange={event => props.onVehiclesInvolvedChange(event.target.value)}
          />
        </Field>

        <div className="md:col-span-2">
          <Field label="Describe what happened *">
            <textarea
              className={fieldClass}
              rows={5}
              value={props.description}
              onChange={event => props.onDescriptionChange(event.target.value)}
              placeholder="Describe how the incident happened and the damage caused."
              required
            />
          </Field>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
        <h3 className="font-bold text-slate-800">Policy eligibility</h3>

        {props.selectedVehicle ? (
          <p className="mt-2 text-sm text-slate-600">
            {props.selectedVehicle.name} · {props.selectedVehicle.registration_number}
          </p>
        ) : (
          <p className="mt-2 text-sm text-slate-500">No vehicle selected.</p>
        )}

        {props.eligiblePolicies.length > 0 ? (
          <div className="mt-3 space-y-2">
            {props.eligiblePolicies.map(policy => (
              <p key={policy.id} className="text-sm text-slate-600">
                <span className="font-semibold">{policy.policy_number}</span>
                {' · '}{policy.policy_type}
                {' · '}Valid {policy.start_date} to {policy.end_date}
              </p>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-sm text-amber-700">
            No active policy matching this vehicle and incident date was found.
          </p>
        )}
      </div>
    </section>
  );
}
