import dotenv from 'dotenv';
import { z } from 'zod';
import { EMAIL_AUTH_FLOWS } from '../constants/auth.constants.js';

dotenv.config();

const durationRegex = /^\d+[smhd]$/;

const envSchema = z
  .object({
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    MONGODB_URI: z.string().trim().min(1, 'MONGODB_URI is required'),
    CLIENT_URL: z.string().trim().url('CLIENT_URL must be a valid URL'),
    JWT_ACCESS_SECRET: z
      .string()
      .trim()
      .min(16, 'JWT_ACCESS_SECRET must be at least 16 characters'),
    JWT_REFRESH_SECRET: z
      .string()
      .trim()
      .min(16, 'JWT_REFRESH_SECRET must be at least 16 characters'),
    ACCESS_TOKEN_EXPIRES_IN: z
      .string()
      .trim()
      .regex(durationRegex, 'ACCESS_TOKEN_EXPIRES_IN must match <number><s|m|h|d>')
      .default('15m'),
    REFRESH_TOKEN_EXPIRES_IN: z
      .string()
      .trim()
      .regex(durationRegex, 'REFRESH_TOKEN_EXPIRES_IN must match <number><s|m|h|d>')
      .default('30d'),
    COOKIE_DOMAIN: z.string().trim().optional().default(''),
    COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
    CSRF_ORIGIN_CHECK: z
      .enum(['true', 'false'])
      .optional()
      .default('true')
      .transform((val) => val === 'true'),
    EMAIL_AUTH_FLOW: z
      .enum([EMAIL_AUTH_FLOWS.PENDING_VERIFICATION, EMAIL_AUTH_FLOWS.OTP])
      .default(EMAIL_AUTH_FLOWS.PENDING_VERIFICATION),
    SMTP_HOST: z.string().trim().optional().default(''),
    SMTP_PORT: z.coerce.number().int().min(1).max(65535).optional().default(587),
    SMTP_USER: z.string().trim().optional().default(''),
    SMTP_PASS: z.string().trim().optional().default(''),
    EMAIL_FROM: z.string().trim().email().optional().default('no-reply@creatorly.com'),
    SMS_PROVIDER: z.enum(['dev', 'twilio', 'msg91', 'custom']).default('dev'),
    SMS_API_KEY: z.string().trim().optional().default(''),
    SMS_SENDER_ID: z.string().trim().optional().default('Creatorly'),
    SMS_WEBHOOK_URL: z.string().trim().optional().default(''),
  })
  .superRefine((data, ctx) => {
    if (data.JWT_ACCESS_SECRET === data.JWT_REFRESH_SECRET) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_REFRESH_SECRET'],
        message: 'JWT_REFRESH_SECRET must be distinct from JWT_ACCESS_SECRET',
      });
    }

    if (data.NODE_ENV === 'production') {
      if (data.JWT_ACCESS_SECRET.length < 32) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_ACCESS_SECRET'],
          message: 'JWT_ACCESS_SECRET must be at least 32 characters in production',
        });
      }
      if (data.JWT_REFRESH_SECRET.length < 32) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_REFRESH_SECRET'],
          message: 'JWT_REFRESH_SECRET must be at least 32 characters in production',
        });
      }
      if (data.SMS_PROVIDER === 'dev') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['SMS_PROVIDER'],
          message: 'SMS_PROVIDER cannot be "dev" in production',
        });
      }
    }
  });

export function validateEnv(rawEnv = process.env) {
  const parsed = envSchema.safeParse(rawEnv);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }
  return Object.freeze(parsed.data);
}

export const env = validateEnv(process.env);
export const clientOrigins = new Set([
  new URL(env.CLIENT_URL).origin,
  'https://creatorly-7ec3b38cc-harankrishna03-gmailcoms-projects.vercel.app',
]);
