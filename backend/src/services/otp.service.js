import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { OTP_CHANNELS, OTP_CONFIG, OTP_PURPOSES } from '../constants/auth.constants.js';
import { ERROR_MESSAGES } from '../constants/messages.js';
import { STATUS_CODES } from '../constants/statusCodes.js';
import { OtpChallenge } from '../models/OtpChallenge.js';
import { ApiError } from '../utils/ApiError.js';
import { generateNumericOtp, hashOtp, hashToken, verifyHashedOtp } from '../utils/generateOtp.js';
import { sendVerificationOtpEmail } from './email.service.js';
import { sendVerificationOtpSms } from './sms.service.js';

async function deliverOtpByChannel({ channel, identifier, otp }) {
  const expiresMinutes = Math.ceil(OTP_CONFIG.EXPIRY_SECONDS / 60);

  if (channel === OTP_CHANNELS.PHONE) {
    await sendVerificationOtpSms({ to: identifier, otp, expiresMinutes });
    return;
  }

  if (channel === OTP_CHANNELS.EMAIL) {
    await sendVerificationOtpEmail({ to: identifier, otp, expiresMinutes });
    return;
  }

  throw new ApiError(STATUS_CODES.BAD_REQUEST, ERROR_MESSAGES.VALIDATION_FAILED);
}

function assertCooldownAndResendLimits(challenge, nowMs) {
  const elapsedMs = nowMs - challenge.lastSentAt.getTime();
  const cooldownMs = OTP_CONFIG.RESEND_COOLDOWN_SECONDS * 1000;

  if (elapsedMs < cooldownMs) {
    const retryAfterSeconds = Math.ceil((cooldownMs - elapsedMs) / 1000);
    throw new ApiError(
      STATUS_CODES.TOO_MANY_REQUESTS,
      `${ERROR_MESSAGES.OTP_RESEND_COOLDOWN} (${retryAfterSeconds}s remaining)`
    );
  }

  if (challenge.resendCount >= OTP_CONFIG.MAX_RESENDS) {
    throw new ApiError(STATUS_CODES.TOO_MANY_REQUESTS, ERROR_MESSAGES.OTP_RESEND_LIMIT_EXCEEDED);
  }
}

export async function issueChallenge({
  creatorId,
  identifier,
  channel,
  purpose = OTP_PURPOSES.LOGIN,
}) {
  const now = new Date();
  const existing = await OtpChallenge.findOne({
    identifier,
    channel,
    purpose,
    verifiedAt: null,
  }).sort({ createdAt: -1 });

  if (existing) {
    assertCooldownAndResendLimits(existing, now.getTime());
  }

  const otp = generateNumericOtp(OTP_CONFIG.LENGTH);
  const hashedOtp = hashOtp(otp, identifier, channel, env.JWT_ACCESS_SECRET);
  const expiresAt = new Date(now.getTime() + OTP_CONFIG.EXPIRY_SECONDS * 1000);

  // Deliver OTP before persisting/updating challenge so failed provider calls never create phantom challenges
  await deliverOtpByChannel({ channel, identifier, otp });

  if (existing) {
    existing.creatorId = creatorId || existing.creatorId;
    existing.hashedOtp = hashedOtp;
    existing.expiresAt = expiresAt;
    existing.attempts = 0;
    existing.resendCount += 1;
    existing.lastSentAt = now;
    await existing.save();
    return existing;
  }

  return OtpChallenge.create({
    creatorId,
    identifier,
    channel,
    purpose,
    hashedOtp,
    expiresAt,
    attempts: 0,
    resendCount: 0,
    lastSentAt: now,
  });
}

export async function resendChallenge({
  identifier,
  channel,
  purpose = OTP_PURPOSES.LOGIN,
}) {
  const now = new Date();
  const challenge = await OtpChallenge.findOne({
    identifier,
    channel,
    purpose,
    verifiedAt: null,
  }).sort({ createdAt: -1 });

  if (!challenge) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, ERROR_MESSAGES.OTP_NOT_FOUND);
  }

  assertCooldownAndResendLimits(challenge, now.getTime());

  const otp = generateNumericOtp(OTP_CONFIG.LENGTH);
  const hashedOtp = hashOtp(otp, identifier, channel, env.JWT_ACCESS_SECRET);
  const expiresAt = new Date(now.getTime() + OTP_CONFIG.EXPIRY_SECONDS * 1000);

  await deliverOtpByChannel({ channel, identifier, otp });

  challenge.hashedOtp = hashedOtp;
  challenge.expiresAt = expiresAt;
  challenge.attempts = 0;
  challenge.resendCount += 1;
  challenge.lastSentAt = now;
  await challenge.save();

  return challenge;
}

export async function verifyChallenge({
  identifier,
  channel,
  otp,
  purpose = OTP_PURPOSES.LOGIN,
}) {
  const challenge = await OtpChallenge.findOne({
    identifier,
    channel,
    purpose,
    verifiedAt: null,
  })
    .sort({ createdAt: -1 })
    .select('+hashedOtp');

  if (!challenge) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, ERROR_MESSAGES.OTP_NOT_FOUND);
  }

  if (challenge.expiresAt <= new Date()) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, ERROR_MESSAGES.EXPIRED_OTP);
  }

  if (challenge.attempts >= OTP_CONFIG.MAX_ATTEMPTS) {
    throw new ApiError(STATUS_CODES.TOO_MANY_REQUESTS, ERROR_MESSAGES.TOO_MANY_OTP_ATTEMPTS);
  }

  const isValid = verifyHashedOtp(
    otp,
    identifier,
    channel,
    env.JWT_ACCESS_SECRET,
    challenge.hashedOtp
  );

  if (!isValid) {
    const updated = await OtpChallenge.findByIdAndUpdate(
      challenge._id,
      { $inc: { attempts: 1 } },
      { new: true }
    );

    if (updated && updated.attempts >= OTP_CONFIG.MAX_ATTEMPTS) {
      throw new ApiError(STATUS_CODES.TOO_MANY_REQUESTS, ERROR_MESSAGES.TOO_MANY_OTP_ATTEMPTS);
    }

    throw new ApiError(STATUS_CODES.BAD_REQUEST, ERROR_MESSAGES.INVALID_OTP);
  }

  const verifiedChallenge = await OtpChallenge.findOneAndUpdate(
    { _id: challenge._id, verifiedAt: null },
    { $set: { verifiedAt: new Date() } },
    { new: true }
  );

  if (!verifiedChallenge) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, ERROR_MESSAGES.OTP_NOT_FOUND);
  }

  return verifiedChallenge;
}

export async function issueResetTokenForChallenge(challengeId) {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const resetTokenExpiresAt = new Date(Date.now() + OTP_CONFIG.RESET_TOKEN_EXPIRY_SECONDS * 1000);

  await OtpChallenge.findByIdAndUpdate(challengeId, {
    $set: {
      resetTokenHash: tokenHash,
      resetTokenExpiresAt,
      resetTokenUsedAt: null,
    },
  });

  return rawToken;
}

export async function consumeResetToken(rawResetToken) {
  if (!rawResetToken) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, ERROR_MESSAGES.INVALID_RESET_TOKEN);
  }

  const tokenHash = hashToken(rawResetToken);
  const challenge = await OtpChallenge.findOne({
    resetTokenHash: tokenHash,
    purpose: OTP_PURPOSES.PASSWORD_RESET,
  }).select('+resetTokenHash');

  if (!challenge) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, ERROR_MESSAGES.INVALID_RESET_TOKEN);
  }

  if (challenge.resetTokenUsedAt) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, ERROR_MESSAGES.RESET_TOKEN_USED);
  }

  if (!challenge.resetTokenExpiresAt || challenge.resetTokenExpiresAt <= new Date()) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, ERROR_MESSAGES.EXPIRED_RESET_TOKEN);
  }

  const consumed = await OtpChallenge.findOneAndUpdate(
    { _id: challenge._id, resetTokenUsedAt: null },
    { $set: { resetTokenUsedAt: new Date() } },
    { new: true }
  );

  if (!consumed) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, ERROR_MESSAGES.RESET_TOKEN_USED);
  }

  return consumed;
}
