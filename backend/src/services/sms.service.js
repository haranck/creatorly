import { env } from '../config/env.js';
import { ERROR_MESSAGES } from '../constants/messages.js';
import { STATUS_CODES } from '../constants/statusCodes.js';
import { ApiError } from '../utils/ApiError.js';
import { maskIdentifier } from '../utils/identifier.js';

let customSmsAdapter = null;
const devSmsOutbox = [];

export function setSmsAdapterForTesting(adapter) {
  customSmsAdapter = adapter;
}

export function getDevSmsOutbox() {
  return [...devSmsOutbox];
}

export function clearDevSmsOutbox() {
  devSmsOutbox.length = 0;
}

function buildOtpSmsMessage({ otp, expiresMinutes }) {
  return `Your PurpleMerit verification code is ${otp}. Valid for ${expiresMinutes} minutes.`;
}

async function dispatchExternalSms({ to, message }) {
  if (!env.SMS_API_KEY) {
    throw new ApiError(STATUS_CODES.SERVICE_UNAVAILABLE, ERROR_MESSAGES.SMS_DELIVERY_FAILED);
  }

  if (env.SMS_PROVIDER === 'custom') {
    if (!env.SMS_WEBHOOK_URL) {
      throw new ApiError(STATUS_CODES.SERVICE_UNAVAILABLE, ERROR_MESSAGES.SMS_DELIVERY_FAILED);
    }

    const response = await fetch(env.SMS_WEBHOOK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.SMS_API_KEY}`,
      },
      body: JSON.stringify({
        to,
        from: env.SMS_SENDER_ID,
        message,
      }),
    });

    if (!response.ok) {
      throw new ApiError(STATUS_CODES.BAD_GATEWAY, ERROR_MESSAGES.SMS_DELIVERY_FAILED);
    }
    return { delivered: true, provider: 'custom' };
  }

  // Provider integration hook for twilio / msg91 requires provider-specific endpoint & account config
  throw new ApiError(
    STATUS_CODES.SERVICE_UNAVAILABLE,
    `${ERROR_MESSAGES.SMS_DELIVERY_FAILED}: provider "${env.SMS_PROVIDER}" is not fully configured`
  );
}

export async function sendVerificationOtpSms({ to, otp, expiresMinutes }) {
  const message = buildOtpSmsMessage({ otp, expiresMinutes });

  if (customSmsAdapter) {
    try {
      await customSmsAdapter.sendSms({ to, message, otp });
      return { delivered: true, provider: 'custom-test' };
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError(STATUS_CODES.BAD_GATEWAY, ERROR_MESSAGES.SMS_DELIVERY_FAILED);
    }
  }

  if (env.SMS_PROVIDER === 'dev') {
    if (env.NODE_ENV === 'production') {
      throw new ApiError(STATUS_CODES.SERVICE_UNAVAILABLE, ERROR_MESSAGES.SMS_DELIVERY_FAILED);
    }

    // Safe non-production development adapter (never exposes OTPs in production logs)
    devSmsOutbox.push({
      to,
      message,
      otp,
      sentAt: new Date().toISOString(),
    });
    if (env.NODE_ENV === 'development') {
      console.info(
        `[DEV SMS ADAPTER] OTP for ${maskIdentifier(to, 'PHONE')}: ${otp}`
      );
    }
    return { delivered: true, provider: 'dev-adapter' };
  }

  try {
    return await dispatchExternalSms({ to, message });
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(STATUS_CODES.BAD_GATEWAY, ERROR_MESSAGES.SMS_DELIVERY_FAILED);
  }
}
