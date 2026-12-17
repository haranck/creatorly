import { useState } from 'react';
import { Camera, Compass, Mic, MessageSquare, Utensils } from 'lucide-react';

const HIGHLIGHT_TABS = [
  { id: 'vlog', label: 'Vlog', icon: Camera, caption: 'Day-in-the-life studio walkthrough' },
  { id: 'recipes', label: 'Recipes', icon: Utensils, caption: 'Weekly creative workflows & notes' },
  { id: 'studio', label: 'Studio', icon: Mic, caption: 'Equipment & production setup tour' },
  { id: 'qa', label: 'Q&A', icon: MessageSquare, caption: 'Answers to member questions' },
  { id: 'travel', label: 'Travel', icon: Compass, caption: 'Field notes & location dispatches' },
];

export function PreviewHighlights({ theme }) {
  const [activeId, setActiveId] = useState('vlog');
  const activeTab = HIGHLIGHT_TABS.find((t) => t.id === activeId) || HIGHLIGHT_TABS[0];

  return (
    <section className="rounded-2xl border border-[#E5E7EB] bg-white p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-[#111827]">Highlights</h3>
        <span className="text-[11px] font-medium text-[#6B7280]">{activeTab.caption}</span>
      </div>

      <div className="flex flex-wrap gap-2">
        {HIGHLIGHT_TABS.map((item) => {
          const Icon = item.icon;
          const active = item.id === activeId;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveId(item.id)}
              className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${
                active
                  ? 'border-transparent text-white shadow-xs'
                  : 'border-[#E5E7EB] bg-[#F9FAFB] text-[#374151] hover:bg-[#F3F4F6]'
              }`}
              style={active ? { backgroundColor: theme.primary } : undefined}
            >
              <Icon size={13} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
