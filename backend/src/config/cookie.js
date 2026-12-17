import { COOKIE_NAMES } from '../constants/auth.constants.js';
import { env } from './env.js';

const UNIT_TO_MS = Object.freeze({
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
});

export function parseDurationToMs(duration) {
  const match = /^(\d+)([smhd])$/.exec(String(duration).trim());
  if (!match) {
    throw new Error(`Unsupported duration format: ${duration}`);
  }
  const value = Number(match[1]);
  const unit = match[2];
  return value * UNIT_TO_MS[unit];
}

export function buildCookieOptions(maxAgeMs) {
  const isProduction = env.NODE_ENV === 'production';
  const sameSite = isProduction && env.COOKIE_SAME_SITE === 'none' ? 'none' : env.COOKIE_SAME_SITE;

  const options = {
    httpOnly: true,
    secure: isProduction || sameSite === 'none',
    sameSite,
    path: '/',
  };

  if (typeof maxAgeMs === 'number') {
    options.maxAge = maxAgeMs;
  }

  if (env.COOKIE_DOMAIN) {
    options.domain = env.COOKIE_DOMAIN;
  }

  return options;
}

export function setAuthCookies(res, { accessToken, refreshToken }) {
  const accessMaxAge = parseDurationToMs(env.ACCESS_TOKEN_EXPIRES_IN);
  const refreshMaxAge = parseDurationToMs(env.REFRESH_TOKEN_EXPIRES_IN);

  res.cookie(COOKIE_NAMES.ACCESS_TOKEN, accessToken, buildCookieOptions(accessMaxAge));
  res.cookie(COOKIE_NAMES.REFRESH_TOKEN, refreshToken, buildCookieOptions(refreshMaxAge));
}

export function clearAuthCookies(res) {
  const clearOptions = buildCookieOptions();
  delete clearOptions.maxAge;

  res.clearCookie(COOKIE_NAMES.ACCESS_TOKEN, clearOptions);
  res.clearCookie(COOKIE_NAMES.REFRESH_TOKEN, clearOptions);
}
