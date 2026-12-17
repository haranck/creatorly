import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import request from 'supertest';
import { startTestMongo } from '../helpers/mongoTestHarness.js';

const mongo = await startTestMongo();

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = mongo.uri;
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.JWT_ACCESS_SECRET = 'password_test_access_secret_32chars';
process.env.JWT_REFRESH_SECRET = 'password_test_refresh_secret_32chars';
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
const { clearDevEmailOutbox, getDevEmailOutbox } = await import(
  '../../src/services/email.service.js'
);
const { clearDevSmsOutbox, getDevSmsOutbox } = await import('../../src/services/sms.service.js');
const { app } = await import('../../src/app.js');

describe('Integration tests: Password Signup, Login, and Forgot Password flows', () => {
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
    clearDevEmailOutbox();
    clearDevSmsOutbox();
    resetRateLimitersForTesting();
  });

  after(async () => {
    shutdownRateLimiters();
    await disconnectDatabase();
    await mongo.stop();
  });

  it('validates weak password, mismatch, and registers + logs in with email and password', async () => {
    const identifyNew = await request(app).post('/api/v1/auth/identify').send({
      channel: 'EMAIL',
      identifier: 'CreatorPass@Example.com',
    });
    assert.equal(identifyNew.status, 200);
    assert.equal(identifyNew.body.data.isNewCreator, true);
    assert.equal(identifyNew.body.data.hasPassword, false);

    const weakRes = await request(app).post('/api/v1/auth/password/register').send({
      channel: 'EMAIL',
      identifier: 'creatorpass@example.com',
      password: 'weak',
      confirmPassword: 'weak',
    });
    assert.equal(weakRes.status, 400);

    const mismatchRes = await request(app).post('/api/v1/auth/password/register').send({
      channel: 'EMAIL',
      identifier: 'creatorpass@example.com',
      password: 'Password123',
      confirmPassword: 'Password456',
    });
    assert.equal(mismatchRes.status, 400);

    const regRes = await request(app).post('/api/v1/auth/password/register').send({
      channel: 'EMAIL',
      identifier: 'creatorpass@example.com',
      password: 'Password123',
      confirmPassword: 'Password123',
    });
    assert.equal(regRes.status, 201);
    assert.equal(regRes.body.data.nextStep, 'OTP_VERIFICATION');

    // Duplicate registration with existing password is rejected
    const dupReg = await request(app).post('/api/v1/auth/password/register').send({
      channel: 'EMAIL',
      identifier: 'creatorpass@example.com',
      password: 'Password123',
      confirmPassword: 'Password123',
    });
    assert.equal(dupReg.status, 409);

    // Verify OTP to complete account activation
    const otp = getDevEmailOutbox().at(-1).otp;
    const verifyRes = await request(app).post('/api/v1/auth/otp/verify').send({
      channel: 'EMAIL',
      identifier: 'creatorpass@example.com',
      otp,
    });
    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.body.data.creator.emailVerified, true);

    // Identify now shows existing account with password
    const identifyExisting = await request(app).post('/api/v1/auth/identify').send({
      channel: 'EMAIL',
      identifier: 'creatorpass@example.com',
    });
    assert.equal(identifyExisting.body.data.isNewCreator, false);
    assert.equal(identifyExisting.body.data.hasPassword, true);

    // Wrong password returns 401
    const badLogin = await request(app).post('/api/v1/auth/password/login').send({
      channel: 'EMAIL',
      identifier: 'creatorpass@example.com',
      password: 'WrongPassword1',
    });
    assert.equal(badLogin.status, 401);

    // Valid password login sets HttpOnly cookies
    const agent = request.agent(app);
    const loginRes = await agent.post('/api/v1/auth/password/login').send({
      channel: 'EMAIL',
      identifier: 'creatorpass@example.com',
      password: 'Password123',
    });
    assert.equal(loginRes.status, 200);
    assert.equal(loginRes.body.data.creator.email, 'creatorpass@example.com');

    const meRes = await agent.get('/api/v1/auth/me');
    assert.equal(meRes.status, 200);
  });

  it('completes forgot-password via phone SMS, revokes sessions, and blocks token reuse', async () => {
    // Register with phone + password
    await request(app).post('/api/v1/auth/password/register').send({
      channel: 'PHONE',
      identifier: '+14155553001',
      password: 'InitialPass1',
      confirmPassword: 'InitialPass1',
    });
    const signupOtp = getDevSmsOutbox().at(-1).otp;
    const agent = request.agent(app);
    await agent.post('/api/v1/auth/otp/verify').send({
      channel: 'PHONE',
      identifier: '+14155553001',
      otp: signupOtp,
    });
    assert.equal(await Session.countDocuments({ revokedAt: null }), 1);

    // Unregistered forgot password returns 404
    const missingRes = await request(app).post('/api/v1/auth/forgot-password').send({
      channel: 'PHONE',
      identifier: '+14155553999',
    });
    assert.equal(missingRes.status, 404);

    // Trigger forgot-password OTP
    const forgotRes = await request(app).post('/api/v1/auth/forgot-password').send({
      channel: 'PHONE',
      identifier: '+14155553001',
    });
    assert.equal(forgotRes.status, 200);

    // Immediate resend hits cooldown
    const cooldownRes = await request(app).post('/api/v1/auth/forgot-password/resend').send({
      channel: 'PHONE',
      identifier: '+14155553001',
    });
    assert.equal(cooldownRes.status, 429);

    // Wrong code fails
    const badCode = await request(app).post('/api/v1/auth/forgot-password/verify').send({
      channel: 'PHONE',
      identifier: '+14155553001',
      otp: '000000',
    });
    assert.equal(badCode.status, 400);

    // Correct reset OTP issues single-use resetToken
    const resetOtp = getDevSmsOutbox().at(-1).otp;
    const verifyReset = await request(app).post('/api/v1/auth/forgot-password/verify').send({
      channel: 'PHONE',
      identifier: '+14155553001',
      otp: resetOtp,
    });
    assert.equal(verifyReset.status, 200);
    const { resetToken } = verifyReset.body.data;
    assert.ok(resetToken);

    // Mismatch new password rejected
    const mismatchReset = await request(app).post('/api/v1/auth/reset-password').send({
      resetToken,
      password: 'NewPassword1',
      confirmPassword: 'OtherPassword1',
    });
    assert.equal(mismatchReset.status, 400);

    // Valid reset updates password and revokes active sessions
    const resetOk = await request(app).post('/api/v1/auth/reset-password').send({
      resetToken,
      password: 'NewPassword1',
      confirmPassword: 'NewPassword1',
    });
    assert.equal(resetOk.status, 200);
    assert.equal(await Session.countDocuments({ revokedAt: null }), 0);

    // Reusing reset token is rejected
    const reuseRes = await request(app).post('/api/v1/auth/reset-password').send({
      resetToken,
      password: 'AnotherPass1',
      confirmPassword: 'AnotherPass1',
    });
    assert.equal(reuseRes.status, 400);

    // Old password fails, new password succeeds
    const oldLogin = await request(app).post('/api/v1/auth/password/login').send({
      channel: 'PHONE',
      identifier: '+14155553001',
      password: 'InitialPass1',
    });
    assert.equal(oldLogin.status, 401);

    const newLogin = await request(app).post('/api/v1/auth/password/login').send({
      channel: 'PHONE',
      identifier: '+14155553001',
      password: 'NewPassword1',
    });
    assert.equal(newLogin.status, 200);
  });
});
