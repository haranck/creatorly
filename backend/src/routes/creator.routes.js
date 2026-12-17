import { Router } from 'express';
import * as creatorController from '../controllers/creator.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import {
  optionalProfileImageUpload,
  uploadProfileImage,
} from '../middlewares/upload.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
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

export { creatorRouter };
