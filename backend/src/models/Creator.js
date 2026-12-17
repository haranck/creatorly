import mongoose from 'mongoose';
import { ACCOUNT_STATUS } from '../constants/auth.constants.js';
import {
  FONT_FAMILIES,
  FONT_FAMILY_LIST,
  THEME_COLORS,
  THEME_COLOR_LIST,
} from '../constants/creator.constants.js';
import { normalizeEmail, normalizePhone } from '../utils/identifier.js';

const creatorSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: undefined,
    },
    phone: {
      type: String,
      trim: true,
      default: undefined,
    },
    emailVerified: {
      type: Boolean,
      default: false,
    },
    phoneVerified: {
      type: Boolean,
      default: false,
    },
    accountStatus: {
      type: String,
      enum: Object.values(ACCOUNT_STATUS),
      default: ACCOUNT_STATUS.PENDING,
    },
    passwordHash: {
      type: String,
      select: false,
      default: undefined,
    },
    profileCompleted: {
      type: Boolean,
      default: false,
    },
    firstName: {
      type: String,
      trim: true,
      maxlength: 50,
      default: '',
    },
    lastName: {
      type: String,
      trim: true,
      maxlength: 50,
      default: '',
    },
    username: {
      type: String,
      trim: true,
      lowercase: true,
      default: undefined,
    },
    profilePicture: {
      type: String,
      trim: true,
      default: '',
    },
    themeColor: {
      type: String,
      enum: THEME_COLOR_LIST,
      default: THEME_COLORS.PURPLE,
    },
    fontFamily: {
      type: String,
      enum: FONT_FAMILY_LIST,
      default: FONT_FAMILIES.GEIST,
    },
    isWebsiteSetupCompleted: {
      type: Boolean,
      default: false,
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

creatorSchema.index({ email: 1 }, { unique: true, sparse: true });
creatorSchema.index({ phone: 1 }, { unique: true, sparse: true });
creatorSchema.index({ username: 1 }, { unique: true, sparse: true });

creatorSchema.pre('validate', function normalizeFields(next) {
  if (this.email === null || this.email === '') {
    this.email = undefined;
  } else if (typeof this.email === 'string') {
    this.email = normalizeEmail(this.email);
  }

  if (this.phone === null || this.phone === '') {
    this.phone = undefined;
  } else if (typeof this.phone === 'string') {
    const normalized = normalizePhone(this.phone);
    if (normalized) {
      this.phone = normalized;
    }
  }

  if (this.username === null || this.username === '') {
    this.username = undefined;
  } else if (typeof this.username === 'string') {
    this.username = this.username.trim().toLowerCase();
  }

  if (!this.email && !this.phone) {
    this.invalidate('email', 'Either email or phone is required');
  }

  next();
});

export const Creator = mongoose.model('Creator', creatorSchema);
