import {
  ACTIVE_BOOKING_STATUSES,
  BOOKING_STATUS,
  DEFAULT_CREATOR_SERVICES,
  WEEKDAY_KEYS,
} from '../constants/booking.constants.js';
import { ERROR_MESSAGES } from '../constants/messages.js';
import { STATUS_CODES } from '../constants/statusCodes.js';
import { Availability } from '../models/Availability.js';
import { Booking } from '../models/Booking.js';
import { Creator } from '../models/Creator.js';
import { Service } from '../models/Service.js';
import { ApiError } from '../utils/ApiError.js';
import {
  computeAvailableDates,
  computeAvailableSlotsForDate,
  doIntervalsOverlap,
  getCurrentMinutesOfDay,
  getTodayDateString,
  parseTimeToMinutes,
} from '../utils/bookingSlots.js';

async function findPublicCreatorByUsername(username) {
  const normalized = username.trim().toLowerCase();
  const creator = await Creator.findOne({
    username: normalized,
    profileCompleted: true,
  }).select('firstName lastName username profilePicture themeColor fontFamily');

  if (!creator) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, ERROR_MESSAGES.WEBSITE_NOT_FOUND);
  }
  return creator;
}

async function ensureCreatorAvailability(creatorId) {
  let availability = await Availability.findOne({ creatorId });
  if (availability) {
    return availability;
  }

  try {
    availability = await Availability.create({ creatorId });
    return availability;
  } catch (error) {
    if (error && error.code === 11000) {
      return Availability.findOne({ creatorId });
    }
    throw error;
  }
}

async function ensureCreatorServices(creatorId) {
  const existing = await Service.find({ creatorId, isActive: true }).sort({ createdAt: 1 });
  if (existing.length > 0) {
    return existing;
  }

  const docs = DEFAULT_CREATOR_SERVICES.map((item) => ({
    ...item,
    creatorId,
    isActive: true,
  }));
  return Service.insertMany(docs);
}

async function ensureCreatorBookingSetup(creatorId) {
  const [availability, services] = await Promise.all([
    ensureCreatorAvailability(creatorId),
    ensureCreatorServices(creatorId),
  ]);
  return { availability, services };
}

async function resolvePublicService(creatorId, serviceId) {
  const services = await ensureCreatorServices(creatorId);
  if (!serviceId) {
    return services[0];
  }
  const match = services.find((item) => item._id.toString() === String(serviceId));
  if (!match) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, ERROR_MESSAGES.SERVICE_NOT_FOUND);
  }
  return match;
}

function isBookingUpcoming(booking, now = new Date()) {
  const todayStr = getTodayDateString(now);
  if (booking.bookingDate > todayStr) {
    return true;
  }
  if (booking.bookingDate < todayStr) {
    return false;
  }
  return booking.endMinutes >= getCurrentMinutesOfDay(now);
}

export async function getPublicBookingInfo(username) {
  const creator = await findPublicCreatorByUsername(username);
  const { availability, services } = await ensureCreatorBookingSetup(creator._id);

  const enabledWeekdays = WEEKDAY_KEYS.filter(
    (day) => Boolean(availability.workingHours?.[day]?.enabled)
  );

  return {
    creator: {
      firstName: creator.firstName,
      lastName: creator.lastName,
      username: creator.username,
      profilePicture: creator.profilePicture,
      themeColor: creator.themeColor,
      fontFamily: creator.fontFamily,
    },
    services,
    availability: {
      timezone: availability.timezone,
      sessionDurationMinutes: availability.sessionDurationMinutes,
      enabledWeekdays,
    },
  };
}

export async function getPublicAvailableDates(username, { serviceId, from, days = 30 }) {
  const creator = await findPublicCreatorByUsername(username);
  const [{ availability }, service] = await Promise.all([
    ensureCreatorBookingSetup(creator._id),
    resolvePublicService(creator._id, serviceId),
  ]);

  const now = new Date();
  const todayStr = getTodayDateString(now);
  const startStr = from && from >= todayStr ? from : todayStr;

  const activeBookings = await Booking.find({
    creatorId: creator._id,
    bookingDate: { $gte: startStr },
    status: { $in: ACTIVE_BOOKING_STATUSES },
  })
    .select('bookingDate startMinutes endMinutes')
    .lean();

  const bookingsByDate = new Map();
  for (const b of activeBookings) {
    const list = bookingsByDate.get(b.bookingDate) || [];
    list.push(b);
    bookingsByDate.set(b.bookingDate, list);
  }

  const availableDates = computeAvailableDates({
    fromDateStr: startStr,
    days,
    durationMinutes: service.durationMinutes,
    availability,
    bookingsByDate,
    now,
  });

  return {
    serviceId: service._id.toString(),
    durationMinutes: service.durationMinutes,
    timezone: availability.timezone,
    availableDates,
  };
}

export async function getPublicAvailableSlots(username, { date, serviceId }) {
  const creator = await findPublicCreatorByUsername(username);
  const [{ availability }, service] = await Promise.all([
    ensureCreatorBookingSetup(creator._id),
    resolvePublicService(creator._id, serviceId),
  ]);

  const existingBookings = await Booking.find({
    creatorId: creator._id,
    bookingDate: date,
    status: { $in: ACTIVE_BOOKING_STATUSES },
  })
    .select('startMinutes endMinutes')
    .lean();

  const slots = computeAvailableSlotsForDate({
    dateStr: date,
    durationMinutes: service.durationMinutes,
    availability,
    existingBookings,
    now: new Date(),
  });

  return {
    date,
    serviceId: service._id.toString(),
    durationMinutes: service.durationMinutes,
    timezone: availability.timezone,
    slots: slots.map(({ startTime, endTime }) => ({ startTime, endTime })),
  };
}

export async function createPublicBooking(
  username,
  { serviceId, bookingDate, startTime, customerName, customerEmail, customerNotes }
) {
  const creator = await findPublicCreatorByUsername(username);
  const [{ availability }, service] = await Promise.all([
    ensureCreatorBookingSetup(creator._id),
    resolvePublicService(creator._id, serviceId),
  ]);

  const existingBookings = await Booking.find({
    creatorId: creator._id,
    bookingDate,
    status: { $in: ACTIVE_BOOKING_STATUSES },
  })
    .select('startMinutes endMinutes')
    .lean();

  const availableSlots = computeAvailableSlotsForDate({
    dateStr: bookingDate,
    durationMinutes: service.durationMinutes,
    availability,
    existingBookings,
    now: new Date(),
  });

  const matchingSlot = availableSlots.find((slot) => slot.startTime === startTime);
  if (!matchingSlot) {
    throw new ApiError(STATUS_CODES.CONFLICT, ERROR_MESSAGES.SLOT_UNAVAILABLE);
  }

  try {
    const booking = await Booking.create({
      creatorId: creator._id,
      serviceId: service._id,
      serviceName: service.title,
      durationMinutes: service.durationMinutes,
      price: service.price,
      currency: service.currency,
      customerName: customerName.trim(),
      customerEmail: customerEmail.trim().toLowerCase(),
      customerNotes: (customerNotes || '').trim(),
      bookingDate,
      startTime: matchingSlot.startTime,
      endTime: matchingSlot.endTime,
      startMinutes: matchingSlot.startMinutes,
      endMinutes: matchingSlot.endMinutes,
      status: BOOKING_STATUS.PENDING,
    });

    return {
      booking,
      creator: {
        firstName: creator.firstName,
        lastName: creator.lastName,
        username: creator.username,
      },
    };
  } catch (error) {
    if (error && error.code === 11000) {
      throw new ApiError(STATUS_CODES.CONFLICT, ERROR_MESSAGES.SLOT_UNAVAILABLE);
    }
    throw error;
  }
}

export async function getCreatorBookings(creatorId, { status = 'ALL', timeframe = 'all' } = {}) {
  const now = new Date();
  const allBookings = await Booking.find({ creatorId }).sort({
    bookingDate: 1,
    startMinutes: 1,
    createdAt: -1,
  });

  const summary = {
    all: allBookings.length,
    pending: 0,
    confirmed: 0,
    declined: 0,
    completed: 0,
    upcoming: 0,
    previous: 0,
  };

  for (const b of allBookings) {
    if (b.status === BOOKING_STATUS.PENDING) summary.pending += 1;
    else if (b.status === BOOKING_STATUS.CONFIRMED) summary.confirmed += 1;
    else if (b.status === BOOKING_STATUS.DECLINED) summary.declined += 1;
    else if (b.status === BOOKING_STATUS.COMPLETED) summary.completed += 1;

    if (isBookingUpcoming(b, now)) summary.upcoming += 1;
    else summary.previous += 1;
  }

  let filtered = allBookings;
  if (status && status !== 'ALL') {
    filtered = filtered.filter((b) => b.status === status);
  }
  if (timeframe === 'upcoming') {
    filtered = filtered.filter((b) => isBookingUpcoming(b, now));
  } else if (timeframe === 'previous') {
    filtered = filtered.filter((b) => !isBookingUpcoming(b, now));
  }

  return {
    bookings: filtered,
    summary,
  };
}

export async function getCreatorBookingById(creatorId, bookingId) {
  const booking = await Booking.findOne({ _id: bookingId, creatorId });
  if (!booking) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, ERROR_MESSAGES.BOOKING_NOT_FOUND);
  }
  return { booking };
}

export async function acceptCreatorBooking(creatorId, bookingId) {
  const booking = await Booking.findOne({ _id: bookingId, creatorId });
  if (!booking) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, ERROR_MESSAGES.BOOKING_NOT_FOUND);
  }

  if (booking.status !== BOOKING_STATUS.PENDING) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, ERROR_MESSAGES.INVALID_BOOKING_STATUS_TRANSITION);
  }

  const confirmedSameDay = await Booking.find({
    creatorId,
    _id: { $ne: booking._id },
    bookingDate: booking.bookingDate,
    status: BOOKING_STATUS.CONFIRMED,
  })
    .select('startMinutes endMinutes')
    .lean();

  const hasOverlap = confirmedSameDay.some((other) =>
    doIntervalsOverlap(
      booking.startMinutes,
      booking.endMinutes,
      other.startMinutes,
      other.endMinutes
    )
  );
  if (hasOverlap) {
    throw new ApiError(STATUS_CODES.CONFLICT, ERROR_MESSAGES.BOOKING_OVERLAP_CONFLICT);
  }

  const updated = await Booking.findOneAndUpdate(
    { _id: bookingId, creatorId, status: BOOKING_STATUS.PENDING },
    {
      $set: {
        status: BOOKING_STATUS.CONFIRMED,
        decidedAt: new Date(),
      },
    },
    { new: true }
  );

  if (!updated) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, ERROR_MESSAGES.INVALID_BOOKING_STATUS_TRANSITION);
  }

  return { booking: updated };
}

export async function declineCreatorBooking(creatorId, bookingId, { declineReason = '' } = {}) {
  const booking = await Booking.findOne({ _id: bookingId, creatorId });
  if (!booking) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, ERROR_MESSAGES.BOOKING_NOT_FOUND);
  }

  if (booking.status !== BOOKING_STATUS.PENDING) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, ERROR_MESSAGES.INVALID_BOOKING_STATUS_TRANSITION);
  }

  const updated = await Booking.findOneAndUpdate(
    { _id: bookingId, creatorId, status: BOOKING_STATUS.PENDING },
    {
      $set: {
        status: BOOKING_STATUS.DECLINED,
        decidedAt: new Date(),
        declineReason: declineReason.trim(),
      },
    },
    { new: true }
  );

  if (!updated) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, ERROR_MESSAGES.INVALID_BOOKING_STATUS_TRANSITION);
  }

  return { booking: updated };
}

export async function completeCreatorBooking(creatorId, bookingId) {
  const booking = await Booking.findOne({ _id: bookingId, creatorId });
  if (!booking) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, ERROR_MESSAGES.BOOKING_NOT_FOUND);
  }

  if (booking.status !== BOOKING_STATUS.CONFIRMED) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, ERROR_MESSAGES.INVALID_BOOKING_STATUS_TRANSITION);
  }

  const updated = await Booking.findOneAndUpdate(
    { _id: bookingId, creatorId, status: BOOKING_STATUS.CONFIRMED },
    { $set: { status: BOOKING_STATUS.COMPLETED } },
    { new: true }
  );

  if (!updated) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, ERROR_MESSAGES.INVALID_BOOKING_STATUS_TRANSITION);
  }

  return { booking: updated };
}

export async function getCreatorAvailability(creatorId) {
  const { availability, services } = await ensureCreatorBookingSetup(creatorId);
  return { availability, services };
}

export async function updateCreatorAvailability(
  creatorId,
  { timezone, sessionDurationMinutes, workingHours, unavailableDates }
) {
  const { availability, services } = await ensureCreatorBookingSetup(creatorId);

  if (timezone !== undefined) {
    availability.timezone = timezone;
  }
  if (sessionDurationMinutes !== undefined) {
    availability.sessionDurationMinutes = sessionDurationMinutes;
  }
  if (workingHours) {
    for (const day of WEEKDAY_KEYS) {
      if (workingHours[day]) {
        const entry = workingHours[day];
        if (entry.enabled) {
          const s = parseTimeToMinutes(entry.startTime);
          const e = parseTimeToMinutes(entry.endTime);
          if (s === null || e === null || e <= s) {
            throw new ApiError(STATUS_CODES.BAD_REQUEST, ERROR_MESSAGES.INVALID_TIME_RANGE);
          }
        }
        availability.workingHours[day] = {
          enabled: Boolean(entry.enabled),
          startTime: entry.startTime,
          endTime: entry.endTime,
        };
      }
    }
  }
  if (Array.isArray(unavailableDates)) {
    availability.unavailableDates = [...new Set(unavailableDates)].sort();
  }

  await availability.save();
  return { availability, services };
}

export async function addCreatorTimeOff(
  creatorId,
  { startDate, endDate, startTime = '', endTime = '', reason = '' }
) {
  const availability = await ensureCreatorAvailability(creatorId);

  availability.timeOff.push({
    startDate,
    endDate,
    startTime,
    endTime,
    reason,
  });

  await availability.save();
  return { availability };
}

export async function removeCreatorTimeOff(creatorId, timeOffId) {
  const availability = await ensureCreatorAvailability(creatorId);
  const existing = availability.timeOff.id(timeOffId);

  if (!existing) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, ERROR_MESSAGES.TIME_OFF_NOT_FOUND);
  }

  existing.deleteOne();
  await availability.save();
  return { availability };
}
