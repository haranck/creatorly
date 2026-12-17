import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/purplemerit_unit';
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.JWT_ACCESS_SECRET = 'unit_test_access_secret_at_least_16';
process.env.JWT_REFRESH_SECRET = 'unit_test_refresh_secret_at_least_16';

const { parseDurationToMs } = await import('../../src/config/cookie.js');
const { validateEnv } = await import('../../src/config/env.js');
const { generateNumericOtp, hashOtp, hashToken, verifyHashedOtp } = await import(
  '../../src/utils/generateOtp.js'
);
const { maskIdentifier, normalizeEmail, normalizePhone } = await import(
  '../../src/utils/identifier.js'
);

describe('Unit tests: environment, identifiers, and OTP utilities', () => {
  it('normalizes valid emails and international phone numbers', () => {
    assert.equal(normalizeEmail('  Creator.Name@Example.COM  '), 'creator.name@example.com');
    assert.equal(normalizePhone('+91 98765 43210'), '+919876543210');
    assert.equal(normalizePhone('+1 (415) 555-2671'), '+14155552671');
    assert.equal(normalizePhone('9876543210'), null);
    assert.equal(normalizePhone('invalid-phone'), null);
  });

  it('masks identifiers cleanly without exposing full values', () => {
    assert.equal(maskIdentifier('creator@purplemerit.com', 'EMAIL'), 'cr*****@purplemerit.com');
    assert.equal(maskIdentifier('+919876543210', 'PHONE'), '+91****10');
  });

  it('generates 6-digit OTPs and verifies HMAC hashes securely', () => {
    const otp = generateNumericOtp(6);
    assert.match(otp, /^\d{6}$/);

    const secret = 'test_hmac_secret_123456';
    const hashed = hashOtp(otp, '+919876543210', 'PHONE', secret);
    assert.notEqual(hashed, otp);
    assert.equal(verifyHashedOtp(otp, '+919876543210', 'PHONE', secret, hashed), true);
    assert.equal(verifyHashedOtp('000000', '+919876543210', 'PHONE', secret, hashed), false);
    assert.equal(verifyHashedOtp(otp, '+919876543210', 'EMAIL', secret, hashed), false);
    assert.notEqual(hashToken('sample-refresh-token'), 'sample-refresh-token');
  });

  it('parses duration strings accurately', () => {
    assert.equal(parseDurationToMs('15m'), 15 * 60 * 1000);
    assert.equal(parseDurationToMs('30d'), 30 * 24 * 60 * 60 * 1000);
    assert.throws(() => parseDurationToMs('invalid'));
  });

  it('validates environment variables and enforces production hardening', () => {
    assert.throws(() =>
      validateEnv({
        NODE_ENV: 'production',
        MONGODB_URI: 'mongodb+srv://cluster/db',
        CLIENT_URL: 'https://purplemerit.com',
        JWT_ACCESS_SECRET: 'short',
        JWT_REFRESH_SECRET: 'short2',
        SMS_PROVIDER: 'custom',
      })
    );

    assert.throws(() =>
      validateEnv({
        NODE_ENV: 'production',
        MONGODB_URI: 'mongodb+srv://cluster/db',
        CLIENT_URL: 'https://purplemerit.com',
        JWT_ACCESS_SECRET: 'a'.repeat(32),
        JWT_REFRESH_SECRET: 'b'.repeat(32),
        SMS_PROVIDER: 'dev',
      })
    );

    assert.throws(() =>
      validateEnv({
        NODE_ENV: 'development',
        MONGODB_URI: 'mongodb://127.0.0.1:27017/pm',
        CLIENT_URL: 'http://localhost:5173',
        JWT_ACCESS_SECRET: 'same_secret_value_123456',
        JWT_REFRESH_SECRET: 'same_secret_value_123456',
      })
    );

    const valid = validateEnv({
      NODE_ENV: 'production',
      MONGODB_URI: 'mongodb+srv://cluster/db',
      CLIENT_URL: 'https://purplemerit.com',
      JWT_ACCESS_SECRET: 'a'.repeat(32),
      JWT_REFRESH_SECRET: 'b'.repeat(32),
      SMS_PROVIDER: 'twilio',
      SMS_API_KEY: 'key',
    });
    assert.equal(valid.PORT, 5000);
    assert.equal(valid.EMAIL_AUTH_FLOW, 'pending_verification');
  });
});
