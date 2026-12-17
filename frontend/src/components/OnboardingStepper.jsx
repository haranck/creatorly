import { Check } from 'lucide-react';

const STEPS = [
  { id: 'auth', label: 'Account' },
  { id: 'profile', label: 'Profile' },
  { id: 'website', label: 'Website' },
  { id: 'dashboard', label: 'Dashboard' },
];

export function OnboardingStepper({ currentStep }) {
  const currentIndex = STEPS.findIndex((s) => s.id === currentStep);

  return (
    <nav
      className="mx-auto flex w-full max-w-2xl flex-wrap items-center justify-center gap-2 px-4 pt-6 sm:gap-3"
      aria-label="Onboarding progress"
    >
      {STEPS.map((step, index) => {
        const isDone = index < currentIndex;
        const isActive = index === currentIndex;
        return (
          <div key={step.id} className="flex items-center gap-2">
            <span
              className={`inline-flex h-6 w-6 items-center justify-center rounded-full border text-xs font-semibold transition-colors ${
                isDone
                  ? 'border-[#171717] bg-[#E8DDCA] text-[#171717]'
                  : isActive
                    ? 'border-[#171717] bg-[#171717] text-[#FCFBF8]'
                    : 'border-[#E5E0D6] bg-[#FCFBF8] text-[#8A877F]'
              }`}
            >
              {isDone ? <Check size={13} strokeWidth={2.5} /> : index + 1}
            </span>
            <span
              className={`text-xs font-medium sm:text-[13px] ${
                isActive ? 'text-[#171717]' : isDone ? 'text-[#242424]' : 'text-[#8A877F]'
              }`}
            >
              {step.label}
            </span>
            {index < STEPS.length - 1 && (
              <span
                className={`hidden h-px w-6 sm:inline-block ${
                  isDone ? 'bg-[#171717]' : 'bg-[#E5E0D6]'
                }`}
              />
            )}
          </div>
        );
      })}
    </nav>
  );
}
