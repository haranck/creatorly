import crypto from 'node:crypto';
import { OTP_CONFIG } from '../constants/auth.constants.js';

export function generateNumericOtp(length = OTP_CONFIG.LENGTH) {
  const max = 10 ** length;
  const randomValue = crypto.randomInt(0, max);
  return String(randomValue).padStart(length, '0');
}

export function hashOtp(otp, identifier, channel, secret) {
  return crypto
    .createHmac('sha256', secret)
    .update(`${channel}:${identifier}:${otp}`)
    .digest('hex');
}

export function verifyHashedOtp(otp, identifier, channel, secret, expectedHash) {
  const candidateHash = hashOtp(otp, identifier, channel, secret);
  const candidateBuffer = Buffer.from(candidateHash, 'hex');
  const expectedBuffer = Buffer.from(expectedHash, 'hex');

  if (candidateBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(candidateBuffer, expectedBuffer);
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}
