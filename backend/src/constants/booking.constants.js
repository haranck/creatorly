export const BOOKING_STATUS = Object.freeze({
  PENDING: 'PENDING',
  CONFIRMED: 'CONFIRMED',
  DECLINED: 'DECLINED',
  COMPLETED: 'COMPLETED',
});

export const BOOKING_STATUS_LIST = Object.freeze(Object.values(BOOKING_STATUS));
export const ACTIVE_BOOKING_STATUSES = Object.freeze([
  BOOKING_STATUS.PENDING,
  BOOKING_STATUS.CONFIRMED,
]);

export const WEEKDAY_KEYS = Object.freeze([
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
]);

export const DEFAULT_WORKING_HOURS = Object.freeze({
  sunday: {
    enabled: false,
    startTime: '09:00',
    endTime: '17:00',
    ranges: [{ startTime: '09:00', endTime: '17:00' }],
  },
  monday: {
    enabled: true,
    startTime: '09:00',
    endTime: '17:00',
    ranges: [{ startTime: '09:00', endTime: '17:00' }],
  },
  tuesday: {
    enabled: true,
    startTime: '09:00',
    endTime: '17:00',
    ranges: [{ startTime: '09:00', endTime: '17:00' }],
  },
  wednesday: {
    enabled: true,
    startTime: '09:00',
    endTime: '17:00',
    ranges: [{ startTime: '09:00', endTime: '17:00' }],
  },
  thursday: {
    enabled: true,
    startTime: '09:00',
    endTime: '17:00',
    ranges: [{ startTime: '09:00', endTime: '17:00' }],
  },
  friday: {
    enabled: true,
    startTime: '09:00',
    endTime: '17:00',
    ranges: [{ startTime: '09:00', endTime: '17:00' }],
  },
  saturday: {
    enabled: false,
    startTime: '10:00',
    endTime: '14:00',
    ranges: [{ startTime: '10:00', endTime: '14:00' }],
  },
});

export const ALLOWED_SESSION_DURATIONS = Object.freeze([15, 30, 45, 60, 90, 120]);
export const ALLOWED_BREAK_MINUTES = Object.freeze([0, 5, 10, 15, 30, 45, 60]);
export const ALLOWED_NOTICE_HOURS = Object.freeze([0, 1, 2, 4, 12, 24, 48, 72]);
export const ALLOWED_ADVANCE_DAYS = Object.freeze([7, 14, 30, 60, 90]);

export const DEFAULT_AVAILABILITY_CONFIG = Object.freeze({
  timezone: 'Asia/Kolkata',
  sessionDurationMinutes: 30,
  breakBetweenCallsMinutes: 15,
  minNoticeHours: 24,
  maxAdvanceDays: 30,
});

export const DEFAULT_CREATOR_SERVICES = Object.freeze([
  {
    title: '1:1 Video Call',
    description: 'Video session to discuss goals, creative feedback, or collaborations.',
    durationMinutes: 30,
    price: 499,
    currency: 'INR',
  },
  {
    title: 'Deep Dive Strategy Call',
    description: 'Extended 1-on-1 review, portfolio audit, and tailored roadmap.',
    durationMinutes: 60,
    price: 1299,
    currency: 'INR',
  },
]);
