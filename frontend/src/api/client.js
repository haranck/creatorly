const DEFAULT_API_BASE_URL = import.meta.env.PROD
  ? 'https://creatorly-8em4.onrender.com'
  : '';
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL).replace(/\/$/, '');

export class ApiClientError extends Error {
  constructor(status, message, data = {}) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.data = data;
  }
}

export function resolveAssetUrl(assetPath) {
  if (!assetPath) return '';
  if (assetPath.startsWith('http://') || assetPath.startsWith('https://') || assetPath.startsWith('blob:')) {
    return assetPath;
  }
  return `${API_BASE_URL}${assetPath}`;
}

let refreshPromise = null;

async function attemptSessionRefresh() {
  if (!refreshPromise) {
    refreshPromise = fetch(`${API_BASE_URL}/api/v1/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export async function apiRequest(path, options = {}) {
  const { method = 'GET', body, headers = {}, retryOnUnauthorized = true } = options;
  const isFormData = body instanceof FormData;

  const requestHeaders = {
    ...(isFormData ? {} : body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...headers,
  };

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    credentials: 'include',
    headers: requestHeaders,
    body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (
    response.status === 401 &&
    retryOnUnauthorized &&
    !path.startsWith('/api/v1/auth/refresh') &&
    !path.startsWith('/api/v1/auth/otp/') &&
    !path.startsWith('/api/v1/auth/phone/') &&
    !path.startsWith('/api/v1/auth/email/')
  ) {
    const refreshed = await attemptSessionRefresh();
    if (refreshed) {
      return apiRequest(path, { ...options, retryOnUnauthorized: false });
    }
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok || !payload?.success) {
    throw new ApiClientError(
      response.status,
      payload?.message || 'Something went wrong. Please try again.',
      payload?.data || {}
    );
  }

  return payload;
}
