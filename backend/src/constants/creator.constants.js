export const THEME_COLORS = Object.freeze({
  PURPLE: 'purple',
  CHARCOAL: 'charcoal',
  ORANGE: 'orange',
  RED: 'red',
});

export const THEME_COLOR_LIST = Object.freeze(Object.values(THEME_COLORS));

export const FONT_FAMILIES = Object.freeze({
  GEIST: 'Geist',
  FIGTREE: 'Figtree',
  DM_SANS: 'DM Sans',
  URBANIST: 'Urbanist',
});

export const FONT_FAMILY_LIST = Object.freeze(Object.values(FONT_FAMILIES));

export const USERNAME_REGEX = /^[a-z0-9](?:[a-z0-9._-]{1,28}[a-z0-9])?$/;

export const PROFILE_UPLOAD_CONFIG = Object.freeze({
  MAX_FILE_SIZE_BYTES: 5 * 1024 * 1024, // 5MB
  ALLOWED_MIME_TYPES: Object.freeze(['image/jpeg', 'image/png', 'image/webp']),
});
