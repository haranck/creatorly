import { ExternalLink, LogOut, Palette, UserPen } from 'lucide-react';
import { Link } from 'react-router-dom';
import { resolveAssetUrl } from '../api/client.js';
import { getFontById, getThemeById } from '../constants/websiteThemes.js';
import { useAuth } from '../context/AuthContext.jsx';

export function DashboardPage() {
  const { creator, signOut, signOutAll } = useAuth();

  const fullName =
    `${creator?.firstName || ''} ${creator?.lastName || ''}`.trim() || 'Creator';
  const avatarSrc = resolveAssetUrl(creator?.profilePicture);
  const theme = getThemeById(creator?.themeColor);
  const font = getFontById(creator?.fontFamily);
  const publicPath = creator?.username ? `/c/${creator.username}` : null;

  return (
    <div className="page-shell">
      <header className="topbar">
        <div className="brand-mark">
          <span className="brand-dot">P</span>
          <span>PurpleMerit</span>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button type="button" className="btn btn-ghost" onClick={signOut}>
            <LogOut size={16} />
            <span>Log out</span>
          </button>
        </div>
      </header>

      <main className="website-builder-wrap" style={{ maxWidth: '880px' }}>
        <div className="panel-card" style={{ marginBottom: '20px' }}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '16px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              {avatarSrc ? (
                <img className="avatar-circle" src={avatarSrc} alt={fullName} />
              ) : (
                <div className="avatar-circle">{fullName.charAt(0).toUpperCase()}</div>
              )}
              <div>
                <h1 className="title" style={{ marginBottom: '4px' }}>
                  Welcome, {fullName}
                </h1>
                <p className="subtitle" style={{ marginBottom: 0 }}>
                  @{creator?.username} • {creator?.phone || creator?.email}
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <Link to="/profile" state={{ editMode: true }} className="btn btn-secondary">
                <UserPen size={16} />
                <span>Edit Profile</span>
              </Link>
              <Link to="/website-setup" state={{ editMode: true }} className="btn btn-primary">
                <Palette size={16} />
                <span>
                  {creator?.isWebsiteSetupCompleted ? 'Customize Website' : 'Finish Website Setup'}
                </span>
              </Link>
            </div>
          </div>
        </div>

        <div className="field-row" style={{ gap: '20px' }}>
          <section className="panel-card">
            <h2 className="section-heading">Website Status</h2>
            {creator?.isWebsiteSetupCompleted ? (
              <div className="alert alert-success" style={{ marginBottom: '16px' }}>
                Your public creator website setup is completed.
              </div>
            ) : (
              <div className="alert alert-info" style={{ marginBottom: '16px' }}>
                You skipped website customization. Your profile is saved and you can finish setup
                anytime.
              </div>
            )}

            <p className="field-hint" style={{ fontSize: '0.9rem', marginBottom: '16px' }}>
              Current look: <strong>{theme.label}</strong> theme • <strong>{font.label}</strong>{' '}
              font
            </p>

            {publicPath && (
              <Link
                to={publicPath}
                target="_blank"
                rel="noreferrer"
                className="btn btn-secondary"
              >
                <ExternalLink size={16} />
                <span>View Public Website ({publicPath})</span>
              </Link>
            )}
          </section>

          <section className="panel-card">
            <h2 className="section-heading">Session & Security</h2>
            <p className="field-hint" style={{ fontSize: '0.9rem', marginBottom: '16px' }}>
              Your session is protected with rotating HttpOnly authentication cookies.
            </p>
            <button type="button" className="btn btn-secondary" onClick={signOutAll}>
              Log out of all devices
            </button>
          </section>
        </div>
      </main>
    </div>
  );
}
