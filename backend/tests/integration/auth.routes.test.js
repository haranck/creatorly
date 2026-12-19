import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { startTestMongo } from '../helpers/mongoTestHarness.js';

const mongo = await startTestMongo();

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = mongo.uri;
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.JWT_ACCESS_SECRET = 'integration_test_access_secret_32chars';
process.env.JWT_REFRESH_SECRET = 'integration_test_refresh_secret_32chars';
process.env.ACCESS_TOKEN_EXPIRES_IN = '15m';
process.env.REFRESH_TOKEN_EXPIRES_IN = '30d';
process.env.EMAIL_AUTH_FLOW = 'pending_verification';
process.env.SMS_PROVIDER = 'dev';

const { connectDatabase, disconnectDatabase } = await import('../../src/config/database.js');
const { COOKIE_NAMES, OTP_CONFIG } = await import('../../src/constants/auth.constants.js');
const {
  resetRateLimitersForTesting,
  shutdownRateLimiters,
} = await import('../../src/middlewares/rateLimit.middleware.js');
const { Creator } = await import('../../src/models/Creator.js');
const { OtpChallenge } = await import('../../src/models/OtpChallenge.js');
const { Session } = await import('../../src/models/Session.js');
const {
  clearDevSmsOutbox,
  getDevSmsOutbox,
  setSmsAdapterForTesting,
} = await import('../../src/services/sms.service.js');
const { app } = await import('../../src/app.js');

function extractCookieValue(setCookieHeaders = [], name) {
  const header = setCookieHeaders.find((item) => item.startsWith(`${name}=`));
  if (!header) return null;
  return header.split(';')[0].slice(name.length + 1);
}

describe('Integration tests: Creator Authentication API (Phone OTP + Deferred Email)', () => {
  before(async () => {
    await connectDatabase(mongo.uri);
    await Promise.all([
      Creator.syncIndexes(),
      OtpChallenge.syncIndexes(),
      Session.syncIndexes(),
    ]);
  });

  beforeEach(async () => {
    await Promise.all([
      Creator.deleteMany({}),
      OtpChallenge.deleteMany({}),
      Session.deleteMany({}),
    ]);
    clearDevSmsOutbox();
    setSmsAdapterForTesting(null);
    resetRateLimitersForTesting();
  });

  after(async () => {
    shutdownRateLimiters();
    await disconnectDatabase();
    await mongo.stop();
  });

  it('GET /api/health returns 200 when database is connected', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.database, 'connected');
  });

  it('allows the deployed Vercel origin for credentialed CORS and state-changing requests', async () => {
    const origin = 'https://creatorly-7ec3b38cc-harankrishna03-gmailcoms-projects.vercel.app';
    const preflight = await request(app)
      .options('/api/v1/auth/identify')
      .set('Origin', origin)
      .set('Access-Control-Request-Method', 'POST');

    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers['access-control-allow-origin'], origin);
    assert.equal(preflight.headers['access-control-allow-credentials'], 'true');

    const response = await request(app)
      .post('/api/v1/auth/identify')
      .set('Origin', origin)
      .send({});
    assert.notEqual(response.status, 403);
  });

  it('POST /api/v1/auth/email/continue distinguishes new vs existing creator without inventing unconfirmed auth', async () => {
    const first = await request(app)
      .post('/api/v1/auth/email/continue')
      .send({ email: '  CreatorOne@Example.COM  ' });

    assert.equal(first.status, 201);
    assert.equal(first.body.success, true);
    assert.equal(first.body.data.isNewCreator, true);
    assert.equal(first.body.data.accountFlow, 'NEW_ACCOUNT');
    assert.equal(first.body.data.nextStep, 'EMAIL_VERIFICATION_REQUIRED');
    assert.equal(first.body.data.verificationConfigured, false);

    const second = await request(app)
      .post('/api/v1/auth/email/continue')
      .send({ email: 'creatorone@example.com' });

    assert.equal(second.status, 200);
    assert.equal(second.body.data.isNewCreator, false);
    assert.equal(second.body.data.accountFlow, 'EXISTING_ACCOUNT');

    const count = await Creator.countDocuments({ email: 'creatorone@example.com' });
    assert.equal(count, 1);
  });

  it('POST /api/v1/auth/email/continue handles concurrent requests without duplicate accounts', async () => {
    const responses = await Promise.all([
      request(app).post('/api/v1/auth/email/continue').send({ email: 'race@example.com' }),
      request(app).post('/api/v1/auth/email/continue').send({ email: 'RACE@example.com' }),
      request(app).post('/api/v1/auth/email/continue').send({ email: 'race@example.com' }),
    ]);

    for (const res of responses) {
      assert.ok([200, 201].includes(res.status));
    }

    const count = await Creator.countDocuments({ email: 'race@example.com' });
    assert.equal(count, 1);
  });

  it('validates email and phone payloads properly', async () => {
    const badEmail = await request(app)
      .post('/api/v1/auth/email/continue')
      .send({ email: 'not-an-email' });
    assert.equal(badEmail.status, 400);
    assert.equal(badEmail.body.success, false);

    const missingPhone = await request(app).post('/api/v1/auth/phone/continue').send({});
    assert.equal(missingPhone.status, 400);

    const badPhone = await request(app)
      .post('/api/v1/auth/phone/continue')
      .send({ phone: '12345' });
    assert.equal(badPhone.status, 400);
  });

  it('completes phone continue -> OTP verify -> /me -> refresh rotation -> logout', async () => {
    const agent = request.agent(app);

    const phoneRes = await agent
      .post('/api/v1/auth/phone/continue')
      .send({ phone: '+91 98765 43210' });

    assert.equal(phoneRes.status, 201);
    assert.equal(phoneRes.body.data.isNewCreator, true);
    assert.equal(phoneRes.body.data.accountFlow, 'NEW_ACCOUNT');
    assert.equal(phoneRes.body.data.nextStep, 'OTP_VERIFICATION');

    const outbox = getDevSmsOutbox();
    assert.equal(outbox.length, 1);
    assert.equal(outbox[0].to, '+919876543210');

    // Stored OTP in DB must be hashed, never plaintext
    const storedChallenge = await OtpChallenge.findOne({ identifier: '+919876543210' }).select(
      '+hashedOtp'
    );
    assert.ok(storedChallenge);
    assert.notEqual(storedChallenge.hashedOtp, outbox[0].otp);

    const verifyRes = await agent.post('/api/v1/auth/otp/verify').send({
      channel: 'PHONE',
      identifier: '+919876543210',
      otp: outbox[0].otp,
    });

    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.body.success, true);
    assert.equal(verifyRes.body.data.creator.phone, '+919876543210');
    assert.equal(verifyRes.body.data.creator.phoneVerified, true);
    assert.equal(verifyRes.body.data.creator.accountStatus, 'ACTIVE');
    assert.equal(verifyRes.body.data.nextStep, 'PROFILE_COMPLETION');
    assert.equal(verifyRes.body.data.accessToken, undefined);
    assert.equal(verifyRes.body.data.refreshToken, undefined);

    const setCookies = verifyRes.headers['set-cookie'] || [];
    const initialRefresh = extractCookieValue(setCookies, COOKIE_NAMES.REFRESH_TOKEN);
    assert.ok(initialRefresh);
    assert.ok(setCookies.some((c) => c.includes('HttpOnly')));

    const meRes = await agent.get('/api/v1/auth/me');
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.data.creator.phone, '+919876543210');

    // Refresh rotates tokens and revokes old session
    const refreshRes = await agent.post('/api/v1/auth/refresh');
    assert.equal(refreshRes.status, 200);
    const rotatedRefresh = extractCookieValue(
      refreshRes.headers['set-cookie'] || [],
      COOKIE_NAMES.REFRESH_TOKEN
    );
    assert.ok(rotatedRefresh);
    assert.notEqual(rotatedRefresh, initialRefresh);

    // Replaying old rotated refresh token triggers reuse detection and revokes all sessions
    const replayRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', `${COOKIE_NAMES.REFRESH_TOKEN}=${initialRefresh}`);
    assert.equal(replayRes.status, 401);

    const activeSessionsAfterReplay = await Session.countDocuments({ revokedAt: null });
    assert.equal(activeSessionsAfterReplay, 0);

    // Re-authenticate to test normal logout
    await OtpChallenge.updateMany({}, { $set: { lastSentAt: new Date(Date.now() - 120000) } });
    await agent.post('/api/v1/auth/phone/continue').send({ phone: '+919876543210' });
    const latestOtp = getDevSmsOutbox().at(-1).otp;
    await agent.post('/api/v1/auth/otp/verify').send({
      channel: 'PHONE',
      identifier: '+919876543210',
      otp: latestOtp,
    });

    const logoutRes = await agent.post('/api/v1/auth/logout');
    assert.equal(logoutRes.status, 200);
    assert.equal(await Session.countDocuments({ revokedAt: null }), 0);

    const postLogoutRefresh = await agent.post('/api/v1/auth/refresh');
    assert.equal(postLogoutRefresh.status, 401);
  });

  it('enforces OTP attempt limits, expiry, and resend cooldown', async () => {
    await request(app).post('/api/v1/auth/phone/continue').send({ phone: '+14155552671' });

    // Cooldown prevents immediate resend
    const earlyResend = await request(app).post('/api/v1/auth/otp/resend').send({
      channel: 'PHONE',
      identifier: '+14155552671',
    });
    assert.equal(earlyResend.status, 429);

    // Wrong OTP up to MAX_ATTEMPTS
    for (let i = 0; i < OTP_CONFIG.MAX_ATTEMPTS - 1; i += 1) {
      const badVerify = await request(app).post('/api/v1/auth/otp/verify').send({
        channel: 'PHONE',
        identifier: '+14155552671',
        otp: '000000',
      });
      assert.equal(badVerify.status, 400);
    }

    const lockedVerify = await request(app).post('/api/v1/auth/otp/verify').send({
      channel: 'PHONE',
      identifier: '+14155552671',
      otp: '000000',
    });
    assert.equal(lockedVerify.status, 429);

    // Move lastSentAt past cooldown and resend -> succeeds and unlocks attempts
    await OtpChallenge.updateMany({}, { $set: { lastSentAt: new Date(Date.now() - 120000) } });
    const resendOk = await request(app).post('/api/v1/auth/otp/resend').send({
      channel: 'PHONE',
      identifier: '+14155552671',
    });
    assert.equal(resendOk.status, 200);

    // Expire the challenge and verify error
    await OtpChallenge.updateMany({}, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    const expiredOtp = getDevSmsOutbox().at(-1).otp;
    const expiredVerify = await request(app).post('/api/v1/auth/otp/verify').send({
      channel: 'PHONE',
      identifier: '+14155552671',
      otp: expiredOtp,
    });
    assert.equal(expiredVerify.status, 400);
    assert.match(expiredVerify.body.message, /expired/i);
  });

  it('returns 502 and does not persist challenge when SMS provider fails', async () => {
    setSmsAdapterForTesting({
      sendSms: async () => {
        throw new Error('Upstream SMS outage');
      },
    });

    const res = await request(app)
      .post('/api/v1/auth/phone/continue')
      .send({ phone: '+14155552672' });

    assert.equal(res.status, 502);
    assert.equal(res.body.success, false);
    assert.equal(await OtpChallenge.countDocuments({ identifier: '+14155552672' }), 0);
  });

  it('logout-all revokes multiple active sessions across devices', async () => {
    const agentA = request.agent(app);
    const agentB = request.agent(app);

    await agentA.post('/api/v1/auth/phone/continue').send({ phone: '+14155552673' });
    const otpA = getDevSmsOutbox().at(-1).otp;
    await agentA.post('/api/v1/auth/otp/verify').send({
      channel: 'PHONE',
      identifier: '+14155552673',
      otp: otpA,
    });

    await OtpChallenge.updateMany({}, { $set: { lastSentAt: new Date(Date.now() - 120000) } });
    await agentB.post('/api/v1/auth/phone/continue').send({ phone: '+14155552673' });
    const otpB = getDevSmsOutbox().at(-1).otp;
    await agentB.post('/api/v1/auth/otp/verify').send({
      channel: 'PHONE',
      identifier: '+14155552673',
      otp: otpB,
    });

    assert.equal(await Session.countDocuments({ revokedAt: null }), 2);

    const logoutAllRes = await agentA.post('/api/v1/auth/logout-all');
    assert.equal(logoutAllRes.status, 200);
    assert.equal(logoutAllRes.body.data.revokedSessions, 2);
    assert.equal(await Session.countDocuments({ revokedAt: null }), 0);

    const refreshB = await agentB.post('/api/v1/auth/refresh');
    assert.equal(refreshB.status, 401);
  });

  it('rejects unauthenticated, expired JWT, CSRF origin mismatch, and unknown routes', async () => {
    const unauth = await request(app).get('/api/v1/auth/me');
    assert.equal(unauth.status, 401);

    const expiredAccess = jwt.sign(
      { sub: '507f1f77bcf86cd799439011', type: 'access' },
      process.env.JWT_ACCESS_SECRET,
      { expiresIn: -10 }
    );
    const expiredRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', `${COOKIE_NAMES.ACCESS_TOKEN}=${expiredAccess}`);
    assert.equal(expiredRes.status, 401);
    assert.match(expiredRes.body.message, /expired/i);

    const csrfRes = await request(app)
      .post('/api/v1/auth/email/continue')
      .set('Origin', 'https://evil.example.com')
      .send({ email: 'creator@example.com' });
    assert.equal(csrfRes.status, 403);

    const notFound = await request(app).get('/api/v1/auth/nonexistent');
    assert.equal(notFound.status, 404);

    const malformedJson = await request(app)
      .post('/api/v1/auth/email/continue')
      .set('Content-Type', 'application/json')
      .send('{"email":');
    assert.equal(malformedJson.status, 400);
    assert.equal(malformedJson.body.success, false);
  });

  it('enforces OTP endpoint rate limiting after exceeding threshold', async () => {
    for (let i = 0; i < 10; i += 1) {
      const res = await request(app).post('/api/v1/auth/phone/continue').send({ phone: 'bad' });
      assert.equal(res.status, 400);
    }

    const rateLimited = await request(app)
      .post('/api/v1/auth/phone/continue')
      .send({ phone: 'bad' });
    assert.equal(rateLimited.status, 429);
    assert.equal(rateLimited.body.success, false);
  });
});
