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

export function isValidTimezone(tz) {
  try {
    Intl.DateTimeFormat('en-US', { timeZone: tz }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

export function getZonedParts(date = new Date(), timeZone = 'Asia/Kolkata') {
  const safeTz = isValidTimezone(timeZone) ? timeZone : 'UTC';
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const parts = formatter.formatToParts(date);
  const map = {};
  for (const p of parts) {
    if (p.type !== 'literal') {
      map[p.type] = Number(p.value);
    }
  }
  const year = map.year;
  const month = map.month;
  const day = map.day;
  const hour = map.hour === 24 ? 0 : map.hour;
  const minute = map.minute;
  const second = map.second;
  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    dateStr: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    minutesOfDay: hour * 60 + minute,
  };
}

export function zonedDateTimeToUtc(dateStr, timeStr, timeZone = 'Asia/Kolkata') {
  const [y, m, d] = dateStr.split('-').map(Number);
  const minutes = parseTimeToMinutes(timeStr);
  if (minutes === null) return null;
  const hh = Math.floor(minutes / 60);
  const mm = minutes % 60;

  const guessUtcMs = Date.UTC(y, m - 1, d, hh, mm, 0);
  const guessParts = getZonedParts(new Date(guessUtcMs), timeZone);
  const zonedAsUtcMs = Date.UTC(
    guessParts.year,
    guessParts.month - 1,
    guessParts.day,
    guessParts.hour,
    guessParts.minute,
    0
  );
  const offsetMs = zonedAsUtcMs - guessUtcMs;
  return new Date(guessUtcMs - offsetMs);
}

export function getTodayDateString(now = new Date(), timeZone = 'UTC') {
  if (!timeZone || timeZone === 'LOCAL') {
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return getZonedParts(now, timeZone).dateStr;
}

export function getCurrentMinutesOfDay(now = new Date(), timeZone = 'UTC') {
  if (!timeZone || timeZone === 'LOCAL') {
    return now.getHours() * 60 + now.getMinutes();
  }
  return getZonedParts(now, timeZone).minutesOfDay;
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

export function getNormalizedDayRanges(daySchedule) {
  if (!daySchedule || !daySchedule.enabled) {
    return [];
  }

  const rawRanges =
    Array.isArray(daySchedule.ranges) && daySchedule.ranges.length > 0
      ? daySchedule.ranges
      : daySchedule.startTime && daySchedule.endTime
        ? [{ startTime: daySchedule.startTime, endTime: daySchedule.endTime }]
        : [];

  return rawRanges
    .map((r) => ({
      startMinutes: parseTimeToMinutes(r.startTime),
      endMinutes: parseTimeToMinutes(r.endTime),
    }))
    .filter((r) => r.startMinutes !== null && r.endMinutes !== null && r.endMinutes > r.startMinutes)
    .sort((a, b) => a.startMinutes - b.startMinutes);
}

export function getTimeOffBlocksForDate(dateStr, availability) {
  const blocks = [];
  if (!availability) return blocks;

  if (
    Array.isArray(availability.unavailableDates) &&
    availability.unavailableDates.includes(dateStr)
  ) {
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

  const timezone = availability.timezone || 'Asia/Kolkata';
  const todayStr = getTodayDateString(now, timezone);
  if (dateStr < todayStr) {
    return [];
  }

  const maxAdvanceDays = Number(availability.maxAdvanceDays ?? 30);
  const maxDateStr = addDaysToDateString(todayStr, maxAdvanceDays);
  if (dateStr > maxDateStr) {
    return [];
  }

  const weekday = getWeekdayKey(dateStr);
  const daySchedule = availability.workingHours?.[weekday];
  const dayRanges = getNormalizedDayRanges(daySchedule);
  if (dayRanges.length === 0) {
    return [];
  }

  const blockedIntervals = getTimeOffBlocksForDate(dateStr, availability);
  if (blockedIntervals.some((b) => b.startMinutes === 0 && b.endMinutes === 1440)) {
    return [];
  }

  const effectiveDuration = Number(durationMinutes || availability.sessionDurationMinutes || 30);
  const stepMinutes = Number(availability.sessionDurationMinutes || effectiveDuration);
  const breakMinutes = Number(availability.breakBetweenCallsMinutes ?? 0);
  const minNoticeHours = Number(availability.minNoticeHours ?? 0);
  const earliestAllowedMs = now.getTime() + minNoticeHours * 3600 * 1000;

  const bookingIntervals = existingBookings.map((b) => ({
    startMinutes: b.startMinutes,
    endMinutes: b.endMinutes,
  }));

  const seenStarts = new Set();
  const slots = [];

  for (const range of dayRanges) {
    for (
      let start = range.startMinutes;
      start + effectiveDuration <= range.endMinutes;
      start += stepMinutes
    ) {
      if (seenStarts.has(start)) continue;
      const end = start + effectiveDuration;
      const startTime = formatMinutesToTime(start);
      const endTime = formatMinutesToTime(end);
      const startAtUtc = zonedDateTimeToUtc(dateStr, startTime, timezone);
      const endAtUtc = zonedDateTimeToUtc(dateStr, endTime, timezone);

      if (!startAtUtc || startAtUtc.getTime() <= earliestAllowedMs) {
        continue;
      }

      const hitsTimeOff = blockedIntervals.some((b) =>
        doIntervalsOverlap(start, end, b.startMinutes, b.endMinutes)
      );
      if (hitsTimeOff) {
        continue;
      }

      // Enforce breakBetweenCallsMinutes before & after every active booking
      const hitsBooking = bookingIntervals.some((b) =>
        doIntervalsOverlap(
          start,
          end,
          Math.max(0, b.startMinutes - breakMinutes),
          Math.min(1440, b.endMinutes + breakMinutes)
        )
      );
      if (hitsBooking) {
        continue;
      }

      seenStarts.add(start);
      slots.push({
        startTime,
        endTime,
        startMinutes: start,
        endMinutes: end,
        startAtUtc,
        endAtUtc,
      });
    }
  }

  return slots.sort((a, b) => a.startMinutes - b.startMinutes);
}

export function computeAvailableDates({
  fromDateStr,
  days = 30,
  durationMinutes,
  availability,
  bookingsByDate = new Map(),
  now = new Date(),
}) {
  const timezone = availability?.timezone || 'Asia/Kolkata';
  const todayStr = getTodayDateString(now, timezone);
  const startStr = fromDateStr && fromDateStr >= todayStr ? fromDateStr : todayStr;
  const maxAdvanceDays = Number(availability?.maxAdvanceDays ?? 30);
  const effectiveDays = Math.min(days, maxAdvanceDays + 1);
  const availableDates = [];

  for (let offset = 0; offset < effectiveDays; offset += 1) {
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
