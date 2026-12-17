import { apiRequest } from './client.js';

export function checkUsernameAvailability(username) {
  const encoded = encodeURIComponent(username);
  return apiRequest(`/api/v1/creator/username/availability?username=${encoded}`, {
    method: 'GET',
  });
}

export function uploadProfilePicture(fileOrBlob, fileName = 'avatar.png') {
  const formData = new FormData();
  formData.append('profilePicture', fileOrBlob, fileName);

  return apiRequest('/api/v1/creator/profile/picture', {
    method: 'POST',
    body: formData,
  });
}

export function saveCreatorProfile({ firstName, lastName, username, file }) {
  if (file) {
    const formData = new FormData();
    formData.append('firstName', firstName);
    formData.append('lastName', lastName);
    formData.append('username', username);
    formData.append('profilePicture', file, 'avatar.png');

    return apiRequest('/api/v1/creator/profile', {
      method: 'PUT',
      body: formData,
    });
  }

  return apiRequest('/api/v1/creator/profile', {
    method: 'PUT',
    body: { firstName, lastName, username },
  });
}

export function getWebsiteSettings() {
  return apiRequest('/api/v1/creator/website', {
    method: 'GET',
  });
}

export function updateWebsiteSettings({ themeColor, fontFamily }) {
  return apiRequest('/api/v1/creator/website', {
    method: 'PATCH',
    body: { themeColor, fontFamily },
  });
}

export function completeWebsiteSetup({ themeColor, fontFamily }) {
  return apiRequest('/api/v1/creator/website/complete', {
    method: 'POST',
    body: { themeColor, fontFamily },
  });
}

export function listPublicCreators(search = '') {
  const params = new URLSearchParams();
  if (search.trim()) {
    params.set('search', search.trim());
  }
  const qs = params.toString();
  return apiRequest(`/api/v1/public/creators${qs ? `?${qs}` : ''}`, {
    method: 'GET',
    retryOnUnauthorized: false,
  });
}

export function getPublicCreatorWebsite(username) {
  const encoded = encodeURIComponent(username);
  return apiRequest(`/api/v1/public/creators/${encoded}`, {
    method: 'GET',
    retryOnUnauthorized: false,
  });
}
