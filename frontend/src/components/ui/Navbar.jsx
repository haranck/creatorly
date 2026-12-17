import { Menu } from 'lucide-react';
import { Link } from 'react-router-dom';

export function BrandLogo({ to = '/' }) {
  const content = (
    <span className="inline-flex items-center gap-2.5 text-base font-semibold tracking-tight text-[#171717]">
      <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#171717] text-xs font-bold text-[#E8DDCA]">
        C
      </span>
      <span>Creatorly</span>
    </span>
  );

  if (to) {
    return <Link to={to}>{content}</Link>;
  }
  return content;
}

export function Navbar({ rightSlot = null, onMenuToggle = null, title = '' }) {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#E5E0D6] bg-[#FCFBF8]/90 px-4 backdrop-blur-md sm:px-6">
      <div className="flex items-center gap-3">
        {onMenuToggle && (
          <button
            type="button"
            onClick={onMenuToggle}
            aria-label="Toggle navigation menu"
            className="rounded-lg border border-[#E5E0D6] bg-[#FCFBF8] p-2 text-[#171717] transition-colors hover:bg-[#F7F4ED] lg:hidden"
          >
            <Menu size={18} />
          </button>
        )}
        {title ? (
          <span className="text-sm font-semibold text-[#171717] sm:text-base">{title}</span>
        ) : (
          <BrandLogo />
        )}
      </div>

      {rightSlot && <div className="flex items-center gap-2.5">{rightSlot}</div>}
    </header>
  );
}
