import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Globe,
  Plus,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import * as bookingApi from '../../api/booking.api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { Button } from '../ui/Button.jsx';
import { LoadingSpinner } from '../ui/LoadingSpinner.jsx';
import { Modal } from '../ui/Modal.jsx';

const WEEKDAYS = [
  { key: 'monday', label: 'Monday' },
  { key: 'tuesday', label: 'Tuesday' },
  { key: 'wednesday', label: 'Wednesday' },
  { key: 'thursday', label: 'Thursday' },
  { key: 'friday', label: 'Friday' },
  { key: 'saturday', label: 'Saturday' },
  { key: 'sunday', label: 'Sunday' },
];

const TIMEZONE_OPTIONS = [
  { value: 'Asia/Kolkata', label: 'Asia/Kolkata (IST)' },
  { value: 'UTC', label: 'UTC' },
  { value: 'America/New_York', label: 'America/New_York (ET)' },
  { value: 'America/Los_Angeles', label: 'America/Los_Angeles (PT)' },
  { value: 'Europe/London', label: 'Europe/London (GMT/BST)' },
];

const BREAK_OPTIONS = [
  { value: 0, label: 'No break' },
  { value: 5, label: '5 min' },
  { value: 10, label: '10 min' },
  { value: 15, label: '15 min' },
  { value: 30, label: '30 min' },
  { value: 45, label: '45 min' },
  { value: 60, label: '60 min' },
];

const NOTICE_OPTIONS = [
  { value: 0, label: 'No notice' },
  { value: 1, label: '1 hour' },
  { value: 2, label: '2 hours' },
  { value: 4, label: '4 hours' },
  { value: 12, label: '12 hours' },
  { value: 24, label: '24 hours' },
  { value: 48, label: '48 hours' },
  { value: 72, label: '72 hours' },
];

const ADVANCE_OPTIONS = [
  { value: 7, label: '7 days ahead' },
  { value: 14, label: '14 days ahead' },
  { value: 30, label: '30 days ahead' },
  { value: 60, label: '60 days ahead' },
  { value: 90, label: '90 days ahead' },
];

const HALF_HOUR_OPTIONS = (() => {
  const opts = [];
  for (let mins = 0; mins < 24 * 60; mins += 30) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    const value = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    const suffix = h >= 12 ? 'PM' : 'AM';
    const hour12 = h % 12 === 0 ? 12 : h % 12;
    const label = `${hour12}:${String(m).padStart(2, '0')} ${suffix}`;
    opts.push({ value, label, mins });
  }
  return opts;
})();

function toMinutes(hhmm) {
  if (!hhmm || typeof hhmm !== 'string') return 0;
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function formatTime12h(hhmm) {
  if (!hhmm) return '';
  const [h, m] = hhmm.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${suffix}`;
}

function normalizeRanges(daySchedule) {
  if (!daySchedule) return [{ startTime: '09:00', endTime: '17:00' }];
  if (Array.isArray(daySchedule.ranges) && daySchedule.ranges.length > 0) {
    return daySchedule.ranges.map((r) => ({
      startTime: r.startTime,
      endTime: r.endTime,
    }));
  }
  if (daySchedule.startTime && daySchedule.endTime) {
    return [{ startTime: daySchedule.startTime, endTime: daySchedule.endTime }];
  }
  return [{ startTime: '09:00', endTime: '17:00' }];
}

function normalizeWorkingHoursState(rawHours) {
  const result = {};
  for (const day of WEEKDAYS) {
    const entry = rawHours?.[day.key] || { enabled: false, startTime: '09:00', endTime: '17:00' };
    const ranges = normalizeRanges(entry);
    result[day.key] = {
      enabled: Boolean(entry.enabled),
      startTime: ranges[0]?.startTime || '09:00',
      endTime: ranges[0]?.endTime || '17:00',
      ranges,
    };
  }
  return result;
}

function formatYmd(year, monthZero, day) {
  return `${year}-${String(monthZero + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function formatRangeBadge(startDate, endDate) {
  if (!startDate) return { month: '', days: '' };
  const [sy, sm, sd] = startDate.split('-').map(Number);
  const sDt = new Date(Date.UTC(sy, sm - 1, sd));
  const month = sDt.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' }).toUpperCase();
  if (!endDate || endDate === startDate) {
    return { month, days: String(sd) };
  }
  const [ey, em, ed] = endDate.split('-').map(Number);
  if (sm === em && sy === ey) {
    return { month, days: `${sd}–${ed}` };
  }
  const eDt = new Date(Date.UTC(ey, em - 1, ed));
  const eMonth = eDt.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' }).toUpperCase();
  return { month, days: `${sd} ${eMonth} ${ed}` };
}

function formatLongRangeSummary(startDate, endDate) {
  if (!startDate) return '';
  const effectiveEnd = endDate && endDate >= startDate ? endDate : startDate;
  const [sy, sm, sd] = startDate.split('-').map(Number);
  const [ey, em, ed] = effectiveEnd.split('-').map(Number);
  const sDt = new Date(Date.UTC(sy, sm - 1, sd));
  const eDt = new Date(Date.UTC(ey, em - 1, ed));
  const daysCount = Math.round((eDt.getTime() - sDt.getTime()) / (24 * 60 * 60 * 1000)) + 1;
  const fmt = (dt) =>
    dt.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });
  const rangeLabel = startDate === effectiveEnd ? fmt(sDt) : `${fmt(sDt)} – ${fmt(eDt)}`;
  return `${rangeLabel} · ${daysCount} ${daysCount === 1 ? 'day' : 'days'} unavailable`;
}

function getDateRangeOverlap(aStart, aEnd, bDate) {
  return bDate >= aStart && bDate <= (aEnd || aStart);
}

function createSnapshot({ timezone, breakBetweenCallsMinutes, minNoticeHours, maxAdvanceDays, sessionDurationMinutes, workingHours, unavailableDates }) {
  return JSON.stringify({
    timezone,
    breakBetweenCallsMinutes,
    minNoticeHours,
    maxAdvanceDays,
    sessionDurationMinutes,
    workingHours,
    unavailableDates,
  });
}

export function AvailabilityPanel({ onRegisterNavigationGuard = null }) {
  const { creator } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('availability'); // 'availability' | 'pricing'
  const [savedBanner, setSavedBanner] = useState(false);

  // Editable availability state
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [sessionDurationMinutes, setSessionDurationMinutes] = useState(30);
  const [breakBetweenCallsMinutes, setBreakBetweenCallsMinutes] = useState(15);
  const [minNoticeHours, setMinNoticeHours] = useState(24);
  const [maxAdvanceDays, setMaxAdvanceDays] = useState(30);
  const [workingHours, setWorkingHours] = useState(null);
  const [unavailableDates, setUnavailableDates] = useState([]);
  const [timeOffList, setTimeOffList] = useState([]);
  const [services, setServices] = useState([]);
  const [activeBookings, setActiveBookings] = useState([]);

  // Baseline snapshot for dirty detection
  const [baselineSnapshot, setBaselineSnapshot] = useState('');

  // Inline range add/edit state (Figma C25)
  const [addingDayKey, setAddingDayKey] = useState(null);
  const [editingRange, setEditingRange] = useState(null); // { dayKey, index }
  const [draftStartTime, setDraftStartTime] = useState('14:00');
  const [draftEndTime, setDraftEndTime] = useState('18:00');
  const [rangeError, setRangeError] = useState('');

  // Copy hours popover state (Figma C26)
  const [copySourceDay, setCopySourceDay] = useState(null);
  const [copyTargets, setCopyTargets] = useState({});

  // Add unavailable days modal state (Figma C27)
  const [unavailModalOpen, setUnavailModalOpen] = useState(false);
  const [calYear, setCalYear] = useState(() => new Date().getFullYear());
  const [calMonth, setCalMonth] = useState(() => new Date().getMonth());
  const [rangeStart, setRangeStart] = useState('');
  const [rangeEnd, setRangeEnd] = useState('');
  const [unavailReason, setUnavailReason] = useState('');
  const [addingTimeOff, setAddingTimeOff] = useState(false);
  const [removingId, setRemovingId] = useState(null);

  // Unsaved changes modal (Figma C41 & C42)
  const [unsavedModal, setUnsavedModal] = useState({ open: false, type: 'leave', nextTarget: null });
  const pendingActionRef = useRef(null);

  const loadAvailability = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [availRes, bookingsRes] = await Promise.all([
        bookingApi.getCreatorAvailability(),
        bookingApi.getCreatorBookings({ status: 'ALL', timeframe: 'upcoming' }).catch(() => null),
      ]);

      const avail = availRes.data.availability;
      const normalizedHours = normalizeWorkingHoursState(avail.workingHours);
      const nextTz = avail.timezone || 'Asia/Kolkata';
      const nextDur = avail.sessionDurationMinutes || 30;
      const nextBreak = avail.breakBetweenCallsMinutes ?? 15;
      const nextNotice = avail.minNoticeHours ?? 24;
      const nextAdvance = avail.maxAdvanceDays ?? 30;
      const nextUnavail = avail.unavailableDates || [];

      setTimezone(nextTz);
      setSessionDurationMinutes(nextDur);
      setBreakBetweenCallsMinutes(nextBreak);
      setMinNoticeHours(nextNotice);
      setMaxAdvanceDays(nextAdvance);
      setWorkingHours(normalizedHours);
      setUnavailableDates(nextUnavail);
      setTimeOffList(avail.timeOff || []);
      setServices(availRes.data.services || []);

      const active = (bookingsRes?.data?.bookings || []).filter(
        (b) => b.status === 'PENDING' || b.status === 'CONFIRMED'
      );
      setActiveBookings(active);

      setBaselineSnapshot(
        createSnapshot({
          timezone: nextTz,
          breakBetweenCallsMinutes: nextBreak,
          minNoticeHours: nextNotice,
          maxAdvanceDays: nextAdvance,
          sessionDurationMinutes: nextDur,
          workingHours: normalizedHours,
          unavailableDates: nextUnavail,
        })
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAvailability();
  }, [loadAvailability]);

  const currentSnapshot = useMemo(() => {
    if (!workingHours) return '';
    return createSnapshot({
      timezone,
      breakBetweenCallsMinutes,
      minNoticeHours,
      maxAdvanceDays,
      sessionDurationMinutes,
      workingHours,
      unavailableDates,
    });
  }, [
    timezone,
    breakBetweenCallsMinutes,
    minNoticeHours,
    maxAdvanceDays,
    sessionDurationMinutes,
    workingHours,
    unavailableDates,
  ]);

  const isDirty = Boolean(baselineSnapshot && currentSnapshot && baselineSnapshot !== currentSnapshot);

  // Browser close / reload guard
  useEffect(() => {
    if (!isDirty) return undefined;
    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  // Register sidebar navigation guard
  useEffect(() => {
    if (!onRegisterNavigationGuard) return undefined;
    const guard = (nextPath, proceedFn) => {
      if (!isDirty) return true;
      pendingActionRef.current = proceedFn || (() => navigate(nextPath));
      setUnsavedModal({ open: true, type: 'leave', nextTarget: nextPath });
      return false;
    };
    onRegisterNavigationGuard(guard);
    return () => onRegisterNavigationGuard(null);
  }, [onRegisterNavigationGuard, isDirty, navigate]);

  const handleSaveAvailability = async () => {
    if (!workingHours) return false;
    setSaving(true);
    setError('');
    try {
      const payloadHours = {};
      for (const day of WEEKDAYS) {
        const entry = workingHours[day.key];
        const sortedRanges = [...(entry.ranges || [])].sort(
          (a, b) => toMinutes(a.startTime) - toMinutes(b.startTime)
        );
        payloadHours[day.key] = {
          enabled: entry.enabled,
          startTime: sortedRanges[0]?.startTime || entry.startTime || '09:00',
          endTime: sortedRanges[0]?.endTime || entry.endTime || '17:00',
          ranges: sortedRanges,
        };
      }

      const res = await bookingApi.updateCreatorAvailability({
        timezone,
        sessionDurationMinutes: Number(sessionDurationMinutes),
        breakBetweenCallsMinutes: Number(breakBetweenCallsMinutes),
        minNoticeHours: Number(minNoticeHours),
        maxAdvanceDays: Number(maxAdvanceDays),
        workingHours: payloadHours,
        unavailableDates,
      });

      const savedAvail = res.data.availability;
      const normalizedHours = normalizeWorkingHoursState(savedAvail.workingHours);
      setWorkingHours(normalizedHours);
      setTimeOffList(savedAvail.timeOff || []);
      setBaselineSnapshot(
        createSnapshot({
          timezone: savedAvail.timezone || timezone,
          breakBetweenCallsMinutes: savedAvail.breakBetweenCallsMinutes ?? breakBetweenCallsMinutes,
          minNoticeHours: savedAvail.minNoticeHours ?? minNoticeHours,
          maxAdvanceDays: savedAvail.maxAdvanceDays ?? maxAdvanceDays,
          sessionDurationMinutes: savedAvail.sessionDurationMinutes ?? sessionDurationMinutes,
          workingHours: normalizedHours,
          unavailableDates: savedAvail.unavailableDates || unavailableDates,
        })
      );

      setSavedBanner(true);
      setTimeout(() => setSavedBanner(false), 3800);
      return true;
    } catch (err) {
      setError(err.message);
      showToast(err.message, 'error');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleBackToBookings = () => {
    if (isDirty) {
      pendingActionRef.current = () => navigate('/dashboard/bookings');
      setUnsavedModal({ open: true, type: 'leave', nextTarget: '/dashboard/bookings' });
      return;
    }
    navigate('/dashboard/bookings');
  };

  const handleTabSwitch = (nextTab) => {
    if (nextTab === activeTab) return;
    if (activeTab === 'availability' && isDirty) {
      pendingActionRef.current = () => setActiveTab(nextTab);
      setUnsavedModal({ open: true, type: 'tab', nextTarget: nextTab });
      return;
    }
    setActiveTab(nextTab);
  };

  const handleDiscardAndContinue = () => {
    if (baselineSnapshot) {
      try {
        const prev = JSON.parse(baselineSnapshot);
        setTimezone(prev.timezone);
        setBreakBetweenCallsMinutes(prev.breakBetweenCallsMinutes);
        setMinNoticeHours(prev.minNoticeHours);
        setMaxAdvanceDays(prev.maxAdvanceDays);
        setSessionDurationMinutes(prev.sessionDurationMinutes);
        setWorkingHours(prev.workingHours);
        setUnavailableDates(prev.unavailableDates || []);
      } catch {
        // ignore parse fallback
      }
    }
    setUnsavedModal({ open: false, type: 'leave', nextTarget: null });
    const fn = pendingActionRef.current;
    pendingActionRef.current = null;
    if (fn) fn();
  };

  const handleSaveAndContinue = async () => {
    const ok = await handleSaveAvailability();
    if (!ok) return;
    setUnsavedModal({ open: false, type: 'leave', nextTarget: null });
    const fn = pendingActionRef.current;
    pendingActionRef.current = null;
    if (fn) fn();
  };

  // Weekly hours interactions
  const handleToggleDay = (dayKey) => {
    setWorkingHours((prev) => {
      const current = prev[dayKey];
      const ranges = current.ranges?.length ? current.ranges : [{ startTime: '09:00', endTime: '17:00' }];
      return {
        ...prev,
        [dayKey]: {
          ...current,
          enabled: !current.enabled,
          ranges,
          startTime: ranges[0].startTime,
          endTime: ranges[0].endTime,
        },
      };
    });
  };

  const openAddRange = (dayKey) => {
    const existing = workingHours?.[dayKey]?.ranges || [];
    const lastEnd = existing.length ? existing[existing.length - 1].endTime : '09:00';
    const lastEndMin = toMinutes(lastEnd);
    const nextStartMin = Math.min(lastEndMin + 60, 21 * 60);
    const nextEndMin = Math.min(nextStartMin + 120, 23 * 60);
    const fmt = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

    setEditingRange(null);
    setAddingDayKey(dayKey);
    setDraftStartTime(fmt(nextStartMin));
    setDraftEndTime(fmt(Math.max(nextEndMin, nextStartMin + 60)));
    setRangeError('');
  };

  const openEditRange = (dayKey, index) => {
    const target = workingHours?.[dayKey]?.ranges?.[index];
    if (!target) return;
    setAddingDayKey(null);
    setEditingRange({ dayKey, index });
    setDraftStartTime(target.startTime);
    setDraftEndTime(target.endTime);
    setRangeError('');
  };

  const isMinuteInOtherRanges = (dayKey, minuteVal, ignoreIndex = null) => {
    const existing = workingHours?.[dayKey]?.ranges || [];
    return existing.some((r, idx) => {
      if (idx === ignoreIndex) return false;
      const s = toMinutes(r.startTime);
      const e = toMinutes(r.endTime);
      return minuteVal >= s && minuteVal < e;
    });
  };

  const handleConfirmRange = (dayKey, ignoreIndex = null) => {
    const startMin = toMinutes(draftStartTime);
    const endMin = toMinutes(draftEndTime);
    if (endMin <= startMin) {
      setRangeError('End time must be after start time');
      return;
    }

    const existing = workingHours?.[dayKey]?.ranges || [];
    const overlaps = existing.some((r, idx) => {
      if (idx === ignoreIndex) return false;
      const s = toMinutes(r.startTime);
      const e = toMinutes(r.endTime);
      return startMin < e && endMin > s;
    });

    if (overlaps) {
      setRangeError('This overlaps with an existing time slot on the same day');
      return;
    }

    setWorkingHours((prev) => {
      const prevRanges = [...(prev[dayKey].ranges || [])];
      if (ignoreIndex !== null) {
        prevRanges[ignoreIndex] = { startTime: draftStartTime, endTime: draftEndTime };
      } else {
        prevRanges.push({ startTime: draftStartTime, endTime: draftEndTime });
      }
      prevRanges.sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime));
      return {
        ...prev,
        [dayKey]: {
          ...prev[dayKey],
          enabled: true,
          ranges: prevRanges,
          startTime: prevRanges[0].startTime,
          endTime: prevRanges[0].endTime,
        },
      };
    });

    setAddingDayKey(null);
    setEditingRange(null);
    setRangeError('');
  };

  const handleRemoveRange = (dayKey, index) => {
    setWorkingHours((prev) => {
      const nextRanges = prev[dayKey].ranges.filter((_, i) => i !== index);
      if (nextRanges.length === 0) {
        return {
          ...prev,
          [dayKey]: {
            ...prev[dayKey],
            enabled: false,
            ranges: [{ startTime: '09:00', endTime: '17:00' }],
          },
        };
      }
      return {
        ...prev,
        [dayKey]: {
          ...prev[dayKey],
          ranges: nextRanges,
          startTime: nextRanges[0].startTime,
          endTime: nextRanges[0].endTime,
        },
      };
    });
  };

  // Copy hours popover (C26)
  const openCopyPopover = (sourceDayKey) => {
    if (copySourceDay === sourceDayKey) {
      setCopySourceDay(null);
      return;
    }
    const defaults = {};
    WEEKDAYS.forEach((d) => {
      if (d.key !== sourceDayKey) {
        defaults[d.key] = workingHours[d.key]?.enabled && d.key !== 'saturday' && d.key !== 'sunday';
      }
    });
    setCopyTargets(defaults);
    setCopySourceDay(sourceDayKey);
  };

  const selectedCopyCount = Object.values(copyTargets).filter(Boolean).length;

  const handleApplyCopyHours = () => {
    if (!copySourceDay || selectedCopyCount === 0) return;
    const sourceRanges = workingHours[copySourceDay]?.ranges || [];
    setWorkingHours((prev) => {
      const next = { ...prev };
      Object.entries(copyTargets).forEach(([targetKey, checked]) => {
        if (!checked) return;
        const cloned = sourceRanges.map((r) => ({ ...r }));
        next[targetKey] = {
          enabled: true,
          ranges: cloned,
          startTime: cloned[0]?.startTime || '09:00',
          endTime: cloned[0]?.endTime || '17:00',
        };
      });
      return next;
    });
    setCopySourceDay(null);
  };

  // Unavailable days modal calendar (C27)
  const openUnavailModal = () => {
    const today = new Date();
    setCalYear(today.getFullYear());
    setCalMonth(today.getMonth());
    setRangeStart('');
    setRangeEnd('');
    setUnavailReason('');
    setUnavailModalOpen(true);
  };

  const calendarDays = useMemo(() => {
    const firstDay = new Date(Date.UTC(calYear, calMonth, 1));
    // Monday-first grid: convert Sun=0..Sat=6 -> Mon=0..Sun=6
    const rawDow = firstDay.getUTCDay();
    const startOffset = rawDow === 0 ? 6 : rawDow - 1;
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

  const todayYmd = useMemo(() => {
    const d = new Date();
    return formatYmd(d.getFullYear(), d.getMonth(), d.getDate());
  }, []);

  const handleSelectModalDate = (ymd) => {
    if (ymd < todayYmd) return;
    if (!rangeStart || (rangeStart && rangeEnd)) {
      setRangeStart(ymd);
      setRangeEnd('');
      return;
    }
    if (ymd < rangeStart) {
      setRangeEnd(rangeStart);
      setRangeStart(ymd);
    } else {
      setRangeEnd(ymd);
    }
  };

  const conflictingBookings = useMemo(() => {
    if (!rangeStart) return [];
    const end = rangeEnd || rangeStart;
    return activeBookings.filter((b) => getDateRangeOverlap(rangeStart, end, b.bookingDate));
  }, [activeBookings, rangeStart, rangeEnd]);

  const handleSaveTimeOff = async () => {
    if (!rangeStart) return;
    setAddingTimeOff(true);
    try {
      const effectiveEnd = rangeEnd || rangeStart;
      const res = await bookingApi.addCreatorTimeOff({
        startDate: rangeStart,
        endDate: effectiveEnd,
        reason: unavailReason.trim() || 'Unavailable all day',
      });
      setTimeOffList(res.data.availability.timeOff || []);
      setUnavailModalOpen(false);
      showToast('Unavailable days added', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setAddingTimeOff(false);
    }
  };

  const handleRemoveTimeOff = async (id) => {
    setRemovingId(id);
    try {
      const res = await bookingApi.removeCreatorTimeOff(id);
      setTimeOffList(res.data.availability.timeOff || []);
      showToast('Unavailable days removed', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setRemovingId(null);
    }
  };

  const handleResetRecommended = () => {
    setBreakBetweenCallsMinutes(15);
    setMinNoticeHours(24);
    setMaxAdvanceDays(30);
    setSessionDurationMinutes(30);
    showToast('Recommended booking rules applied — click Save availability', 'info');
  };

  const publicUrl = creator?.username ? `${window.location.origin}/c/${creator.username}/book` : '';
  const displayBookingDomain = creator?.username
    ? `creatorly.app/c/${creator.username}`
    : 'creatorly.app';

  const handleCopyBookingLink = async () => {
    if (!publicUrl) return;
    try {
      await navigator.clipboard.writeText(publicUrl);
      showToast('Booking link copied', 'success');
    } catch {
      showToast('Unable to copy link', 'error');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-[#EAECF0] bg-white py-24">
        <LoadingSpinner size="lg" className="text-[#171717]" />
      </div>
    );
  }

  return (
    <div className="relative space-y-6 pb-16">
      {/* Header (Figma C5) */}
      <div>
        <button
          type="button"
          onClick={handleBackToBookings}
          className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#6B7280] transition-colors hover:text-[#111827]"
        >
          <ArrowLeft size={14} />
          Bookings
        </button>

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#111827]">
              Availability
            </h1>
            <p className="mt-1 text-sm text-[#6B7280]">
              Set when people can book you, and what your calls cost.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative inline-flex items-center">
              <Globe size={14} className="pointer-events-none absolute left-3 text-[#6B7280]" />
              <select
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                aria-label="Creator timezone"
                className="h-9 appearance-none rounded-lg border border-[#E5E7EB] bg-white pl-8 pr-8 text-xs font-medium text-[#111827] shadow-xs transition focus:border-[#171717] focus:outline-none"
              >
                {TIMEZONE_OPTIONS.map((tz) => (
                  <option key={tz.value} value={tz.value}>
                    {tz.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              disabled={!isDirty || saving}
              onClick={handleSaveAvailability}
              className={`h-9 rounded-lg px-4 text-xs font-semibold transition ${
                isDirty
                  ? 'bg-[#171717] text-white hover:bg-[#2E2E2E]'
                  : 'cursor-not-allowed bg-[#E5E7EB] text-[#9CA3AF]'
              }`}
            >
              {saving ? 'Saving...' : 'Save availability'}
            </button>
          </div>
        </div>

        {/* Sub-tabs: Availability | Pricing (Figma C41/C42) */}
        <div className="mt-4 inline-flex rounded-xl border border-[#EAECF0] bg-[#F3F4F6] p-1">
          <button
            type="button"
            onClick={() => handleTabSwitch('availability')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              activeTab === 'availability'
                ? 'bg-[#171717] text-white shadow-xs'
                : 'text-[#6B7280] hover:text-[#111827]'
            }`}
          >
            Availability
          </button>
          <button
            type="button"
            onClick={() => handleTabSwitch('pricing')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              activeTab === 'pricing'
                ? 'bg-[#171717] text-white shadow-xs'
                : 'text-[#6B7280] hover:text-[#111827]'
            }`}
          >
            Pricing
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {activeTab === 'pricing' ? (
        <div className="space-y-4 rounded-2xl border border-[#EAECF0] bg-white p-6">
          <div>
            <h2 className="text-base font-semibold text-[#111827]">Configured booking sessions</h2>
            <p className="mt-1 text-xs text-[#6B7280]">
              Visitors choose from these sessions when booking a call on your public website.
            </p>
          </div>
          {services.length === 0 ? (
            <p className="text-sm text-[#6B7280]">No active session options configured yet.</p>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {services.map((svc) => (
                <div
                  key={svc.id}
                  className="flex flex-col justify-between rounded-xl border border-[#EAECF0] bg-[#FAFAFB] p-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-[#111827]">{svc.title}</p>
                      <span className="rounded-md bg-[#171717] px-2.5 py-0.5 text-xs font-semibold text-white">
                        {svc.currency === 'INR' ? `₹${svc.price}` : `${svc.currency} ${svc.price}`}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#6B7280]">{svc.description}</p>
                  </div>
                  <p className="mt-4 text-xs font-medium text-[#4B5563]">
                    Duration: {svc.durationMinutes} min · Request approval required
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[1.55fr_1fr]">
          {/* Left Column: Weekly Hours */}
          <div className="rounded-2xl border border-[#EAECF0] bg-white p-5 sm:p-6">
            <div>
              <h2 className="text-base font-semibold text-[#111827]">Weekly hours</h2>
              <p className="mt-1 text-xs leading-relaxed text-[#6B7280]">
                Set when you&apos;re free. Fans and brands book from these hours — you approve every request.
              </p>
            </div>

            <div className="mt-5 divide-y divide-[#F2F4F7]">
              {WEEKDAYS.map((day) => {
                const schedule = workingHours?.[day.key] || { enabled: false, ranges: [] };
                const ranges = schedule.ranges || [];
                const isAddingHere = addingDayKey === day.key;
                const isEditingHere = editingRange?.dayKey === day.key;

                return (
                  <div key={day.key} className="relative py-3.5 first:pt-1 last:pb-2">
                    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
                      {/* Left: Checkbox + Day label + Ranges */}
                      <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-start sm:gap-4">
                        <label className="flex w-28 shrink-0 cursor-pointer items-center gap-2.5 pt-1">
                          <input
                            type="checkbox"
                            checked={schedule.enabled}
                            onChange={() => handleToggleDay(day.key)}
                            className="h-4 w-4 rounded border-[#D1D5DB] text-[#171717] accent-[#171717]"
                          />
                          <span
                            className={`text-sm font-medium ${
                              schedule.enabled ? 'text-[#111827]' : 'text-[#9CA3AF]'
                            }`}
                          >
                            {day.label}
                          </span>
                        </label>

                        {!schedule.enabled ? (
                          <span className="pt-1 text-xs font-medium text-[#9CA3AF]">Unavailable</span>
                        ) : (
                          <div className="flex flex-1 flex-col gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              {ranges.map((range, idx) => {
                                const editingThisChip =
                                  isEditingHere && editingRange.index === idx;
                                if (editingThisChip) return null;
                                return (
                                  <div
                                    key={`${day.key}-${idx}`}
                                    className="group inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs font-medium text-[#111827] shadow-2xs transition hover:border-[#D1D5DB]"
                                  >
                                    <button
                                      type="button"
                                      onClick={() => openEditRange(day.key, idx)}
                                      title="Click to edit time range"
                                      className="hover:underline"
                                    >
                                      {formatTime12h(range.startTime)} – {formatTime12h(range.endTime)}
                                    </button>
                                    {ranges.length > 1 && (
                                      <button
                                        type="button"
                                        onClick={() => handleRemoveRange(day.key, idx)}
                                        aria-label={`Remove ${day.label} slot`}
                                        className="rounded p-0.5 text-[#9CA3AF] hover:bg-[#F3F4F6] hover:text-[#111827]"
                                      >
                                        <X size={12} />
                                      </button>
                                    )}
                                  </div>
                                );
                              })}

                              <button
                                type="button"
                                onClick={() => openAddRange(day.key)}
                                aria-label={`Add hours to ${day.label}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#6B7280] transition hover:border-[#171717] hover:text-[#111827]"
                              >
                                <Plus size={14} />
                              </button>
                            </div>

                            {/* Inline Range Add / Edit Row (Figma C25) */}
                            {(isAddingHere || isEditingHere) && (
                              <div className="rounded-xl border border-[#EAECF0] bg-[#FAFAFB] p-2.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  <select
                                    value={draftStartTime}
                                    onChange={(e) => {
                                      setDraftStartTime(e.target.value);
                                      setRangeError('');
                                    }}
                                    aria-label="Start time"
                                    className="h-8 rounded-lg border border-[#D1D5DB] bg-white px-2 text-xs font-medium text-[#111827] focus:border-[#171717] focus:outline-none"
                                  >
                                    {HALF_HOUR_OPTIONS.map((opt) => {
                                      const inUse = isMinuteInOtherRanges(
                                        day.key,
                                        opt.mins,
                                        isEditingHere ? editingRange.index : null
                                      );
                                      return (
                                        <option
                                          key={opt.value}
                                          value={opt.value}
                                          disabled={inUse}
                                          className={inUse ? 'text-[#9CA3AF]' : ''}
                                        >
                                          {opt.label}
                                          {inUse ? ' (In use)' : ''}
                                        </option>
                                      );
                                    })}
                                  </select>

                                  <span className="text-xs text-[#6B7280]">–</span>

                                  <select
                                    value={draftEndTime}
                                    onChange={(e) => {
                                      setDraftEndTime(e.target.value);
                                      setRangeError('');
                                    }}
                                    aria-label="End time"
                                    className="h-8 rounded-lg border border-[#D1D5DB] bg-white px-2 text-xs font-medium text-[#111827] focus:border-[#171717] focus:outline-none"
                                  >
                                    {HALF_HOUR_OPTIONS.map((opt) => (
                                      <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                      </option>
                                    ))}
                                  </select>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleConfirmRange(
                                        day.key,
                                        isEditingHere ? editingRange.index : null
                                      )
                                    }
                                    aria-label="Confirm hours"
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#171717] text-white hover:bg-[#2E2E2E]"
                                  >
                                    <Check size={14} />
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setAddingDayKey(null);
                                      setEditingRange(null);
                                      setRangeError('');
                                    }}
                                    aria-label="Cancel editing hours"
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#6B7280] hover:text-[#111827]"
                                  >
                                    <X size={14} />
                                  </button>
                                </div>
                                {rangeError && (
                                  <p className="mt-1.5 text-xs font-medium text-red-600">{rangeError}</p>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Right: Copy Action (Figma C26) */}
                      <div className="relative self-start pt-1">
                        <button
                          type="button"
                          disabled={!schedule.enabled}
                          onClick={() => openCopyPopover(day.key)}
                          className={`text-xs font-medium transition ${
                            schedule.enabled
                              ? 'text-[#6B7280] hover:text-[#111827]'
                              : 'cursor-not-allowed text-[#D1D5DB]'
                          }`}
                        >
                          Copy
                        </button>

                        {copySourceDay === day.key && (
                          <div className="absolute right-0 top-8 z-30 w-64 rounded-2xl border border-[#EAECF0] bg-white p-4 shadow-xl">
                            <p className="text-xs font-semibold text-[#111827]">
                              Copy {day.label}&apos;s hours to
                            </p>
                            <p className="mt-0.5 truncate text-[11px] text-[#6B7280]">
                              {ranges
                                .map((r) => `${formatTime12h(r.startTime)} – ${formatTime12h(r.endTime)}`)
                                .join(', ')}
                            </p>

                            <div className="mt-3 space-y-2">
                              {WEEKDAYS.filter((d) => d.key !== day.key).map((target) => {
                                const isDisabledDay = !workingHours?.[target.key]?.enabled;
                                return (
                                  <label
                                    key={target.key}
                                    className="flex cursor-pointer items-center justify-between text-xs"
                                  >
                                    <span className="flex items-center gap-2 text-[#111827]">
                                      <input
                                        type="checkbox"
                                        checked={Boolean(copyTargets[target.key])}
                                        onChange={(e) =>
                                          setCopyTargets((prev) => ({
                                            ...prev,
                                            [target.key]: e.target.checked,
                                          }))
                                        }
                                        className="h-3.5 w-3.5 rounded accent-[#171717]"
                                      />
                                      {target.label}
                                    </span>
                                    {isDisabledDay && (
                                      <span className="text-[11px] text-[#9CA3AF]">Turns it on</span>
                                    )}
                                  </label>
                                );
                              })}
                            </div>

                            <p className="mt-3 text-[11px] text-[#9CA3AF]">
                              Replaces the hours on the days you pick.
                            </p>

                            <div className="mt-3 flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setCopySourceDay(null)}
                                className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#6B7280] hover:bg-[#F3F4F6]"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={selectedCopyCount === 0}
                                onClick={handleApplyCopyHours}
                                className="rounded-lg bg-[#171717] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2E2E2E] disabled:opacity-40"
                              >
                                Copy to {selectedCopyCount} {selectedCopyCount === 1 ? 'day' : 'days'}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-[#F3F4F6]/80 px-3.5 py-3 text-[11px] leading-relaxed text-[#6B7280]">
              <ShieldCheck size={14} className="mt-0.5 shrink-0 text-[#6B7280]" />
              <span>
                Changes to your hours only apply to new bookings — calls already booked won&apos;t change. Every request needs your approval.
              </span>
            </div>
          </div>

          {/* Right Column: Unavailable days + Booking rules + Your booking page */}
          <div className="space-y-5">
            {/* Unavailable days card (C5) */}
            <div className="rounded-2xl border border-[#EAECF0] bg-white p-5">
              <h2 className="text-sm font-semibold text-[#111827]">Unavailable days</h2>
              <p className="mt-1 text-xs text-[#6B7280]">
                No one can book you on these days.
              </p>

              <div className="mt-4 space-y-2.5">
                {timeOffList.map((entry) => {
                  const badge = formatRangeBadge(entry.startDate, entry.endDate);
                  return (
                    <div
                      key={entry._id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#F2F4F7] bg-[#FAFAFB] p-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-12 shrink-0 flex-col items-center justify-center rounded-lg bg-[#E5E7EB]/70 text-[#111827]">
                          <span className="text-[9px] font-semibold leading-none text-[#6B7280]">
                            {badge.month}
                          </span>
                          <span className="mt-0.5 text-xs font-bold leading-none">
                            {badge.days}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-[#111827]">
                            {entry.reason || 'Unavailable'}
                          </p>
                          <p className="text-[11px] text-[#6B7280]">
                            {entry.startTime && entry.endTime
                              ? `${formatTime12h(entry.startTime)} – ${formatTime12h(entry.endTime)}`
                              : 'Unavailable all day'}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={removingId === entry._id}
                        onClick={() => handleRemoveTimeOff(entry._id)}
                        aria-label="Remove unavailable days"
                        className="rounded-md p-1.5 text-[#9CA3AF] hover:bg-white hover:text-[#111827] disabled:opacity-40"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={openUnavailModal}
                className="mt-3 flex h-9 w-full items-center justify-center rounded-xl border border-[#E5E7EB] bg-white text-xs font-semibold text-[#111827] transition hover:bg-[#FAFAFB]"
              >
                Add unavailable days
              </button>
            </div>

            {/* Booking rules card (C5) */}
            <div className="rounded-2xl border border-[#EAECF0] bg-white p-5">
              <h2 className="text-sm font-semibold text-[#111827]">Booking rules</h2>
              <p className="mt-1 text-xs text-[#6B7280]">
                Recommended settings — most creators keep these.
              </p>

              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-[#374151]">Break between calls</span>
                  <select
                    value={breakBetweenCallsMinutes}
                    onChange={(e) => setBreakBetweenCallsMinutes(Number(e.target.value))}
                    className="h-8 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-xs font-medium text-[#111827] focus:border-[#171717] focus:outline-none"
                  >
                    {BREAK_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-[#374151]">Notice before a booking</span>
                  <select
                    value={minNoticeHours}
                    onChange={(e) => setMinNoticeHours(Number(e.target.value))}
                    className="h-8 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-xs font-medium text-[#111827] focus:border-[#171717] focus:outline-none"
                  >
                    {NOTICE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-[#374151]">Book up to</span>
                  <select
                    value={maxAdvanceDays}
                    onChange={(e) => setMaxAdvanceDays(Number(e.target.value))}
                    className="h-8 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-xs font-medium text-[#111827] focus:border-[#171717] focus:outline-none"
                  >
                    {ADVANCE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={handleResetRecommended}
                  className="pt-1 text-xs font-semibold text-[#111827] underline-offset-2 hover:underline"
                >
                  Reset to recommended
                </button>
              </div>
            </div>

            {/* Your booking page card (Figma C5 bottom right) */}
            {creator?.username && (
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#EAECF0] bg-white px-4 py-3.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Globe size={15} className="shrink-0 text-[#6B7280]" />
                  <div className="min-w-0">
                    <p className="text-[11px] text-[#6B7280]">Your booking page</p>
                    <p className="truncate text-xs font-semibold text-[#111827]">
                      {displayBookingDomain}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleCopyBookingLink}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-xs font-medium text-[#111827] hover:bg-[#FAFAFB]"
                  >
                    <Copy size={12} />
                    Copy
                  </button>
                  <a
                    href={`/c/${creator.username}/book`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#171717] px-3 text-xs font-semibold text-white hover:bg-[#2E2E2E]"
                  >
                    <ExternalLink size={12} />
                    Open
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Floating Saved Toast (Figma C40b) */}
      {savedBanner && (
        <div className="fixed bottom-6 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-xl bg-[#2E7D52] px-4 py-2.5 text-xs font-medium text-white shadow-lg">
          <Check size={14} />
          <span>Availability saved · Your booked calls stay as they are</span>
        </div>
      )}

      {/* Add Unavailable Days Modal (Figma C27) */}
      <Modal
        open={unavailModalOpen}
        onClose={() => setUnavailModalOpen(false)}
        title="Add unavailable days"
        description="Pick the days you're not available. No one can book you on these days."
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          {/* Month Calendar */}
          <div className="rounded-xl border border-[#EAECF0] bg-white p-3.5">
            <div className="mb-3 flex items-center justify-between">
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
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#6B7280] hover:bg-[#F3F4F6]"
              >
                <ChevronLeft size={15} />
              </button>
              <span className="text-xs font-semibold text-[#111827]">{monthHeading}</span>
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
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#6B7280] hover:bg-[#F3F4F6]"
              >
                <ChevronRight size={15} />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-[#9CA3AF]">
              {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((wd) => (
                <div key={wd} className="py-1">
                  {wd}
                </div>
              ))}
            </div>

            <div className="mt-1 grid grid-cols-7 gap-1">
              {calendarDays.map((ymd, idx) => {
                if (!ymd) return <div key={`blank-${idx}`} className="h-8" />;
                const dayNum = Number(ymd.split('-')[2]);
                const isPast = ymd < todayYmd;
                const effectiveEnd = rangeEnd || rangeStart;
                const isEndpoint = ymd === rangeStart || (rangeEnd && ymd === rangeEnd);
                const isInBetween =
                  rangeStart && effectiveEnd && ymd > rangeStart && ymd < effectiveEnd;
                const isAlreadyOff = timeOffList.some((item) =>
                  getDateRangeOverlap(item.startDate, item.endDate, ymd)
                );

                return (
                  <button
                    key={ymd}
                    type="button"
                    disabled={isPast}
                    onClick={() => handleSelectModalDate(ymd)}
                    className={`h-8 rounded-lg text-xs font-medium transition ${
                      isPast
                        ? 'cursor-not-allowed text-[#D1D5DB]'
                        : isEndpoint
                          ? 'bg-[#171717] font-semibold text-white'
                          : isInBetween
                            ? 'bg-[#F3F4F6] text-[#111827]'
                            : isAlreadyOff
                              ? 'bg-amber-50 text-amber-800 line-through'
                              : 'text-[#111827] hover:bg-[#F3F4F6]'
                    }`}
                  >
                    {dayNum}
                  </button>
                );
              })}
            </div>
          </div>

          {rangeStart && (
            <div className="flex items-center gap-2 rounded-lg bg-[#F3F4F6] px-3 py-2 text-xs font-medium text-[#111827]">
              <CalendarIcon size={13} className="text-[#6B7280]" />
              <span>{formatLongRangeSummary(rangeStart, rangeEnd)}</span>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-[#111827]">
              Note for yourself <span className="text-[#9CA3AF]">(optional)</span>
            </label>
            <input
              type="text"
              value={unavailReason}
              onChange={(e) => setUnavailReason(e.target.value)}
              placeholder="e.g., Goa shoot or travelling"
              maxLength={120}
              className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#171717] focus:outline-none"
            />
          </div>

          {/* Conflict warning when active bookings fall on selected days (Figma C27) */}
          {conflictingBookings.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900">
              <div className="flex items-center gap-1.5 font-semibold text-amber-800">
                <AlertTriangle size={14} />
                <span>
                  {conflictingBookings.length}{' '}
                  {conflictingBookings.length === 1 ? 'booked call falls' : 'booked calls fall'} on
                  these days
                </span>
              </div>
              <ul className="mt-2 space-y-1 text-[11px]">
                {conflictingBookings.slice(0, 3).map((b) => (
                  <li key={b.id}>
                    <strong>{b.customerName}</strong> · {b.bookingDate} ·{' '}
                    {formatTime12h(b.startTime)} · {b.serviceName}
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[11px] text-amber-800">
                These calls stay booked. If you can&apos;t make one, decline or manage it from Bookings.
              </p>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-[#EAECF0] pt-3">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setUnavailModalOpen(false)}
              disabled={addingTimeOff}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={!rangeStart || addingTimeOff}
              loading={addingTimeOff}
              onClick={handleSaveTimeOff}
            >
              Add unavailable days
            </Button>
          </div>
        </div>
      </Modal>

      {/* Unsaved Changes Modal (Figma C41 & C42) */}
      <Modal
        open={unsavedModal.open}
        onClose={() => setUnsavedModal({ open: false, type: 'leave', nextTarget: null })}
        maxWidth="max-w-sm"
      >
        <div className="text-center">
          <h3 className="text-base font-semibold text-[#111827]">
            Save changes to availability?
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-[#6B7280]">
            {unsavedModal.type === 'tab'
              ? "You changed your weekly hours. Save them before you switch to Pricing, or they'll be lost."
              : "You changed your weekly hours. If you leave now, these changes won't be saved."}
          </p>

          <div className="mt-5 flex items-center justify-center gap-2.5">
            <Button variant="secondary" size="sm" onClick={handleDiscardAndContinue}>
              Discard
            </Button>
            <Button size="sm" loading={saving} onClick={handleSaveAndContinue}>
              {unsavedModal.type === 'tab' ? 'Save availability' : 'Save and leave'}
            </Button>
          </div>

          <button
            type="button"
            onClick={() => {
              pendingActionRef.current = null;
              setUnsavedModal({ open: false, type: 'leave', nextTarget: null });
            }}
            className="mt-3 text-xs font-medium text-[#6B7280] hover:text-[#111827]"
          >
            {unsavedModal.type === 'tab' ? 'Stay on Availability' : 'Keep editing'}
          </button>
        </div>
      </Modal>
    </div>
  );
}
