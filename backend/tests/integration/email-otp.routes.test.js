import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import request from 'supertest';
import { startTestMongo } from '../helpers/mongoTestHarness.js';

const mongo = await startTestMongo();

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = mongo.uri;
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.JWT_ACCESS_SECRET = 'email_otp_test_access_secret_32chars';
process.env.JWT_REFRESH_SECRET = 'email_otp_test_refresh_secret_32chars';
process.env.EMAIL_AUTH_FLOW = 'otp';
process.env.SMS_PROVIDER = 'dev';
process.env.SMTP_HOST = '';
process.env.SMTP_USER = '';
process.env.SMTP_PASS = '';

const { connectDatabase, disconnectDatabase } = await import('../../src/config/database.js');
const {
  resetRateLimitersForTesting,
  shutdownRateLimiters,
} = await import('../../src/middlewares/rateLimit.middleware.js');
const { Creator } = await import('../../src/models/Creator.js');
const { OtpChallenge } = await import('../../src/models/OtpChallenge.js');
const { Session } = await import('../../src/models/Session.js');
const {
  clearDevEmailOutbox,
  getDevEmailOutbox,
  setEmailTransportForTesting,
} = await import('../../src/services/email.service.js');
const { app } = await import('../../src/app.js');

describe('Integration tests: Email OTP flow when EMAIL_AUTH_FLOW=otp', () => {
  before(async () => {
    await connectDatabase(mongo.uri);
  });

  beforeEach(async () => {
    await Promise.all([
      Creator.deleteMany({}),
      OtpChallenge.deleteMany({}),
      Session.deleteMany({}),
    ]);
    clearDevEmailOutbox();
    setEmailTransportForTesting(null);
    resetRateLimitersForTesting();
  });

  after(async () => {
    shutdownRateLimiters();
    await disconnectDatabase();
    await mongo.stop();
  });

  it('sends email OTP, verifies it, and authenticates creator', async () => {
    const agent = request.agent(app);

    const continueRes = await agent
      .post('/api/v1/auth/email/continue')
      .send({ email: 'EmailOtp@Example.com' });

    assert.equal(continueRes.status, 201);
    assert.equal(continueRes.body.data.nextStep, 'OTP_VERIFICATION');
    assert.equal(continueRes.body.data.channel, 'EMAIL');

    const outbox = getDevEmailOutbox();
    assert.equal(outbox.length, 1);
    assert.equal(outbox[0].to, 'emailotp@example.com');

    const verifyRes = await agent.post('/api/v1/auth/otp/verify').send({
      channel: 'EMAIL',
      identifier: 'emailotp@example.com',
      otp: outbox[0].otp,
    });

    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.body.data.creator.emailVerified, true);
    assert.equal(verifyRes.body.data.creator.accountStatus, 'ACTIVE');
  });

  it('returns 502 when SMTP email delivery fails', async () => {
    setEmailTransportForTesting({
      sendMail: async () => {
        throw new Error('SMTP down');
      },
    });

    const res = await request(app)
      .post('/api/v1/auth/email/continue')
      .send({ email: 'fail@example.com' });

    assert.equal(res.status, 502);
    assert.equal(res.body.success, false);
    assert.equal(await OtpChallenge.countDocuments({ identifier: 'fail@example.com' }), 0);
  });
});
