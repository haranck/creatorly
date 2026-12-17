export function FormField({
  label,
  htmlFor,
  action = null,
  hint = '',
  error = '',
  success = '',
  required = false,
  children,
}) {
  return (
    <div className="flex flex-col gap-1.5">
      {(label || action) && (
        <div className="flex items-center justify-between gap-2">
          {label && (
            <label htmlFor={htmlFor} className="text-[13px] font-medium text-[#171717]">
              {label}
              {required && <span className="ml-0.5 text-[#8A877F]">*</span>}
            </label>
          )}
          {action}
        </div>
      )}
      {children}
      {error ? (
        <p className="text-xs font-medium text-[#b91c1c]">{error}</p>
      ) : success ? (
        <p className="text-xs font-medium text-[#166534]">{success}</p>
      ) : hint ? (
        <p className="text-xs text-[#8A877F]">{hint}</p>
      ) : null}
    </div>
  );
}
