import mongoose from 'mongoose';
import {
  ALLOWED_SESSION_DURATIONS,
  DEFAULT_AVAILABILITY_CONFIG,
  DEFAULT_WORKING_HOURS,
} from '../constants/booking.constants.js';

const timeRangeSchema = new mongoose.Schema(
  {
    startTime: { type: String, required: true, trim: true },
    endTime: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const dayScheduleSchema = new mongoose.Schema(
  {
    enabled: { type: Boolean, default: false },
    startTime: { type: String, default: '09:00' },
    endTime: { type: String, default: '17:00' },
    ranges: {
      type: [timeRangeSchema],
      default: () => [{ startTime: '09:00', endTime: '17:00' }],
    },
  },
  { _id: false }
);

const timeOffEntrySchema = new mongoose.Schema(
  {
    startDate: { type: String, required: true, trim: true },
    endDate: { type: String, required: true, trim: true },
    startTime: { type: String, trim: true, default: '' },
    endTime: { type: String, trim: true, default: '' },
    reason: { type: String, trim: true, maxlength: 160, default: '' },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        return ret;
      },
    },
  }
);

const availabilitySchema = new mongoose.Schema(
  {
    creatorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Creator',
      required: true,
      unique: true,
    },
    timezone: {
      type: String,
      trim: true,
      default: DEFAULT_AVAILABILITY_CONFIG.timezone,
    },
    sessionDurationMinutes: {
      type: Number,
      enum: ALLOWED_SESSION_DURATIONS,
      default: DEFAULT_AVAILABILITY_CONFIG.sessionDurationMinutes,
    },
    breakBetweenCallsMinutes: {
      type: Number,
      min: 0,
      max: 120,
      default: DEFAULT_AVAILABILITY_CONFIG.breakBetweenCallsMinutes,
    },
    minNoticeHours: {
      type: Number,
      min: 0,
      max: 168,
      default: DEFAULT_AVAILABILITY_CONFIG.minNoticeHours,
    },
    maxAdvanceDays: {
      type: Number,
      min: 1,
      max: 180,
      default: DEFAULT_AVAILABILITY_CONFIG.maxAdvanceDays,
    },
    workingHours: {
      sunday: { type: dayScheduleSchema, default: () => ({ ...DEFAULT_WORKING_HOURS.sunday }) },
      monday: { type: dayScheduleSchema, default: () => ({ ...DEFAULT_WORKING_HOURS.monday }) },
      tuesday: { type: dayScheduleSchema, default: () => ({ ...DEFAULT_WORKING_HOURS.tuesday }) },
      wednesday: {
        type: dayScheduleSchema,
        default: () => ({ ...DEFAULT_WORKING_HOURS.wednesday }),
      },
      thursday: { type: dayScheduleSchema, default: () => ({ ...DEFAULT_WORKING_HOURS.thursday }) },
      friday: { type: dayScheduleSchema, default: () => ({ ...DEFAULT_WORKING_HOURS.friday }) },
      saturday: { type: dayScheduleSchema, default: () => ({ ...DEFAULT_WORKING_HOURS.saturday }) },
    },
    unavailableDates: {
      type: [String],
      default: [],
    },
    timeOff: {
      type: [timeOffEntrySchema],
      default: [],
    },
  },
  {
    timestamps: true,
    versionKey: false,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        return ret;
      },
    },
  }
);

export const Availability = mongoose.model('Availability', availabilitySchema);
