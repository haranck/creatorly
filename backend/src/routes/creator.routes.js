import { Router } from 'express';
import * as bookingController from '../controllers/booking.controller.js';
import * as creatorController from '../controllers/creator.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import {
  optionalProfileImageUpload,
  uploadProfileImage,
} from '../middlewares/upload.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  addTimeOffSchema,
  bookingIdParamSchema,
  declineBookingSchema,
  listCreatorBookingsSchema,
  removeTimeOffSchema,
  updateAvailabilitySchema,
} from '../validators/booking.validator.js';
import {
  completeWebsiteSetupSchema,
  updateProfileSchema,
  updateWebsiteSettingsSchema,
  usernameAvailabilitySchema,
} from '../validators/creator.validator.js';

const creatorRouter = Router();

creatorRouter.use(requireAuth);

creatorRouter.get(
  '/username/availability',
  validate(usernameAvailabilitySchema),
  creatorController.checkUsernameAvailability
);

creatorRouter.post(
  '/profile/picture',
  uploadProfileImage,
  creatorController.uploadProfilePicture
);

creatorRouter.put(
  '/profile',
  optionalProfileImageUpload,
  validate(updateProfileSchema),
  creatorController.updateProfile
);

creatorRouter.get('/website', creatorController.getWebsiteSettings);

creatorRouter.patch(
  '/website',
  validate(updateWebsiteSettingsSchema),
  creatorController.updateWebsiteSettings
);

creatorRouter.post(
  '/website/complete',
  validate(completeWebsiteSetupSchema),
  creatorController.completeWebsiteSetup
);

// Creator booking management
creatorRouter.get(
  '/bookings',
  validate(listCreatorBookingsSchema),
  bookingController.getCreatorBookings
);

creatorRouter.get(
  '/bookings/:bookingId',
  validate(bookingIdParamSchema),
  bookingController.getCreatorBookingDetails
);

creatorRouter.post(
  '/bookings/:bookingId/accept',
  validate(bookingIdParamSchema),
  bookingController.acceptBooking
);

creatorRouter.post(
  '/bookings/:bookingId/decline',
  validate(declineBookingSchema),
  bookingController.declineBooking
);

creatorRouter.post(
  '/bookings/:bookingId/complete',
  validate(bookingIdParamSchema),
  bookingController.completeBooking
);

// Creator availability & time-off management
creatorRouter.get('/availability', bookingController.getAvailability);

creatorRouter.put(
  '/availability',
  validate(updateAvailabilitySchema),
  bookingController.updateAvailability
);

creatorRouter.post(
  '/availability/time-off',
  validate(addTimeOffSchema),
  bookingController.addTimeOff
);

creatorRouter.delete(
  '/availability/time-off/:timeOffId',
  validate(removeTimeOffSchema),
  bookingController.removeTimeOff
);

export { creatorRouter };
