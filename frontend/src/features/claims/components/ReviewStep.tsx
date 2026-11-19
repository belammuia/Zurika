
import type { ApiPolicy, ApiVehicle } from '../../../api';
import type { ClaimFormData } from '../hooks/useClaimSubmission';

interface Props {
  selectedVehicle?: ApiVehicle;
  selectedPolicy?: ApiPolicy;
  formData: ClaimFormData;
  onDeclarationChange: (value: boolean) => void;
}

function SummaryItem({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div>
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1 text-sm font-semibold text-slate-800">{value}</p>
    </div>
  );
}

export default function ReviewStep(props: Props) {
  const { formData, selectedVehicle, selectedPolicy } = props;

  return (
    <section className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-slate-800">
          03. Review & submit
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Check your information before submitting your claim.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 p-5">
        <h3 className="mb-5 font-bold text-slate-800">Incident details</h3>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <SummaryItem
            label="Insured vehicle"
            value={selectedVehicle?.name || 'Not selected'}
          />
          <SummaryItem
            label="Registration"
            value={selectedVehicle?.registration_number || '—'}
          />
          <SummaryItem
            label="Policy number"
            value={selectedPolicy?.policy_number || 'No matching policy'}
          />
          <SummaryItem label="Incident date" value={formData.incidentDate} />
          <SummaryItem
            label="Estimated damage"
            value={`KSh ${Number(formData.estimatedCost).toLocaleString('en-KE')}`}
          />
          <SummaryItem
            label="Vehicles involved"
            value={formData.vehiclesInvolved}
          />
        </div>

        <div className="mt-5 border-t border-slate-100 pt-5">
          <p className="text-xs text-slate-500">Incident description</p>
          <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">
            {formData.description}
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 p-5">
        <h3 className="mb-4 font-bold text-slate-800">Incident information</h3>

        <div className="space-y-3 text-sm">
          {[
            ['Injury involved', formData.injury],
            ['Third party involved', formData.thirdParty],
            ['Severe structural damage', formData.severeDamage],
          ].map(([label, value]) => (
            <div key={String(label)} className="flex justify-between gap-3">
              <span className="text-slate-600">{label}</span>
              <span className="font-semibold text-slate-800">
                {value ? 'Yes' : 'No'}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 p-5">
        <h3 className="mb-3 font-bold text-slate-800">
          Supporting evidence ({formData.files.length})
        </h3>

        {formData.files.map((file, index) => (
          <p
            key={`${file.name}-${index}`}
            className="py-2 text-sm text-slate-600"
          >
            {file.type.startsWith('image/') ? '🖼️' : '📄'} {file.name}
          </p>
        ))}
      </div>

      <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-5 text-sm leading-6 text-slate-700">
        <input
          type="checkbox"
          className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          checked={formData.declaration}
          onChange={event => props.onDeclarationChange(event.target.checked)}
        />

        <span>
          I declare that the information provided is true and complete to the
          best of my knowledge. I consent to the use of these details and
          documents to process this claim.
        </span>
      </label>
    </section>
  );
}
