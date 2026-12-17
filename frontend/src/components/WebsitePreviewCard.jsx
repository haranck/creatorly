import { useState } from 'react';
import { getFontById, getThemeById } from '../constants/websiteThemes.js';
import { useToast } from '../context/ToastContext.jsx';
import { BrowserPreviewShell } from './website-preview/BrowserPreviewShell.jsx';
import { PreviewContentFeed } from './website-preview/PreviewContentFeed.jsx';
import { PreviewHighlights } from './website-preview/PreviewHighlights.jsx';
import { PreviewNavbar } from './website-preview/PreviewNavbar.jsx';
import { PreviewProfileSection } from './website-preview/PreviewProfileSection.jsx';
import { PreviewSidebarCards } from './website-preview/PreviewSidebarCards.jsx';

export function WebsitePreviewCard({
  creator,
  themeColor,
  fontFamily,
  showBrowserChrome = true,
  onBookSession = null,
}) {
  const [activeNav, setActiveNav] = useState('home');
  const { showToast } = useToast();

  const theme = getThemeById(themeColor || creator?.themeColor);
  const font = getFontById(fontFamily || creator?.fontFamily);

  const firstName = creator?.firstName || '';
  const lastName = creator?.lastName || '';
  const fullName = `${firstName} ${lastName}`.trim() || 'Creator';
  const username = creator?.username || '';

  const handleActionNotice = (message) => {
    showToast(message, 'info', 2200);
  };

  const siteContent = (
    <div style={{ fontFamily: font.cssFamily }} className="text-[#111827]">
      <PreviewNavbar
        creatorName={fullName}
        username={username}
        theme={theme}
        activeNav={activeNav}
        onNavChange={setActiveNav}
        onActionNotice={handleActionNotice}
      />

      <div className="mx-auto max-w-4xl space-y-5 p-4 sm:p-5">
        <PreviewProfileSection
          creator={creator}
          theme={theme}
          onActionNotice={handleActionNotice}
          onBookSession={onBookSession}
        />

        <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-12">
          <div className="space-y-5 md:col-span-8">
            <PreviewHighlights theme={theme} />
            <PreviewContentFeed
              creator={creator}
              theme={theme}
              externalFilter={activeNav}
            />
          </div>

          <div className="md:col-span-4">
            <PreviewSidebarCards theme={theme} onActionNotice={handleActionNotice} />
          </div>
        </div>
      </div>
    </div>
  );

  if (!showBrowserChrome) {
    return (
      <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-[#FAFAFB] shadow-sm">
        {siteContent}
      </div>
    );
  }

  return (
    <BrowserPreviewShell username={username} scrollable>
      {siteContent}
    </BrowserPreviewShell>
  );
}
