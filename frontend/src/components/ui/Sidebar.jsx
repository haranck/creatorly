import { useState } from 'react';
import {
  BarChart3,
  Briefcase,
  Calendar,
  CalendarClock,
  ChevronRight,
  ChevronsUpDown,
  GraduationCap,
  Home,
  LogOut,
  MessageSquare,
  Palette,
  Send,
  UserPen,
  Wallet,
  X,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { resolveAssetUrl } from '../../api/client.js';
import { Avatar } from './Avatar.jsx';

export function Sidebar({
  creator,
  mobileOpen,
  onClose,
  onLogout,
  onNavigateGuard = null,
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  const fullName = `${creator?.firstName || ''} ${creator?.lastName || ''}`.trim() || 'Creator';
  const subLabel = creator?.email || creator?.phone || '';
  const username = creator?.username || '';
  const publicPath = username ? `/c/${username}` : null;

  const isBookingsActive =
    location.pathname.startsWith('/dashboard/bookings') ||
    location.pathname.startsWith('/dashboard/availability');

  const sections = [
    {
      title: 'OVERVIEW',
      items: [
        { label: 'Home', to: '/dashboard', icon: Home, active: location.pathname === '/dashboard' },
        {
          label: 'Bookings',
          to: '/dashboard/bookings',
          icon: Calendar,
          active: isBookingsActive,
        },
        {
          label: 'Messages',
          to: '/dashboard/messages',
          icon: MessageSquare,
          active: location.pathname === '/dashboard/messages',
        },
        {
          label: 'Analytics',
          to: '/dashboard/analytics',
          icon: BarChart3,
          active: location.pathname === '/dashboard/analytics',
        },
      ],
    },
    {
      title: 'MAIN',
      items: [
        {
          label: 'Brands & Work',
          to: '/dashboard/brands',
          icon: Briefcase,
          active: location.pathname === '/dashboard/brands',
        },
        {
          label: 'DM Automation',
          to: '/dashboard/dm-automation',
          icon: Send,
          active: location.pathname === '/dashboard/dm-automation',
        },
        {
          label: 'Scheduling Posts',
          to: '/dashboard/scheduling',
          icon: CalendarClock,
          active: location.pathname === '/dashboard/scheduling',
        },
      ],
    },
    {
      title: 'MORE',
      items: [
        {
          label: 'Wallet & Earnings',
          to: '/dashboard/wallet',
          icon: Wallet,
          active: location.pathname === '/dashboard/wallet',
        },
        {
          label: 'Learn & Earn',
          to: '/dashboard/learn',
          icon: GraduationCap,
          active: location.pathname === '/dashboard/learn',
        },
      ],
    },
  ];

  const handleNavClick = (e, to, state) => {
    if (onNavigateGuard) {
      const canProceed = onNavigateGuard(to, () => {
        onClose?.();
        navigate(to, { state });
      });
      if (canProceed === false) {
        e.preventDefault();
        return;
      }
    }
    onClose?.();
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#FAFAFB] px-3.5 py-4">
      <div className="overflow-y-auto">
        {/* Brand */}
        <div className="mb-5 flex items-center justify-between px-1.5">
          <Link
            to="/dashboard"
            onClick={(e) => handleNavClick(e, '/dashboard')}
            className="inline-flex items-center gap-2.5 text-sm font-bold tracking-tight text-[#171717]"
          >
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#171717] text-[11px] font-bold text-white">
              C
            </span>
            <span>Creatorly</span>
          </Link>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close sidebar"
              className="rounded-lg p-1.5 text-[#8A877F] hover:bg-[#F3F4F6] hover:text-[#171717] lg:hidden"
            >
              <X size={17} />
            </button>
          )}
        </div>

        {/* YOUR WEBSITE */}
        <div className="mb-5">
          <p className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
            YOUR WEBSITE
          </p>
          {publicPath ? (
            <Link
              to={publicPath}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between gap-2 rounded-xl border border-[#E5E7EB] bg-white px-2.5 py-2 shadow-2xs transition-colors hover:border-[#D1D5DB]"
            >
              <div className="flex min-w-0 items-center gap-2">
                <Avatar src={resolveAssetUrl(creator?.profilePicture)} name={fullName} size="sm" className="h-6 w-6 text-[10px]" />
                <span className="truncate text-xs font-medium text-[#171717]">
                  creatorly.app/c/{username}
                </span>
              </div>
              <ChevronRight size={14} className="shrink-0 text-[#9CA3AF]" />
            </Link>
          ) : (
            <Link
              to="/profile"
              state={{ editMode: true }}
              onClick={(e) => handleNavClick(e, '/profile', { editMode: true })}
              className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-[#D1D5DB] bg-white px-2.5 py-2 text-xs text-[#6B7280] hover:border-[#171717]"
            >
              <span>Set your website link</span>
              <ChevronRight size={14} />
            </Link>
          )}
        </div>

        {/* Navigation Sections */}
        <div className="space-y-5">
          {sections.map((section) => (
            <div key={section.title}>
              <p className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
                {section.title}
              </p>
              <nav className="flex flex-col gap-0.5" aria-label={section.title}>
                {section.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={(e) => handleNavClick(e, item.to)}
                      className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors ${
                        item.active
                          ? 'border border-[#E5E7EB] bg-white font-semibold text-[#171717] shadow-2xs'
                          : 'border border-transparent text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#171717]'
                      }`}
                    >
                      <Icon
                        size={15}
                        className={item.active ? 'text-[#171717]' : 'text-[#6B7280]'}
                      />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Creator Profile Control */}
      <div className="relative mt-4 border-t border-[#E5E7EB] pt-3">
        {accountMenuOpen && (
          <div className="mb-2 rounded-xl border border-[#E5E7EB] bg-white p-1.5 shadow-lg">
            <Link
              to="/profile"
              state={{ editMode: true }}
              onClick={(e) => {
                setAccountMenuOpen(false);
                handleNavClick(e, '/profile', { editMode: true });
              }}
              className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-[#171717] hover:bg-[#F3F4F6]"
            >
              <UserPen size={14} className="text-[#6B7280]" />
              <span>Edit Profile</span>
            </Link>
            <Link
              to="/website-setup"
              state={{ editMode: true }}
              onClick={(e) => {
                setAccountMenuOpen(false);
                handleNavClick(e, '/website-setup', { editMode: true });
              }}
              className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-[#171717] hover:bg-[#F3F4F6]"
            >
              <Palette size={14} className="text-[#6B7280]" />
              <span>Customize Website</span>
            </Link>
            <button
              type="button"
              onClick={() => {
                setAccountMenuOpen(false);
                onLogout?.();
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#DC2626] hover:bg-[#FEF2F2]"
            >
              <LogOut size={14} />
              <span>Log out</span>
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => setAccountMenuOpen((prev) => !prev)}
          className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#E5E7EB] bg-white px-2.5 py-2 text-left transition-colors hover:border-[#D1D5DB]"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <Avatar src={resolveAssetUrl(creator?.profilePicture)} name={fullName} size="sm" />
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-[#171717]">{fullName}</p>
              <p className="truncate text-[11px] text-[#6B7280]">{subLabel}</p>
            </div>
          </div>
          <ChevronsUpDown size={14} className="shrink-0 text-[#9CA3AF]" />
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-60 shrink-0 border-r border-[#E5E7EB] lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div
            className="fixed inset-0 bg-[#171717]/45 backdrop-blur-[1px]"
            onClick={onClose}
          />
          <div className="relative z-10 h-full w-64 max-w-[85vw] border-r border-[#E5E7EB] shadow-xl">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
