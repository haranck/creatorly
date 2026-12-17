import mongoose from 'mongoose';
import { OTP_CHANNELS } from '../constants/auth.constants.js';

const otpChallengeSchema = new mongoose.Schema(
  {
    creatorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Creator',
      required: false,
      index: true,
    },
    identifier: {
      type: String,
      required: true,
      trim: true,
    },
    channel: {
      type: String,
      enum: Object.values(OTP_CHANNELS),
      required: true,
    },
    hashedOtp: {
      type: String,
      required: true,
      select: false,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    attempts: {
      type: Number,
      default: 0,
      min: 0,
    },
    resendCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastSentAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

otpChallengeSchema.index({ identifier: 1, channel: 1, verifiedAt: 1 });
// Purge stale OTP documents 1 hour after logical expiry so expired-OTP checks still return accurate feedback
otpChallengeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 3600 });

export const OtpChallenge = mongoose.model('OtpChallenge', otpChallengeSchema);
