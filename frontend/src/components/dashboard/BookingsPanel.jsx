import { useCallback, useEffect, useState } from 'react';
import { Calendar, Check, Clock, Eye, Mail, User, X } from 'lucide-react';
import * as bookingApi from '../../api/booking.api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { Button } from '../ui/Button.jsx';
import { Card } from '../ui/Card.jsx';
import { EmptyState } from '../ui/EmptyState.jsx';
import { FormField } from '../ui/FormField.jsx';
import { LoadingSpinner } from '../ui/LoadingSpinner.jsx';
import { Modal } from '../ui/Modal.jsx';

const STATUS_TABS = [
  { id: 'ALL', label: 'All' },
  { id: 'PENDING', label: 'Pending' },
  { id: 'CONFIRMED', label: 'Confirmed' },
  { id: 'DECLINED', label: 'Declined' },
  { id: 'COMPLETED', label: 'Completed' },
];

const TIMEFRAME_FILTERS = [
  { id: 'all', label: 'All Dates' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'previous', label: 'Previous' },
];

function StatusBadge({ status }) {
  const styles = {
    PENDING: 'border-[#E5E0D6] bg-[#E8DDCA] text-[#171717]',
    CONFIRMED: 'border-[#171717] bg-[#171717] text-[#FCFBF8]',
    DECLINED: 'border-[#fecaca] bg-[#fef2f2] text-[#b91c1c]',
    COMPLETED: 'border-[#E5E0D6] bg-[#F7F4ED] text-[#242424]',
  };

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-[11px] font-semibold ${
        styles[status] || styles.PENDING
      }`}
    >
      {status}
    </span>
  );
}

export function BookingsPanel({ compact = false, onViewAll = null }) {
  const { showToast } = useToast();

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [timeframe, setTimeframe] = useState('all');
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actingId, setActingId] = useState(null);

  const [detailBooking, setDetailBooking] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [declineTarget, setDeclineTarget] = useState(null);
  const [declineReason, setDeclineReason] = useState('');

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await bookingApi.getCreatorBookings({
        status: statusFilter,
        timeframe,
      });
      setBookings(res.data.bookings || []);
      if (res.data.summary) {
        setSummary(res.data.summary);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, timeframe]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleOpenDetails = async (booking) => {
    setDetailBooking(booking);
    setLoadingDetail(true);
    try {
      const res = await bookingApi.getCreatorBookingDetails(booking.id);
      setDetailBooking(res.data.booking);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleAccept = async (bookingId) => {
    setActingId(bookingId);
    try {
      const res = await bookingApi.acceptCreatorBooking(bookingId);
      showToast('Booking accepted and confirmed', 'success');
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

    setActingId(declineTarget.id);
    try {
      const res = await bookingApi.declineCreatorBooking(declineTarget.id, declineReason.trim());
      showToast('Booking declined', 'success');
      if (detailBooking?.id === declineTarget.id) {
        setDetailBooking(res.data.booking);
      }
      setDeclineTarget(null);
      setDeclineReason('');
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

  const displayedBookings = compact ? bookings.slice(0, 5) : bookings;

  return (
    <div className="space-y-5">
      {/* Booking Overview Metrics */}
      {!compact && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {[
            { label: 'All Bookings', count: summary.all },
            { label: 'Pending', count: summary.pending },
            { label: 'Confirmed', count: summary.confirmed },
            { label: 'Declined', count: summary.declined },
            { label: 'Completed', count: summary.completed },
          ].map((stat) => (
            <Card key={stat.label} padding="p-4">
              <div className="text-xs font-medium text-[#8A877F]">{stat.label}</div>
              <div className="mt-1 text-2xl font-semibold tracking-tight text-[#171717]">
                {stat.count}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Card padding="p-5 sm:p-6">
        <div className="mb-5 flex flex-col justify-between gap-4 border-b border-[#E5E0D6] pb-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-semibold text-[#171717]">
              {compact ? 'Recent Bookings' : 'Booking Requests'}
            </h2>
            <p className="mt-0.5 text-xs text-[#8A877F]">
              Review session requests, accept or decline pending bookings, and view visitor details.
            </p>
          </div>

          {compact && onViewAll ? (
            <Button variant="secondary" size="sm" onClick={onViewAll}>
              Manage All ({summary.all})
            </Button>
          ) : (
            <div className="flex flex-wrap items-center gap-1 rounded-[10px] border border-[#E5E0D6] bg-[#F7F4ED] p-1">
              {TIMEFRAME_FILTERS.map((tf) => {
                const active = timeframe === tf.id;
                return (
                  <button
                    key={tf.id}
                    type="button"
                    onClick={() => setTimeframe(tf.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[#FCFBF8] text-[#171717] shadow-2xs'
                        : 'text-[#8A877F] hover:text-[#171717]'
                    }`}
                  >
                    {tf.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Status Filter Tabs */}
        <div className="mb-5 flex flex-wrap items-center gap-1.5">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.id;
            const count =
              tab.id === 'ALL'
                ? summary.all
                : tab.id === 'PENDING'
                  ? summary.pending
                  : tab.id === 'CONFIRMED'
                    ? summary.confirmed
                    : tab.id === 'DECLINED'
                      ? summary.declined
                      : summary.completed;

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-[#171717] bg-[#171717] text-[#FCFBF8]'
                    : 'border-[#E5E0D6] bg-[#FCFBF8] text-[#242424] hover:bg-[#F7F4ED]'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded px-1.5 py-0.2 text-[10px] ${
                    active ? 'bg-white/15 text-[#E8DDCA]' : 'bg-[#F7F4ED] text-[#8A877F]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {error && (
          <div className="mb-4 rounded-[10px] border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-xs font-medium text-[#b91c1c]">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex flex-col items-center justify-center gap-3 py-12">
            <LoadingSpinner size="lg" className="text-[#171717]" />
            <p className="text-xs text-[#8A877F]">Loading bookings...</p>
          </div>
        ) : displayedBookings.length === 0 ? (
          <EmptyState
            icon={Calendar}
            title="No bookings found"
            description="When visitors book a session from your public Creatorly website, requests appear here."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E5E0D6] text-xs font-semibold uppercase tracking-wider text-[#8A877F]">
                  <th className="py-3 pr-4">Visitor</th>
                  <th className="py-3 pr-4">Session</th>
                  <th className="py-3 pr-4">Date &amp; Time</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E0D6]/70">
                {displayedBookings.map((booking) => {
                  const busy = actingId === booking.id;
                  return (
                    <tr key={booking.id} className="hover:bg-[#F7F4ED]/50">
                      <td className="py-3.5 pr-4">
                        <div className="font-semibold text-[#171717]">{booking.customerName}</div>
                        <div className="text-xs text-[#8A877F]">{booking.customerEmail}</div>
                      </td>
                      <td className="py-3.5 pr-4">
                        <div className="font-medium text-[#171717]">{booking.serviceName}</div>
                        <div className="text-xs text-[#8A877F]">
                          {booking.durationMinutes} mins
                          {booking.price > 0 ? ` · ₹${booking.price}` : ''}
                        </div>
                      </td>
                      <td className="py-3.5 pr-4 text-xs text-[#242424]">
                        <div className="font-semibold">{booking.bookingDate}</div>
                        <div className="text-[#8A877F]">
                          {booking.startTime} – {booking.endTime}
                        </div>
                      </td>
                      <td className="py-3.5 pr-4">
                        <StatusBadge status={booking.status} />
                      </td>
                      <td className="py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleOpenDetails(booking)}
                          >
                            <Eye size={14} />
                            <span>Details</span>
                          </Button>

                          {booking.status === 'PENDING' && (
                            <>
                              <Button
                                size="sm"
                                loading={busy}
                                onClick={() => handleAccept(booking.id)}
                              >
                                <Check size={14} />
                                <span>Accept</span>
                              </Button>
                              <Button
                                variant="secondary"
                                size="sm"
                                disabled={busy}
                                onClick={() => {
                                  setDeclineTarget(booking);
                                  setDeclineReason('');
                                }}
                              >
                                <X size={14} />
                                <span>Decline</span>
                              </Button>
                            </>
                          )}

                          {booking.status === 'CONFIRMED' && (
                            <Button
                              variant="beige"
                              size="sm"
                              loading={busy}
                              onClick={() => handleComplete(booking.id)}
                            >
                              Complete
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Booking Details Modal */}
      <Modal
        open={Boolean(detailBooking)}
        onClose={() => setDetailBooking(null)}
        title="Booking Details"
        subtitle={detailBooking ? `${detailBooking.serviceName} (${detailBooking.durationMinutes} mins)` : ''}
        maxWidth="max-w-md"
      >
        {loadingDetail && !detailBooking ? (
          <div className="flex justify-center py-8">
            <LoadingSpinner />
          </div>
        ) : (
          detailBooking && (
            <div className="space-y-4">
              <div className="flex items-center justify-between rounded-xl border border-[#E5E0D6] bg-[#F7F4ED] px-4 py-3">
                <span className="text-xs font-medium text-[#8A877F]">Current Status</span>
                <StatusBadge status={detailBooking.status} />
              </div>

              <div className="space-y-2.5 rounded-xl border border-[#E5E0D6] bg-[#FCFBF8] p-4 text-xs">
                <div className="flex items-center gap-2 text-[#171717]">
                  <User size={14} className="text-[#8A877F]" />
                  <span className="font-semibold">{detailBooking.customerName}</span>
                </div>
                <div className="flex items-center gap-2 text-[#242424]">
                  <Mail size={14} className="text-[#8A877F]" />
                  <span>{detailBooking.customerEmail}</span>
                </div>
                <div className="flex items-center gap-2 text-[#242424]">
                  <Calendar size={14} className="text-[#8A877F]" />
                  <span>{detailBooking.bookingDate}</span>
                </div>
                <div className="flex items-center gap-2 text-[#242424]">
                  <Clock size={14} className="text-[#8A877F]" />
                  <span>
                    {detailBooking.startTime} – {detailBooking.endTime}
                  </span>
                </div>
              </div>

              {detailBooking.customerNotes && (
                <div>
                  <div className="mb-1 text-xs font-semibold text-[#171717]">Visitor Notes</div>
                  <p className="rounded-xl border border-[#E5E0D6] bg-[#F7F4ED]/60 p-3 text-xs leading-relaxed text-[#242424]">
                    {detailBooking.customerNotes}
                  </p>
                </div>
              )}

              {detailBooking.declineReason && (
                <div>
                  <div className="mb-1 text-xs font-semibold text-[#b91c1c]">Decline Reason</div>
                  <p className="rounded-xl border border-[#fecaca] bg-[#fef2f2] p-3 text-xs text-[#991b1b]">
                    {detailBooking.declineReason}
                  </p>
                </div>
              )}

              <div className="flex flex-wrap justify-end gap-2 pt-2">
                {detailBooking.status === 'PENDING' && (
                  <>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setDeclineTarget(detailBooking);
                        setDeclineReason('');
                      }}
                    >
                      Decline
                    </Button>
                    <Button
                      size="sm"
                      loading={actingId === detailBooking.id}
                      onClick={() => handleAccept(detailBooking.id)}
                    >
                      Accept Booking
                    </Button>
                  </>
                )}
                {detailBooking.status === 'CONFIRMED' && (
                  <Button
                    variant="beige"
                    size="sm"
                    loading={actingId === detailBooking.id}
                    onClick={() => handleComplete(detailBooking.id)}
                  >
                    Mark Completed
                  </Button>
                )}
                <Button variant="ghost" size="sm" onClick={() => setDetailBooking(null)}>
                  Close
                </Button>
              </div>
            </div>
          )
        )}
      </Modal>

      {/* Decline Booking Modal */}
      <Modal
        open={Boolean(declineTarget)}
        onClose={() => setDeclineTarget(null)}
        title="Decline booking request?"
        subtitle={
          declineTarget
            ? `${declineTarget.customerName} · ${declineTarget.bookingDate} (${declineTarget.startTime})`
            : ''
        }
        maxWidth="max-w-sm"
      >
        <form className="space-y-4" onSubmit={handleConfirmDecline}>
          <FormField label="Reason (optional)" htmlFor="decline-reason">
            <textarea
              id="decline-reason"
              rows={3}
              maxLength={300}
              placeholder="Optional note explaining why this slot isn't available..."
              value={declineReason}
              onChange={(e) => setDeclineReason(e.target.value)}
              className="w-full rounded-[10px] border border-[#E5E0D6] bg-[#FCFBF8] px-3.5 py-2.5 text-sm text-[#171717] placeholder:text-[#8A877F]/75 focus:border-[#171717] focus:outline-none focus:ring-2 focus:ring-[#171717]/10"
            />
          </FormField>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setDeclineTarget(null)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="danger"
              loading={Boolean(declineTarget && actingId === declineTarget.id)}
            >
              Decline Booking
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
