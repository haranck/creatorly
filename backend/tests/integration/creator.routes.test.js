import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { after, before, beforeEach, describe, it } from 'node:test';
import request from 'supertest';
import { startTestMongo } from '../helpers/mongoTestHarness.js';

const mongo = await startTestMongo();

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = mongo.uri;
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.JWT_ACCESS_SECRET = 'creator_test_access_secret_32chars';
process.env.JWT_REFRESH_SECRET = 'creator_test_refresh_secret_32chars';
process.env.EMAIL_AUTH_FLOW = 'pending_verification';
process.env.SMS_PROVIDER = 'dev';

const { connectDatabase, disconnectDatabase } = await import('../../src/config/database.js');
const {
  resetRateLimitersForTesting,
  shutdownRateLimiters,
} = await import('../../src/middlewares/rateLimit.middleware.js');
const { Creator } = await import('../../src/models/Creator.js');
const { OtpChallenge } = await import('../../src/models/OtpChallenge.js');
const { Session } = await import('../../src/models/Session.js');
const { getUploadRootDir } = await import('../../src/services/creator.service.js');
const { clearDevSmsOutbox, getDevSmsOutbox } = await import('../../src/services/sms.service.js');
const { app } = await import('../../src/app.js');

// Minimal valid 1x1 PNG buffer (with PNG magic bytes)
const VALID_PNG_BUFFER = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex'
);

async function authenticateCreator(agent, phone) {
  await agent.post('/api/v1/auth/phone/continue').send({ phone });
  const otp = getDevSmsOutbox().at(-1).otp;
  await agent.post('/api/v1/auth/otp/verify').send({
    channel: 'PHONE',
    identifier: phone,
    otp,
  });
}

describe('Integration tests: Creator profile, upload, website customization, and public route', () => {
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
    resetRateLimitersForTesting();
  });

  after(async () => {
    shutdownRateLimiters();
    await disconnectDatabase();
    await mongo.stop();
    await fs.rm(path.join(getUploadRootDir(), 'profiles'), { recursive: true, force: true });
  });

  it('requires authentication for creator profile and website endpoints', async () => {
    const profileRes = await request(app).put('/api/v1/creator/profile').send({
      firstName: 'Ada',
      lastName: 'Lovelace',
      username: 'adalovelace',
    });
    assert.equal(profileRes.status, 401);

    const websiteRes = await request(app).get('/api/v1/creator/website');
    assert.equal(websiteRes.status, 401);
  });

  it('validates image magic bytes and rejects non-image uploads', async () => {
    const agent = request.agent(app);
    await authenticateCreator(agent, '+14155551001');

    const badMime = await agent
      .post('/api/v1/creator/profile/picture')
      .attach('profilePicture', Buffer.from('console.log(1)'), {
        filename: 'evil.js',
        contentType: 'application/javascript',
      });
    assert.equal(badMime.status, 400);

    const spoofedPng = await agent
      .post('/api/v1/creator/profile/picture')
      .attach('profilePicture', Buffer.from('not-actually-a-png-file-header'), {
        filename: 'fake.png',
        contentType: 'image/png',
      });
    assert.equal(spoofedPng.status, 400);
  });

  it('completes profile with username check, image upload, website customization, and public view', async () => {
    const agent = request.agent(app);
    await authenticateCreator(agent, '+14155551002');

    const availBefore = await agent.get('/api/v1/creator/username/availability?username=Alex_Studio');
    assert.equal(availBefore.status, 200);
    assert.equal(availBefore.body.data.username, 'alex_studio');
    assert.equal(availBefore.body.data.available, true);

    // Reject completing profile without a profile picture
    const missingPic = await agent.put('/api/v1/creator/profile').send({
      firstName: 'Alex',
      lastName: 'Rivera',
      username: 'alex_studio',
    });
    assert.equal(missingPic.status, 400);

    // Upload profile picture first, then complete profile
    const uploadRes = await agent
      .post('/api/v1/creator/profile/picture')
      .attach('profilePicture', VALID_PNG_BUFFER, {
        filename: 'avatar.png',
        contentType: 'image/png',
      });
    assert.equal(uploadRes.status, 200);
    const uploadedPath = uploadRes.body.data.profilePicture;
    assert.match(uploadedPath, /^\/uploads\/profiles\/.+\.png$/);

    // Static file should be readable
    const staticRes = await request(app).get(uploadedPath);
    assert.equal(staticRes.status, 200);

    const profileRes = await agent.put('/api/v1/creator/profile').send({
      firstName: 'Alex',
      lastName: 'Rivera',
      username: 'alex_studio',
    });
    assert.equal(profileRes.status, 200);
    assert.equal(profileRes.body.data.creator.firstName, 'Alex');
    assert.equal(profileRes.body.data.creator.lastName, 'Rivera');
    assert.equal(profileRes.body.data.creator.username, 'alex_studio');
    assert.equal(profileRes.body.data.creator.profileCompleted, true);
    assert.equal(profileRes.body.data.nextStep, 'WEBSITE_SETUP');

    // Re-checking own username still says available, another creator sees unavailable
    const ownAvail = await agent.get('/api/v1/creator/username/availability?username=alex_studio');
    assert.equal(ownAvail.body.data.available, true);

    const otherAgent = request.agent(app);
    await authenticateCreator(otherAgent, '+14155551003');
    const takenAvail = await otherAgent.get('/api/v1/creator/username/availability?username=alex_studio');
    assert.equal(takenAvail.body.data.available, false);

    const duplicateAttempt = await otherAgent
      .put('/api/v1/creator/profile')
      .field('firstName', 'Jordan')
      .field('lastName', 'Lee')
      .field('username', 'alex_studio')
      .attach('profilePicture', VALID_PNG_BUFFER, {
        filename: 'jordan.png',
        contentType: 'image/png',
      });
    assert.equal(duplicateAttempt.status, 409);

    // Save customization (themeColor + fontFamily) without completing website setup (skip path)
    const patchRes = await agent.patch('/api/v1/creator/website').send({
      themeColor: 'orange',
      fontFamily: 'Urbanist',
    });
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.body.data.websiteSettings.themeColor, 'orange');
    assert.equal(patchRes.body.data.websiteSettings.fontFamily, 'Urbanist');
    assert.equal(patchRes.body.data.websiteSettings.isWebsiteSetupCompleted, false);

    // Complete website setup
    const completeRes = await agent.post('/api/v1/creator/website/complete').send({
      themeColor: 'charcoal',
      fontFamily: 'DM Sans',
    });
    assert.equal(completeRes.status, 200);
    assert.equal(completeRes.body.data.creator.themeColor, 'charcoal');
    assert.equal(completeRes.body.data.creator.fontFamily, 'DM Sans');
    assert.equal(completeRes.body.data.creator.isWebsiteSetupCompleted, true);
    assert.equal(completeRes.body.data.nextStep, 'DASHBOARD');

    // Public creator website is accessible without authentication and excludes private fields
    const publicRes = await request(app).get('/api/v1/public/creators/alex_studio');
    assert.equal(publicRes.status, 200);
    assert.equal(publicRes.body.data.website.firstName, 'Alex');
    assert.equal(publicRes.body.data.website.lastName, 'Rivera');
    assert.equal(publicRes.body.data.website.username, 'alex_studio');
    assert.equal(publicRes.body.data.website.themeColor, 'charcoal');
    assert.equal(publicRes.body.data.website.fontFamily, 'DM Sans');
    assert.equal(publicRes.body.data.website.phone, undefined);
    assert.equal(publicRes.body.data.website.email, undefined);

    const notFoundPublic = await request(app).get('/api/v1/public/creators/nonexistent_creator');
    assert.equal(notFoundPublic.status, 404);

    // Public creators directory lists completed creators without private contact fields
    const dirRes = await request(app).get('/api/v1/public/creators?search=alex');
    assert.equal(dirRes.status, 200);
    assert.equal(dirRes.body.data.creators.length, 1);
    assert.equal(dirRes.body.data.creators[0].username, 'alex_studio');
    assert.equal(dirRes.body.data.creators[0].phone, undefined);
    assert.equal(dirRes.body.data.creators[0].email, undefined);
  });

  it('prevents completing website setup before profile completion', async () => {
    const agent = request.agent(app);
    await authenticateCreator(agent, '+14155551004');

    const res = await agent.post('/api/v1/creator/website/complete').send({
      themeColor: 'purple',
      fontFamily: 'Geist',
    });
    assert.equal(res.status, 400);
  });
});
