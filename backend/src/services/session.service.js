import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { parseDurationToMs } from '../config/cookie.js';
import { env } from '../config/env.js';
import { ERROR_MESSAGES } from '../constants/messages.js';
import { STATUS_CODES } from '../constants/statusCodes.js';
import { Creator } from '../models/Creator.js';
import { Session } from '../models/Session.js';
import { ApiError } from '../utils/ApiError.js';
import { hashToken } from '../utils/generateOtp.js';

export function signAccessToken(creatorId) {
  return jwt.sign({ sub: String(creatorId), type: 'access' }, env.JWT_ACCESS_SECRET, {
    expiresIn: env.ACCESS_TOKEN_EXPIRES_IN,
  });
}

export function signRefreshToken(creatorId) {
  return jwt.sign(
    { sub: String(creatorId), jti: crypto.randomUUID(), type: 'refresh' },
    env.JWT_REFRESH_SECRET,
    { expiresIn: env.REFRESH_TOKEN_EXPIRES_IN }
  );
}

export function verifyAccessToken(token) {
  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET);
    if (!payload || payload.type !== 'access' || !payload.sub) {
      throw new ApiError(STATUS_CODES.UNAUTHORIZED, ERROR_MESSAGES.INVALID_ACCESS_TOKEN);
    }
    return payload;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (error.name === 'TokenExpiredError') {
      throw new ApiError(STATUS_CODES.UNAUTHORIZED, ERROR_MESSAGES.EXPIRED_ACCESS_TOKEN);
    }
    throw new ApiError(STATUS_CODES.UNAUTHORIZED, ERROR_MESSAGES.INVALID_ACCESS_TOKEN);
  }
}

function verifyRefreshTokenJwt(token) {
  try {
    const payload = jwt.verify(token, env.JWT_REFRESH_SECRET);
    if (!payload || payload.type !== 'refresh' || !payload.sub) {
      throw new ApiError(STATUS_CODES.UNAUTHORIZED, ERROR_MESSAGES.INVALID_REFRESH_TOKEN);
    }
    return payload;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (error.name === 'TokenExpiredError') {
      throw new ApiError(STATUS_CODES.UNAUTHORIZED, ERROR_MESSAGES.EXPIRED_SESSION);
    }
    throw new ApiError(STATUS_CODES.UNAUTHORIZED, ERROR_MESSAGES.INVALID_REFRESH_TOKEN);
  }
}

export async function createSession(creatorId, metadata = {}) {
  const accessToken = signAccessToken(creatorId);
  const refreshToken = signRefreshToken(creatorId);
  const hashedRefreshToken = hashToken(refreshToken);
  const refreshDurationMs = parseDurationToMs(env.REFRESH_TOKEN_EXPIRES_IN);
  const expiresAt = new Date(Date.now() + refreshDurationMs);

  const session = await Session.create({
    creatorId,
    hashedRefreshToken,
    expiresAt,
    userAgent: metadata.userAgent || '',
    ipAddress: metadata.ipAddress || '',
  });

  return { session, accessToken, refreshToken };
}

export async function rotateRefreshSession(rawRefreshToken, metadata = {}) {
  if (!rawRefreshToken) {
    throw new ApiError(STATUS_CODES.UNAUTHORIZED, ERROR_MESSAGES.INVALID_REFRESH_TOKEN);
  }

  verifyRefreshTokenJwt(rawRefreshToken);

  const tokenHash = hashToken(rawRefreshToken);
  const existingSession = await Session.findOne({ hashedRefreshToken: tokenHash }).select(
    '+hashedRefreshToken +replacedByTokenHash'
  );

  if (!existingSession) {
    throw new ApiError(STATUS_CODES.UNAUTHORIZED, ERROR_MESSAGES.INVALID_REFRESH_TOKEN);
  }

  if (existingSession.revokedAt) {
    // Reuse of a rotated refresh token indicates potential token theft: revoke all creator sessions
    if (existingSession.replacedByTokenHash) {
      await revokeAllCreatorSessions(existingSession.creatorId);
    }
    throw new ApiError(STATUS_CODES.UNAUTHORIZED, ERROR_MESSAGES.REVOKED_SESSION);
  }

  if (existingSession.expiresAt <= new Date()) {
    throw new ApiError(STATUS_CODES.UNAUTHORIZED, ERROR_MESSAGES.EXPIRED_SESSION);
  }

  const creator = await Creator.findById(existingSession.creatorId);
  if (!creator) {
    throw new ApiError(STATUS_CODES.UNAUTHORIZED, ERROR_MESSAGES.CREATOR_NOT_FOUND);
  }

  const accessToken = signAccessToken(creator._id);
  const newRefreshToken = signRefreshToken(creator._id);
  const newHashedRefreshToken = hashToken(newRefreshToken);
  const expiresAt = new Date(Date.now() + parseDurationToMs(env.REFRESH_TOKEN_EXPIRES_IN));

  const revokedOld = await Session.findOneAndUpdate(
    { _id: existingSession._id, revokedAt: null },
    {
      $set: {
        revokedAt: new Date(),
        replacedByTokenHash: newHashedRefreshToken,
      },
    },
    { new: true }
  );

  if (!revokedOld) {
    throw new ApiError(STATUS_CODES.UNAUTHORIZED, ERROR_MESSAGES.REVOKED_SESSION);
  }

  await Session.create({
    creatorId: creator._id,
    hashedRefreshToken: newHashedRefreshToken,
    expiresAt,
    userAgent: metadata.userAgent || '',
    ipAddress: metadata.ipAddress || '',
  });

  return { creator, accessToken, refreshToken: newRefreshToken };
}

export async function revokeSessionByToken(rawRefreshToken) {
  if (!rawRefreshToken) {
    return null;
  }

  const tokenHash = hashToken(rawRefreshToken);
  return Session.findOneAndUpdate(
    { hashedRefreshToken: tokenHash, revokedAt: null },
    { $set: { revokedAt: new Date() } },
    { new: true }
  );
}

export async function revokeAllCreatorSessions(creatorId) {
  const result = await Session.updateMany(
    { creatorId, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
  return result.modifiedCount;
}
