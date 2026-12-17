import { useState } from 'react';
import { Lock, Globe } from 'lucide-react';
import { resolveAssetUrl } from '../../api/client.js';
import { Avatar } from '../ui/Avatar.jsx';

const FILTER_TABS = [
  { id: 'all', label: 'All' },
  { id: 'members', label: 'Members Only' },
  { id: 'public', label: 'Public' },
];

const DEMO_POSTS = [
  {
    id: 'post-1',
    visibility: 'members',
    visibilityLabel: 'Members Only',
    timestamp: '2 hours ago',
    description:
      'Behind the scenes from this week’s creative session — full breakdown, raw notes, and downloadable templates for subscribers.',
    palette: ['#EDE9FE', '#DDD6FE', '#C4B5FD'],
    labelPrimary: 'Studio Breakdown',
    labelSecondaryA: 'Notes',
    labelSecondaryB: 'Preview',
  },
  {
    id: 'post-2',
    visibility: 'public',
    visibilityLabel: 'Public',
    timestamp: '2 days ago',
    description:
      'Open community update: new schedule, upcoming live Q&A session, and highlights from recent creative drops.',
    palette: ['#F3F4F6', '#E5E7EB', '#D1D5DB'],
    labelPrimary: 'Community Update',
    labelSecondaryA: 'Highlights',
    labelSecondaryB: 'Schedule',
  },
];

export function PreviewContentFeed({ creator, theme, externalFilter = 'all' }) {
  const [filter, setFilter] = useState('all');
  const activeFilter = externalFilter === 'exclusive' ? 'members' : filter;

  const firstName = creator?.firstName || '';
  const lastName = creator?.lastName || '';
  const fullName = `${firstName} ${lastName}`.trim() || 'Creator';
  const avatarSrc = resolveAssetUrl(creator?.profilePicture);

  const visiblePosts =
    activeFilter === 'all'
      ? DEMO_POSTS
      : DEMO_POSTS.filter((post) => post.visibility === activeFilter);

  return (
    <section className="space-y-4">
      {/* Header & Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-sm font-bold text-[#111827]">Recent content</h3>

        <div className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white p-1">
          {FILTER_TABS.map((tab) => {
            const active = activeFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  active ? 'text-white' : 'text-[#6B7280] hover:text-[#111827]'
                }`}
                style={active ? { backgroundColor: theme.primary } : undefined}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Post Cards */}
      <div className="space-y-4">
        {visiblePosts.map((post) => (
          <article
            key={post.id}
            className="rounded-2xl border border-[#E5E7EB] bg-white p-4 sm:p-5"
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Avatar src={avatarSrc} name={fullName} size="sm" />
                <div>
                  <div className="text-xs font-semibold text-[#111827]">{fullName}</div>
                  <div className="text-[11px] text-[#6B7280]">{post.timestamp}</div>
                </div>
              </div>

              <span
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                style={
                  post.visibility === 'members'
                    ? { backgroundColor: theme.softBg, color: theme.primary }
                    : { backgroundColor: '#F3F4F6', color: '#374151' }
                }
              >
                {post.visibility === 'members' ? <Lock size={10} /> : <Globe size={10} />}
                <span>{post.visibilityLabel}</span>
              </span>
            </div>

            <p className="mb-3.5 text-xs leading-relaxed text-[#374151] sm:text-[13px]">
              {post.description}
            </p>

            {/* Bento Image Grid: Large left tile + two smaller right tiles */}
            <div className="grid grid-cols-3 gap-2">
              <div
                className="col-span-2 flex h-40 flex-col justify-end rounded-xl p-3 sm:h-44"
                style={{
                  background: `linear-gradient(155deg, ${theme.softBg} 0%, ${post.palette[1]} 100%)`,
                }}
              >
                <span className="inline-block w-fit rounded-md bg-white/90 px-2 py-1 text-[11px] font-semibold text-[#111827] shadow-2xs">
                  {post.labelPrimary}
                </span>
              </div>

              <div className="col-span-1 grid grid-rows-2 gap-2">
                <div
                  className="flex items-end rounded-xl p-2"
                  style={{ backgroundColor: post.palette[0] }}
                >
                  <span className="rounded bg-white/90 px-1.5 py-0.5 text-[10px] font-semibold text-[#111827]">
                    {post.labelSecondaryA}
                  </span>
                </div>
                <div
                  className="flex items-end rounded-xl p-2"
                  style={{ backgroundColor: post.palette[2] }}
                >
                  <span className="rounded bg-white/90 px-1.5 py-0.5 text-[10px] font-semibold text-[#111827]">
                    {post.labelSecondaryB}
                  </span>
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
