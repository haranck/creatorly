import { parsePhoneNumberFromString } from 'libphonenumber-js';

export function normalizeEmail(email) {
  if (typeof email !== 'string') {
    return '';
  }
  return email.trim().toLowerCase();
}

export function normalizePhone(phone) {
  if (typeof phone !== 'string') {
    return null;
  }
  const cleaned = phone.trim();
  if (!cleaned) {
    return null;
  }

  const parsed = parsePhoneNumberFromString(cleaned);
  if (!parsed || !parsed.isValid()) {
    return null;
  }

  return parsed.number; // E.164 format, e.g. +919876543210
}

export function maskIdentifier(identifier, channel) {
  if (!identifier) return '';
  if (channel === 'EMAIL') {
    const [local, domain] = identifier.split('@');
    if (!domain) return '***';
    const visible = local.slice(0, 2);
    return `${visible}${'*'.repeat(Math.max(local.length - 2, 2))}@${domain}`;
  }
  if (identifier.length <= 4) return '****';
  return `${identifier.slice(0, 3)}****${identifier.slice(-2)}`;
}
