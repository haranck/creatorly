import { z } from 'zod';
import { OTP_CHANNELS, OTP_CONFIG } from '../constants/auth.constants.js';
import { ERROR_MESSAGES } from '../constants/messages.js';
import { normalizeEmail, normalizePhone } from '../utils/identifier.js';
import { isStrongPassword } from '../utils/password.js';

const emailField = z
  .string({
    required_error: ERROR_MESSAGES.MISSING_FIELDS,
    invalid_type_error: ERROR_MESSAGES.INVALID_EMAIL,
  })
  .trim()
  .min(1, ERROR_MESSAGES.MISSING_FIELDS)
  .email(ERROR_MESSAGES.INVALID_EMAIL)
  .transform((val) => normalizeEmail(val));

const phoneField = z
  .string({
    required_error: ERROR_MESSAGES.MISSING_FIELDS,
    invalid_type_error: ERROR_MESSAGES.INVALID_PHONE,
  })
  .trim()
  .min(1, ERROR_MESSAGES.MISSING_FIELDS)
  .refine((val) => Boolean(normalizePhone(val)), {
    message: ERROR_MESSAGES.INVALID_PHONE,
  })
  .transform((val) => normalizePhone(val));

const channelField = z.enum([OTP_CHANNELS.EMAIL, OTP_CHANNELS.PHONE], {
  required_error: ERROR_MESSAGES.MISSING_FIELDS,
  invalid_type_error: ERROR_MESSAGES.VALIDATION_FAILED,
});

function validateIdentifierForChannel(data, ctx) {
  if (data.channel === OTP_CHANNELS.EMAIL) {
    const emailResult = emailField.safeParse(data.identifier);
    if (!emailResult.success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['identifier'],
        message: ERROR_MESSAGES.INVALID_EMAIL,
      });
    }
  } else if (data.channel === OTP_CHANNELS.PHONE) {
    const phoneResult = phoneField.safeParse(data.identifier);
    if (!phoneResult.success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['identifier'],
        message: ERROR_MESSAGES.INVALID_PHONE,
      });
    }
  }
}

export const emailContinueSchema = z.object({
  body: z.object({
    email: emailField,
  }),
});

export const phoneContinueSchema = z.object({
  body: z.object({
    phone: phoneField,
  }),
});

export const otpVerifySchema = z.object({
  body: z
    .object({
      channel: channelField,
      identifier: z
        .string({
          required_error: ERROR_MESSAGES.MISSING_FIELDS,
          invalid_type_error: ERROR_MESSAGES.MISSING_FIELDS,
        })
        .trim()
        .min(1, ERROR_MESSAGES.MISSING_FIELDS),
      otp: z
        .string({
          required_error: ERROR_MESSAGES.MISSING_FIELDS,
          invalid_type_error: ERROR_MESSAGES.INVALID_OTP,
        })
        .trim()
        .regex(new RegExp(`^\\d{${OTP_CONFIG.LENGTH}}$`), ERROR_MESSAGES.INVALID_OTP),
    })
    .superRefine(validateIdentifierForChannel),
});

export const otpResendSchema = z.object({
  body: z
    .object({
      channel: channelField,
      identifier: z
        .string({
          required_error: ERROR_MESSAGES.MISSING_FIELDS,
          invalid_type_error: ERROR_MESSAGES.MISSING_FIELDS,
        })
        .trim()
        .min(1, ERROR_MESSAGES.MISSING_FIELDS),
    })
    .superRefine(validateIdentifierForChannel),
});

const strongPasswordField = z
  .string({
    required_error: ERROR_MESSAGES.MISSING_FIELDS,
    invalid_type_error: ERROR_MESSAGES.WEAK_PASSWORD,
  })
  .refine((val) => isStrongPassword(val), ERROR_MESSAGES.WEAK_PASSWORD);

export const identifyAccountSchema = otpResendSchema;

export const passwordRegisterSchema = z.object({
  body: z
    .object({
      channel: channelField,
      identifier: z
        .string({
          required_error: ERROR_MESSAGES.MISSING_FIELDS,
          invalid_type_error: ERROR_MESSAGES.MISSING_FIELDS,
        })
        .trim()
        .min(1, ERROR_MESSAGES.MISSING_FIELDS),
      password: strongPasswordField,
      confirmPassword: z
        .string({
          required_error: ERROR_MESSAGES.MISSING_FIELDS,
          invalid_type_error: ERROR_MESSAGES.MISSING_FIELDS,
        })
        .min(1, ERROR_MESSAGES.MISSING_FIELDS),
    })
    .superRefine((data, ctx) => {
      validateIdentifierForChannel(data, ctx);
      if (data.password !== data.confirmPassword) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['confirmPassword'],
          message: ERROR_MESSAGES.PASSWORD_MISMATCH,
        });
      }
    }),
});

export const passwordLoginSchema = z.object({
  body: z
    .object({
      channel: channelField,
      identifier: z
        .string({
          required_error: ERROR_MESSAGES.MISSING_FIELDS,
          invalid_type_error: ERROR_MESSAGES.MISSING_FIELDS,
        })
        .trim()
        .min(1, ERROR_MESSAGES.MISSING_FIELDS),
      password: z
        .string({
          required_error: ERROR_MESSAGES.MISSING_FIELDS,
          invalid_type_error: ERROR_MESSAGES.MISSING_FIELDS,
        })
        .min(1, ERROR_MESSAGES.MISSING_FIELDS),
    })
    .superRefine(validateIdentifierForChannel),
});

export const forgotPasswordSchema = otpResendSchema;
export const forgotPasswordVerifySchema = otpVerifySchema;

export const resetPasswordSchema = z.object({
  body: z
    .object({
      resetToken: z
        .string({
          required_error: ERROR_MESSAGES.INVALID_RESET_TOKEN,
          invalid_type_error: ERROR_MESSAGES.INVALID_RESET_TOKEN,
        })
        .trim()
        .min(1, ERROR_MESSAGES.INVALID_RESET_TOKEN),
      password: strongPasswordField,
      confirmPassword: z
        .string({
          required_error: ERROR_MESSAGES.MISSING_FIELDS,
          invalid_type_error: ERROR_MESSAGES.MISSING_FIELDS,
        })
        .min(1, ERROR_MESSAGES.MISSING_FIELDS),
    })
    .superRefine((data, ctx) => {
      if (data.password !== data.confirmPassword) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['confirmPassword'],
          message: ERROR_MESSAGES.PASSWORD_MISMATCH,
        });
      }
    }),
});
