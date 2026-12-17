import { useCallback, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Palette,
  ShieldCheck,
  Sparkles,
  UserPen,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { resolveAssetUrl } from '../api/client.js';
import { AvailabilityPanel } from '../components/dashboard/AvailabilityPanel.jsx';
import { BookingsPanel } from '../components/dashboard/BookingsPanel.jsx';
import { Avatar } from '../components/ui/Avatar.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Card } from '../components/ui/Card.jsx';
import { ConfirmationDialog } from '../components/ui/ConfirmationDialog.jsx';
import { Navbar } from '../components/ui/Navbar.jsx';
import { Sidebar } from '../components/ui/Sidebar.jsx';
import { getFontById, getThemeById } from '../constants/websiteThemes.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

const SIDEBAR_SECTION_META = {
  messages: {
    title: 'Messages',
    description: 'Direct fan and brand message threads connected to your Creatorly bookings.',
  },
  analytics: {
    title: 'Analytics',
    description: 'Track call requests, booking conversion, and weekly audience engagement.',
  },
  brands: {
    title: 'Brands & Work',
    description: 'Collaborations and brand call requests synced with your creator availability.',
  },
  'dm-automation': {
    title: 'DM Automation',
    description: 'Automated replies sharing your public booking link when fans reach out.',
  },
  scheduling: {
    title: 'Scheduling Posts',
    description: 'Plan upcoming content drops around your open booking hours.',
  },
  wallet: {
    title: 'Wallet & Earnings',
    description: 'Overview of completed sessions and creator call rates.',
  },
  learn: {
    title: 'Learn & Earn',
    description: 'Guides and best practices to grow bookings on Creatorly.',
  },
};

export function DashboardPage({ section = 'overview' }) {
  const { creator, signOut, signOutAll } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [confirmLogoutAllOpen, setConfirmLogoutAllOpen] = useState(false);
  const [loggingOutAll, setLoggingOutAll] = useState(false);
  const navGuardRef = useRef(null);

  const registerNavigationGuard = useCallback((guardFn) => {
    navGuardRef.current = guardFn;
  }, []);

  const handleSidebarNavigateGuard = useCallback((nextPath, proceedFn) => {
    if (!navGuardRef.current) return true;
    return navGuardRef.current(nextPath, proceedFn);
  }, []);

  const fullName = `${creator?.firstName || ''} ${creator?.lastName || ''}`.trim() || 'Creator';
  const avatarSrc = resolveAssetUrl(creator?.profilePicture);
  const theme = getThemeById(creator?.themeColor);
  const font = getFontById(creator?.fontFamily);
  const publicPath = creator?.username ? `/c/${creator.username}` : null;
  const fullPublicUrl = publicPath ? `${window.location.origin}${publicPath}` : '';

  const isBookingShell = section === 'bookings' || section === 'availability';
  const sectionMeta = SIDEBAR_SECTION_META[section];

  const pageTitle =
    section === 'bookings'
      ? 'Bookings'
      : section === 'availability'
        ? 'Availability'
        : sectionMeta?.title || 'Creator Dashboard';

  const handleCopyPublicUrl = async () => {
    if (!fullPublicUrl) return;
    try {
      await navigator.clipboard.writeText(fullPublicUrl);
      showToast('Public website link copied', 'success');
    } catch {
      showToast('Unable to copy link automatically', 'error');
    }
  };

  const handleConfirmLogoutAll = async () => {
    setLoggingOutAll(true);
    try {
      await signOutAll();
      showToast('Signed out from all devices', 'success');
    } finally {
      setLoggingOutAll(false);
      setConfirmLogoutAllOpen(false);
    }
  };

  return (
    <div className={`flex min-h-screen ${isBookingShell ? 'bg-white' : 'bg-[#F7F4ED]'}`}>
      <Sidebar
        creator={creator}
        mobileOpen={mobileNavOpen}
        onClose={() => setMobileNavOpen(false)}
        onLogout={signOut}
        onNavigateGuard={handleSidebarNavigateGuard}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <div className={isBookingShell ? 'lg:hidden' : ''}>
          <Navbar
            title={pageTitle}
            onMenuToggle={() => setMobileNavOpen(true)}
            rightSlot={
              <div className="flex items-center gap-2">
                {publicPath && (
                  <Button variant="secondary" size="sm" onClick={handleCopyPublicUrl}>
                    <Copy size={14} />
                    <span className="hidden sm:inline">Copy Link</span>
                  </Button>
                )}
                <Link to="/website-setup" state={{ editMode: true }}>
                  <Button size="sm">
                    <Palette size={14} />
                    <span className="hidden sm:inline">
                      {creator?.isWebsiteSetupCompleted ? 'Customize' : 'Finish Setup'}
                    </span>
                  </Button>
                </Link>
              </div>
            }
          />
        </div>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-7 sm:px-6 lg:px-8">
          {section === 'bookings' ? (
            <BookingsPanel />
          ) : section === 'availability' ? (
            <AvailabilityPanel onRegisterNavigationGuard={registerNavigationGuard} />
          ) : sectionMeta ? (
            <Card padding="p-8">
              <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="inline-flex items-center gap-1.5 rounded-md bg-[#E8DDCA]/70 px-2.5 py-1 text-[11px] font-semibold text-[#171717]">
                    <Sparkles size={12} />
                    <span>Creatorly Workspace</span>
                  </div>
                  <h1 className="mt-3 text-xl font-semibold text-[#171717]">{sectionMeta.title}</h1>
                  <p className="mt-1 max-w-lg text-sm text-[#8A877F]">{sectionMeta.description}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link to="/dashboard/bookings">
                    <Button size="sm">Go to Bookings</Button>
                  </Link>
                  <Link to="/dashboard/availability">
                    <Button variant="secondary" size="sm">
                      Manage Availability
                    </Button>
                  </Link>
                </div>
              </div>
            </Card>
          ) : (
            <div className="space-y-6">
              {/* Creator Summary Banner */}
              <Card padding="p-6">
                <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
                  <div className="flex items-center gap-4">
                    <Avatar src={avatarSrc} name={fullName} size="lg" />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h1 className="truncate text-xl font-semibold tracking-tight text-[#171717] sm:text-2xl">
                          {fullName}
                        </h1>
                        <span className="rounded-md border border-[#E5E0D6] bg-[#E8DDCA]/60 px-2 py-0.5 text-[11px] font-semibold text-[#171717]">
                          {creator?.accountStatus === 'ACTIVE' ? 'Active Creator' : 'Pending'}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-sm text-[#8A877F]">
                        {creator?.username ? `@${creator.username}` : 'Username not set'}
                        {(creator?.email || creator?.phone) && (
                          <span> · {creator?.email || creator?.phone}</span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <Link to="/profile" state={{ editMode: true }}>
                      <Button variant="secondary" size="sm">
                        <UserPen size={15} />
                        <span>Edit Profile</span>
                      </Button>
                    </Link>
                    <Link to="/dashboard/availability">
                      <Button variant="secondary" size="sm">
                        <Clock size={15} />
                        <span>Availability</span>
                      </Button>
                    </Link>
                    <Link to="/website-setup" state={{ editMode: true }}>
                      <Button size="sm">
                        <Palette size={15} />
                        <span>
                          {creator?.isWebsiteSetupCompleted
                            ? 'Customize Website'
                            : 'Complete Website Setup'}
                        </span>
                      </Button>
                    </Link>
                  </div>
                </div>
              </Card>

              {/* Recent Bookings Snapshot */}
              <BookingsPanel
                compact
                onViewAll={() => navigate('/dashboard/bookings')}
              />

              {/* Website & Session Cards */}
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <Card padding="p-6">
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <h2 className="text-base font-semibold text-[#171717]">Your Public Website</h2>
                    {creator?.isWebsiteSetupCompleted ? (
                      <span className="inline-flex items-center gap-1.5 rounded-md bg-[#E8DDCA] px-2.5 py-1 text-xs font-semibold text-[#171717]">
                        <CheckCircle2 size={13} />
                        <span>Setup Completed</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E0D6] bg-[#F7F4ED] px-2.5 py-1 text-xs font-medium text-[#8A877F]">
                        <Clock size={13} />
                        <span>Customization Skipped</span>
                      </span>
                    )}
                  </div>

                  <p className="text-sm leading-relaxed text-[#8A877F]">
                    {creator?.isWebsiteSetupCompleted
                      ? 'Visitors can browse your website and book sessions without logging in.'
                      : 'You skipped optional website customization. Your profile is preserved and visitors can still book sessions.'}
                  </p>

                  <div className="mt-4 flex items-center justify-between rounded-xl border border-[#E5E0D6] bg-[#F7F4ED] px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span
                        className="h-5 w-5 rounded-full border border-[#171717]/15"
                        style={{ backgroundColor: theme.primary }}
                      />
                      <div className="text-xs">
                        <span className="font-semibold text-[#171717]">{theme.label} theme</span>
                        <span className="text-[#8A877F]"> · {font.label} font</span>
                      </div>
                    </div>
                    <Link
                      to="/website-setup"
                      state={{ editMode: true }}
                      className="text-xs font-semibold text-[#171717] underline underline-offset-4 hover:text-[#242424]"
                    >
                      Change
                    </Link>
                  </div>

                  {publicPath && (
                    <div className="mt-5 flex flex-wrap items-center gap-2.5">
                      <Link to={publicPath} target="_blank" rel="noreferrer">
                        <Button variant="primary" size="sm">
                          <ExternalLink size={14} />
                          <span>Open {publicPath}</span>
                        </Button>
                      </Link>
                      <Button variant="secondary" size="sm" onClick={handleCopyPublicUrl}>
                        <Copy size={14} />
                        <span>Copy URL</span>
                      </Button>
                    </div>
                  )}
                </Card>

                <Card padding="p-6">
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <h2 className="text-base font-semibold text-[#171717]">Account &amp; Sessions</h2>
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E0D6] bg-[#F7F4ED] px-2.5 py-1 text-xs font-medium text-[#242424]">
                      <ShieldCheck size={13} />
                      <span>Protected</span>
                    </span>
                  </div>

                  <div className="space-y-3 rounded-xl border border-[#E5E0D6] bg-[#F7F4ED]/70 p-4 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#8A877F]">Profile Status</span>
                      <span className="font-semibold text-[#171717]">
                        {creator?.profileCompleted ? 'Completed' : 'Incomplete'}
                      </span>
                    </div>
                    {creator?.email && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#8A877F]">Email</span>
                        <span className="truncate font-medium text-[#171717]">{creator.email}</span>
                      </div>
                    )}
                    {creator?.phone && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#8A877F]">Phone</span>
                        <span className="font-medium text-[#171717]">{creator.phone}</span>
                      </div>
                    )}
                  </div>

                  <p className="mt-4 text-xs leading-relaxed text-[#8A877F]">
                    Sessions use rotating HttpOnly cookies. You can sign out of all active browsers
                    and devices at any time.
                  </p>

                  <div className="mt-5 flex flex-wrap gap-2.5">
                    <Button variant="secondary" size="sm" onClick={signOut}>
                      Log out
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setConfirmLogoutAllOpen(true)}
                    >
                      Log out of all devices
                    </Button>
                  </div>
                </Card>
              </div>
            </div>
          )}
        </main>
      </div>

      <ConfirmationDialog
        open={confirmLogoutAllOpen}
        onClose={() => setConfirmLogoutAllOpen(false)}
        onConfirm={handleConfirmLogoutAll}
        loading={loggingOutAll}
        title="Log out of all devices?"
        description="This revokes every active Creatorly session across all your browsers and devices."
        confirmLabel="Log out everywhere"
        danger
      />
    </div>
  );
}
