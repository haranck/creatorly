import {
  CalendarCheck2,
  Clock,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Palette,
  UserPen,
  X,
} from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { resolveAssetUrl } from '../../api/client.js';
import { Avatar } from './Avatar.jsx';
import { BrandLogo } from './Navbar.jsx';

export function Sidebar({ creator, mobileOpen, onClose, onLogout }) {
  const location = useLocation();
  const fullName = `${creator?.firstName || ''} ${creator?.lastName || ''}`.trim() || 'Creator';
  const publicPath = creator?.username ? `/c/${creator.username}` : null;

  const navItems = [
    {
      label: 'Overview',
      to: '/dashboard',
      icon: LayoutDashboard,
      active: location.pathname === '/dashboard',
    },
    {
      label: 'Bookings',
      to: '/dashboard/bookings',
      icon: CalendarCheck2,
      active: location.pathname === '/dashboard/bookings',
    },
    {
      label: 'Availability',
      to: '/dashboard/availability',
      icon: Clock,
      active: location.pathname === '/dashboard/availability',
    },
    {
      label: 'Profile Settings',
      to: '/profile',
      state: { editMode: true },
      icon: UserPen,
      active: location.pathname === '/profile',
    },
    {
      label: 'Customize Website',
      to: '/website-setup',
      state: { editMode: true },
      icon: Palette,
      active: location.pathname === '/website-setup',
    },
  ];

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#FCFBF8] px-4 py-5">
      <div>
        <div className="mb-8 flex items-center justify-between px-2">
          <BrandLogo to="/dashboard" />
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close sidebar"
              className="rounded-lg p-1.5 text-[#8A877F] hover:bg-[#F7F4ED] hover:text-[#171717] lg:hidden"
            >
              <X size={18} />
            </button>
          )}
        </div>

        <p className="mb-2 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#8A877F]">
          Workspace
        </p>

        <nav className="flex flex-col gap-1" aria-label="Dashboard navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                state={item.state}
                onClick={onClose}
                className={`flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-sm font-medium transition-colors ${
                  item.active
                    ? 'bg-[#171717] text-[#FCFBF8]'
                    : 'text-[#242424] hover:bg-[#F7F4ED]'
                }`}
              >
                <Icon size={17} className={item.active ? 'text-[#E8DDCA]' : 'text-[#8A877F]'} />
                <span>{item.label}</span>
              </Link>
            );
          })}

          {publicPath && (
            <Link
              to={publicPath}
              target="_blank"
              rel="noreferrer"
              onClick={onClose}
              className="mt-1 flex items-center justify-between rounded-[10px] px-3 py-2.5 text-sm font-medium text-[#242424] transition-colors hover:bg-[#F7F4ED]"
            >
              <span className="flex items-center gap-3">
                <ExternalLink size={17} className="text-[#8A877F]" />
                <span>Public Website</span>
              </span>
              <span className="rounded bg-[#E8DDCA] px-1.5 py-0.5 text-[10px] font-semibold text-[#171717]">
                Live
              </span>
            </Link>
          )}
        </nav>
      </div>

      <div className="border-t border-[#E5E0D6] pt-4">
        <div className="mb-3 flex items-center gap-3 px-2">
          <Avatar
            src={resolveAssetUrl(creator?.profilePicture)}
            name={fullName}
            size="sm"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-[#171717]">{fullName}</p>
            <p className="truncate text-xs text-[#8A877F]">
              {creator?.username ? `@${creator.username}` : creator?.email || creator?.phone}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-sm font-medium text-[#8A877F] transition-colors hover:bg-[#F7F4ED] hover:text-[#171717]"
        >
          <LogOut size={16} />
          <span>Log out</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-64 shrink-0 border-r border-[#E5E0D6] lg:block">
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
          <div className="relative z-10 h-full w-72 max-w-[85vw] border-r border-[#E5E0D6] shadow-xl">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
