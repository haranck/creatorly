import mongoose from 'mongoose';
import { ACTIVE_BOOKING_STATUSES, BOOKING_STATUS, BOOKING_STATUS_LIST } from '../constants/booking.constants.js';

const bookingSchema = new mongoose.Schema(
  {
    creatorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Creator',
      required: true,
      index: true,
    },
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: true,
    },
    serviceName: {
      type: String,
      required: true,
      trim: true,
    },
    durationMinutes: {
      type: Number,
      required: true,
      min: 15,
      max: 180,
    },
    price: {
      type: Number,
      min: 0,
      default: 0,
    },
    currency: {
      type: String,
      trim: true,
      uppercase: true,
      default: 'INR',
    },
    customerName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    customerEmail: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    customerNotes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    bookingDate: {
      type: String,
      required: true,
      trim: true,
    },
    startTime: {
      type: String,
      required: true,
      trim: true,
    },
    endTime: {
      type: String,
      required: true,
      trim: true,
    },
    startMinutes: {
      type: Number,
      required: true,
      min: 0,
      max: 1439,
    },
    endMinutes: {
      type: Number,
      required: true,
      min: 1,
      max: 1440,
    },
    startAtUtc: {
      type: Date,
      default: null,
    },
    endAtUtc: {
      type: Date,
      default: null,
    },
    timezone: {
      type: String,
      trim: true,
      default: 'Asia/Kolkata',
    },
    status: {
      type: String,
      enum: BOOKING_STATUS_LIST,
      default: BOOKING_STATUS.PENDING,
    },
    decidedAt: {
      type: Date,
      default: null,
    },
    declineReason: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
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

bookingSchema.index({ creatorId: 1, bookingDate: 1, status: 1 });
bookingSchema.index({ creatorId: 1, status: 1, bookingDate: 1 });
// Prevent concurrent double-booking of the exact same start slot for active bookings
bookingSchema.index(
  { creatorId: 1, bookingDate: 1, startTime: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ACTIVE_BOOKING_STATUSES },
    },
  }
);

export const Booking = mongoose.model('Booking', bookingSchema);
