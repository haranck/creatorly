import rateLimit, { MemoryStore } from 'express-rate-limit';
import { RATE_LIMIT_CONFIG } from '../constants/auth.constants.js';
import { ERROR_MESSAGES } from '../constants/messages.js';
import { STATUS_CODES } from '../constants/statusCodes.js';

const stores = [];

function createRateLimiter({ windowMs, max }) {
  const store = new MemoryStore();
  stores.push(store);

  return rateLimit({
    windowMs,
    max,
    store,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(STATUS_CODES.TOO_MANY_REQUESTS).json({
        success: false,
        message: ERROR_MESSAGES.RATE_LIMIT_EXCEEDED,
        data: {},
      });
    },
  });
}

export function resetRateLimitersForTesting() {
  for (const store of stores) {
    store.resetAll();
  }
}

export function shutdownRateLimiters() {
  for (const store of stores) {
    store.shutdown();
  }
}

export const authRateLimiter = createRateLimiter({
  windowMs: RATE_LIMIT_CONFIG.AUTH_WINDOW_MS,
  max: RATE_LIMIT_CONFIG.AUTH_MAX_REQUESTS,
});

export const otpRateLimiter = createRateLimiter({
  windowMs: RATE_LIMIT_CONFIG.OTP_WINDOW_MS,
  max: RATE_LIMIT_CONFIG.OTP_MAX_REQUESTS,
});
