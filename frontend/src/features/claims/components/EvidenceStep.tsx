
interface Props {
  injury: boolean;
  thirdParty: boolean;
  severeDamage: boolean;
  files: File[];
  onInjuryChange: (value: boolean) => void;
  onThirdPartyChange: (value: boolean) => void;
  onSevereDamageChange: (value: boolean) => void;
  onFilesChange: (value: File[]) => void;
}

export default function EvidenceStep(props: Props) {
  const checkboxClass =
    'h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500';

  const toggleItems = [
    {
      label: 'Someone was injured',
      checked: props.injury,
      onChange: props.onInjuryChange,
    },
    {
      label: 'Another party was involved',
      checked: props.thirdParty,
      onChange: props.onThirdPartyChange,
    },
    {
      label: 'Severe structural damage',
      checked: props.severeDamage,
      onChange: props.onSevereDamageChange,
    },
  ];

  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-slate-800">
          02. Vehicle & evidence
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Provide additional incident information and attach supporting evidence.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {toggleItems.map(item => (
          <label
            key={item.label}
            className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-200 p-4 text-sm text-slate-700 transition hover:bg-slate-50"
          >
            <input
              type="checkbox"
              className={checkboxClass}
              checked={item.checked}
              onChange={event => item.onChange(event.target.checked)}
            />
            {item.label}
          </label>
        ))}
      </div>

      <div className="rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-6">
        <label className="block cursor-pointer text-center">
          <span className="text-3xl">📎</span>
          <span className="mt-3 block font-semibold text-slate-800">
            Upload vehicle photos and supporting documents
          </span>
          <span className="mt-1 block text-sm text-slate-500">
            Include at least one vehicle photo. PDF documents are also accepted.
          </span>

          <input
            type="file"
            accept="image/*,.pdf"
            multiple
            className="mt-4 block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-800 file:px-4 file:py-2 file:font-semibold file:text-white hover:file:bg-slate-700"
            onChange={event =>
              props.onFilesChange([
                ...props.files,
                ...Array.from(event.target.files || []),
              ])
            }
          />
        </label>
      </div>

      {props.files.length > 0 && (
        <div className="rounded-xl border border-slate-200 p-5">
          <h3 className="mb-3 font-bold text-slate-800">
            Attached evidence ({props.files.length})
          </h3>

          <div className="divide-y divide-slate-100">
            {props.files.map((file, index) => (
              <div
                key={`${file.name}-${index}`}
                className="flex items-center justify-between gap-3 py-3 text-sm"
              >
                <span className="min-w-0 truncate text-slate-700">
                  {file.type.startsWith('image/') ? '🖼️' : '📄'} {file.name}
                </span>

                <button
                  type="button"
                  className="shrink-0 font-semibold text-red-600 hover:text-red-800"
                  onClick={() =>
                    props.onFilesChange(
                      props.files.filter((_, i) => i !== index)
                    )
                  }
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
