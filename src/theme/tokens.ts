/**
 * Single source of truth for Minute color and layout tokens.
 * Warm milk white in light mode, true matte black in dark mode.
 */

export interface ThemePalette {
  bg: string;
  surface: string;
  outerCanvas: string;
  fg: string;
  fgSecondary: string;
  fgMuted: string;
  fgFaded: string;
  border: string;
  borderStrong: string;
  accent: string;
  buttonBg: string;
  buttonFg: string;
  bands: readonly [string, string, string, string, string];
  dotColor: string;
  dotBg: string;
}

export const LIGHT_THEME: ThemePalette = {
  bg: '#F4F1E8', // Milk white
  surface: '#ECE8DD',
  outerCanvas: '#E7E3D7',
  fg: '#1A1A18', // Soft matte charcoal-black
  fgSecondary: '#5A5852',
  fgMuted: '#89867D',
  fgFaded: '#C6C2B7',
  border: '#DDD8CB',
  borderStrong: '#1A1A18',
  accent: '#DC4405',
  buttonBg: '#1A1A18',
  buttonFg: '#F4F1E8',
  bands: ['#ECE8DE', '#E4E0D4', '#DBD6C9', '#D2CDBF', '#C9C4B5'],
  dotColor: 'rgba(26, 26, 24, 0.16)',
  dotBg: '#EAE6DA',
};

export const DARK_THEME: ThemePalette = {
  bg: '#0B0B0A', // Matte black (not harsh #000/#0A0A0A)
  surface: '#131311',
  outerCanvas: '#050505',
  fg: '#F2EFE6', // Warm milk-white ink
  fgSecondary: '#A8A49A',
  fgMuted: '#737069',
  fgFaded: '#3A3936',
  border: '#1E1D1B',
  borderStrong: '#F2EFE6',
  accent: '#DC4405',
  buttonBg: '#F2EFE6',
  buttonFg: '#0B0B0A',
  bands: ['#101010', '#151514', '#1B1B19', '#21201E', '#282724'],
  dotColor: 'rgba(242, 239, 230, 0.14)',
  dotBg: '#0F0F0E',
};

export const THEME_TOKENS = {
  light: LIGHT_THEME,
  dark: DARK_THEME,
} as const;
