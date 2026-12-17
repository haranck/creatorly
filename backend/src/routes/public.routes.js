import { Router } from 'express';
import * as bookingController from '../controllers/booking.controller.js';
import * as creatorController from '../controllers/creator.controller.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  createPublicBookingSchema,
  publicAvailabilityQuerySchema,
  publicBookingInfoSchema,
  publicSlotsQuerySchema,
} from '../validators/booking.validator.js';
import { publicUsernameParamSchema } from '../validators/creator.validator.js';

const publicRouter = Router();

publicRouter.get('/creators', creatorController.listPublicCreators);

publicRouter.get(
  '/creators/:username',
  validate(publicUsernameParamSchema),
  creatorController.getPublicWebsite
);

publicRouter.get(
  '/creators/:username/booking-info',
  validate(publicBookingInfoSchema),
  bookingController.getPublicBookingInfo
);

publicRouter.get(
  '/creators/:username/availability',
  validate(publicAvailabilityQuerySchema),
  bookingController.getPublicAvailableDates
);

publicRouter.get(
  '/creators/:username/slots',
  validate(publicSlotsQuerySchema),
  bookingController.getPublicAvailableSlots
);

publicRouter.post(
  '/creators/:username/bookings',
  validate(createPublicBookingSchema),
  bookingController.createPublicBooking
);

export { publicRouter };
