import { SpeechRateOption, TextScaleOption, ThemeMode } from '@/src/types/api';

export interface ColorPalette {
  background: string;
  surface: string;
  surfaceElevated: string;
  text: string;
  textSecondary: string;
  accent: string;
  accentText: string;
  accentMuted: string;
  border: string;
  borderStrong: string;
  success: string;
  successBg: string;
  successText: string;
  warning: string;
  warningBg: string;
  warningText: string;
  danger: string;
  dangerBg: string;
  dangerText: string;
  info: string;
  infoBg: string;
  infoText: string;
  demoBg: string;
  demoBorder: string;
  demoText: string;
  disabledBg: string;
  disabledText: string;
  focusRing: string;
}

/**
 * High-contrast dark palette (default).
 * Designed to exceed WCAG AAA contrast where possible for low-vision readability.
 */
export const DARK_PALETTE: ColorPalette = {
  background: '#050505',
  surface: '#121214',
  surfaceElevated: '#1C1C21',
  text: '#FFFFFF',
  textSecondary: '#D4D4DC',
  accent: '#FFD60A',
  accentText: '#000000',
  accentMuted: '#332B00',
  border: '#4A4A55',
  borderStrong: '#FFD60A',
  success: '#4ADE80',
  successBg: '#092B16',
  successText: '#BBF7D0',
  warning: '#FBBF24',
  warningBg: '#312103',
  warningText: '#FEF08A',
  danger: '#FF6B6B',
  dangerBg: '#330A0A',
  dangerText: '#FFD1D1',
  info: '#60A5FA',
  infoBg: '#0B213D',
  infoText: '#DBEAFE',
  demoBg: '#2F1D00',
  demoBorder: '#FFB703',
  demoText: '#FFE599',
  disabledBg: '#26262C',
  disabledText: '#8E8E99',
  focusRing: '#FFD60A',
};

/**
 * High-contrast light palette.
 */
export const LIGHT_PALETTE: ColorPalette = {
  background: '#FFFFFF',
  surface: '#F4F5F7',
  surfaceElevated: '#E8EBF0',
  text: '#000000',
  textSecondary: '#22262E',
  accent: '#003D99',
  accentText: '#FFFFFF',
  accentMuted: '#DCE8FF',
  border: '#5A616E',
  borderStrong: '#003D99',
  success: '#0D652D',
  successBg: '#E6F4EA',
  successText: '#0B4D22',
  warning: '#8A4B00',
  warningBg: '#FFF3CD',
  warningText: '#5C3200',
  danger: '#A50E0E',
  dangerBg: '#FCE8E6',
  dangerText: '#750A0A',
  info: '#0B4F9E',
  infoBg: '#E8F0FE',
  infoText: '#083B78',
  demoBg: '#FFF4D6',
  demoBorder: '#9A5B00',
  demoText: '#5C3600',
  disabledBg: '#E1E4E8',
  disabledText: '#59606B',
  focusRing: '#003D99',
};

export function getPalette(mode: ThemeMode): ColorPalette {
  return mode === 'dark' ? DARK_PALETTE : LIGHT_PALETTE;
}

export const TEXT_SCALE_FACTORS: Record<TextScaleOption, number> = {
  standard: 1.0,
  large: 1.2,
  extraLarge: 1.4,
};

export const SPEECH_RATES: Record<SpeechRateOption, number> = {
  slow: 0.78,
  normal: 0.95,
  fast: 1.15,
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const RADII = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;

export const MIN_TOUCH_TARGET = 52;
export const PRIMARY_SCAN_HEIGHT = 128;

export function scaledFont(base: number, scale: TextScaleOption): number {
  return Math.round(base * TEXT_SCALE_FACTORS[scale]);
}
