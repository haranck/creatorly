import { Router } from 'express';
import * as creatorController from '../controllers/creator.controller.js';
import { validate } from '../middlewares/validate.middleware.js';
import { publicUsernameParamSchema } from '../validators/creator.validator.js';

const publicRouter = Router();

publicRouter.get(
  '/creators/:username',
  validate(publicUsernameParamSchema),
  creatorController.getPublicWebsite
);

export { publicRouter };
