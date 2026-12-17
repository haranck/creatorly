import { useEffect, useState } from 'react';

export function Avatar({ src = '', name = '', size = 'md', className = '' }) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [src]);

  const sizeClasses =
    size === 'sm'
      ? 'h-9 w-9 text-xs'
      : size === 'lg'
        ? 'h-20 w-20 text-xl'
        : size === 'xl'
          ? 'h-24 w-24 text-2xl'
          : 'h-12 w-12 text-sm';

  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  const initials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
      : (parts[0]?.slice(0, 2) || 'CR').toUpperCase();

  if (src && !imgError) {
    return (
      <img
        src={src}
        alt={name || 'Creator avatar'}
        onError={() => setImgError(true)}
        className={`rounded-full border border-[#E5E0D6] object-cover bg-[#E8DDCA] shrink-0 ${sizeClasses} ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={name || 'Creator avatar'}
      className={`inline-flex shrink-0 items-center justify-center rounded-full border border-[#E5E0D6] bg-[#E8DDCA] font-semibold text-[#171717] ${sizeClasses} ${className}`}
    >
      {initials}
    </div>
  );
}
