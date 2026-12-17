import { useCallback, useEffect, useState } from 'react';
import { CalendarOff, ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';
import * as bookingApi from '../../api/booking.api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { Button } from '../ui/Button.jsx';
import { Card } from '../ui/Card.jsx';
import { Dropdown } from '../ui/Dropdown.jsx';
import { FormField } from '../ui/FormField.jsx';
import { Input } from '../ui/Input.jsx';
import { LoadingSpinner } from '../ui/LoadingSpinner.jsx';

const WEEKDAYS = [
  { key: 'monday', label: 'Monday', dayIndex: 1 },
  { key: 'tuesday', label: 'Tuesday', dayIndex: 2 },
  { key: 'wednesday', label: 'Wednesday', dayIndex: 3 },
  { key: 'thursday', label: 'Thursday', dayIndex: 4 },
  { key: 'friday', label: 'Friday', dayIndex: 5 },
  { key: 'saturday', label: 'Saturday', dayIndex: 6 },
  { key: 'sunday', label: 'Sunday', dayIndex: 0 },
];

const DURATION_OPTIONS = [
  { value: '15', label: '15 minutes' },
  { value: '30', label: '30 minutes' },
  { value: '45', label: '45 minutes' },
  { value: '60', label: '60 minutes' },
  { value: '90', label: '90 minutes' },
  { value: '120', label: '120 minutes' },
];

const TIMEZONE_OPTIONS = [
  { value: 'Asia/Kolkata', label: 'Asia/Kolkata (IST)' },
  { value: 'UTC', label: 'UTC' },
  { value: 'America/New_York', label: 'America/New_York (ET)' },
  { value: 'America/Los_Angeles', label: 'America/Los_Angeles (PT)' },
  { value: 'Europe/London', label: 'Europe/London (GMT/BST)' },
];

function formatYmd(year, monthZeroIndexed, day) {
  return `${year}-${String(monthZeroIndexed + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function AvailabilityPanel() {
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [sessionDurationMinutes, setSessionDurationMinutes] = useState(30);
  const [workingHours, setWorkingHours] = useState(null);
  const [unavailableDates, setUnavailableDates] = useState([]);
  const [timeOffList, setTimeOffList] = useState([]);

  // Calendar view state
  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth());

  // Time-off form
  const [toStartDate, setToStartDate] = useState('');
  const [toEndDate, setToEndDate] = useState('');
  const [toStartTime, setToStartTime] = useState('');
  const [toEndTime, setToEndTime] = useState('');
  const [toReason, setToReason] = useState('');
  const [addingTimeOff, setAddingTimeOff] = useState(false);
  const [removingId, setRemovingId] = useState(null);

  const loadAvailability = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await bookingApi.getCreatorAvailability();
      const avail = res.data.availability;
      setTimezone(avail.timezone || 'Asia/Kolkata');
      setSessionDurationMinutes(avail.sessionDurationMinutes || 30);
      setWorkingHours(avail.workingHours);
      setUnavailableDates(avail.unavailableDates || []);
      setTimeOffList(avail.timeOff || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAvailability();
  }, [loadAvailability]);

  const handleToggleDay = (dayKey) => {
    setWorkingHours((prev) => ({
      ...prev,
      [dayKey]: {
        ...prev[dayKey],
        enabled: !prev[dayKey].enabled,
      },
    }));
  };

  const handleDayTimeChange = (dayKey, field, value) => {
    setWorkingHours((prev) => ({
      ...prev,
      [dayKey]: {
        ...prev[dayKey],
        [field]: value,
      },
    }));
  };

  const handleSaveAvailability = async (nextUnavailableDates = unavailableDates) => {
    setSaving(true);
    setError('');
    try {
      const res = await bookingApi.updateCreatorAvailability({
        timezone,
        sessionDurationMinutes: Number(sessionDurationMinutes),
        workingHours,
        unavailableDates: nextUnavailableDates,
      });
      const avail = res.data.availability;
      setUnavailableDates(avail.unavailableDates || []);
      setWorkingHours(avail.workingHours);
      showToast('Availability updated', 'success');
    } catch (err) {
      setError(err.message);
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleCalendarDate = async (dateStr) => {
    const exists = unavailableDates.includes(dateStr);
    const nextDates = exists
      ? unavailableDates.filter((d) => d !== dateStr)
      : [...unavailableDates, dateStr].sort();
    setUnavailableDates(nextDates);
    await handleSaveAvailability(nextDates);
  };

  const handleAddTimeOff = async (e) => {
    e.preventDefault();
    if (!toStartDate || !toEndDate) {
      showToast('Please choose start and end dates for time off', 'error');
      return;
    }

    setAddingTimeOff(true);
    try {
      const res = await bookingApi.addCreatorTimeOff({
        startDate: toStartDate,
        endDate: toEndDate,
        startTime: toStartTime,
        endTime: toEndTime,
        reason: toReason.trim(),
      });
      setTimeOffList(res.data.availability.timeOff || []);
      setToStartDate('');
      setToEndDate('');
      setToStartTime('');
      setToEndTime('');
      setToReason('');
      showToast('Time off added', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setAddingTimeOff(false);
    }
  };

  const handleRemoveTimeOff = async (timeOffId) => {
    setRemovingId(timeOffId);
    try {
      const res = await bookingApi.removeCreatorTimeOff(timeOffId);
      setTimeOffList(res.data.availability.timeOff || []);
      showToast('Time off removed', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setRemovingId(null);
    }
  };

  const firstDayOfMonth = new Date(Date.UTC(calYear, calMonth, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(calYear, calMonth + 1, 0)).getUTCDate();
  const monthLabel = new Date(Date.UTC(calYear, calMonth, 1)).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  const todayStr = formatYmd(now.getFullYear(), now.getMonth(), now.getDate());

  const prevMonth = () => {
    if (calMonth === 0) {
      setCalMonth(11);
      setCalYear((y) => y - 1);
    } else {
      setCalMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (calMonth === 11) {
      setCalMonth(0);
      setCalYear((y) => y + 1);
    } else {
      setCalMonth((m) => m + 1);
    }
  };

  if (loading || !workingHours) {
    return (
      <Card padding="p-10">
        <div className="flex flex-col items-center justify-center gap-3">
          <LoadingSpinner size="lg" className="text-[#171717]" />
          <p className="text-xs text-[#8A877F]">Loading availability settings...</p>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-[10px] border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-xs font-medium text-[#b91c1c]">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Working Hours & Session Duration */}
        <Card padding="p-6" className="lg:col-span-7">
          <div className="mb-5 flex flex-col justify-between gap-3 border-b border-[#E5E0D6] pb-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-base font-semibold text-[#171717]">Weekly Working Hours</h2>
              <p className="mt-0.5 text-xs text-[#8A877F]">
                Choose which days and hours visitors can book sessions on your public page.
              </p>
            </div>
            <Button size="sm" loading={saving} onClick={() => handleSaveAvailability()}>
              Save Changes
            </Button>
          </div>

          {/* Session Duration & Timezone */}
          <div className="mb-5 grid grid-cols-1 gap-4 rounded-xl border border-[#E5E0D6] bg-[#F7F4ED]/70 p-4 sm:grid-cols-2">
            <FormField label="Default Slot Step / Duration">
              <Dropdown
                ariaLabel="Session duration"
                options={DURATION_OPTIONS}
                value={String(sessionDurationMinutes)}
                onChange={(val) => setSessionDurationMinutes(Number(val))}
                className="w-full"
              />
            </FormField>

            <FormField label="Timezone">
              <Dropdown
                ariaLabel="Timezone"
                options={TIMEZONE_OPTIONS}
                value={timezone}
                onChange={setTimezone}
                className="w-full"
              />
            </FormField>
          </div>

          {/* Weekday Rows */}
          <div className="space-y-2.5">
            {WEEKDAYS.map((day) => {
              const schedule = workingHours[day.key];
              return (
                <div
                  key={day.key}
                  className={`flex flex-col justify-between gap-3 rounded-xl border px-4 py-3 sm:flex-row sm:items-center ${
                    schedule.enabled
                      ? 'border-[#E5E0D6] bg-[#FCFBF8]'
                      : 'border-[#E5E0D6]/70 bg-[#F7F4ED]/50 opacity-75'
                  }`}
                >
                  <label className="flex cursor-pointer items-center gap-3">
                    <input
                      type="checkbox"
                      checked={schedule.enabled}
                      onChange={() => handleToggleDay(day.key)}
                      className="h-4 w-4 rounded border-[#E5E0D6] accent-[#171717]"
                    />
                    <span className="w-24 text-sm font-medium text-[#171717]">{day.label}</span>
                  </label>

                  {schedule.enabled ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="time"
                        aria-label={`${day.label} start time`}
                        value={schedule.startTime}
                        onChange={(e) => handleDayTimeChange(day.key, 'startTime', e.target.value)}
                        className="rounded-lg border border-[#E5E0D6] bg-[#FCFBF8] px-2.5 py-1.5 text-xs font-medium text-[#171717] focus:border-[#171717] focus:outline-none"
                      />
                      <span className="text-xs text-[#8A877F]">to</span>
                      <input
                        type="time"
                        aria-label={`${day.label} end time`}
                        value={schedule.endTime}
                        onChange={(e) => handleDayTimeChange(day.key, 'endTime', e.target.value)}
                        className="rounded-lg border border-[#E5E0D6] bg-[#FCFBF8] px-2.5 py-1.5 text-xs font-medium text-[#171717] focus:border-[#171717] focus:outline-none"
                      />
                    </div>
                  ) : (
                    <span className="text-xs font-medium text-[#8A877F]">Unavailable</span>
                  )}
                </div>
              );
            })}
          </div>
        </Card>

        {/* Right: Availability Calendar (Unavailable Dates) */}
        <Card padding="p-6" className="lg:col-span-5">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-[#171717]">Unavailable Dates</h2>
            <p className="mt-0.5 text-xs text-[#8A877F]">
              Click any date on the calendar to block or unblock bookings for that day.
            </p>
          </div>

          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm font-semibold text-[#171717]">{monthLabel}</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={prevMonth}
                aria-label="Previous month"
                className="rounded-lg border border-[#E5E0D6] p-1.5 text-[#171717] hover:bg-[#F7F4ED]"
              >
                <ChevronLeft size={15} />
              </button>
              <button
                type="button"
                onClick={nextMonth}
                aria-label="Next month"
                className="rounded-lg border border-[#E5E0D6] p-1.5 text-[#171717] hover:bg-[#F7F4ED]"
              >
                <ChevronRight size={15} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-[#8A877F]">
            {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: firstDayOfMonth }).map((_, idx) => (
              <div key={`empty-${idx}`} />
            ))}
            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const dayNum = idx + 1;
              const dateStr = formatYmd(calYear, calMonth, dayNum);
              const isPast = dateStr < todayStr;
              const isBlocked = unavailableDates.includes(dateStr);

              return (
                <button
                  key={dateStr}
                  type="button"
                  disabled={isPast || saving}
                  onClick={() => handleToggleCalendarDate(dateStr)}
                  className={`h-9 rounded-lg border text-xs font-medium transition-colors ${
                    isPast
                      ? 'border-transparent text-[#8A877F]/45 cursor-not-allowed'
                      : isBlocked
                        ? 'border-[#171717] bg-[#171717] text-[#FCFBF8]'
                        : 'border-[#E5E0D6] bg-[#FCFBF8] text-[#171717] hover:bg-[#E8DDCA]/55'
                  }`}
                >
                  {dayNum}
                </button>
              );
            })}
          </div>

          {unavailableDates.length > 0 && (
            <div className="mt-4 border-t border-[#E5E0D6] pt-3">
              <div className="mb-2 text-xs font-semibold text-[#171717]">
                Blocked dates ({unavailableDates.length})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {unavailableDates.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => handleToggleCalendarDate(d)}
                    className="inline-flex items-center gap-1 rounded-md border border-[#E5E0D6] bg-[#F7F4ED] px-2 py-1 text-[11px] font-medium text-[#171717] hover:bg-[#E8DDCA]"
                  >
                    <span>{d}</span>
                    <span aria-hidden="true">×</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* Time-Off Management */}
      <Card padding="p-6">
        <div className="mb-4 flex items-center gap-2">
          <CalendarOff size={18} className="text-[#171717]" />
          <div>
            <h2 className="text-base font-semibold text-[#171717]">Time Off</h2>
            <p className="text-xs text-[#8A877F]">
              Schedule holidays, travel windows, or partial-day breaks.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleAddTimeOff}
          className="mb-5 grid grid-cols-1 gap-3 rounded-xl border border-[#E5E0D6] bg-[#F7F4ED]/65 p-4 sm:grid-cols-2 lg:grid-cols-6 lg:items-end"
        >
          <FormField label="Start Date" htmlFor="to-start-date" required>
            <Input
              id="to-start-date"
              type="date"
              min={todayStr}
              value={toStartDate}
              onChange={(e) => {
                setToStartDate(e.target.value);
                if (!toEndDate || toEndDate < e.target.value) {
                  setToEndDate(e.target.value);
                }
              }}
            />
          </FormField>

          <FormField label="End Date" htmlFor="to-end-date" required>
            <Input
              id="to-end-date"
              type="date"
              min={toStartDate || todayStr}
              value={toEndDate}
              onChange={(e) => setToEndDate(e.target.value)}
            />
          </FormField>

          <FormField label="Start Time (optional)" htmlFor="to-start-time">
            <Input
              id="to-start-time"
              type="time"
              value={toStartTime}
              onChange={(e) => setToStartTime(e.target.value)}
            />
          </FormField>

          <FormField label="End Time (optional)" htmlFor="to-end-time">
            <Input
              id="to-end-time"
              type="time"
              value={toEndTime}
              onChange={(e) => setToEndTime(e.target.value)}
            />
          </FormField>

          <FormField label="Reason" htmlFor="to-reason">
            <Input
              id="to-reason"
              type="text"
              placeholder="Travel / Break"
              value={toReason}
              onChange={(e) => setToReason(e.target.value)}
            />
          </FormField>

          <Button type="submit" loading={addingTimeOff} className="w-full">
            <Plus size={15} />
            <span>Add Time Off</span>
          </Button>
        </form>

        {timeOffList.length === 0 ? (
          <p className="text-xs text-[#8A877F]">No time-off periods scheduled.</p>
        ) : (
          <div className="space-y-2">
            {timeOffList.map((entry) => (
              <div
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E0D6] bg-[#FCFBF8] px-4 py-3 text-xs"
              >
                <div>
                  <span className="font-semibold text-[#171717]">
                    {entry.startDate}
                    {entry.endDate !== entry.startDate ? ` to ${entry.endDate}` : ''}
                  </span>
                  {entry.startTime && entry.endTime ? (
                    <span className="ml-2 text-[#242424]">
                      ({entry.startTime} – {entry.endTime})
                    </span>
                  ) : (
                    <span className="ml-2 text-[#8A877F]">(All day)</span>
                  )}
                  {entry.reason && <span className="ml-2 text-[#8A877F]">· {entry.reason}</span>}
                </div>

                <Button
                  variant="ghost"
                  size="sm"
                  loading={removingId === entry.id}
                  onClick={() => handleRemoveTimeOff(entry.id)}
                >
                  <Trash2 size={14} />
                  <span>Remove</span>
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
