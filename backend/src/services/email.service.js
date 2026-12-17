import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { ERROR_MESSAGES } from '../constants/messages.js';
import { STATUS_CODES } from '../constants/statusCodes.js';
import { ApiError } from '../utils/ApiError.js';
import { maskIdentifier } from '../utils/identifier.js';

let customTransport = null;
const devOutbox = [];

export function setEmailTransportForTesting(transport) {
  customTransport = transport;
}

export function getDevEmailOutbox() {
  return [...devOutbox];
}

export function clearDevEmailOutbox() {
  devOutbox.length = 0;
}

export function buildVerificationOtpEmail({ otp, expiresMinutes }) {
  const subject = 'Your Creatorly verification code';
  const text = `Your Creatorly creator verification code is ${otp}. It expires in ${expiresMinutes} minutes. If you did not request this code, you can safely ignore this email.`;
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto;">
      <h2>Verify your Creatorly creator account</h2>
      <p>Use the verification code below to continue:</p>
      <p style="font-size: 28px; font-weight: bold; letter-spacing: 6px; margin: 24px 0;">${otp}</p>
      <p>This code expires in ${expiresMinutes} minutes.</p>
      <p style="color: #666; font-size: 12px;">If you did not request this code, please ignore this email.</p>
    </div>
  `.trim();

  return { subject, text, html };
}

function isSmtpConfigured() {
  return Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);
}

function createSmtpTransport() {
  return nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: {
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
    },
  });
}

export async function sendVerificationOtpEmail({ to, otp, expiresMinutes }) {
  const { subject, text, html } = buildVerificationOtpEmail({ otp, expiresMinutes });

  if (customTransport) {
    try {
      await customTransport.sendMail({
        from: env.EMAIL_FROM,
        to,
        subject,
        text,
        html,
      });
      return { delivered: true, provider: 'custom-test' };
    } catch {
      throw new ApiError(STATUS_CODES.BAD_GATEWAY, ERROR_MESSAGES.EMAIL_DELIVERY_FAILED);
    }
  }

  if (!isSmtpConfigured()) {
    if (env.NODE_ENV === 'production') {
      throw new ApiError(STATUS_CODES.SERVICE_UNAVAILABLE, ERROR_MESSAGES.EMAIL_DELIVERY_FAILED);
    }

    // Safe non-production development adapter (never exposes OTPs in production logs)
    devOutbox.push({
      to,
      subject,
      otp,
      sentAt: new Date().toISOString(),
    });
    if (env.NODE_ENV === 'development') {
      console.info(
        `[DEV EMAIL ADAPTER] OTP for ${maskIdentifier(to, 'EMAIL')}: ${otp}`
      );
    }
    return { delivered: true, provider: 'dev-adapter' };
  }

  try {
    const transporter = createSmtpTransport();
    await transporter.sendMail({
      from: env.EMAIL_FROM,
      to,
      subject,
      text,
      html,
    });
    return { delivered: true, provider: 'smtp' };
  } catch {
    throw new ApiError(STATUS_CODES.BAD_GATEWAY, ERROR_MESSAGES.EMAIL_DELIVERY_FAILED);
  }
}

export async function sendBookingNotificationEmail({ to, subject, text }) {
  if (!to || env.NODE_ENV === 'test' || !isSmtpConfigured()) {
    return { delivered: false, skipped: true };
  }

  try {
    const transporter = createSmtpTransport();
    await transporter.sendMail({
      from: env.EMAIL_FROM,
      to,
      subject,
      text,
    });
    return { delivered: true, provider: 'smtp' };
  } catch {
    return { delivered: false, skipped: false };
  }
}
