export function LoadingSpinner({ size = 'md', className = '' }) {
  const dimensions =
    size === 'sm' ? 'h-4 w-4 border-2' : size === 'lg' ? 'h-7 w-7 border-[2.5px]' : 'h-5 w-5 border-2';

  return (
    <span
      role="status"
      aria-label="Loading"
      className={`inline-block animate-spin rounded-full border-current border-t-transparent ${dimensions} ${className}`}
    />
  );
}
