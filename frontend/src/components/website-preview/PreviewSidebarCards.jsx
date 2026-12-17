import { useState } from 'react';
import { Bell, Calendar, Check, Crown } from 'lucide-react';

const MEMBERSHIP_TIERS = [
  {
    id: 'community',
    name: 'Community',
    price: '₹199',
    period: '/month',
    description: 'Access subscriber-only posts, behind-the-scenes drops, and community discussions.',
  },
  {
    id: 'inner-circle',
    name: 'Inner Circle',
    price: '₹599',
    period: '/month',
    description: 'Everything in Community plus live Q&A sessions, priority feedback, and early unlocks.',
  },
];

export function PreviewSidebarCards({ theme, onActionNotice }) {
  const [reminderSet, setReminderSet] = useState(false);

  return (
    <aside className="space-y-4">
      {/* Purple Upcoming Event Card */}
      <div
        className="rounded-2xl p-4 text-white shadow-sm transition-colors duration-200"
        style={{ backgroundColor: theme.primary }}
      >
        <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
          <Calendar size={10} />
          <span>Upcoming event</span>
        </span>

        <h4 className="mt-2.5 text-sm font-bold leading-snug">
          Live Studio Q&amp;A &amp; Creative Walkthrough
        </h4>
        <p className="mt-1 text-[11px] opacity-85">Saturday · 7:00 PM IST</p>

        <button
          type="button"
          onClick={() => {
            setReminderSet((prev) => !prev);
            onActionNotice?.(reminderSet ? 'Reminder removed' : 'Event reminder set');
          }}
          className="mt-3.5 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-[#111827] transition-opacity hover:opacity-95"
        >
          {reminderSet ? <Check size={13} /> : <Bell size={13} />}
          <span>{reminderSet ? 'Reminder Set' : 'Set Reminder'}</span>
        </button>
      </div>

      {/* Two Subscription Cards */}
      <div className="space-y-3">
        {MEMBERSHIP_TIERS.map((tier) => (
          <div
            key={tier.id}
            className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-2xs"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#111827]">
                <Crown size={13} style={{ color: theme.primary }} />
                <span>{tier.name}</span>
              </span>
              <span className="text-sm font-bold text-[#111827]">
                {tier.price}
                <span className="text-[11px] font-medium text-[#6B7280]">{tier.period}</span>
              </span>
            </div>

            <p className="mt-2 text-xs leading-relaxed text-[#6B7280]">{tier.description}</p>

            <button
              type="button"
              onClick={() => onActionNotice?.(`${tier.name} (${tier.price}${tier.period}) preview`)}
              className="mt-3 w-full rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors"
              style={{
                borderColor: theme.primary,
                color: theme.primary,
                backgroundColor: theme.softBg,
              }}
            >
              Subscribe
            </button>
          </div>
        ))}
      </div>
    </aside>
  );
}
