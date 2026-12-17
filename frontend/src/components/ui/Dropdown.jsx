import { ChevronDown } from 'lucide-react';

export function Dropdown({
  options = [],
  value,
  onChange,
  ariaLabel = 'Select option',
  className = '',
}) {
  return (
    <div className={`relative inline-flex items-center ${className}`}>
      <select
        aria-label={ariaLabel}
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        className="appearance-none rounded-[10px] border border-[#E5E0D6] bg-[#FCFBF8] py-2.5 pl-3 pr-8 text-sm font-medium text-[#171717] transition-colors hover:border-[#cfc8bb] focus:border-[#171717] focus:outline-none focus:ring-2 focus:ring-[#171717]/10"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      <ChevronDown
        size={15}
        className="pointer-events-none absolute right-2.5 text-[#8A877F]"
      />
    </div>
  );
}
