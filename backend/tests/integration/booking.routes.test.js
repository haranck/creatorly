import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import request from 'supertest';
import { startTestMongo } from '../helpers/mongoTestHarness.js';

const mongo = await startTestMongo();

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = mongo.uri;
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.JWT_ACCESS_SECRET = 'booking_test_access_secret_32chars';
process.env.JWT_REFRESH_SECRET = 'booking_test_refresh_secret_32chars';
process.env.EMAIL_AUTH_FLOW = 'pending_verification';
process.env.SMS_PROVIDER = 'dev';

const { connectDatabase, disconnectDatabase } = await import('../../src/config/database.js');
const {
  resetRateLimitersForTesting,
  shutdownRateLimiters,
} = await import('../../src/middlewares/rateLimit.middleware.js');
const { Availability } = await import('../../src/models/Availability.js');
const { Booking } = await import('../../src/models/Booking.js');
const { Creator } = await import('../../src/models/Creator.js');
const { OtpChallenge } = await import('../../src/models/OtpChallenge.js');
const { Service } = await import('../../src/models/Service.js');
const { Session } = await import('../../src/models/Session.js');
const { clearDevSmsOutbox, getDevSmsOutbox } = await import('../../src/services/sms.service.js');
const { addDaysToDateString, getTodayDateString, getWeekdayKey } = await import(
  '../../src/utils/bookingSlots.js'
);
const { app } = await import('../../src/app.js');

const VALID_PNG_BUFFER = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex'
);

async function setupCreator(phone, username, firstName = 'Maya', lastName = 'Patel') {
  const agent = request.agent(app);
  await agent.post('/api/v1/auth/phone/continue').send({ phone });
  const otp = getDevSmsOutbox().at(-1).otp;
  await agent.post('/api/v1/auth/otp/verify').send({
    channel: 'PHONE',
    identifier: phone,
    otp,
  });

  await agent
    .put('/api/v1/creator/profile')
    .field('firstName', firstName)
    .field('lastName', lastName)
    .field('username', username)
    .attach('profilePicture', VALID_PNG_BUFFER, {
      filename: 'avatar.png',
      contentType: 'image/png',
    });

  return agent;
}

function getNextWeekdayDate(targetDay = 'monday', minOffsetDays = 3) {
  const today = getTodayDateString();
  for (let offset = minOffsetDays; offset <= minOffsetDays + 14; offset += 1) {
    const candidate = addDaysToDateString(today, offset);
    if (getWeekdayKey(candidate) === targetDay) {
      return candidate;
    }
  }
  return addDaysToDateString(today, minOffsetDays + 2);
}

describe('Integration tests: Visitor Booking, Creator Booking Management, and Availability', () => {
  before(async () => {
    await connectDatabase(mongo.uri);
    await Promise.all([
      Creator.syncIndexes(),
      OtpChallenge.syncIndexes(),
      Session.syncIndexes(),
      Availability.syncIndexes(),
      Service.syncIndexes(),
      Booking.syncIndexes(),
    ]);
  });

  beforeEach(async () => {
    await Promise.all([
      Creator.deleteMany({}),
      OtpChallenge.deleteMany({}),
      Session.deleteMany({}),
      Availability.deleteMany({}),
      Service.deleteMany({}),
      Booking.deleteMany({}),
    ]);
    clearDevSmsOutbox();
    resetRateLimitersForTesting();
  });

  after(async () => {
    shutdownRateLimiters();
    await disconnectDatabase();
    await mongo.stop();
  });

  it('requires creator authentication for booking and availability management endpoints', async () => {
    const bookingsRes = await request(app).get('/api/v1/creator/bookings');
    assert.equal(bookingsRes.status, 401);

    const availRes = await request(app).get('/api/v1/creator/availability');
    assert.equal(availRes.status, 401);
  });

  it('completes public visitor booking flow and creator accept/decline/complete + isolation', async () => {
    const creatorAgent = await setupCreator('+14155552001', 'studio_kiran', 'Kiran', 'Shah');
    const otherAgent = await setupCreator('+14155552002', 'studio_other', 'Riya', 'Verma');

    // Public booking info requires NO customer login and exposes no private fields
    const infoRes = await request(app).get('/api/v1/public/creators/studio_kiran/booking-info');
    assert.equal(infoRes.status, 200);
    assert.equal(infoRes.body.data.creator.username, 'studio_kiran');
    assert.equal(infoRes.body.data.creator.phone, undefined);
    assert.equal(infoRes.body.data.creator.email, undefined);
    assert.ok(infoRes.body.data.services.length >= 1);

    const serviceId = infoRes.body.data.services[0].id;
    const mondayDate = getNextWeekdayDate('monday');
    const sundayDate = getNextWeekdayDate('sunday');

    // Available dates and slots
    const datesRes = await request(app).get(
      `/api/v1/public/creators/studio_kiran/availability?serviceId=${serviceId}&days=14`
    );
    assert.equal(datesRes.status, 200);
    assert.ok(datesRes.body.data.availableDates.some((d) => d.date === mondayDate));
    assert.equal(
      datesRes.body.data.availableDates.some((d) => d.date === sundayDate),
      false
    );

    const slotsRes = await request(app).get(
      `/api/v1/public/creators/studio_kiran/slots?date=${mondayDate}&serviceId=${serviceId}`
    );
    assert.equal(slotsRes.status, 200);
    assert.ok(slotsRes.body.data.slots.length > 0);
    const chosenSlot = slotsRes.body.data.slots[0];
    const secondSlot = slotsRes.body.data.slots.at(-1);

    // Visitor submits booking without logging in -> PENDING
    const createRes = await request(app)
      .post('/api/v1/public/creators/studio_kiran/bookings')
      .send({
        serviceId,
        bookingDate: mondayDate,
        startTime: chosenSlot.startTime,
        customerName: 'Aarav Mehta',
        customerEmail: 'Aarav@Example.com',
        customerNotes: 'Looking forward to discussing branding',
      });
    assert.equal(createRes.status, 201);
    assert.equal(createRes.body.data.booking.status, 'PENDING');
    assert.equal(createRes.body.data.booking.customerEmail, 'aarav@example.com');
    const bookingId = createRes.body.data.booking.id;

    // Double booking same slot is prevented (409)
    const doubleBookRes = await request(app)
      .post('/api/v1/public/creators/studio_kiran/bookings')
      .send({
        serviceId,
        bookingDate: mondayDate,
        startTime: chosenSlot.startTime,
        customerName: 'Duplicate Visitor',
        customerEmail: 'dup@example.com',
      });
    assert.equal(doubleBookRes.status, 409);

    // Booking on disabled weekday (Sunday) is prevented
    const sundayAttempt = await request(app)
      .post('/api/v1/public/creators/studio_kiran/bookings')
      .send({
        serviceId,
        bookingDate: sundayDate,
        startTime: '10:00',
        customerName: 'Sunday Visitor',
        customerEmail: 'sun@example.com',
      });
    assert.equal(sundayAttempt.status, 409);

    // Create a second booking to test decline freeing up the slot
    const secondBookingRes = await request(app)
      .post('/api/v1/public/creators/studio_kiran/bookings')
      .send({
        serviceId,
        bookingDate: mondayDate,
        startTime: secondSlot.startTime,
        customerName: 'Neha Kapoor',
        customerEmail: 'neha@example.com',
      });
    assert.equal(secondBookingRes.status, 201);
    const secondBookingId = secondBookingRes.body.data.booking.id;

    // Other creator cannot view or update studio_kiran's booking
    const otherGet = await otherAgent.get(`/api/v1/creator/bookings/${bookingId}`);
    assert.equal(otherGet.status, 404);
    const otherAccept = await otherAgent.post(`/api/v1/creator/bookings/${bookingId}/accept`);
    assert.equal(otherAccept.status, 404);

    // Owner creator lists bookings and sees summary
    const listRes = await creatorAgent.get('/api/v1/creator/bookings?timeframe=upcoming');
    assert.equal(listRes.status, 200);
    assert.equal(listRes.body.data.summary.all, 2);
    assert.equal(listRes.body.data.summary.pending, 2);
    assert.equal(listRes.body.data.summary.upcoming, 2);

    // View details
    const detailRes = await creatorAgent.get(`/api/v1/creator/bookings/${bookingId}`);
    assert.equal(detailRes.status, 200);
    assert.equal(detailRes.body.data.booking.customerName, 'Aarav Mehta');

    // Accept first booking -> CONFIRMED -> COMPLETE
    const acceptRes = await creatorAgent.post(`/api/v1/creator/bookings/${bookingId}/accept`);
    assert.equal(acceptRes.status, 200);
    assert.equal(acceptRes.body.data.booking.status, 'CONFIRMED');

    const completeRes = await creatorAgent.post(`/api/v1/creator/bookings/${bookingId}/complete`);
    assert.equal(completeRes.status, 200);
    assert.equal(completeRes.body.data.booking.status, 'COMPLETED');

    // Decline second booking -> DECLINED -> slot becomes bookable again
    const declineRes = await creatorAgent
      .post(`/api/v1/creator/bookings/${secondBookingId}/decline`)
      .send({ declineReason: 'Schedule conflict' });
    assert.equal(declineRes.status, 200);
    assert.equal(declineRes.body.data.booking.status, 'DECLINED');

    // Cannot accept an already-declined booking
    const reAcceptRes = await creatorAgent.post(
      `/api/v1/creator/bookings/${secondBookingId}/accept`
    );
    assert.equal(reAcceptRes.status, 400);

    // Freed slot is available again in public slots
    const slotsAfterDecline = await request(app).get(
      `/api/v1/public/creators/studio_kiran/slots?date=${mondayDate}&serviceId=${serviceId}`
    );
    assert.ok(
      slotsAfterDecline.body.data.slots.some((s) => s.startTime === secondSlot.startTime)
    );
  });

  it('updates availability, unavailable dates, and time off, and reflects on public slots', async () => {
    const creatorAgent = await setupCreator('+14155552003', 'avail_creator', 'Dev', 'Nair');

    const initialAvail = await creatorAgent.get('/api/v1/creator/availability');
    assert.equal(initialAvail.status, 200);
    const serviceId = initialAvail.body.data.services[0].id;

    const mondayDate = getNextWeekdayDate('monday');
    const tuesdayDate = addDaysToDateString(mondayDate, 1);

    // Restrict Tuesday to 10:00-11:00 and test multiple ranges + break rule on Wednesday
    const nextHours = {
      ...initialAvail.body.data.availability.workingHours,
      tuesday: {
        enabled: true,
        ranges: [{ startTime: '10:00', endTime: '11:00' }],
      },
      wednesday: {
        enabled: true,
        ranges: [
          { startTime: '09:00', endTime: '10:00' },
          { startTime: '14:00', endTime: '15:00' },
        ],
      },
    };

    const updateRes = await creatorAgent.put('/api/v1/creator/availability').send({
      sessionDurationMinutes: 30,
      breakBetweenCallsMinutes: 15,
      minNoticeHours: 24,
      maxAdvanceDays: 30,
      workingHours: nextHours,
      unavailableDates: [mondayDate],
    });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.body.data.availability.breakBetweenCallsMinutes, 15);
    assert.equal(updateRes.body.data.availability.minNoticeHours, 24);
    assert.equal(updateRes.body.data.availability.maxAdvanceDays, 30);

    // Overlapping ranges on the same day are rejected
    const badRangesRes = await creatorAgent.put('/api/v1/creator/availability').send({
      workingHours: {
        ...nextHours,
        thursday: {
          enabled: true,
          ranges: [
            { startTime: '10:00', endTime: '12:00' },
            { startTime: '11:30', endTime: '13:00' },
          ],
        },
      },
    });
    assert.equal(badRangesRes.status, 400);

    // Monday has zero slots due to unavailableDates
    const mondaySlots = await request(app).get(
      `/api/v1/public/creators/avail_creator/slots?date=${mondayDate}&serviceId=${serviceId}`
    );
    assert.equal(mondaySlots.body.data.slots.length, 0);

    // Tuesday has 2 slots: 10:00 and 10:30
    const tuesdaySlots = await request(app).get(
      `/api/v1/public/creators/avail_creator/slots?date=${tuesdayDate}&serviceId=${serviceId}`
    );
    assert.equal(tuesdaySlots.body.data.slots.length, 2);

    // Booking 10:00 on Tuesday blocks 10:30 because breakBetweenCallsMinutes=15
    await request(app)
      .post('/api/v1/public/creators/avail_creator/bookings')
      .send({
        serviceId,
        bookingDate: tuesdayDate,
        startTime: '10:00',
        customerName: 'Break Tester',
        customerEmail: 'break@example.com',
      });
    const tuesdayAfterBreak = await request(app).get(
      `/api/v1/public/creators/avail_creator/slots?date=${tuesdayDate}&serviceId=${serviceId}`
    );
    assert.equal(tuesdayAfterBreak.body.data.slots.length, 0);

    // Wednesday supports multiple disjoint ranges (09:00, 09:30, 14:00, 14:30)
    const wednesdayDate = addDaysToDateString(mondayDate, 2);
    const wednesdaySlots = await request(app).get(
      `/api/v1/public/creators/avail_creator/slots?date=${wednesdayDate}&serviceId=${serviceId}`
    );
    assert.deepEqual(
      wednesdaySlots.body.data.slots.map((s) => s.startTime),
      ['09:00', '09:30', '14:00', '14:30']
    );

    // Add partial time off on Wednesday 09:00-09:30
    const timeOffRes = await creatorAgent.post('/api/v1/creator/availability/time-off').send({
      startDate: wednesdayDate,
      endDate: wednesdayDate,
      startTime: '09:00',
      endTime: '09:30',
      reason: 'Doctor appointment',
    });
    assert.equal(timeOffRes.status, 201);
    const timeOffId = timeOffRes.body.data.availability.timeOff[0].id;

    const wednesdayWithTimeOff = await request(app).get(
      `/api/v1/public/creators/avail_creator/slots?date=${wednesdayDate}&serviceId=${serviceId}`
    );
    assert.equal(wednesdayWithTimeOff.body.data.slots.length, 3);

    // Remove time off -> all 4 slots return
    const removeRes = await creatorAgent.delete(
      `/api/v1/creator/availability/time-off/${timeOffId}`
    );
    assert.equal(removeRes.status, 200);

    const wednesdayRestored = await request(app).get(
      `/api/v1/public/creators/avail_creator/slots?date=${wednesdayDate}&serviceId=${serviceId}`
    );
    assert.equal(wednesdayRestored.body.data.slots.length, 4);
  });
});
