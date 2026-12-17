import { Check } from 'lucide-react';

const STEPS = [
  { id: 'auth', label: 'Account' },
  { id: 'profile', label: 'Profile Settings' },
  { id: 'website', label: 'Create Website' },
  { id: 'dashboard', label: 'Dashboard' },
];

export function OnboardingStepper({ currentStep }) {
  const currentIndex = STEPS.findIndex((s) => s.id === currentStep);

  return (
    <nav className="stepper-bar" aria-label="Onboarding progress">
      {STEPS.map((step, index) => {
        const isDone = index < currentIndex;
        const isActive = index === currentIndex;
        return (
          <div key={step.id} className="stepper-item">
            <div
              className={`stepper-circle ${isDone ? 'done' : ''} ${isActive ? 'active' : ''}`}
            >
              {isDone ? <Check size={14} /> : index + 1}
            </div>
            <span className={`stepper-label ${isActive ? 'active' : ''} ${isDone ? 'done' : ''}`}>
              {step.label}
            </span>
            {index < STEPS.length - 1 && (
              <div className={`stepper-line ${isDone ? 'done' : ''}`} />
            )}
          </div>
        );
      })}
    </nav>
  );
}
