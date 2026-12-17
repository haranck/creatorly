import { Lock } from 'lucide-react';

export function BrowserPreviewShell({ username = '', children, scrollable = true }) {
  const displayUrl = `creatorly.com/${username ? `c/${username}` : 'creator'}`;

  return (
    <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-[0_12px_36px_rgba(17,24,39,0.08)]">
      {/* Light gray browser header */}
      <div className="flex items-center gap-3 border-b border-[#E5E7EB] bg-[#F3F4F6] px-4 py-2.5">
        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span className="h-2.5 w-2.5 rounded-full bg-[#FF5F57]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#FEBC2E]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#28C840]" />
        </div>

        <div className="mx-auto flex w-full max-w-md items-center justify-center gap-1.5 truncate rounded-md border border-[#E5E7EB] bg-white px-3 py-1 text-xs font-medium text-[#4B5563]">
          <Lock size={11} className="shrink-0 text-[#9CA3AF]" />
          <span className="truncate">{displayUrl}</span>
        </div>

        <div className="hidden w-10 sm:block" aria-hidden="true" />
      </div>

      {/* Scrollable miniature creator website */}
      <div className={scrollable ? 'max-h-[640px] overflow-y-auto bg-[#FAFAFB]' : 'bg-[#FAFAFB]'}>
        {children}
      </div>
    </div>
  );
}
