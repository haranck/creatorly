import { apiRequest } from './client.js';

export function identifyAccount({ channel, identifier }) {
  return apiRequest('/api/v1/auth/identify', {
    method: 'POST',
    body: { channel, identifier },
  });
}

export function registerWithPassword({ channel, identifier, password, confirmPassword }) {
  return apiRequest('/api/v1/auth/password/register', {
    method: 'POST',
    body: { channel, identifier, password, confirmPassword },
  });
}

export function loginWithPassword({ channel, identifier, password }) {
  return apiRequest('/api/v1/auth/password/login', {
    method: 'POST',
    body: { channel, identifier, password },
  });
}

export function forgotPassword({ channel, identifier }) {
  return apiRequest('/api/v1/auth/forgot-password', {
    method: 'POST',
    body: { channel, identifier },
  });
}

export function resendForgotPassword({ channel, identifier }) {
  return apiRequest('/api/v1/auth/forgot-password/resend', {
    method: 'POST',
    body: { channel, identifier },
  });
}

export function verifyForgotPassword({ channel, identifier, otp }) {
  return apiRequest('/api/v1/auth/forgot-password/verify', {
    method: 'POST',
    body: { channel, identifier, otp },
  });
}

export function resetPassword({ resetToken, password, confirmPassword }) {
  return apiRequest('/api/v1/auth/reset-password', {
    method: 'POST',
    body: { resetToken, password, confirmPassword },
  });
}

export function continueWithEmail(email) {
  return apiRequest('/api/v1/auth/email/continue', {
    method: 'POST',
    body: { email },
  });
}

export function continueWithPhone(phone) {
  return apiRequest('/api/v1/auth/phone/continue', {
    method: 'POST',
    body: { phone },
  });
}

export function verifyOtp({ channel, identifier, otp }) {
  return apiRequest('/api/v1/auth/otp/verify', {
    method: 'POST',
    body: { channel, identifier, otp },
  });
}

export function resendOtp({ channel, identifier }) {
  return apiRequest('/api/v1/auth/otp/resend', {
    method: 'POST',
    body: { channel, identifier },
  });
}

export function getMe() {
  return apiRequest('/api/v1/auth/me', {
    method: 'GET',
  });
}

export function logout() {
  return apiRequest('/api/v1/auth/logout', {
    method: 'POST',
    retryOnUnauthorized: false,
  });
}

export function logoutAll() {
  return apiRequest('/api/v1/auth/logout-all', {
    method: 'POST',
  });
}
