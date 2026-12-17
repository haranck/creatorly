import { useEffect, useState } from 'react';
import { Calendar, ExternalLink, LogIn, Search, Sparkles, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { resolveAssetUrl } from '../api/client.js';
import * as creatorApi from '../api/creator.api.js';
import { Avatar } from '../components/ui/Avatar.jsx';
import { Button } from '../components/ui/Button.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { LoadingSpinner } from '../components/ui/LoadingSpinner.jsx';
import { Navbar } from '../components/ui/Navbar.jsx';
import { getThemeById } from '../constants/websiteThemes.js';
import { getRouteForNextStep, useAuth } from '../context/AuthContext.jsx';

export function LandingPage() {
  const { creator, nextStep } = useAuth();
  const [search, setSearch] = useState('');
  const [creators, setCreators] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const res = await creatorApi.listPublicCreators(search);
        if (!cancelled) {
          setCreators(res.data.creators || []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [search]);

  const creatorDestination = creator ? getRouteForNextStep(nextStep, creator) : '/auth';

  return (
    <div className="min-h-screen bg-[#F7F4ED] text-[#171717]">
      <Navbar
        rightSlot={
          <div className="flex items-center gap-2.5">
            {creator ? (
              <Link to={creatorDestination}>
                <Button size="sm">Go to Creator Dashboard</Button>
              </Link>
            ) : (
              <Link to="/auth">
                <Button size="sm">
                  <LogIn size={14} />
                  <span>Creator Login</span>
                </Button>
              </Link>
            )}
          </div>
        }
      />

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        {/* Hero */}
        <section className="rounded-2xl border border-[#E5E0D6] bg-[#FCFBF8] px-6 py-10 shadow-xs sm:px-10 sm:py-12">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E0D6] bg-[#E8DDCA]/60 px-3 py-1 text-xs font-semibold text-[#171717]">
              <Sparkles size={13} />
              <span>Visitors &amp; customers can book without an account</span>
            </span>

            <h1 className="mt-4 text-3xl font-semibold tracking-tight text-[#171717] sm:text-4xl">
              Explore creators &amp; book 1:1 sessions
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#8A877F] sm:text-base">
              Pick any creator below to visit their public website, browse their available calendar
              slots, and submit a booking request in seconds — no customer login required.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a href="#creators-directory">
                <Button>
                  <Users size={15} />
                  <span>Browse Creators</span>
                </Button>
              </a>
              <Link to={creatorDestination}>
                <Button variant="secondary">
                  <LogIn size={15} />
                  <span>{creator ? 'Open Creator Dashboard' : 'Creator Login / Sign Up'}</span>
                </Button>
              </Link>
            </div>
          </div>
        </section>

        {/* Creators Directory */}
        <section id="creators-directory" className="mt-10 space-y-5">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-[#171717]">
                Featured Creators
              </h2>
              <p className="mt-0.5 text-sm text-[#8A877F]">
                Select a creator to view their public website or book an open session.
              </p>
            </div>

            <div className="relative w-full sm:w-72">
              <Search
                size={15}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8A877F]"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name or @username"
                aria-label="Search creators"
                className="h-10 w-full rounded-xl border border-[#E5E0D6] bg-[#FCFBF8] pl-9 pr-3.5 text-sm text-[#171717] placeholder:text-[#8A877F] focus:border-[#171717] focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {loading ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-[#E5E0D6] bg-[#FCFBF8] py-16">
              <LoadingSpinner size="lg" className="text-[#171717]" />
              <p className="text-sm text-[#8A877F]">Loading creators...</p>
            </div>
          ) : creators.length === 0 ? (
            <EmptyState
              icon={Users}
              title={search.trim() ? 'No matching creators found' : 'No creators published yet'}
              description={
                search.trim()
                  ? `No creator matched "${search.trim()}". Try clearing your search.`
                  : 'Sign up as a creator and complete your profile to appear here.'
              }
              action={
                search.trim() ? (
                  <Button variant="secondary" onClick={() => setSearch('')}>
                    Clear Search
                  </Button>
                ) : (
                  <Link to="/auth">
                    <Button>Create Your Page</Button>
                  </Link>
                )
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {creators.map((item) => {
                const theme = getThemeById(item.themeColor);
                const fullName =
                  `${item.firstName || ''} ${item.lastName || ''}`.trim() ||
                  `@${item.username}`;
                const avatarSrc = resolveAssetUrl(item.profilePicture);

                return (
                  <article
                    key={item.username}
                    className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#E5E0D6] bg-[#FCFBF8] shadow-2xs transition hover:border-[#C9C1B2]"
                  >
                    <div>
                      <div
                        className="h-20 w-full"
                        style={{
                          background: `linear-gradient(135deg, ${theme.primary} 0%, ${theme.surface} 100%)`,
                        }}
                      />
                      <div className="px-5 pb-4">
                        <div className="-mt-8 flex items-end justify-between gap-3">
                          <div className="rounded-full bg-[#FCFBF8] p-1 shadow-xs">
                            <Avatar src={avatarSrc} name={fullName} size="md" className="border-0" />
                          </div>
                          <span className="rounded-full border border-[#E5E0D6] bg-[#F7F4ED] px-2.5 py-0.5 text-[11px] font-medium text-[#171717]">
                            1:1 Sessions
                          </span>
                        </div>

                        <h3 className="mt-3 truncate text-base font-semibold text-[#171717]">
                          {fullName}
                        </h3>
                        <p className="truncate text-xs font-medium text-[#8A877F]">
                          @{item.username}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 border-t border-[#E5E0D6] bg-[#F7F4ED]/50 px-5 py-3.5">
                      <Link to={`/c/${item.username}`} className="flex-1">
                        <Button variant="secondary" size="sm" className="w-full">
                          <ExternalLink size={13} />
                          <span>Visit Website</span>
                        </Button>
                      </Link>
                      <Link to={`/c/${item.username}/book`} className="flex-1">
                        <Button
                          size="sm"
                          className="w-full"
                          style={{ backgroundColor: theme.primary }}
                        >
                          <Calendar size={13} />
                          <span>Book</span>
                        </Button>
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
