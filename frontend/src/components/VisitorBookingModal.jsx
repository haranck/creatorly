import { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, Clock } from 'lucide-react';
import * as bookingApi from '../api/booking.api.js';
import { useToast } from '../context/ToastContext.jsx';
import { Button } from './ui/Button.jsx';
import { FormField } from './ui/FormField.jsx';
import { Input } from './ui/Input.jsx';
import { LoadingSpinner } from './ui/LoadingSpinner.jsx';
import { Modal } from './ui/Modal.jsx';

function formatReadableDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function VisitorBookingModal({ open, username, creatorName, onClose }) {
  const { showToast } = useToast();

  const [step, setStep] = useState('SERVICE'); // SERVICE | SLOT | DETAILS | CONFIRMED
  const [loadingInfo, setLoadingInfo] = useState(false);
  const [loadingDates, setLoadingDates] = useState(false);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [services, setServices] = useState([]);
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [selectedService, setSelectedService] = useState(null);

  const [availableDates, setAvailableDates] = useState([]);
  const [selectedDate, setSelectedDate] = useState('');
  const [slots, setSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState(null);

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerNotes, setCustomerNotes] = useState('');
  const [confirmedBooking, setConfirmedBooking] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !username) return undefined;
    let cancelled = false;

    async function loadBookingInfo() {
      setStep('SERVICE');
      setError('');
      setConfirmedBooking(null);
      setSelectedDate('');
      setSelectedSlot(null);
      setLoadingInfo(true);
      try {
        const res = await bookingApi.getPublicBookingInfo(username);
        if (cancelled) return;
        const list = res.data.services || [];
        setServices(list);
        setTimezone(res.data.availability?.timezone || 'Asia/Kolkata');
        setSelectedService(list[0] || null);
      } catch (err) {
        if (!cancelled) {
          setError(err.message);
        }
      } finally {
        if (!cancelled) {
          setLoadingInfo(false);
        }
      }
    }

    loadBookingInfo();
    return () => {
      cancelled = true;
    };
  }, [open, username]);

  const loadDatesForService = async (service) => {
    if (!service || !username) return;
    setError('');
    setLoadingDates(true);
    setSelectedDate('');
    setSelectedSlot(null);
    setSlots([]);
    try {
      const res = await bookingApi.getPublicAvailableDates(username, {
        serviceId: service.id,
        days: 30,
      });
      const dates = res.data.availableDates || [];
      setAvailableDates(dates);
      if (dates.length > 0) {
        await handleSelectDate(dates[0].date, service.id);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingDates(false);
    }
  };

  const handleSelectDate = async (dateStr, serviceIdOverride) => {
    const svcId = serviceIdOverride || selectedService?.id;
    if (!dateStr || !svcId) return;
    setSelectedDate(dateStr);
    setSelectedSlot(null);
    setLoadingSlots(true);
    setError('');

    try {
      const res = await bookingApi.getPublicAvailableSlots(username, {
        date: dateStr,
        serviceId: svcId,
      });
      setSlots(res.data.slots || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingSlots(false);
    }
  };

  const handleSubmitBooking = async (e) => {
    e.preventDefault();
    setError('');

    if (!customerName.trim() || !customerEmail.trim()) {
      setError('Please enter your name and email address.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await bookingApi.createPublicBooking(username, {
        serviceId: selectedService.id,
        bookingDate: selectedDate,
        startTime: selectedSlot.startTime,
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        customerNotes: customerNotes.trim(),
      });
      setConfirmedBooking(res.data.booking);
      setStep('CONFIRMED');
      showToast('Booking request submitted!', 'success');
    } catch (err) {
      setError(err.message);
      if (err.status === 409) {
        await handleSelectDate(selectedDate, selectedService.id);
        setStep('SLOT');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={step === 'CONFIRMED' ? 'Booking Requested' : `Book a session with ${creatorName}`}
      subtitle={
        step === 'CONFIRMED'
          ? 'No account required — your request is awaiting creator confirmation.'
          : `Timezone: ${timezone}`
      }
      maxWidth="max-w-lg"
    >
      {error && (
        <div className="mb-4 rounded-[10px] border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-xs font-medium text-[#b91c1c]">
          {error}
        </div>
      )}

      {loadingInfo ? (
        <div className="flex flex-col items-center justify-center gap-3 py-10">
          <LoadingSpinner size="lg" className="text-[#171717]" />
          <p className="text-xs text-[#8A877F]">Loading available sessions...</p>
        </div>
      ) : step === 'SERVICE' ? (
        <div className="space-y-4">
          <div className="space-y-2.5">
            {services.map((svc) => {
              const active = selectedService?.id === svc.id;
              return (
                <button
                  key={svc.id}
                  type="button"
                  onClick={() => setSelectedService(svc)}
                  className={`flex w-full items-start justify-between gap-3 rounded-xl border p-4 text-left transition-all ${
                    active
                      ? 'border-[#171717] bg-[#F7F4ED] ring-1 ring-[#171717]/15'
                      : 'border-[#E5E0D6] bg-[#FCFBF8] hover:border-[#cfc8bb]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#171717]">{svc.title}</div>
                    {svc.description && (
                      <p className="mt-1 text-xs leading-relaxed text-[#8A877F]">
                        {svc.description}
                      </p>
                    )}
                    <div className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#242424]">
                      <Clock size={12} />
                      <span>{svc.durationMinutes} mins</span>
                    </div>
                  </div>
                  <div className="shrink-0 text-sm font-bold text-[#171717]">
                    {svc.price > 0 ? `₹${svc.price}` : 'Free'}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button
              disabled={!selectedService}
              onClick={() => {
                setStep('SLOT');
                loadDatesForService(selectedService);
              }}
            >
              Choose Date &amp; Time
            </Button>
          </div>
        </div>
      ) : step === 'SLOT' ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-xl border border-[#E5E0D6] bg-[#F7F4ED] px-3.5 py-2.5 text-xs">
            <span className="font-semibold text-[#171717]">
              {selectedService?.title} ({selectedService?.durationMinutes}m)
            </span>
            <button
              type="button"
              onClick={() => setStep('SERVICE')}
              className="font-semibold text-[#171717] underline underline-offset-4"
            >
              Change
            </button>
          </div>

          {loadingDates ? (
            <div className="flex items-center justify-center py-8">
              <LoadingSpinner className="text-[#171717]" />
            </div>
          ) : availableDates.length === 0 ? (
            <p className="rounded-xl border border-[#E5E0D6] bg-[#F7F4ED]/60 p-4 text-center text-xs text-[#8A877F]">
              No available dates in the next 30 days.
            </p>
          ) : (
            <>
              <div>
                <p className="mb-2 text-xs font-semibold text-[#171717]">1. Select a date</p>
                <div className="grid max-h-40 grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-4">
                  {availableDates.map((d) => {
                    const active = selectedDate === d.date;
                    return (
                      <button
                        key={d.date}
                        type="button"
                        onClick={() => handleSelectDate(d.date)}
                        className={`rounded-lg border px-2 py-2 text-center transition-colors ${
                          active
                            ? 'border-[#171717] bg-[#171717] text-[#FCFBF8]'
                            : 'border-[#E5E0D6] bg-[#FCFBF8] text-[#171717] hover:bg-[#F7F4ED]'
                        }`}
                      >
                        <div className="text-xs font-semibold">{formatReadableDate(d.date)}</div>
                        <div
                          className={`mt-0.5 text-[10px] ${
                            active ? 'text-[#E8DDCA]' : 'text-[#8A877F]'
                          }`}
                        >
                          {d.availableSlotsCount} slots
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {selectedDate && (
                <div>
                  <p className="mb-2 text-xs font-semibold text-[#171717]">
                    2. Select a time slot
                  </p>
                  {loadingSlots ? (
                    <div className="flex items-center justify-center py-5">
                      <LoadingSpinner size="sm" className="text-[#171717]" />
                    </div>
                  ) : slots.length === 0 ? (
                    <p className="text-xs text-[#8A877F]">No open slots left for this date.</p>
                  ) : (
                    <div className="grid max-h-40 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3">
                      {slots.map((slot) => {
                        const active = selectedSlot?.startTime === slot.startTime;
                        return (
                          <button
                            key={slot.startTime}
                            type="button"
                            onClick={() => setSelectedSlot(slot)}
                            className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                              active
                                ? 'border-[#171717] bg-[#E8DDCA] text-[#171717]'
                                : 'border-[#E5E0D6] bg-[#FCFBF8] text-[#171717] hover:bg-[#F7F4ED]'
                            }`}
                          >
                            {slot.startTime} – {slot.endTime}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          <div className="flex justify-between gap-2 pt-2">
            <Button variant="ghost" onClick={() => setStep('SERVICE')}>
              Back
            </Button>
            <Button disabled={!selectedSlot} onClick={() => setStep('DETAILS')}>
              Enter Your Details
            </Button>
          </div>
        </div>
      ) : step === 'DETAILS' ? (
        <form className="space-y-4" onSubmit={handleSubmitBooking}>
          <div className="flex items-center justify-between rounded-xl border border-[#E5E0D6] bg-[#F7F4ED] px-3.5 py-2.5 text-xs">
            <div className="flex items-center gap-2 font-medium text-[#171717]">
              <Calendar size={14} />
              <span>
                {formatReadableDate(selectedDate)} · {selectedSlot?.startTime} –{' '}
                {selectedSlot?.endTime}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setStep('SLOT')}
              className="font-semibold text-[#171717] underline underline-offset-4"
            >
              Change
            </button>
          </div>

          <FormField label="Your Name" htmlFor="visitor-name" required>
            <Input
              id="visitor-name"
              type="text"
              placeholder="Enter your full name"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
            />
          </FormField>

          <FormField label="Email Address" htmlFor="visitor-email" required>
            <Input
              id="visitor-email"
              type="email"
              placeholder="you@example.com"
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
            />
          </FormField>

          <FormField label="Notes (optional)" htmlFor="visitor-notes">
            <textarea
              id="visitor-notes"
              rows={3}
              maxLength={500}
              placeholder="Share what you'd like to discuss..."
              value={customerNotes}
              onChange={(e) => setCustomerNotes(e.target.value)}
              className="w-full rounded-[10px] border border-[#E5E0D6] bg-[#FCFBF8] px-3.5 py-2.5 text-sm text-[#171717] placeholder:text-[#8A877F]/75 focus:border-[#171717] focus:outline-none focus:ring-2 focus:ring-[#171717]/10"
            />
          </FormField>

          <div className="flex justify-between gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setStep('SLOT')}>
              Back
            </Button>
            <Button type="submit" loading={submitting}>
              Confirm Booking Request
            </Button>
          </div>
        </form>
      ) : (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-[#E5E0D6] bg-[#E8DDCA]/45 p-4">
            <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-[#171717]" />
            <div className="text-xs leading-relaxed text-[#171717]">
              <div className="font-semibold">
                {confirmedBooking?.serviceName} — {confirmedBooking?.status}
              </div>
              <div className="mt-1 text-[#242424]">
                {confirmedBooking?.bookingDate} at {confirmedBooking?.startTime} –{' '}
                {confirmedBooking?.endTime}
              </div>
              <div className="mt-1 text-[#8A877F]">
                Confirmation details associated with {confirmedBooking?.customerEmail}
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <Button onClick={onClose}>Done</Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
