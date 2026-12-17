import { apiRequest } from './client.js';

// Public Visitor Booking APIs (no customer login required)
export function getPublicBookingInfo(username) {
  const encoded = encodeURIComponent(username);
  return apiRequest(`/api/v1/public/creators/${encoded}/booking-info`, {
    method: 'GET',
    retryOnUnauthorized: false,
  });
}

export function getPublicAvailableDates(username, { serviceId, from, days = 30 } = {}) {
  const encoded = encodeURIComponent(username);
  const params = new URLSearchParams();
  if (serviceId) params.set('serviceId', serviceId);
  if (from) params.set('from', from);
  if (days) params.set('days', String(days));

  return apiRequest(`/api/v1/public/creators/${encoded}/availability?${params.toString()}`, {
    method: 'GET',
    retryOnUnauthorized: false,
  });
}

export function getPublicAvailableSlots(username, { date, serviceId }) {
  const encoded = encodeURIComponent(username);
  const params = new URLSearchParams({ date });
  if (serviceId) params.set('serviceId', serviceId);

  return apiRequest(`/api/v1/public/creators/${encoded}/slots?${params.toString()}`, {
    method: 'GET',
    retryOnUnauthorized: false,
  });
}

export function createPublicBooking(username, payload) {
  const encoded = encodeURIComponent(username);
  return apiRequest(`/api/v1/public/creators/${encoded}/bookings`, {
    method: 'POST',
    body: payload,
    retryOnUnauthorized: false,
  });
}

// Authenticated Creator Booking & Availability APIs
export function getCreatorBookings({ status = 'ALL', timeframe = 'all' } = {}) {
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (timeframe) params.set('timeframe', timeframe);

  return apiRequest(`/api/v1/creator/bookings?${params.toString()}`, {
    method: 'GET',
  });
}

export function getCreatorBookingDetails(bookingId) {
  return apiRequest(`/api/v1/creator/bookings/${encodeURIComponent(bookingId)}`, {
    method: 'GET',
  });
}

export function acceptCreatorBooking(bookingId) {
  return apiRequest(`/api/v1/creator/bookings/${encodeURIComponent(bookingId)}/accept`, {
    method: 'POST',
  });
}

export function declineCreatorBooking(bookingId, declineReason = '') {
  return apiRequest(`/api/v1/creator/bookings/${encodeURIComponent(bookingId)}/decline`, {
    method: 'POST',
    body: { declineReason },
  });
}

export function completeCreatorBooking(bookingId) {
  return apiRequest(`/api/v1/creator/bookings/${encodeURIComponent(bookingId)}/complete`, {
    method: 'POST',
  });
}

export function getCreatorAvailability() {
  return apiRequest('/api/v1/creator/availability', {
    method: 'GET',
  });
}

export function updateCreatorAvailability(payload) {
  return apiRequest('/api/v1/creator/availability', {
    method: 'PUT',
    body: payload,
  });
}

export function addCreatorTimeOff(payload) {
  return apiRequest('/api/v1/creator/availability/time-off', {
    method: 'POST',
    body: payload,
  });
}

export function removeCreatorTimeOff(timeOffId) {
  return apiRequest(`/api/v1/creator/availability/time-off/${encodeURIComponent(timeOffId)}`, {
    method: 'DELETE',
  });
}
