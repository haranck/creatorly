import { LoadingSpinner } from './LoadingSpinner.jsx';

const VARIANT_CLASSES = {
  primary:
    'bg-[#171717] text-[#FCFBF8] hover:bg-[#242424] active:bg-[#171717] border border-[#171717] shadow-[0_1px_2px_rgba(23,23,23,0.08)]',
  secondary:
    'bg-[#FCFBF8] text-[#171717] hover:bg-[#F7F4ED] border border-[#E5E0D6] shadow-[0_1px_2px_rgba(23,23,23,0.04)]',
  beige:
    'bg-[#E8DDCA] text-[#171717] hover:bg-[#dfd1ba] border border-[#d8cbb4]',
  ghost:
    'bg-transparent text-[#8A877F] hover:text-[#171717] hover:bg-[#EFEAE0] border border-transparent',
  danger:
    'bg-[#b91c1c] text-[#FCFBF8] hover:bg-[#991b1b] border border-[#b91c1c]',
};

const SIZE_CLASSES = {
  sm: 'px-3 py-2 text-xs rounded-lg',
  md: 'px-4 py-2.5 text-sm rounded-[10px]',
  lg: 'px-5 py-3 text-sm rounded-[10px]',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  fullWidth = false,
  className = '',
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171717]/25 disabled:cursor-not-allowed disabled:opacity-55 ${
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary
      } ${SIZE_CLASSES[size] || SIZE_CLASSES.md} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...props}
    >
      {loading && <LoadingSpinner size="sm" />}
      {children}
    </button>
  );
}
