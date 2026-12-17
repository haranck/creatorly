import { Router } from 'express';
import * as authController from '../controllers/auth.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { authRateLimiter, otpRateLimiter } from '../middlewares/rateLimit.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  emailContinueSchema,
  otpResendSchema,
  otpVerifySchema,
  phoneContinueSchema,
} from '../validators/auth.validator.js';

const authRouter = Router();

authRouter.post(
  '/email/continue',
  authRateLimiter,
  validate(emailContinueSchema),
  authController.continueWithEmail
);

authRouter.post(
  '/phone/continue',
  otpRateLimiter,
  validate(phoneContinueSchema),
  authController.continueWithPhone
);

authRouter.post(
  '/otp/verify',
  authRateLimiter,
  validate(otpVerifySchema),
  authController.verifyOtp
);

authRouter.post(
  '/otp/resend',
  otpRateLimiter,
  validate(otpResendSchema),
  authController.resendOtp
);

authRouter.get('/me', requireAuth, authController.getMe);

authRouter.post('/refresh', authRateLimiter, authController.refreshSession);

authRouter.post('/logout', authController.logout);

authRouter.post('/logout-all', requireAuth, authController.logoutAll);

export { authRouter };
