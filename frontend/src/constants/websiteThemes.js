export const THEME_OPTIONS = [
  {
    id: 'purple',
    label: 'Purple',
    primary: '#6D28D9',
    primaryHover: '#5B21B6',
    accent: '#8B5CF6',
    softBg: '#F5F0FF',
    surface: '#1E1B4B',
    border: '#E4D9FF',
    textOnPrimary: '#FFFFFF',
  },
  {
    id: 'charcoal',
    label: 'Charcoal',
    primary: '#171717',
    primaryHover: '#242424',
    accent: '#404040',
    softBg: '#F7F4ED',
    surface: '#242424',
    border: '#E5E0D6',
    textOnPrimary: '#FCFBF8',
  },
  {
    id: 'orange',
    label: 'Orange',
    primary: '#EA580C',
    primaryHover: '#C2410C',
    accent: '#F97316',
    softBg: '#FFF5EB',
    surface: '#431407',
    border: '#FED7AA',
    textOnPrimary: '#FFFFFF',
  },
  {
    id: 'red',
    label: 'Red',
    primary: '#DC2626',
    primaryHover: '#B91C1C',
    accent: '#EF4444',
    softBg: '#FEF2F2',
    surface: '#450A0A',
    border: '#FECACA',
    textOnPrimary: '#FFFFFF',
  },
];

export const FONT_OPTIONS = [
  { id: 'Geist', label: 'Geist', sample: 'Clean & modern', cssFamily: "'Geist', sans-serif" },
  { id: 'Figtree', label: 'Figtree', sample: 'Friendly & crisp', cssFamily: "'Figtree', sans-serif" },
  { id: 'DM Sans', label: 'DM Sans', sample: 'Geometric clarity', cssFamily: "'DM Sans', sans-serif" },
  { id: 'Urbanist', label: 'Urbanist', sample: 'Editorial polish', cssFamily: "'Urbanist', sans-serif" },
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
    title: 'Unified Creator Link',
    description: 'Replace every other bio link with this one.',
  },
];

export function getThemeById(themeId) {
  return THEME_OPTIONS.find((item) => item.id === themeId) || THEME_OPTIONS[0];
}

export function getFontById(fontId) {
  return FONT_OPTIONS.find((item) => item.id === fontId) || FONT_OPTIONS[0];
}
