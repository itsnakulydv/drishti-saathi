import { Platform, ViewStyle } from 'react-native';
import { SpeechRateOption, TextScaleOption, ThemeMode } from '@/src/types/api';

/**
 * Supports all 4 text scales even if types/api.ts has not yet been extended with 'maximum'.
 */
export type ExtendedTextScaleOption = TextScaleOption | 'maximum';

/**
 * Bauhaus / Contemporary Art Gallery pigment constants.
 * Zero purple/cyan gradients, zero glassmorphism, zero neon glows.
 */
export const BAUHAUS_PIGMENTS = {
  // Primary gallery neutrals
  cream: '#FAF4E8',
  creamSecondary: '#F2E9D8',
  creamElevated: '#EAE0CC',
  ink: '#181512',
  inkMuted: '#4A4238',
  // Inverted Indigo Darkroom neutrals
  indigo: '#101226',
  indigoSecondary: '#1A1D3A',
  indigoElevated: '#23274D',
  // Bauhaus Pigments
  cobalt: '#1E4FD6',
  saffron: '#E8A317',
  vermilion: '#D6452E',
  emerald: '#137A63',
  plum: '#9E2A6B',
} as const;

export interface ColorPalette {
  mode: 'cream' | 'darkroom';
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
  shadow: string;
  gridLine: string;
  gridLineStrong: string;
  cobalt: string;
  saffron: string;
  vermilion: string;
  emerald: string;
  plum: string;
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
 * Default Bauhaus Gallery Cream palette.
 * Warm archival paper (#FAF4E8 / #F2E9D8) with crisp #181512 ink & hard offset shadows.
 */
export const GALLERY_CREAM_PALETTE: ColorPalette = {
  mode: 'cream',
  background: BAUHAUS_PIGMENTS.cream,
  surface: BAUHAUS_PIGMENTS.creamSecondary,
  surfaceElevated: BAUHAUS_PIGMENTS.creamElevated,
  text: BAUHAUS_PIGMENTS.ink,
  textSecondary: '#3E372F',
  accent: BAUHAUS_PIGMENTS.cobalt,
  accentText: BAUHAUS_PIGMENTS.cream,
  accentMuted: '#DCE4F9',
  border: BAUHAUS_PIGMENTS.ink,
  borderStrong: BAUHAUS_PIGMENTS.ink,
  shadow: BAUHAUS_PIGMENTS.ink,
  gridLine: 'rgba(24, 21, 18, 0.065)',
  gridLineStrong: 'rgba(30, 79, 214, 0.12)',
  cobalt: BAUHAUS_PIGMENTS.cobalt,
  saffron: BAUHAUS_PIGMENTS.saffron,
  vermilion: BAUHAUS_PIGMENTS.vermilion,
  emerald: BAUHAUS_PIGMENTS.emerald,
  plum: BAUHAUS_PIGMENTS.plum,
  success: BAUHAUS_PIGMENTS.emerald,
  successBg: '#DFEFEA',
  successText: '#0A4638',
  warning: '#9A6300',
  warningBg: '#FBF0D1',
  warningText: '#4D3100',
  danger: BAUHAUS_PIGMENTS.vermilion,
  dangerBg: '#FAE3DF',
  dangerText: '#7D1E10',
  info: BAUHAUS_PIGMENTS.cobalt,
  infoBg: '#E1E9FA',
  infoText: '#112E80',
  demoBg: '#F6E8F0',
  demoBorder: BAUHAUS_PIGMENTS.plum,
  demoText: '#5B133C',
  disabledBg: '#E5DCC9',
  disabledText: '#6A6054',
  focusRing: BAUHAUS_PIGMENTS.cobalt,
};

/**
 * Inverted Indigo Darkroom palette (high contrast).
 * Deep indigo (#101226 / #1A1D3A) with Gallery Cream ink (#FAF4E8) & Saffron Marigold focus.
 */
export const INDIGO_DARKROOM_PALETTE: ColorPalette = {
  mode: 'darkroom',
  background: BAUHAUS_PIGMENTS.indigo,
  surface: BAUHAUS_PIGMENTS.indigoSecondary,
  surfaceElevated: BAUHAUS_PIGMENTS.indigoElevated,
  text: BAUHAUS_PIGMENTS.cream,
  textSecondary: '#D8D2C5',
  accent: BAUHAUS_PIGMENTS.saffron,
  accentText: BAUHAUS_PIGMENTS.ink,
  accentMuted: '#28251C',
  border: '#9EA4CE',
  borderStrong: BAUHAUS_PIGMENTS.cream,
  shadow: '#05060F',
  gridLine: 'rgba(250, 244, 232, 0.065)',
  gridLineStrong: 'rgba(232, 163, 23, 0.14)',
  cobalt: '#6B95FF',
  saffron: BAUHAUS_PIGMENTS.saffron,
  vermilion: '#F06A54',
  emerald: '#2DC49F',
  plum: '#DF69AC',
  success: '#2DC49F',
  successBg: '#0E2D26',
  successText: '#D2F7EC',
  warning: BAUHAUS_PIGMENTS.saffron,
  warningBg: '#2F240A',
  warningText: '#FCE7A2',
  danger: '#F06A54',
  dangerBg: '#361310',
  dangerText: '#FFDAD4',
  info: '#7CA3FF',
  infoBg: '#16214A',
  infoText: '#DCE7FF',
  demoBg: '#2D1527',
  demoBorder: '#DF69AC',
  demoText: '#FCE4F2',
  disabledBg: '#212545',
  disabledText: '#9197BF',
  focusRing: BAUHAUS_PIGMENTS.saffron,
};

/**
 * Backward-compatible palette exports.
 */
export const LIGHT_PALETTE: ColorPalette = GALLERY_CREAM_PALETTE;
export const DARK_PALETTE: ColorPalette = INDIGO_DARKROOM_PALETTE;

export function getPalette(mode: ThemeMode, highContrast?: boolean): ColorPalette {
  if (highContrast || mode === 'dark') {
    return INDIGO_DARKROOM_PALETTE;
  }
  return GALLERY_CREAM_PALETTE;
}

export const FONT_FAMILIES = {
  display: Platform.select({
    web: '"Instrument Serif", Georgia, "Times New Roman", serif',
    ios: 'Georgia',
    android: 'serif',
    default: 'Georgia, serif',
  }),
  sans: Platform.select({
    web: '"IBM Plex Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    ios: 'System',
    android: 'sans-serif',
    default: 'sans-serif',
  }),
  mono: Platform.select({
    web: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    ios: 'Menlo',
    android: 'monospace',
    default: 'monospace',
  }),
} as const;

export const TEXT_SCALE_FACTORS: Record<ExtendedTextScaleOption, number> = {
  standard: 1.0,
  large: 1.2,
  extraLarge: 1.4,
  maximum: 1.65,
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

/**
 * Architectural Bauhaus radii: crisp, minimal corners.
 */
export const RADII = {
  none: 0,
  sm: 4,
  md: 6,
  lg: 8,
  xl: 12,
  pill: 999,
} as const;

export const BORDER_WIDTHS = {
  thin: 1.5,
  strong: 2,
  heavy: 3,
} as const;

export const SHADOW_OFFSETS = {
  none: 0,
  sm: 2,
  md: 4,
  lg: 6,
} as const;

export const MIN_TOUCH_TARGET = 52;
export const DOCK_TOUCH_TARGET = 48;
export const PRIMARY_SCAN_HEIGHT = 128;

export function scaledFont(base: number, scale: ExtendedTextScaleOption): number {
  const factor = TEXT_SCALE_FACTORS[scale] ?? 1.0;
  return Math.round(base * factor);
}

/**
 * Hard offset Bauhaus gallery shadow (4px 4px 0 #181512 by default).
 */
export function getGalleryShadow(
  palette: ColorPalette,
  offset: number = SHADOW_OFFSETS.md
): ViewStyle {
  if (offset <= 0) {
    return {};
  }
  return {
    shadowColor: palette.shadow,
    shadowOffset: { width: offset, height: offset },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: offset,
  };
}

/**
 * Keyboard focus indicator for web accessibility.
 */
export function getWebFocusStyle(
  palette: ColorPalette,
  focused: boolean
): ViewStyle {
  if (Platform.OS !== 'web' || !focused) {
    return {};
  }
  return {
    outlineWidth: 3,
    outlineStyle: 'solid',
    outlineColor: palette.focusRing,
    outlineOffset: 2,
  } as ViewStyle;
}
