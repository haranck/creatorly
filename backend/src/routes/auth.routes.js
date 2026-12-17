import { Router } from 'express';
import * as authController from '../controllers/auth.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { authRateLimiter, otpRateLimiter } from '../middlewares/rateLimit.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  emailContinueSchema,
  forgotPasswordSchema,
  forgotPasswordVerifySchema,
  identifyAccountSchema,
  otpResendSchema,
  otpVerifySchema,
  passwordLoginSchema,
  passwordRegisterSchema,
  phoneContinueSchema,
  resetPasswordSchema,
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

authRouter.post(
  '/identify',
  authRateLimiter,
  validate(identifyAccountSchema),
  authController.identifyAccount
);

authRouter.post(
  '/password/register',
  otpRateLimiter,
  validate(passwordRegisterSchema),
  authController.registerWithPassword
);

authRouter.post(
  '/password/login',
  authRateLimiter,
  validate(passwordLoginSchema),
  authController.loginWithPassword
);

authRouter.post(
  '/forgot-password',
  otpRateLimiter,
  validate(forgotPasswordSchema),
  authController.forgotPassword
);

authRouter.post(
  '/forgot-password/resend',
  otpRateLimiter,
  validate(forgotPasswordSchema),
  authController.resendForgotPassword
);

authRouter.post(
  '/forgot-password/verify',
  authRateLimiter,
  validate(forgotPasswordVerifySchema),
  authController.verifyForgotPassword
);

authRouter.post(
  '/reset-password',
  authRateLimiter,
  validate(resetPasswordSchema),
  authController.resetPassword
);

export { authRouter };
