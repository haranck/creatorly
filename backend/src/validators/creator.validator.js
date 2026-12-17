import { z } from 'zod';
import {
  FONT_FAMILY_LIST,
  THEME_COLOR_LIST,
  USERNAME_REGEX,
} from '../constants/creator.constants.js';
import { ERROR_MESSAGES } from '../constants/messages.js';

const nameField = z
  .string({
    required_error: ERROR_MESSAGES.MISSING_FIELDS,
    invalid_type_error: ERROR_MESSAGES.VALIDATION_FAILED,
  })
  .trim()
  .min(1, ERROR_MESSAGES.MISSING_FIELDS)
  .max(50, 'Name must be 50 characters or fewer');

const usernameField = z
  .string({
    required_error: ERROR_MESSAGES.MISSING_FIELDS,
    invalid_type_error: ERROR_MESSAGES.INVALID_USERNAME,
  })
  .trim()
  .toLowerCase()
  .regex(USERNAME_REGEX, ERROR_MESSAGES.INVALID_USERNAME);

const themeColorField = z.enum(THEME_COLOR_LIST, {
  invalid_type_error: ERROR_MESSAGES.VALIDATION_FAILED,
});

const fontFamilyField = z.enum(FONT_FAMILY_LIST, {
  invalid_type_error: ERROR_MESSAGES.VALIDATION_FAILED,
});

export const usernameAvailabilitySchema = z.object({
  query: z.object({
    username: usernameField,
  }),
});

export const updateProfileSchema = z.object({
  body: z.object({
    firstName: nameField,
    lastName: nameField,
    username: usernameField,
  }),
});

export const updateWebsiteSettingsSchema = z.object({
  body: z
    .object({
      themeColor: themeColorField.optional(),
      fontFamily: fontFamilyField.optional(),
    })
    .refine((data) => Boolean(data.themeColor || data.fontFamily), {
      message: ERROR_MESSAGES.MISSING_FIELDS,
    }),
});

export const completeWebsiteSetupSchema = z.object({
  body: z.object({
    themeColor: themeColorField.optional(),
    fontFamily: fontFamilyField.optional(),
  }),
});

export const publicUsernameParamSchema = z.object({
  params: z.object({
    username: usernameField,
  }),
});
