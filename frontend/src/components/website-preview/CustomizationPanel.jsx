import { Check } from 'lucide-react';
import { FONT_OPTIONS, THEME_OPTIONS } from '../../constants/websiteThemes.js';
import { LoadingSpinner } from '../ui/LoadingSpinner.jsx';

export function CustomizationPanel({
  themeColor,
  fontFamily,
  loading = false,
  saving = false,
  onSelectColor,
  onSelectFont,
}) {
  return (
    <section
      aria-label="Make it yours"
      className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_2px_10px_rgba(17,24,39,0.04)] sm:p-6"
    >
      <div className="mb-5 flex items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-bold tracking-tight text-[#111827] sm:text-lg">
            Make it yours
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#6B7280]">
            Pick a look for your site. You can change this anytime.
          </p>
        </div>

        {saving && (
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-1 text-[11px] font-medium text-[#4B5563]">
            <LoadingSpinner size="sm" />
            <span>Saving</span>
          </span>
        )}
      </div>

      {/* Color Selection: 4 circular color selectors */}
      <div className="mb-6">
        <h3 className="mb-3 text-xs font-semibold text-[#374151]">Color</h3>
        <div className="flex flex-wrap items-center gap-4">
          {THEME_OPTIONS.map((option) => {
            const selected = themeColor === option.id;
            return (
              <button
                key={option.id}
                type="button"
                disabled={loading}
                aria-label={`${option.label} color theme`}
                aria-pressed={selected}
                onClick={() => onSelectColor?.(option.id)}
                className="group flex flex-col items-center gap-1.5 focus:outline-none"
              >
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-full transition-all duration-150 ${
                    selected
                      ? 'ring-2 ring-[#6D28D9] ring-offset-2 ring-offset-white'
                      : 'hover:scale-105'
                  }`}
                  style={{ backgroundColor: option.primary }}
                >
                  {selected && <Check size={14} className="text-white" strokeWidth={2.75} />}
                </span>
                <span
                  className={`text-[11px] font-medium ${
                    selected ? 'text-[#111827]' : 'text-[#6B7280]'
                  }`}
                >
                  {option.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Font Selection: 4 horizontal selectable font cards */}
      <div>
        <h3 className="mb-3 text-xs font-semibold text-[#374151]">Font</h3>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
          {FONT_OPTIONS.map((option) => {
            const selected = fontFamily === option.id;
            return (
              <button
                key={option.id}
                type="button"
                disabled={loading}
                aria-pressed={selected}
                onClick={() => onSelectFont?.(option.id)}
                style={{ fontFamily: option.cssFamily }}
                className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-all duration-150 ${
                  selected
                    ? 'border-[#6D28D9] bg-[#F5F3FF] shadow-[0_0_0_1px_rgba(109,40,217,0.15)]'
                    : 'border-[#E5E7EB] bg-white hover:border-[#D1D5DB] hover:bg-[#F9FAFB]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-lg text-sm font-bold ${
                      selected
                        ? 'bg-[#6D28D9] text-white'
                        : 'bg-[#F3F4F6] text-[#111827]'
                    }`}
                  >
                    Ag
                  </span>
                  <div>
                    <div className="text-xs font-semibold text-[#111827]">{option.label}</div>
                    <div className="text-[11px] text-[#6B7280]">{option.sample}</div>
                  </div>
                </div>

                {selected && (
                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#6D28D9] text-white">
                    <Check size={12} strokeWidth={2.5} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
