import { useEffect, useRef, useState } from 'react';
import { Calendar, ChevronDown, Copy, Mail, Phone, Send } from 'lucide-react';
import { resolveAssetUrl } from '../../api/client.js';
import { Avatar } from '../ui/Avatar.jsx';

export function PreviewProfileSection({ creator, theme, onActionNotice, onBookSession }) {
  const [connectOpen, setConnectOpen] = useState(false);
  const dropdownRef = useRef(null);

  const firstName = creator?.firstName || '';
  const lastName = creator?.lastName || '';
  const fullName = `${firstName} ${lastName}`.trim() || 'Creator';
  const username = creator?.username || '';
  const avatarSrc = resolveAssetUrl(creator?.profilePicture);

  useEffect(() => {
    if (!connectOpen) return undefined;
    const handleOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setConnectOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [connectOpen]);

  const connectItems = [];
  if (creator?.email) {
    connectItems.push({
      id: 'email',
      label: creator.email,
      subtitle: 'Email',
      icon: Mail,
      href: `mailto:${creator.email}`,
    });
  }
  if (creator?.phone) {
    connectItems.push({
      id: 'phone',
      label: creator.phone,
      subtitle: 'Phone',
      icon: Phone,
      href: `tel:${creator.phone}`,
    });
  }

  const handleCopyProfileLink = async () => {
    setConnectOpen(false);
    const shareUrl = username
      ? `${window.location.origin}/c/${username}`
      : window.location.origin;
    try {
      await navigator.clipboard.writeText(shareUrl);
      onActionNotice?.('Creator website link copied');
    } catch {
      onActionNotice?.('Public URL ready to share');
    }
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white">
      {/* Large Cover / Profile Visual Banner */}
      <div
        className="relative h-36 w-full overflow-hidden sm:h-44"
        style={{
          background: `linear-gradient(135deg, ${theme.primary} 0%, ${theme.surface} 100%)`,
        }}
      >
        {avatarSrc ? (
          <img
            src={avatarSrc}
            alt=""
            aria-hidden="true"
            className="h-full w-full scale-110 object-cover opacity-35 blur-[2px]"
          />
        ) : (
          <svg
            viewBox="0 0 800 240"
            className="h-full w-full opacity-25"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <circle cx="140" cy="60" r="120" fill="#ffffff" />
            <circle cx="670" cy="180" r="140" fill="#ffffff" />
          </svg>
        )}
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(180deg, transparent 20%, rgba(17, 24, 39, 0.45) 100%)`,
          }}
        />
      </div>

      {/* Profile Header Content */}
      <div className="px-4 pb-5 sm:px-6">
        <div className="-mt-10 flex flex-col justify-between gap-4 sm:-mt-11 sm:flex-row sm:items-end">
          <div className="flex items-end gap-3.5">
            <div className="relative rounded-full bg-white p-1 shadow-sm">
              <Avatar src={avatarSrc} name={fullName} size="lg" className="border-0" />
            </div>
            <div className="pb-1">
              <h2 className="text-lg font-bold tracking-tight text-[#111827] sm:text-xl">
                {fullName}
              </h2>
              {username && <p className="text-xs font-medium text-[#6B7280]">@{username}</p>}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                onBookSession
                  ? onBookSession()
                  : onActionNotice?.(`Booking modal for ${fullName}`)
              }
              className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
              style={{ backgroundColor: theme.primary }}
            >
              <Calendar size={13} />
              <span>Book a Session</span>
            </button>

            <button
              type="button"
              onClick={() => onActionNotice?.(`Enquiry form for ${fullName}`)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-semibold text-[#111827] transition-colors hover:bg-[#F9FAFB]"
            >
              <Send size={13} />
              <span>Send Enquiry</span>
            </button>

            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                aria-expanded={connectOpen}
                aria-haspopup="menu"
                onClick={() => setConnectOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-semibold text-[#111827] transition-colors hover:bg-[#F9FAFB]"
              >
                <span>Connect</span>
                <ChevronDown
                  size={14}
                  className={`text-[#6B7280] transition-transform ${
                    connectOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {connectOpen && (
                <div
                  role="menu"
                  className="absolute right-0 z-20 mt-1.5 w-60 rounded-xl border border-[#E5E7EB] bg-white p-1.5 shadow-lg"
                >
                  {connectItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <a
                        key={item.id}
                        href={item.href}
                        role="menuitem"
                        onClick={() => setConnectOpen(false)}
                        className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs text-[#111827] transition-colors hover:bg-[#F3F4F6]"
                      >
                        <Icon size={14} className="shrink-0 text-[#6B7280]" />
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-medium text-[#6B7280]">
                            {item.subtitle}
                          </div>
                          <div className="truncate font-semibold">{item.label}</div>
                        </div>
                      </a>
                    );
                  })}

                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleCopyProfileLink}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs text-[#111827] transition-colors hover:bg-[#F3F4F6]"
                  >
                    <Copy size={14} className="shrink-0 text-[#6B7280]" />
                    <span className="font-semibold">Copy website link</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        <p className="mt-3.5 text-xs leading-relaxed text-[#4B5563] sm:text-[13px]">
          Sharing behind-the-scenes studio work, exclusive subscriber posts, and community
          sessions. Join to unlock full access.
        </p>
      </div>
    </section>
  );
}
