import { useCallback, useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Calendar,
  ChevronRight,
  Clock,
  Copy,
  Settings,
  Video,
  X,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import * as bookingApi from '../../api/booking.api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { Avatar } from '../ui/Avatar.jsx';
import { Button } from '../ui/Button.jsx';
import { LoadingSpinner } from '../ui/LoadingSpinner.jsx';
import { Modal } from '../ui/Modal.jsx';

const DECLINE_REASONS = [
  "I'm not available then",
  'Not something I offer',
  'Fully booked this week',
  'Other',
];

function formatDateLabel(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return {
    full: dt.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    }),
    month: dt.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' }).toUpperCase(),
    day: String(d),
    weekday: dt.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }).toUpperCase(),
  };
}

export function BookingsPanel({ compact = false, onViewAll = null }) {
  const { creator } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [bookings, setBookings] = useState([]);
  const [summary, setSummary] = useState({
    all: 0,
    pending: 0,
    confirmed: 0,
    declined: 0,
    completed: 0,
    upcoming: 0,
    previous: 0,
  });
  const [viewMode, setViewMode] = useState('active'); // active | past | all
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actingId, setActingId] = useState(null);

  const [detailBooking, setDetailBooking] = useState(null);
  const [declineTarget, setDeclineTarget] = useState(null);
  const [selectedChip, setSelectedChip] = useState(DECLINE_REASONS[0]);
  const [declineMessage, setDeclineMessage] = useState('');

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await bookingApi.getCreatorBookings({ status: 'ALL', timeframe: 'all' });
      setBookings(res.data.bookings || []);
      if (res.data.summary) {
        setSummary(res.data.summary);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleOpenDetails = async (booking) => {
    setDetailBooking(booking);
    try {
      const res = await bookingApi.getCreatorBookingDetails(booking.id);
      setDetailBooking(res.data.booking);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleAccept = async (bookingId) => {
    setActingId(bookingId);
    try {
      const res = await bookingApi.acceptCreatorBooking(bookingId);
      showToast('Request accepted · Booking confirmed', 'success');
      if (detailBooking?.id === bookingId) {
        setDetailBooking(res.data.booking);
      }
      await loadBookings();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setActingId(null);
    }
  };

  const handleConfirmDecline = async (e) => {
    e.preventDefault();
    if (!declineTarget) return;

    const combinedReason = [
      selectedChip !== 'Other' ? selectedChip : '',
      declineMessage.trim(),
    ]
      .filter(Boolean)
      .join(' — ');

    setActingId(declineTarget.id);
    try {
      const res = await bookingApi.declineCreatorBooking(declineTarget.id, combinedReason);
      showToast('Request declined · Slot opened up again', 'success');
      if (detailBooking?.id === declineTarget.id) {
        setDetailBooking(res.data.booking);
      }
      setDeclineTarget(null);
      setDeclineMessage('');
      await loadBookings();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setActingId(null);
    }
  };

  const handleComplete = async (bookingId) => {
    setActingId(bookingId);
    try {
      const res = await bookingApi.completeCreatorBooking(bookingId);
      showToast('Booking marked as completed', 'success');
      if (detailBooking?.id === bookingId) {
        setDetailBooking(res.data.booking);
      }
      await loadBookings();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setActingId(null);
    }
  };

  const handleCopyBookingLink = async () => {
    if (!creator?.username) return;
    const url = `${window.location.origin}/c/${creator.username}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast('Booking link copied', 'success');
    } catch {
      showToast('Unable to copy link', 'error');
    }
  };

  const pendingBookings = bookings.filter((b) => b.status === 'PENDING');
  const confirmedBookings = bookings.filter((b) => b.status === 'CONFIRMED');
  const pastBookings = bookings.filter(
    (b) => b.status === 'DECLINED' || b.status === 'COMPLETED'
  );
  const nextCall = confirmedBookings[0] || null;
  const publicPath = creator?.username ? `/c/${creator.username}` : null;

  if (compact) {
    const compactList = bookings.slice(0, 4);
    return (
      <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[#171717]">Bookings</h2>
            <p className="text-xs text-[#6B7280]">
              {summary.pending} awaiting response · {summary.confirmed} confirmed
            </p>
          </div>
          {onViewAll && (
            <Button variant="secondary" size="sm" onClick={onViewAll}>
              Manage Bookings ({summary.all})
            </Button>
          )}
        </div>
        {loading ? (
          <div className="flex justify-center py-6">
            <LoadingSpinner />
          </div>
        ) : compactList.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[#E5E7EB] bg-[#FAFAFB] p-4 text-center text-xs text-[#6B7280]">
            No bookings yet. Share your booking link to receive 1:1 call requests.
          </p>
        ) : (
          <div className="space-y-2.5">
            {compactList.map((b) => (
              <div
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] px-4 py-3 text-xs"
              >
                <div>
                  <span className="font-semibold text-[#171717]">{b.customerName}</span>
                  <span className="text-[#6B7280]">
                    {' '}
                    · {b.serviceName} · {b.bookingDate} ({b.startTime})
                  </span>
                </div>
                <span className="rounded-md border border-[#E5E7EB] bg-[#F9FAFB] px-2 py-0.5 text-[11px] font-semibold text-[#171717]">
                  {b.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header matching C1 */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#171717]">Bookings</h1>
          <p className="mt-1 text-sm text-[#6B7280]">
            Manage 1:1 call requests from visitors, and your upcoming calls.
          </p>
        </div>

        <Button
          variant="secondary"
          onClick={() => navigate('/dashboard/availability')}
          className="border-[#E5E7EB] bg-white text-[#171717]"
        >
          <Settings size={15} />
          <span>Manage availability &amp; Pricing</span>
        </Button>
      </div>

      {/* 4 Summary Metric Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Total bookings', value: summary.all },
          { label: 'Needs response', value: summary.pending },
          { label: 'Confirmed upcoming', value: summary.confirmed },
          { label: 'Completed / Past', value: summary.completed + summary.declined },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-[#E5E7EB] bg-white px-4 py-3.5 shadow-2xs"
          >
            <div className="text-xs font-medium text-[#6B7280]">{card.label}</div>
            <div className="mt-1 text-2xl font-bold tracking-tight text-[#171717]">
              {card.value}
            </div>
          </div>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-xs font-medium text-[#b91c1c]">
          {error}
        </div>
      )}

      {/* First-time intro hero if zero bookings exist yet (matching C0 alt) */}
      {!loading && summary.all === 0 && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-[#141414] p-6 text-white sm:p-8">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-white/60">
              BOOKINGS · 1:1 CALLS
            </span>
            <h2 className="mt-2 max-w-lg text-2xl font-bold tracking-tight sm:text-3xl">
              Get paid for your time, and let visitors book calls with you
            </h2>
            <p className="mt-2 max-w-xl text-sm text-white/75">
              Visitors pick from your configured hours and submit requests without needing an
              account. You approve or decline every request.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => navigate('/dashboard/availability')}
                className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-xs font-semibold text-[#171717] transition-opacity hover:opacity-90"
              >
                <span>Set up availability</span>
                <ArrowUpRight size={14} />
              </button>
              {publicPath && (
                <Link
                  to={publicPath}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg border border-white/25 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/10"
                >
                  <span>Open booking page</span>
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Split: Left Requests + Upcoming, Right Next Call + Booking Link */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setViewMode('active')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  viewMode === 'active'
                    ? 'bg-[#171717] text-white'
                    : 'bg-white text-[#6B7280] border border-[#E5E7EB] hover:text-[#171717]'
                }`}
              >
                Active ({pendingBookings.length + confirmedBookings.length})
              </button>
              <button
                type="button"
                onClick={() => setViewMode('past')}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  viewMode === 'past'
                    ? 'bg-[#171717] text-white'
                    : 'bg-white text-[#6B7280] border border-[#E5E7EB] hover:text-[#171717]'
                }`}
              >
                <span>Past calls ({pastBookings.length})</span>
                <ChevronRight size={13} />
              </button>
            </div>
          </div>

          {loading ? (
            <div className="flex justify-center rounded-2xl border border-[#E5E7EB] bg-white py-12">
              <LoadingSpinner size="lg" />
            </div>
          ) : viewMode === 'past' ? (
            <div className="space-y-3">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                PAST &amp; DECLINED CALLS · {pastBookings.length}
              </h2>
              {pastBookings.length === 0 ? (
                <div className="rounded-2xl border border-[#E5E7EB] bg-white p-8 text-center text-xs text-[#6B7280]">
                  No completed or declined calls yet.
                </div>
              ) : (
                pastBookings.map((booking) => {
                  const dateInfo = formatDateLabel(booking.bookingDate);
                  return (
                    <div
                      key={booking.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5E7EB] bg-white p-4"
                    >
                      <div className="flex items-center gap-3.5">
                        <div className="flex h-11 w-11 flex-col items-center justify-center rounded-xl bg-[#F3F4F6] text-[#171717]">
                          <span className="text-[9px] font-bold">{dateInfo.month}</span>
                          <span className="text-sm font-bold leading-none">{dateInfo.day}</span>
                        </div>
                        <div>
                          <div className="text-sm font-semibold text-[#171717]">
                            {booking.customerName}
                          </div>
                          <div className="text-xs text-[#6B7280]">
                            {booking.startTime} – {booking.endTime} · {booking.serviceName} ·{' '}
                            {booking.status}
                          </div>
                        </div>
                      </div>
                      <Button variant="secondary" size="sm" onClick={() => handleOpenDetails(booking)}>
                        Details
                      </Button>
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            <>
              {/* NEEDS YOUR RESPONSE */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                    NEEDS YOUR RESPONSE · {pendingBookings.length}
                  </h2>
                </div>

                {pendingBookings.length === 0 ? (
                  <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 text-center text-xs text-[#6B7280]">
                    No pending requests right now.
                  </div>
                ) : (
                  pendingBookings.map((booking) => {
                    const busy = actingId === booking.id;
                    const dateInfo = formatDateLabel(booking.bookingDate);
                    return (
                      <article
                        key={booking.id}
                        className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-2xs"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <Avatar name={booking.customerName} size="sm" />
                            <div>
                              <div className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-[#171717]">
                                <span>{booking.customerName}</span>
                                <span className="inline-flex items-center gap-1 text-xs font-normal text-[#6B7280]">
                                  <Video size={12} />
                                  {booking.serviceName} · {booking.durationMinutes} min
                                </span>
                              </div>
                              <div className="text-xs text-[#6B7280]">{booking.customerEmail}</div>
                            </div>
                          </div>

                          <div className="text-right">
                            <div className="text-sm font-bold text-[#171717]">
                              {booking.price > 0 ? `₹${booking.price}` : 'Free'}
                            </div>
                            <span className="mt-0.5 inline-flex items-center rounded-md bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-semibold text-[#92400E]">
                              Pending response
                            </span>
                          </div>
                        </div>

                        <div className="mt-3 flex items-center gap-2 text-xs font-medium text-[#374151]">
                          <Calendar size={13} className="text-[#6B7280]" />
                          <span>
                            {dateInfo.full} · {booking.startTime} – {booking.endTime}
                          </span>
                        </div>

                        {booking.customerNotes && (
                          <p className="mt-2.5 rounded-lg bg-[#F9FAFB] px-3 py-2 text-xs italic text-[#4B5563]">
                            &ldquo;{booking.customerNotes}&rdquo;
                          </p>
                        )}

                        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#F3F4F6] pt-3.5">
                          <button
                            type="button"
                            onClick={() => handleOpenDetails(booking)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#171717] hover:underline"
                          >
                            <span>View details</span>
                            <ChevronRight size={13} />
                          </button>

                          <div className="flex items-center gap-2">
                            <Button
                              variant="secondary"
                              size="sm"
                              disabled={busy}
                              onClick={() => {
                                setDeclineTarget(booking);
                                setSelectedChip(DECLINE_REASONS[0]);
                                setDeclineMessage('');
                              }}
                            >
                              Decline
                            </Button>
                            <Button
                              size="sm"
                              loading={busy}
                              onClick={() => handleAccept(booking.id)}
                            >
                              Accept
                            </Button>
                          </div>
                        </div>
                      </article>
                    );
                  })
                )}
              </section>

              {/* UPCOMING */}
              <section className="space-y-3">
                <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                  UPCOMING · {confirmedBookings.length}
                </h2>

                {confirmedBookings.length === 0 ? (
                  <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 text-center text-xs text-[#6B7280]">
                    No upcoming confirmed calls yet.
                  </div>
                ) : (
                  confirmedBookings.map((booking, idx) => {
                    const dateInfo = formatDateLabel(booking.bookingDate);
                    return (
                      <div
                        key={booking.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5E7EB] bg-white p-4"
                      >
                        <div className="flex items-center gap-3.5">
                          <div
                            className={`flex h-11 w-11 flex-col items-center justify-center rounded-xl ${
                              idx === 0
                                ? 'bg-[#171717] text-white'
                                : 'bg-[#F3F4F6] text-[#171717]'
                            }`}
                          >
                            <span className="text-[9px] font-bold">{dateInfo.weekday}</span>
                            <span className="text-sm font-bold leading-none">{dateInfo.day}</span>
                          </div>
                          <div>
                            <div className="text-sm font-semibold text-[#171717]">
                              {booking.customerName}
                            </div>
                            <div className="text-xs text-[#6B7280]">
                              {booking.startTime} – {booking.endTime} · {booking.serviceName} ·{' '}
                              {booking.durationMinutes} min
                              {booking.price > 0 ? ` · ₹${booking.price}` : ''}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => handleOpenDetails(booking)}
                          >
                            Details
                          </Button>
                          <Button
                            variant="beige"
                            size="sm"
                            loading={actingId === booking.id}
                            onClick={() => handleComplete(booking.id)}
                          >
                            Complete
                          </Button>
                        </div>
                      </div>
                    );
                  })
                )}
              </section>
            </>
          )}
        </div>

        {/* Right Rail: Next Call + Booking Link */}
        <aside className="space-y-4 lg:col-span-4">
          <div className="rounded-2xl bg-[#141414] p-5 text-white">
            <div className="flex items-center justify-between text-xs text-white/70">
              <span className="rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-white">
                Next call
              </span>
              {nextCall && <span>{nextCall.bookingDate}</span>}
            </div>

            {nextCall ? (
              <div className="mt-4">
                <div className="flex items-center gap-3">
                  <Avatar name={nextCall.customerName} size="sm" />
                  <div>
                    <div className="text-sm font-semibold">{nextCall.customerName}</div>
                    <div className="text-xs text-white/70">
                      {nextCall.startTime} – {nextCall.endTime} · {nextCall.serviceName}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleOpenDetails(nextCall)}
                  className="mt-4 w-full rounded-lg bg-white px-3 py-2 text-xs font-semibold text-[#171717] hover:opacity-95"
                >
                  View call details
                </button>
              </div>
            ) : (
              <p className="mt-4 text-xs text-white/70">
                Accept a pending request to see your next confirmed call here.
              </p>
            )}
          </div>

          {publicPath && (
            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
              <h3 className="text-sm font-semibold text-[#171717]">Your booking link</h3>
              <p className="mt-1 text-xs leading-relaxed text-[#6B7280]">
                Visitors can pick an available slot and submit a request without logging in.
              </p>

              <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2">
                <span className="truncate text-xs font-medium text-[#171717]">
                  creatorly.com{publicPath}
                </span>
                <button
                  type="button"
                  onClick={handleCopyBookingLink}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-semibold text-[#171717] hover:bg-[#F3F4F6]"
                >
                  <Copy size={12} />
                  <span>Copy</span>
                </button>
              </div>

              <Link
                to={publicPath}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#171717] hover:underline"
              >
                <span>Preview booking page</span>
                <ArrowUpRight size={13} />
              </Link>
            </div>
          )}
        </aside>
      </div>

      {/* Fan Request Side Panel (C23) */}
      {detailBooking && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#171717]/40 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label="Booking details panel"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDetailBooking(null);
          }}
        >
          <div className="flex h-full w-full max-w-md flex-col justify-between bg-white p-6 shadow-2xl">
            <div className="overflow-y-auto">
              <div className="flex items-start justify-between gap-3 border-b border-[#E5E7EB] pb-4">
                <div className="flex items-center gap-3">
                  <Avatar name={detailBooking.customerName} size="md" />
                  <div>
                    <h3 className="text-base font-bold text-[#171717]">
                      {detailBooking.customerName}
                    </h3>
                    <p className="text-xs text-[#6B7280]">{detailBooking.customerEmail}</p>
                    <span className="mt-1 inline-block rounded-md border border-[#E5E7EB] bg-[#F9FAFB] px-2 py-0.5 text-[10px] font-semibold text-[#171717]">
                      {detailBooking.status}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailBooking(null)}
                  aria-label="Close details"
                  className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#F3F4F6]"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="mt-5 space-y-3 rounded-xl border border-[#E5E7EB] bg-[#FAFAFB] p-4 text-xs">
                <div className="flex items-start gap-2.5">
                  <Video size={14} className="mt-0.5 text-[#6B7280]" />
                  <div>
                    <div className="text-[#6B7280]">Call</div>
                    <div className="font-semibold text-[#171717]">
                      {detailBooking.serviceName} · {detailBooking.durationMinutes} min
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <Clock size={14} className="mt-0.5 text-[#6B7280]" />
                  <div>
                    <div className="text-[#6B7280]">When</div>
                    <div className="font-semibold text-[#171717]">
                      {formatDateLabel(detailBooking.bookingDate).full} · {detailBooking.startTime}{' '}
                      – {detailBooking.endTime} ({detailBooking.timezone || 'IST'})
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <Calendar size={14} className="mt-0.5 text-[#6B7280]" />
                  <div>
                    <div className="text-[#6B7280]">Session fee</div>
                    <div className="font-semibold text-[#171717]">
                      {detailBooking.price > 0 ? `₹${detailBooking.price}` : 'Free'}
                    </div>
                  </div>
                </div>
              </div>

              {detailBooking.customerNotes && (
                <div className="mt-5">
                  <div className="mb-1.5 text-xs font-semibold text-[#6B7280]">
                    Message from {detailBooking.customerName}
                  </div>
                  <p className="rounded-xl border border-[#E5E7EB] bg-white p-3.5 text-xs leading-relaxed text-[#171717]">
                    &ldquo;{detailBooking.customerNotes}&rdquo;
                  </p>
                </div>
              )}

              {detailBooking.declineReason && (
                <div className="mt-4 rounded-xl border border-[#fecaca] bg-[#fef2f2] p-3.5 text-xs text-[#991b1b]">
                  <div className="font-semibold">Decline reason</div>
                  <p className="mt-1">{detailBooking.declineReason}</p>
                </div>
              )}
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-[#E5E7EB] pt-4">
              {detailBooking.status === 'PENDING' && (
                <>
                  <Button
                    variant="secondary"
                    className="border-[#fecaca] text-[#DC2626] hover:bg-[#FEF2F2]"
                    onClick={() => {
                      setDeclineTarget(detailBooking);
                      setSelectedChip(DECLINE_REASONS[0]);
                      setDeclineMessage('');
                    }}
                  >
                    Decline
                  </Button>
                  <Button
                    loading={actingId === detailBooking.id}
                    onClick={() => handleAccept(detailBooking.id)}
                  >
                    Accept
                  </Button>
                </>
              )}
              {detailBooking.status === 'CONFIRMED' && (
                <Button
                  loading={actingId === detailBooking.id}
                  onClick={() => handleComplete(detailBooking.id)}
                >
                  Mark Completed
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Decline Modal (C36) */}
      <Modal
        open={Boolean(declineTarget)}
        onClose={() => setDeclineTarget(null)}
        title={declineTarget ? `Decline ${declineTarget.customerName}'s request?` : 'Decline request?'}
        subtitle={
          declineTarget
            ? `${formatDateLabel(declineTarget.bookingDate).full} · ${declineTarget.startTime} – ${declineTarget.endTime} · ${declineTarget.serviceName}`
            : ''
        }
        maxWidth="max-w-md"
      >
        <form className="space-y-4" onSubmit={handleConfirmDecline}>
          <div>
            <div className="mb-2 text-xs font-semibold text-[#171717]">Reason</div>
            <div className="flex flex-wrap gap-2">
              {DECLINE_REASONS.map((reason) => {
                const active = selectedChip === reason;
                return (
                  <button
                    key={reason}
                    type="button"
                    onClick={() => setSelectedChip(reason)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? 'border-[#171717] bg-[#171717] text-white'
                        : 'border-[#E5E7EB] bg-white text-[#374151] hover:bg-[#F3F4F6]'
                    }`}
                  >
                    {reason}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="decline-msg"
              className="mb-1.5 block text-xs font-semibold text-[#171717]"
            >
              Message for {declineTarget?.customerName} (optional)
            </label>
            <textarea
              id="decline-msg"
              rows={3}
              maxLength={300}
              placeholder="A short note on why this time doesn't work..."
              value={declineMessage}
              onChange={(e) => setDeclineMessage(e.target.value)}
              className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-xs text-[#171717] placeholder:text-[#9CA3AF] focus:border-[#171717] focus:outline-none"
            />
            <div className="mt-1 text-right text-[11px] text-[#9CA3AF]">
              {declineMessage.length} / 300
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setDeclineTarget(null)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="danger"
              loading={Boolean(declineTarget && actingId === declineTarget.id)}
            >
              Decline request
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
