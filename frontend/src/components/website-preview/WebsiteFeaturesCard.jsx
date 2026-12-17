import { Link2, Lock, ShoppingBag } from 'lucide-react';

const FEATURE_ROWS = [
  {
    icon: Lock,
    text: 'Post exclusive content for your subscribers.',
  },
  {
    icon: ShoppingBag,
    text: 'Sell memberships & one-off unlocks.',
  },
  {
    icon: Link2,
    text: 'Replace every other bio link with this one.',
  },
];

export function WebsiteFeaturesCard() {
  return (
    <section
      aria-label="Website features"
      className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_2px_10px_rgba(17,24,39,0.04)]"
    >
      <ul className="space-y-3.5">
        {FEATURE_ROWS.map((row) => {
          const Icon = row.icon;
          return (
            <li key={row.text} className="flex items-center gap-3">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F5F3FF] text-[#6D28D9]">
                <Icon size={15} />
              </span>
              <span className="text-xs font-medium leading-snug text-[#374151] sm:text-[13px]">
                {row.text}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
