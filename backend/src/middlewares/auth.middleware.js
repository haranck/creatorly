import { env } from '../config/env.js';
import { COOKIE_NAMES } from '../constants/auth.constants.js';
import { ERROR_MESSAGES } from '../constants/messages.js';
import { STATUS_CODES } from '../constants/statusCodes.js';
import { verifyAccessToken } from '../services/session.service.js';
import { ApiError } from '../utils/ApiError.js';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function requireAuth(req, _res, next) {
  const token = req.cookies?.[COOKIE_NAMES.ACCESS_TOKEN];
  if (!token) {
    return next(new ApiError(STATUS_CODES.UNAUTHORIZED, ERROR_MESSAGES.UNAUTHORIZED));
  }

  try {
    const payload = verifyAccessToken(token);
    req.auth = {
      creatorId: payload.sub,
    };
    return next();
  } catch (error) {
    return next(error);
  }
}

export function verifyCsrfOrigin(req, _res, next) {
  if (!env.CSRF_ORIGIN_CHECK || !STATE_CHANGING_METHODS.has(req.method)) {
    return next();
  }

  const allowedOrigin = new URL(env.CLIENT_URL).origin;
  const requestOrigin = req.get('origin');

  if (requestOrigin) {
    if (requestOrigin !== allowedOrigin) {
      return next(new ApiError(STATUS_CODES.FORBIDDEN, ERROR_MESSAGES.CSRF_ORIGIN_MISMATCH));
    }
    return next();
  }

  const referer = req.get('referer');
  if (referer) {
    try {
      const refererOrigin = new URL(referer).origin;
      if (refererOrigin !== allowedOrigin) {
        return next(new ApiError(STATUS_CODES.FORBIDDEN, ERROR_MESSAGES.CSRF_ORIGIN_MISMATCH));
      }
    } catch {
      return next(new ApiError(STATUS_CODES.FORBIDDEN, ERROR_MESSAGES.CSRF_ORIGIN_MISMATCH));
    }
  }

  return next();
}
