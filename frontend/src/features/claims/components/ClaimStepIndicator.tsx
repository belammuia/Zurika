const steps = [
  'Incident details',
  'Vehicle & evidence',
  'Review & submit',
];

interface Props {
  currentStep: number;
}

export default function ClaimStepIndicator({ currentStep }: Props) {
  return (
    <div className="mb-6 grid grid-cols-3 gap-2 rounded-lg border border-slate-200 bg-white p-5">
      {steps.map((label, index) => {
        const number = index + 1;
        const complete = currentStep > number;
        const active = currentStep === number;
        const reached = currentStep >= number;

        return (
          <div key={label} className="min-w-0">
            {/* Step number and label */}
            <div className="mb-3 flex min-h-8 items-center gap-3">
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                  reached
                    ? 'bg-[#17212f] text-white'
                    : 'bg-slate-200 text-slate-500'
                }`}
              >
                {complete ? '✓' : number}
              </div>

              <span
                className={`text-sm ${
                  active
                    ? 'font-bold text-[#17212f]'
                    : reached
                      ? 'font-medium text-slate-800'
                      : 'text-slate-500'
                }`}
              >
                {label}
              </span>
            </div>

            {/* Horizontal progress line */}
            <div
              className={`h-1 w-full rounded-full ${
                reached ? 'bg-[#17212f]' : 'bg-slate-200'
              }`}
            />
          </div>
        );
      })}
    </div>
  );
}