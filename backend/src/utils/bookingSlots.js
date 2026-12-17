import { WEEKDAY_KEYS } from '../constants/booking.constants.js';

export function parseTimeToMinutes(timeStr) {
  const match = /^(\d{2}):(\d{2})$/.exec(String(timeStr || '').trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return null;
  }
  return hours * 60 + minutes;
}

export function formatMinutesToTime(totalMinutes) {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function isValidDateString(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || ''))) {
    return false;
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  );
}

export function getTodayDateString(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMinutesOfDay(now = new Date()) {
  return now.getHours() * 60 + now.getMinutes();
}

export function addDaysToDateString(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function getWeekdayKey(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return WEEKDAY_KEYS[dt.getUTCDay()];
}

export function doIntervalsOverlap(startA, endA, startB, endB) {
  return startA < endB && startB < endA;
}

export function getTimeOffBlocksForDate(dateStr, availability) {
  const blocks = [];
  if (!availability) return blocks;

  if (Array.isArray(availability.unavailableDates) && availability.unavailableDates.includes(dateStr)) {
    blocks.push({ startMinutes: 0, endMinutes: 1440 });
    return blocks;
  }

  for (const entry of availability.timeOff || []) {
    if (dateStr >= entry.startDate && dateStr <= entry.endDate) {
      if (entry.startTime && entry.endTime) {
        const s = parseTimeToMinutes(entry.startTime);
        const e = parseTimeToMinutes(entry.endTime);
        if (s !== null && e !== null && e > s) {
          blocks.push({ startMinutes: s, endMinutes: e });
        }
      } else {
        blocks.push({ startMinutes: 0, endMinutes: 1440 });
      }
    }
  }

  return blocks;
}

export function computeAvailableSlotsForDate({
  dateStr,
  durationMinutes,
  availability,
  existingBookings = [],
  now = new Date(),
}) {
  if (!isValidDateString(dateStr) || !availability) {
    return [];
  }

  const todayStr = getTodayDateString(now);
  if (dateStr < todayStr) {
    return [];
  }

  const weekday = getWeekdayKey(dateStr);
  const daySchedule = availability.workingHours?.[weekday];
  if (!daySchedule || !daySchedule.enabled) {
    return [];
  }

  const windowStart = parseTimeToMinutes(daySchedule.startTime);
  const windowEnd = parseTimeToMinutes(daySchedule.endTime);
  if (windowStart === null || windowEnd === null || windowEnd <= windowStart) {
    return [];
  }

  const blockedIntervals = getTimeOffBlocksForDate(dateStr, availability);
  if (blockedIntervals.some((b) => b.startMinutes === 0 && b.endMinutes === 1440)) {
    return [];
  }

  const effectiveDuration = Number(durationMinutes || availability.sessionDurationMinutes || 30);
  const stepMinutes = Number(availability.sessionDurationMinutes || effectiveDuration);
  const minStartForToday = dateStr === todayStr ? getCurrentMinutesOfDay(now) : -1;

  const bookingIntervals = existingBookings.map((b) => ({
    startMinutes: b.startMinutes,
    endMinutes: b.endMinutes,
  }));

  const slots = [];
  for (let start = windowStart; start + effectiveDuration <= windowEnd; start += stepMinutes) {
    const end = start + effectiveDuration;

    if (start <= minStartForToday) {
      continue;
    }

    const hitsTimeOff = blockedIntervals.some((b) =>
      doIntervalsOverlap(start, end, b.startMinutes, b.endMinutes)
    );
    if (hitsTimeOff) {
      continue;
    }

    const hitsBooking = bookingIntervals.some((b) =>
      doIntervalsOverlap(start, end, b.startMinutes, b.endMinutes)
    );
    if (hitsBooking) {
      continue;
    }

    slots.push({
      startTime: formatMinutesToTime(start),
      endTime: formatMinutesToTime(end),
      startMinutes: start,
      endMinutes: end,
    });
  }

  return slots;
}

export function computeAvailableDates({
  fromDateStr,
  days = 30,
  durationMinutes,
  availability,
  bookingsByDate = new Map(),
  now = new Date(),
}) {
  const todayStr = getTodayDateString(now);
  const startStr = fromDateStr && fromDateStr >= todayStr ? fromDateStr : todayStr;
  const availableDates = [];

  for (let offset = 0; offset < days; offset += 1) {
    const dateStr = addDaysToDateString(startStr, offset);
    const existingBookings = bookingsByDate.get(dateStr) || [];
    const slots = computeAvailableSlotsForDate({
      dateStr,
      durationMinutes,
      availability,
      existingBookings,
      now,
    });

    if (slots.length > 0) {
      availableDates.push({
        date: dateStr,
        weekday: getWeekdayKey(dateStr),
        availableSlotsCount: slots.length,
      });
    }
  }

  return availableDates;
}
