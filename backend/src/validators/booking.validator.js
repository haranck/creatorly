import mongoose from 'mongoose';
import { z } from 'zod';
import {
  ALLOWED_SESSION_DURATIONS,
  BOOKING_STATUS_LIST,
} from '../constants/booking.constants.js';
import { USERNAME_REGEX } from '../constants/creator.constants.js';
import { ERROR_MESSAGES } from '../constants/messages.js';
import {
  doIntervalsOverlap,
  isValidDateString,
  isValidTimezone,
  parseTimeToMinutes,
} from '../utils/bookingSlots.js';
import { normalizeEmail } from '../utils/identifier.js';

const objectIdField = z
  .string({ required_error: ERROR_MESSAGES.MISSING_FIELDS })
  .trim()
  .refine((val) => mongoose.Types.ObjectId.isValid(val), ERROR_MESSAGES.VALIDATION_FAILED);

const dateStringField = z
  .string({ required_error: ERROR_MESSAGES.MISSING_FIELDS })
  .trim()
  .refine((val) => isValidDateString(val), 'Date must be valid YYYY-MM-DD format');

const timeStringField = z
  .string({ required_error: ERROR_MESSAGES.MISSING_FIELDS })
  .trim()
  .refine((val) => parseTimeToMinutes(val) !== null, 'Time must be valid HH:mm format');

const usernameParam = z.object({
  username: z.string().trim().toLowerCase().regex(USERNAME_REGEX, ERROR_MESSAGES.INVALID_USERNAME),
});

export const publicBookingInfoSchema = z.object({
  params: usernameParam,
});

export const publicAvailabilityQuerySchema = z.object({
  params: usernameParam,
  query: z.object({
    serviceId: objectIdField.optional(),
    from: dateStringField.optional(),
    days: z.coerce.number().int().min(1).max(180).optional().default(30),
  }),
});

export const publicSlotsQuerySchema = z.object({
  params: usernameParam,
  query: z.object({
    date: dateStringField,
    serviceId: objectIdField.optional(),
  }),
});

export const createPublicBookingSchema = z.object({
  params: usernameParam,
  body: z.object({
    serviceId: objectIdField,
    bookingDate: dateStringField,
    startTime: timeStringField,
    customerName: z
      .string({ required_error: ERROR_MESSAGES.MISSING_FIELDS })
      .trim()
      .min(2, 'Please enter your name')
      .max(80, 'Name must be 80 characters or fewer'),
    customerEmail: z
      .string({ required_error: ERROR_MESSAGES.MISSING_FIELDS })
      .trim()
      .email(ERROR_MESSAGES.INVALID_EMAIL)
      .transform((val) => normalizeEmail(val)),
    customerNotes: z.string().trim().max(500).optional().default(''),
  }),
});

export const listCreatorBookingsSchema = z.object({
  query: z.object({
    status: z.enum(['ALL', ...BOOKING_STATUS_LIST]).optional().default('ALL'),
    timeframe: z.enum(['all', 'upcoming', 'previous']).optional().default('all'),
  }),
});

export const bookingIdParamSchema = z.object({
  params: z.object({
    bookingId: objectIdField,
  }),
});

export const declineBookingSchema = z.object({
  params: z.object({
    bookingId: objectIdField,
  }),
  body: z
    .object({
      declineReason: z.string().trim().max(300).optional().default(''),
    })
    .optional()
    .default({ declineReason: '' }),
});

const timeRangeSchema = z
  .object({
    startTime: timeStringField,
    endTime: timeStringField,
  })
  .refine(
    (data) => parseTimeToMinutes(data.endTime) > parseTimeToMinutes(data.startTime),
    { message: ERROR_MESSAGES.INVALID_TIME_RANGE }
  );

const dayScheduleSchema = z
  .object({
    enabled: z.boolean(),
    startTime: timeStringField.optional(),
    endTime: timeStringField.optional(),
    ranges: z.array(timeRangeSchema).max(6).optional(),
  })
  .superRefine((data, ctx) => {
    const resolvedRanges =
      data.ranges && data.ranges.length > 0
        ? data.ranges
        : data.startTime && data.endTime
          ? [{ startTime: data.startTime, endTime: data.endTime }]
          : [];

    if (data.enabled && resolvedRanges.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['ranges'],
        message: 'Enabled days must have at least one time range',
      });
      return;
    }

    const parsed = resolvedRanges
      .map((r) => ({
        start: parseTimeToMinutes(r.startTime),
        end: parseTimeToMinutes(r.endTime),
      }))
      .sort((a, b) => a.start - b.start);

    for (let i = 0; i < parsed.length; i += 1) {
      if (parsed[i].end <= parsed[i].start) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['ranges'],
          message: ERROR_MESSAGES.INVALID_TIME_RANGE,
        });
        return;
      }
      if (i > 0 && doIntervalsOverlap(parsed[i - 1].start, parsed[i - 1].end, parsed[i].start, parsed[i].end)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['ranges'],
          message: 'Time ranges on the same day cannot overlap',
        });
        return;
      }
    }
  });

export const updateAvailabilitySchema = z.object({
  body: z.object({
    timezone: z
      .string()
      .trim()
      .min(1)
      .max(80)
      .refine((tz) => isValidTimezone(tz), 'Unsupported timezone')
      .optional(),
    sessionDurationMinutes: z
      .coerce.number()
      .int()
      .refine((val) => ALLOWED_SESSION_DURATIONS.includes(val), {
        message: 'Unsupported session duration',
      })
      .optional(),
    breakBetweenCallsMinutes: z.coerce.number().int().min(0).max(120).optional(),
    minNoticeHours: z.coerce.number().int().min(0).max(168).optional(),
    maxAdvanceDays: z.coerce.number().int().min(1).max(180).optional(),
    workingHours: z
      .object({
        sunday: dayScheduleSchema,
        monday: dayScheduleSchema,
        tuesday: dayScheduleSchema,
        wednesday: dayScheduleSchema,
        thursday: dayScheduleSchema,
        friday: dayScheduleSchema,
        saturday: dayScheduleSchema,
      })
      .optional(),
    unavailableDates: z.array(dateStringField).max(180).optional(),
  }),
});

export const addTimeOffSchema = z.object({
  body: z
    .object({
      startDate: dateStringField,
      endDate: dateStringField,
      startTime: z.union([timeStringField, z.literal('')]).optional().default(''),
      endTime: z.union([timeStringField, z.literal('')]).optional().default(''),
      reason: z.string().trim().max(160).optional().default(''),
    })
    .superRefine((data, ctx) => {
      if (data.endDate < data.startDate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['endDate'],
          message: ERROR_MESSAGES.INVALID_DATE_RANGE,
        });
      }
      if ((data.startTime && !data.endTime) || (!data.startTime && data.endTime)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['endTime'],
          message: 'Both startTime and endTime are required for partial-day time off',
        });
      }
      if (data.startTime && data.endTime) {
        if (parseTimeToMinutes(data.endTime) <= parseTimeToMinutes(data.startTime)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['endTime'],
            message: ERROR_MESSAGES.INVALID_TIME_RANGE,
          });
        }
      }
    }),
});

export const removeTimeOffSchema = z.object({
  params: z.object({
    timeOffId: objectIdField,
  }),
});
