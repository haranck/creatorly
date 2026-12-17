export const THEME_OPTIONS = [
  {
    id: 'purple',
    label: 'Purple',
    primary: '#6D28D9',
    primaryHover: '#5B21B6',
    accent: '#8B5CF6',
    softBg: '#F3E8FF',
    surface: '#1E1B4B',
    textOnPrimary: '#FFFFFF',
  },
  {
    id: 'charcoal',
    label: 'Charcoal',
    primary: '#18181B',
    primaryHover: '#27272A',
    accent: '#52525B',
    softBg: '#F4F4F5',
    surface: '#09090B',
    textOnPrimary: '#FFFFFF',
  },
  {
    id: 'orange',
    label: 'Orange',
    primary: '#EA580C',
    primaryHover: '#C2410C',
    accent: '#F97316',
    softBg: '#FFEDD5',
    surface: '#431407',
    textOnPrimary: '#FFFFFF',
  },
  {
    id: 'red',
    label: 'Red',
    primary: '#DC2626',
    primaryHover: '#B91C1C',
    accent: '#EF4444',
    softBg: '#FEE2E2',
    surface: '#450A0A',
    textOnPrimary: '#FFFFFF',
  },
];

export const FONT_OPTIONS = [
  { id: 'Geist', label: 'Geist', cssFamily: "'Geist', sans-serif" },
  { id: 'Figtree', label: 'Figtree', cssFamily: "'Figtree', sans-serif" },
  { id: 'DM Sans', label: 'DM Sans', cssFamily: "'DM Sans', sans-serif" },
  { id: 'Urbanist', label: 'Urbanist', cssFamily: "'Urbanist', sans-serif" },
];

export const WEBSITE_FEATURE_ITEMS = [
  {
    title: 'Exclusive Subscriber Feed',
    description: 'Post exclusive content for your subscribers.',
  },
  {
    title: 'Memberships & Unlocks',
    description: 'Sell memberships and one-off unlocks.',
  },
  {
    title: 'One Unified Creator Link',
    description: 'Replace every other bio link with this one.',
  },
];

export function getThemeById(themeId) {
  return THEME_OPTIONS.find((item) => item.id === themeId) || THEME_OPTIONS[0];
}

export function getFontById(fontId) {
  return FONT_OPTIONS.find((item) => item.id === fontId) || FONT_OPTIONS[0];
}
