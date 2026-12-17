import mongoose from 'mongoose';

const sessionSchema = new mongoose.Schema(
  {
    creatorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Creator',
      required: true,
      index: true,
    },
    hashedRefreshToken: {
      type: String,
      required: true,
      unique: true,
      select: false,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
    replacedByTokenHash: {
      type: String,
      default: null,
      select: false,
    },
    userAgent: {
      type: String,
      default: '',
    },
    ipAddress: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

sessionSchema.index({ creatorId: 1, revokedAt: 1 });
// Clean up expired sessions 24 hours after expiry so expired tokens return accurate feedback first
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 86400 });

export const Session = mongoose.model('Session', sessionSchema);
