import { Calendar, Search } from 'lucide-react';

export function PreviewNavbar({
  creatorName,
  username,
  theme,
  activeNav,
  onNavChange,
  onActionNotice,
  onBookSession = null,
  fullPage = false,
}) {
  const navLinks = [
    { id: 'home', label: 'Home' },
    { id: 'exclusive', label: 'Exclusive' },
  ];

  return (
    <header className="sticky top-0 z-10 border-b border-[#E5E7EB] bg-white/95 backdrop-blur-xs">
      <div
        className={`flex items-center justify-between gap-3 py-3 ${
          fullPage ? 'mx-auto max-w-6xl px-4 sm:px-6 lg:px-8' : 'px-4 sm:px-6'
        }`}
      >
        <div className="flex min-w-0 items-center gap-4">
          <span className="truncate text-sm font-bold tracking-tight text-[#111827] sm:text-base">
            {username ? `@${username}` : creatorName}
          </span>

          <nav className="hidden items-center gap-1 sm:flex" aria-label="Preview navigation">
            {navLinks.map((item) => {
              const active = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavChange?.(item.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[#F3F4F6] text-[#111827]'
                      : 'text-[#6B7280] hover:text-[#111827]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onActionNotice?.('Search inside creator posts')}
            aria-label="Search creator site"
            className="rounded-lg p-1.5 text-[#6B7280] transition-colors hover:bg-[#F3F4F6] hover:text-[#111827]"
          >
            <Search size={14} />
          </button>

          {fullPage && onBookSession ? (
            <button
              type="button"
              onClick={onBookSession}
              className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
              style={{ backgroundColor: theme.primary }}
            >
              <Calendar size={13} />
              <span>Book a Session</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onActionNotice?.('Visitor member login')}
                className="rounded-lg px-2.5 py-1 text-xs font-medium text-[#374151] transition-colors hover:bg-[#F3F4F6]"
              >
                Log in
              </button>

              <button
                type="button"
                onClick={() => onActionNotice?.('Membership join flow')}
                className="rounded-lg px-3 py-1 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                style={{ backgroundColor: theme.primary }}
              >
                Join
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
