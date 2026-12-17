import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Globe,
  Info,
} from 'lucide-react';
import { Link, useLocation, useParams } from 'react-router-dom';
import * as bookingApi from '../api/booking.api.js';
import { resolveAssetUrl } from '../api/client.js';
import { Avatar } from '../components/ui/Avatar.jsx';
import { Button } from '../components/ui/Button.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { FormField } from '../components/ui/FormField.jsx';
import { Input } from '../components/ui/Input.jsx';
import { LoadingSpinner } from '../components/ui/LoadingSpinner.jsx';
import { getFontById, getThemeById } from '../constants/websiteThemes.js';
import { useToast } from '../context/ToastContext.jsx';

function formatYmd(year, monthZero, day) {
  return `${year}-${String(monthZero + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function formatTime12h(hhmm) {
  if (!hhmm || typeof hhmm !== 'string') return '';
  const [h, m] = hhmm.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${suffix}`;
}

function formatReadableDate(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function formatPrice(currency, price) {
  if (price === null || price === undefined || Number(price) === 0) return 'Free';
  return currency === 'INR' ? `₹${price}` : `${currency} ${price}`;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function PublicBookingPage() {
  const { username } = useParams();
  const location = useLocation();
  const { showToast } = useToast();

  const sitePrefix = location.pathname.startsWith('/creator/') ? '/creator' : '/c';
  const creatorSiteUrl = `${sitePrefix}/${username}`;

  const [step, setStep] = useState('SELECT_SLOT'); // SELECT_SLOT | DETAILS | REVIEW | CONFIRMED
  const [loadingInfo, setLoadingInfo] = useState(true);
  const [loadingDates, setLoadingDates] = useState(false);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [pageError, setPageError] = useState('');
  const [slotError, setSlotError] = useState('');

  const [creatorInfo, setCreatorInfo] = useState(null);
  const [services, setServices] = useState([]);
  const [availabilityMeta, setAvailabilityMeta] = useState({
    timezone: 'Asia/Kolkata',
    breakBetweenCallsMinutes: 15,
    minNoticeHours: 24,
    maxAdvanceDays: 30,
  });

  const [selectedService, setSelectedService] = useState(null);
  const [availableDatesMap, setAvailableDatesMap] = useState({});
  const [selectedDate, setSelectedDate] = useState('');
  const [slots, setSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState(null);

  // Calendar month navigation
  const [calYear, setCalYear] = useState(() => new Date().getFullYear());
  const [calMonth, setCalMonth] = useState(() => new Date().getMonth());

  // Visitor details form (no login required, persisted across steps)
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerNotes, setCustomerNotes] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const [confirmedBooking, setConfirmedBooking] = useState(null);

  const loadSlotsForDate = useCallback(
    async (dateStr, serviceId) => {
      if (!dateStr || !serviceId || !username) return;
      setSelectedDate(dateStr);
      setSelectedSlot(null);
      setSlotError('');
      setLoadingSlots(true);
      try {
        const res = await bookingApi.getPublicAvailableSlots(username, {
          date: dateStr,
          serviceId,
        });
        setSlots(res.data.slots || []);
      } catch (err) {
        setSlots([]);
        setSlotError(err.message);
      } finally {
        setLoadingSlots(false);
      }
    },
    [username]
  );

  const loadAvailableDates = useCallback(
    async (serviceObj, maxDays = 30) => {
      if (!serviceObj || !username) return;
      setLoadingDates(true);
      setSlotError('');
      setSelectedDate('');
      setSelectedSlot(null);
      setSlots([]);
      try {
        const res = await bookingApi.getPublicAvailableDates(username, {
          serviceId: serviceObj.id,
          days: Math.min(180, Math.max(7, Number(maxDays) || 30)),
        });
        const list = res.data.availableDates || [];
        const map = {};
        for (const item of list) {
          map[item.date] = item;
        }
        setAvailableDatesMap(map);

        if (list.length > 0) {
          const firstAvailable = list[0].date;
          const [fy, fm] = firstAvailable.split('-').map(Number);
          setCalYear(fy);
          setCalMonth(fm - 1);
          await loadSlotsForDate(firstAvailable, serviceObj.id);
        }
      } catch (err) {
        setSlotError(err.message);
      } finally {
        setLoadingDates(false);
      }
    },
    [username, loadSlotsForDate]
  );

  useEffect(() => {
    let cancelled = false;
    async function init() {
      setLoadingInfo(true);
      setPageError('');
      try {
        const res = await bookingApi.getPublicBookingInfo(username);
        if (cancelled) return;
        const cInfo = res.data.creator;
        const svcList = res.data.services || [];
        const avail = res.data.availability || {
          timezone: 'Asia/Kolkata',
          breakBetweenCallsMinutes: 15,
          minNoticeHours: 24,
          maxAdvanceDays: 30,
        };
        setCreatorInfo(cInfo);
        setServices(svcList);
        setAvailabilityMeta(avail);
        if (svcList.length > 0) {
          setSelectedService(svcList[0]);
          await loadAvailableDates(svcList[0], avail.maxAdvanceDays || 30);
        }
      } catch (err) {
        if (!cancelled) setPageError(err.message);
      } finally {
        if (!cancelled) setLoadingInfo(false);
      }
    }
    init();
    return () => {
      cancelled = true;
    };
  }, [username, loadAvailableDates]);

  const theme = getThemeById(creatorInfo?.themeColor);
  const font = getFontById(creatorInfo?.fontFamily);
  const creatorFullName =
    `${creatorInfo?.firstName || ''} ${creatorInfo?.lastName || ''}`.trim() ||
    (username ? `@${username}` : 'Creator');
  const avatarSrc = resolveAssetUrl(creatorInfo?.profilePicture);

  const calendarCells = useMemo(() => {
    const first = new Date(Date.UTC(calYear, calMonth, 1));
    const rawDow = first.getUTCDay();
    const startOffset = rawDow === 0 ? 6 : rawDow - 1; // Monday first
    const daysInMonth = new Date(Date.UTC(calYear, calMonth + 1, 0)).getUTCDate();
    const cells = [];
    for (let i = 0; i < startOffset; i += 1) cells.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) cells.push(formatYmd(calYear, calMonth, d));
    return cells;
  }, [calYear, calMonth]);

  const monthHeading = new Date(Date.UTC(calYear, calMonth, 1)).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

  const handleServiceSelect = async (svc) => {
    setSelectedService(svc);
    await loadAvailableDates(svc, availabilityMeta.maxAdvanceDays || 30);
  };

  const handleGoToDetails = () => {
    if (!selectedService || !selectedDate || !selectedSlot) {
      setSlotError('Please select a session, date, and time slot to continue.');
      return;
    }
    setSlotError('');
    setStep('DETAILS');
  };

  const validateVisitorDetails = () => {
    const errors = {};
    if (customerName.trim().length < 2) {
      errors.customerName = 'Please enter your full name (at least 2 characters)';
    }
    if (!EMAIL_PATTERN.test(customerEmail.trim())) {
      errors.customerEmail = 'Please enter a valid email address';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleGoToReview = (e) => {
    e.preventDefault();
    if (!validateVisitorDetails()) return;
    setStep('REVIEW');
  };

  const handleSubmitBooking = async () => {
    if (!selectedService || !selectedDate || !selectedSlot) return;
    setSubmitting(true);
    setSlotError('');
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
      setSlotError(err.message);
      showToast(err.message, 'error');
      // If slot just got taken, refresh available slots and return to slot selection
      if (err.status === 409) {
        setStep('SELECT_SLOT');
        await loadAvailableDates(selectedService, availabilityMeta.maxAdvanceDays || 30);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleBookAnother = async () => {
    setConfirmedBooking(null);
    setStep('SELECT_SLOT');
    if (selectedService) {
      await loadAvailableDates(selectedService, availabilityMeta.maxAdvanceDays || 30);
    }
  };

  return (
    <div
      style={{ fontFamily: font.cssFamily }}
      className="min-h-screen bg-[#FAFAFB] text-[#111827]"
    >
      {/* Clean Public Header — No Creator Dashboard Sidebar & No Customer Login */}
      <header className="sticky top-0 z-20 border-b border-[#EAECF0] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link
            to={creatorSiteUrl}
            className="inline-flex items-center gap-2 text-xs font-semibold text-[#4B5563] transition-colors hover:text-[#111827]"
          >
            <ArrowLeft size={15} />
            <span>Back to {creatorInfo ? `@${creatorInfo.username}` : 'creator website'}</span>
          </Link>

          {creatorInfo && (
            <div className="flex items-center gap-2.5">
              <Avatar src={avatarSrc} name={creatorFullName} size="sm" />
              <div className="hidden text-left sm:block">
                <p className="text-xs font-semibold leading-none text-[#111827]">
                  {creatorFullName}
                </p>
                <p className="mt-0.5 text-[11px] leading-none text-[#6B7280]">
                  @{creatorInfo.username}
                </p>
              </div>
            </div>
          )}

          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#EAECF0] bg-[#FAFAFB] px-3 py-1 text-[11px] font-medium text-[#6B7280]">
            <Globe size={12} />
            <span>{availabilityMeta.timezone}</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {loadingInfo ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-[#EAECF0] bg-white py-24">
            <LoadingSpinner size="lg" className="text-[#171717]" />
            <p className="text-sm text-[#6B7280]">Loading booking availability...</p>
          </div>
        ) : pageError ? (
          <EmptyState
            icon={CalendarIcon}
            title="Booking page unavailable"
            description={pageError}
            action={
              <Link to={creatorSiteUrl}>
                <Button variant="secondary">Return to Creator Profile</Button>
              </Link>
            }
          />
        ) : step === 'CONFIRMED' && confirmedBooking ? (
          /* Step 7 — Confirmation Screen (always reflects actual PENDING status) */
          <div className="mx-auto max-w-xl rounded-2xl border border-[#EAECF0] bg-white p-6 shadow-xs sm:p-8">
            <div className="flex flex-col items-center text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                <CheckCircle2 size={28} />
              </div>

              <span className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
                Status: {confirmedBooking.status === 'PENDING' ? 'Awaiting Creator Approval' : confirmedBooking.status}
              </span>

              <h1 className="mt-3 text-2xl font-semibold tracking-tight text-[#111827]">
                Booking request sent
              </h1>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-[#6B7280]">
                {creatorFullName} will review your request and confirm or decline it. Once reviewed,
                an update will be sent to{' '}
                <strong className="font-semibold text-[#111827]">
                  {confirmedBooking.customerEmail}
                </strong>
                .
              </p>
            </div>

            <div className="mt-6 space-y-3 rounded-xl border border-[#EAECF0] bg-[#FAFAFB] p-4 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-[#6B7280]">Reference ID</span>
                <span className="font-mono text-xs font-semibold text-[#111827]">
                  {confirmedBooking.id}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-[#6B7280]">Creator</span>
                <span className="font-medium text-[#111827]">
                  {creatorFullName} (@{creatorInfo?.username})
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-[#6B7280]">Session</span>
                <span className="font-semibold text-[#111827]">
                  {confirmedBooking.serviceName} ({confirmedBooking.durationMinutes} min)
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-[#6B7280]">Rate</span>
                <span className="font-semibold text-[#111827]">
                  {formatPrice(confirmedBooking.currency, confirmedBooking.price)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-[#6B7280]">Requested Date</span>
                <span className="font-medium text-[#111827]">
                  {formatReadableDate(confirmedBooking.bookingDate)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-[#6B7280]">Requested Time</span>
                <span className="font-medium text-[#111827]">
                  {formatTime12h(confirmedBooking.startTime)} –{' '}
                  {formatTime12h(confirmedBooking.endTime)} ({confirmedBooking.timezone})
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-[#6B7280]">Your Details</span>
                <span className="font-medium text-[#111827]">{confirmedBooking.customerName}</span>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
              <Button variant="secondary" onClick={handleBookAnother}>
                Request another call
              </Button>
              <Link to={creatorSiteUrl}>
                <Button style={{ backgroundColor: theme.primary }} className="w-full sm:w-auto">
                  Return to @{creatorInfo?.username}
                </Button>
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Step Bar */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-[#111827]">
                  Book a 1:1 session with {creatorFullName}
                </h1>
                <p className="mt-1 text-sm text-[#6B7280]">
                  Pick a session, select an open date &amp; time, and send your request — no account needed.
                </p>
              </div>

              <div className="flex items-center gap-2 text-xs font-medium">
                {[
                  { id: 'SELECT_SLOT', label: '1. Date & Time' },
                  { id: 'DETAILS', label: '2. Your Details' },
                  { id: 'REVIEW', label: '3. Review' },
                ].map((s) => {
                  const active = step === s.id;
                  return (
                    <span
                      key={s.id}
                      className={`rounded-full px-3 py-1 transition ${
                        active
                          ? 'bg-[#171717] font-semibold text-white'
                          : 'border border-[#EAECF0] bg-white text-[#6B7280]'
                      }`}
                    >
                      {s.label}
                    </span>
                  );
                })}
              </div>
            </div>

            {slotError && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {slotError}
              </div>
            )}

            {step === 'SELECT_SLOT' && (
              <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
                {/* Left Panel: Creator Profile & Session Options (4 cols) */}
                <div className="space-y-5 lg:col-span-4">
                  <div className="rounded-2xl border border-[#EAECF0] bg-white p-5">
                    <div className="flex items-center gap-3.5">
                      <Avatar src={avatarSrc} name={creatorFullName} size="md" />
                      <div className="min-w-0">
                        <p className="truncate text-base font-semibold text-[#111827]">
                          {creatorFullName}
                        </p>
                        <p className="truncate text-xs text-[#6B7280]">@{creatorInfo?.username}</p>
                      </div>
                    </div>
                    <p className="mt-3 text-xs leading-relaxed text-[#6B7280]">
                      Select one of the sessions below to inspect open dates and available time
                      slots in <strong>{availabilityMeta.timezone}</strong>.
                    </p>
                  </div>

                  <div className="rounded-2xl border border-[#EAECF0] bg-white p-5">
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
                      Available Sessions
                    </h2>

                    {services.length === 0 ? (
                      <p className="mt-3 text-sm text-[#6B7280]">
                        No bookable sessions available right now.
                      </p>
                    ) : (
                      <div className="mt-3 space-y-2.5">
                        {services.map((svc) => {
                          const isSelected = selectedService?.id === svc.id;
                          return (
                            <button
                              key={svc.id}
                              type="button"
                              onClick={() => handleServiceSelect(svc)}
                              className={`w-full rounded-xl border p-3.5 text-left transition ${
                                isSelected
                                  ? 'border-[#171717] bg-[#FAFAFB] ring-1 ring-[#171717]'
                                  : 'border-[#EAECF0] bg-white hover:border-[#D1D5DB]'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <span className="text-sm font-semibold text-[#111827]">
                                  {svc.title}
                                </span>
                                <span
                                  style={isSelected ? { backgroundColor: theme.primary } : undefined}
                                  className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-semibold ${
                                    isSelected
                                      ? 'text-white'
                                      : 'bg-[#F3F4F6] text-[#111827]'
                                  }`}
                                >
                                  {formatPrice(svc.currency, svc.price)}
                                </span>
                              </div>
                              <p className="mt-1 text-xs leading-relaxed text-[#6B7280]">
                                {svc.description}
                              </p>
                              <div className="mt-2.5 flex items-center gap-3 text-[11px] font-medium text-[#4B5563]">
                                <span className="inline-flex items-center gap-1">
                                  <Clock size={12} />
                                  {svc.durationMinutes} min
                                </span>
                                <span>1:1 Session</span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Area: Calendar + Time Slots Side Panel (8 cols) */}
                <div className="rounded-2xl border border-[#EAECF0] bg-white p-5 sm:p-6 lg:col-span-8">
                  {loadingDates ? (
                    <div className="flex flex-col items-center justify-center gap-3 py-20">
                      <LoadingSpinner size="lg" className="text-[#171717]" />
                      <p className="text-xs text-[#6B7280]">Checking creator availability...</p>
                    </div>
                  ) : Object.keys(availableDatesMap).length === 0 ? (
                    <EmptyState
                      icon={CalendarIcon}
                      title="No open slots right now"
                      description={`${creatorFullName} doesn't have open availability within the next ${availabilityMeta.maxAdvanceDays || 30} days.`}
                    />
                  ) : (
                    <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
                      {/* Calendar Column */}
                      <div className="md:col-span-7">
                        <div className="mb-4 flex items-center justify-between">
                          <h2 className="text-base font-semibold text-[#111827]">{monthHeading}</h2>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                if (calMonth === 0) {
                                  setCalYear((y) => y - 1);
                                  setCalMonth(11);
                                } else {
                                  setCalMonth((m) => m - 1);
                                }
                              }}
                              aria-label="Previous month"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#EAECF0] text-[#4B5563] hover:bg-[#F3F4F6]"
                            >
                              <ChevronLeft size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (calMonth === 11) {
                                  setCalYear((y) => y + 1);
                                  setCalMonth(0);
                                } else {
                                  setCalMonth((m) => m + 1);
                                }
                              }}
                              aria-label="Next month"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#EAECF0] text-[#4B5563] hover:bg-[#F3F4F6]"
                            >
                              <ChevronRight size={15} />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase tracking-wide text-[#9CA3AF]">
                          {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((wd) => (
                            <div key={wd} className="py-1.5">
                              {wd}
                            </div>
                          ))}
                        </div>

                        <div className="mt-1 grid grid-cols-7 gap-1.5">
                          {calendarCells.map((ymd, idx) => {
                            if (!ymd) return <div key={`empty-${idx}`} className="h-10" />;
                            const dayNum = Number(ymd.split('-')[2]);
                            const availEntry = availableDatesMap[ymd];
                            const isAvailable = Boolean(
                              availEntry && availEntry.availableSlotsCount > 0
                            );
                            const isSelected = ymd === selectedDate;

                            return (
                              <button
                                key={ymd}
                                type="button"
                                disabled={!isAvailable}
                                onClick={() => loadSlotsForDate(ymd, selectedService.id)}
                                title={
                                  isAvailable
                                    ? `${availEntry.availableSlotsCount} slots available`
                                    : 'Unavailable'
                                }
                                style={isSelected ? { backgroundColor: theme.primary } : undefined}
                                className={`relative flex h-10 flex-col items-center justify-center rounded-xl text-xs font-medium transition ${
                                  !isAvailable
                                    ? 'cursor-not-allowed text-[#D1D5DB]'
                                    : isSelected
                                      ? 'font-semibold text-white shadow-xs'
                                      : 'bg-[#F3F4F6]/80 font-semibold text-[#111827] hover:bg-[#E5E7EB]'
                                }`}
                              >
                                <span>{dayNum}</span>
                                {isAvailable && !isSelected && (
                                  <span
                                    style={{ backgroundColor: theme.primary }}
                                    className="mt-0.5 h-1 w-1 rounded-full"
                                  />
                                )}
                              </button>
                            );
                          })}
                        </div>

                        <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-[#F2F4F7] pt-3 text-[11px] text-[#6B7280]">
                          <span className="inline-flex items-center gap-1.5">
                            <span className="h-2.5 w-2.5 rounded-full bg-[#F3F4F6] ring-1 ring-[#D1D5DB]" />
                            Available dates
                          </span>
                          <span>Unavailable dates are disabled</span>
                        </div>
                      </div>

                      {/* Side Panel: Available Time Slots & Booking Summary */}
                      <div className="flex flex-col justify-between border-t border-[#EAECF0] pt-5 md:col-span-5 md:border-l md:border-t-0 md:pl-6 md:pt-0">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
                            Available times
                          </p>
                          <p className="mt-1 text-sm font-semibold text-[#111827]">
                            {selectedDate ? formatReadableDate(selectedDate) : 'Select a date'}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#6B7280]">
                            Times shown in {availabilityMeta.timezone}
                          </p>

                          <div className="mt-4 max-h-64 space-y-2 overflow-y-auto pr-1">
                            {loadingSlots ? (
                              <div className="flex items-center justify-center py-10">
                                <LoadingSpinner size="md" className="text-[#171717]" />
                              </div>
                            ) : !selectedDate ? (
                              <p className="py-6 text-xs text-[#6B7280]">
                                Pick an available date on the calendar to view open slots.
                              </p>
                            ) : slots.length === 0 ? (
                              <p className="py-6 text-xs text-[#6B7280]">
                                No open time slots left on this date.
                              </p>
                            ) : (
                              slots.map((slot) => {
                                const active = selectedSlot?.startTime === slot.startTime;
                                return (
                                  <button
                                    key={slot.startTime}
                                    type="button"
                                    onClick={() => {
                                      setSelectedSlot(slot);
                                      setSlotError('');
                                    }}
                                    className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition ${
                                      active
                                        ? 'border-[#171717] bg-[#171717] text-white'
                                        : 'border-[#E5E7EB] bg-white text-[#111827] hover:border-[#171717]'
                                    }`}
                                  >
                                    <span>{formatTime12h(slot.startTime)}</span>
                                    <span
                                      className={`text-[11px] font-normal ${
                                        active ? 'text-white/80' : 'text-[#6B7280]'
                                      }`}
                                    >
                                      {formatTime12h(slot.endTime)}
                                    </span>
                                  </button>
                                );
                              })
                            )}
                          </div>
                        </div>

                        <div className="mt-5 space-y-3 border-t border-[#EAECF0] pt-4">
                          {selectedService && selectedDate && selectedSlot && (
                            <div className="rounded-xl bg-[#FAFAFB] p-3 text-xs">
                              <p className="font-semibold text-[#111827]">
                                {selectedService.title}
                              </p>
                              <p className="mt-0.5 text-[#6B7280]">
                                {formatReadableDate(selectedDate)} ·{' '}
                                {formatTime12h(selectedSlot.startTime)}
                              </p>
                            </div>
                          )}

                          <Button
                            className="w-full"
                            disabled={!selectedService || !selectedDate || !selectedSlot}
                            style={
                              selectedService && selectedDate && selectedSlot
                                ? { backgroundColor: theme.primary }
                                : undefined
                            }
                            onClick={handleGoToDetails}
                          >
                            Continue
                          </Button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {step === 'DETAILS' && (
              <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
                <form
                  onSubmit={handleGoToReview}
                  className="space-y-4 rounded-2xl border border-[#EAECF0] bg-white p-6 lg:col-span-7"
                >
                  <div>
                    <h2 className="text-lg font-semibold text-[#111827]">Enter your details</h2>
                    <p className="mt-1 text-xs text-[#6B7280]">
                      We&apos;ll send your booking status update to this email. No account or
                      password required.
                    </p>
                  </div>

                  <FormField label="Full Name" error={fieldErrors.customerName} required>
                    <Input
                      value={customerName}
                      onChange={(e) => {
                        setCustomerName(e.target.value);
                        if (fieldErrors.customerName) {
                          setFieldErrors((prev) => ({ ...prev, customerName: '' }));
                        }
                      }}
                      placeholder="Your full name"
                      error={Boolean(fieldErrors.customerName)}
                      required
                    />
                  </FormField>

                  <FormField label="Email Address" error={fieldErrors.customerEmail} required>
                    <Input
                      type="email"
                      value={customerEmail}
                      onChange={(e) => {
                        setCustomerEmail(e.target.value);
                        if (fieldErrors.customerEmail) {
                          setFieldErrors((prev) => ({ ...prev, customerEmail: '' }));
                        }
                      }}
                      placeholder="you@example.com"
                      error={Boolean(fieldErrors.customerEmail)}
                      required
                    />
                  </FormField>

                  <FormField
                    label="What would you like to discuss?"
                    hint="Optional context for the creator (max 500 chars)"
                  >
                    <textarea
                      rows={3}
                      value={customerNotes}
                      onChange={(e) => setCustomerNotes(e.target.value)}
                      maxLength={500}
                      placeholder="Share links, questions, or agenda topics..."
                      className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#171717] focus:outline-none"
                    />
                  </FormField>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => setStep('SELECT_SLOT')}
                    >
                      Back to date &amp; time
                    </Button>
                    <Button type="submit" style={{ backgroundColor: theme.primary }}>
                      Review booking request
                    </Button>
                  </div>
                </form>

                {/* Summary Side Panel */}
                <aside className="rounded-2xl border border-[#EAECF0] bg-white p-6 lg:col-span-5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
                    Booking Summary
                  </h3>
                  <div className="mt-4 space-y-3 text-sm">
                    <div className="flex items-center gap-3">
                      <Avatar src={avatarSrc} name={creatorFullName} size="sm" />
                      <div>
                        <p className="font-semibold text-[#111827]">{creatorFullName}</p>
                        <p className="text-xs text-[#6B7280]">@{creatorInfo?.username}</p>
                      </div>
                    </div>

                    <div className="space-y-2 border-t border-[#F2F4F7] pt-3 text-xs">
                      <div className="flex justify-between">
                        <span className="text-[#6B7280]">Session</span>
                        <span className="font-semibold text-[#111827]">
                          {selectedService?.title}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#6B7280]">Duration</span>
                        <span className="font-medium text-[#111827]">
                          {selectedService?.durationMinutes} minutes
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#6B7280]">Rate</span>
                        <span className="font-semibold text-[#111827]">
                          {formatPrice(selectedService?.currency, selectedService?.price)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#6B7280]">Date</span>
                        <span className="font-medium text-[#111827]">
                          {formatReadableDate(selectedDate)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#6B7280]">Time</span>
                        <span className="font-medium text-[#111827]">
                          {formatTime12h(selectedSlot?.startTime)} –{' '}
                          {formatTime12h(selectedSlot?.endTime)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#6B7280]">Timezone</span>
                        <span className="font-medium text-[#111827]">
                          {availabilityMeta.timezone}
                        </span>
                      </div>
                    </div>
                  </div>
                </aside>
              </div>
            )}

            {step === 'REVIEW' && (
              <div className="mx-auto max-w-2xl rounded-2xl border border-[#EAECF0] bg-white p-6 shadow-xs sm:p-8">
                <h2 className="text-xl font-semibold text-[#111827]">
                  Review your booking request
                </h2>
                <p className="mt-1 text-xs text-[#6B7280]">
                  Please confirm everything looks right before sending your request to{' '}
                  {creatorFullName}.
                </p>

                <div className="mt-5 space-y-3 rounded-xl border border-[#EAECF0] bg-[#FAFAFB] p-4 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-[#6B7280]">Creator</span>
                    <span className="font-semibold text-[#111827]">
                      {creatorFullName} (@{creatorInfo?.username})
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-[#6B7280]">Session</span>
                    <span className="font-semibold text-[#111827]">
                      {selectedService?.title} ({selectedService?.durationMinutes} min)
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-[#6B7280]">Rate</span>
                    <span className="font-semibold text-[#111827]">
                      {formatPrice(selectedService?.currency, selectedService?.price)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-[#6B7280]">Date &amp; Time</span>
                    <span className="font-medium text-[#111827]">
                      {formatReadableDate(selectedDate)} · {formatTime12h(selectedSlot?.startTime)}{' '}
                      – {formatTime12h(selectedSlot?.endTime)} ({availabilityMeta.timezone})
                    </span>
                  </div>
                  <div className="border-t border-[#EAECF0] pt-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-[#6B7280]">Your Name</span>
                      <span className="font-medium text-[#111827]">{customerName.trim()}</span>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <span className="text-xs text-[#6B7280]">Your Email</span>
                      <span className="font-medium text-[#111827]">{customerEmail.trim()}</span>
                    </div>
                    {customerNotes.trim() && (
                      <div className="mt-2">
                        <span className="text-xs text-[#6B7280]">Notes:</span>
                        <p className="mt-0.5 text-xs text-[#111827]">{customerNotes.trim()}</p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-900">
                  <Info size={14} className="mt-0.5 shrink-0 text-amber-700" />
                  <span>
                    Your request will be submitted with status <strong>Pending</strong>. The
                    session is confirmed once {creatorFullName} accepts it.
                  </span>
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={submitting}
                    onClick={() => setStep('DETAILS')}
                  >
                    Back to edit details
                  </Button>
                  <Button
                    type="button"
                    loading={submitting}
                    style={{ backgroundColor: theme.primary }}
                    onClick={handleSubmitBooking}
                  >
                    Submit booking request
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
