import { Lock, Sparkles, Link2 } from 'lucide-react';
import { resolveAssetUrl } from '../api/client.js';
import {
  getFontById,
  getThemeById,
  WEBSITE_FEATURE_ITEMS,
} from '../constants/websiteThemes.js';

const FEATURE_ICONS = [Sparkles, Lock, Link2];

export function WebsitePreviewCard({ creator, themeColor, fontFamily, showBrowserChrome = true }) {
  const theme = getThemeById(themeColor || creator?.themeColor);
  const font = getFontById(fontFamily || creator?.fontFamily);

  const firstName = creator?.firstName || '';
  const lastName = creator?.lastName || '';
  const fullName = `${firstName} ${lastName}`.trim() || 'Creator';
  const username = creator?.username || '';
  const avatarSrc = resolveAssetUrl(creator?.profilePicture);
  const initials = `${firstName.charAt(0)}${lastName.charAt(0)}`.trim().toUpperCase() || 'PM';

  return (
    <div
      className="preview-browser"
      style={{
        fontFamily: font.cssFamily,
      }}
    >
      {showBrowserChrome && (
        <div className="preview-browser-bar">
          <div className="browser-dots">
            <span />
            <span />
            <span />
          </div>
          <div className="preview-url-pill">
            purplemerit.com/{username ? `c/${username}` : 'creator'}
          </div>
        </div>
      )}

      <div
        className="creator-site-hero"
        style={{
          background: `linear-gradient(155deg, ${theme.primary} 0%, ${theme.surface} 100%)`,
        }}
      >
        {avatarSrc ? (
          <img className="creator-site-avatar" src={avatarSrc} alt={fullName} />
        ) : (
          <div className="creator-site-avatar">{initials}</div>
        )}

        <h2 style={{ margin: '0 0 4px', fontSize: '1.5rem', fontWeight: 700 }}>{fullName}</h2>
        {username && (
          <p style={{ margin: '0 0 16px', opacity: 0.85, fontSize: '0.92rem' }}>@{username}</p>
        )}

        <div style={{ display: 'inline-flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center' }}>
          <span
            style={{
              background: '#fff',
              color: theme.primary,
              padding: '9px 18px',
              borderRadius: '9999px',
              fontSize: '0.86rem',
              fontWeight: 700,
            }}
          >
            Join Membership
          </span>
          <span
            style={{
              background: 'rgba(255,255,255,0.16)',
              color: '#fff',
              padding: '9px 18px',
              borderRadius: '9999px',
              fontSize: '0.86rem',
              fontWeight: 600,
            }}
          >
            Book a Session
          </span>
        </div>
      </div>

      <div className="creator-site-body" style={{ background: theme.softBg }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '6px',
          }}
        >
          <span style={{ fontWeight: 700, fontSize: '0.95rem', color: theme.surface }}>
            Creator Hub
          </span>
          <span
            style={{
              fontSize: '0.75rem',
              fontWeight: 600,
              padding: '3px 10px',
              borderRadius: '9999px',
              background: '#fff',
              color: theme.primary,
            }}
          >
            {theme.label} • {font.label}
          </span>
        </div>

        <div className="creator-site-cards">
          {WEBSITE_FEATURE_ITEMS.map((item, idx) => {
            const Icon = FEATURE_ICONS[idx % FEATURE_ICONS.length];
            return (
              <div key={item.title} className="creator-site-card">
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                  <div
                    style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: '10px',
                      background: theme.softBg,
                      color: theme.primary,
                      display: 'grid',
                      placeItems: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <Icon size={18} />
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.92rem', marginBottom: '2px' }}>
                      {item.title}
                    </div>
                    <div style={{ color: '#4b5563', fontSize: '0.85rem', lineHeight: 1.4 }}>
                      {item.description}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
