export function Input({
  error = false,
  prefix = null,
  suffix = null,
  className = '',
  ...props
}) {
  return (
    <div className="relative flex items-center">
      {prefix && (
        <span className="pointer-events-none absolute left-3.5 text-sm font-medium text-[#8A877F]">
          {prefix}
        </span>
      )}
      <input
        className={`w-full rounded-[10px] border bg-[#FCFBF8] px-3.5 py-2.5 text-sm text-[#171717] placeholder:text-[#8A877F]/75 transition-colors duration-150 focus:outline-none focus:ring-2 ${
          error
            ? 'border-[#b91c1c] bg-[#fef2f2]/40 focus:border-[#b91c1c] focus:ring-[#b91c1c]/15'
            : 'border-[#E5E0D6] hover:border-[#cfc8bb] focus:border-[#171717] focus:ring-[#171717]/10'
        } ${prefix ? 'pl-8' : ''} ${suffix ? 'pr-11' : ''} ${className}`}
        {...props}
      />
      {suffix && <div className="absolute right-2.5 flex items-center">{suffix}</div>}
    </div>
  );
}
