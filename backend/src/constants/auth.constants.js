export const ACCOUNT_STATUS = Object.freeze({
  PENDING: 'PENDING',
  ACTIVE: 'ACTIVE',
});

export const ACCOUNT_FLOW = Object.freeze({
  NEW_ACCOUNT: 'NEW_ACCOUNT',
  EXISTING_ACCOUNT: 'EXISTING_ACCOUNT',
});

export const OTP_CHANNELS = Object.freeze({
  EMAIL: 'EMAIL',
  PHONE: 'PHONE',
});

export const OTP_PURPOSES = Object.freeze({
  LOGIN: 'LOGIN',
  PASSWORD_RESET: 'PASSWORD_RESET',
});

export const EMAIL_AUTH_FLOWS = Object.freeze({
  PENDING_VERIFICATION: 'pending_verification',
  OTP: 'otp',
});

export const AUTH_NEXT_STEPS = Object.freeze({
  OTP_VERIFICATION: 'OTP_VERIFICATION',
  EMAIL_VERIFICATION_REQUIRED: 'EMAIL_VERIFICATION_REQUIRED',
  PROFILE_COMPLETION: 'PROFILE_COMPLETION',
  WEBSITE_SETUP: 'WEBSITE_SETUP',
  DASHBOARD: 'DASHBOARD',
});

export const COOKIE_NAMES = Object.freeze({
  ACCESS_TOKEN: 'pm_access_token',
  REFRESH_TOKEN: 'pm_refresh_token',
});

export const OTP_CONFIG = Object.freeze({
  LENGTH: 6,
  EXPIRY_SECONDS: 5 * 60,
  RESET_TOKEN_EXPIRY_SECONDS: 10 * 60,
  MAX_ATTEMPTS: 5,
  RESEND_COOLDOWN_SECONDS: 60,
  MAX_RESENDS: 5,
});

export const RATE_LIMIT_CONFIG = Object.freeze({
  AUTH_WINDOW_MS: 15 * 60 * 1000,
  AUTH_MAX_REQUESTS: 30,
  OTP_WINDOW_MS: 15 * 60 * 1000,
  OTP_MAX_REQUESTS: 10,
});
