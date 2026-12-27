jest.mock('@expo/vector-icons', () => ({
  Ionicons: 'Ionicons',
}));

jest.mock('expo-speech', () => ({
  speak: jest.fn(),
  stop: jest.fn(),
  pause: jest.fn(),
  resume: jest.fn(),
}));

import { AccessibilityDock } from '@/src/components/AccessibilityDock';
import { MockBackendBanner } from '@/src/components/MockBackendBanner';
import {
  BAUHAUS_PIGMENTS,
  DOCK_TOUCH_TARGET,
  GALLERY_CREAM_PALETTE,
  getPalette,
  INDIGO_DARKROOM_PALETTE,
  MIN_TOUCH_TARGET,
  scaledFont,
  TEXT_SCALE_FACTORS,
} from '@/src/theme/tokens';

describe('Bauhaus Gallery theme & accessibility primitives', () => {
  test('Gallery Cream and Indigo Darkroom palettes match Bauhaus specification', () => {
    expect(GALLERY_CREAM_PALETTE.mode).toBe('cream');
    expect(GALLERY_CREAM_PALETTE.background).toBe('#FAF4E8');
    expect(GALLERY_CREAM_PALETTE.surface).toBe('#F2E9D8');
    expect(GALLERY_CREAM_PALETTE.text).toBe('#181512');

    expect(INDIGO_DARKROOM_PALETTE.mode).toBe('darkroom');
    expect(INDIGO_DARKROOM_PALETTE.background).toBe('#101226');
    expect(INDIGO_DARKROOM_PALETTE.surface).toBe('#1A1D3A');
    expect(INDIGO_DARKROOM_PALETTE.text).toBe('#FAF4E8');

    expect(BAUHAUS_PIGMENTS.cobalt).toBe('#1E4FD6');
    expect(BAUHAUS_PIGMENTS.saffron).toBe('#E8A317');
    expect(BAUHAUS_PIGMENTS.vermilion).toBe('#D6452E');
    expect(BAUHAUS_PIGMENTS.emerald).toBe('#137A63');
    expect(BAUHAUS_PIGMENTS.plum).toBe('#9E2A6B');

    expect(getPalette('light', false)).toBe(GALLERY_CREAM_PALETTE);
    expect(getPalette('light', true)).toBe(INDIGO_DARKROOM_PALETTE);
    expect(getPalette('dark', false)).toBe(INDIGO_DARKROOM_PALETTE);
  });

  test('scaledFont scales monotonically across standard, large, extraLarge, and maximum', () => {
    expect(TEXT_SCALE_FACTORS).toEqual({
      standard: 1.0,
      large: 1.2,
      extraLarge: 1.4,
      maximum: 1.65,
    });
    const sizes = (['standard', 'large', 'extraLarge', 'maximum'] as const).map((s) =>
      scaledFont(20, s)
    );
    expect(sizes).toEqual([20, 24, 28, 33]);
  });

  test('touch target minimums meet >= 48dp accessibility threshold and components export cleanly', () => {
    expect(DOCK_TOUCH_TARGET).toBeGreaterThanOrEqual(48);
    expect(MIN_TOUCH_TARGET).toBeGreaterThanOrEqual(48);
    expect(typeof MockBackendBanner).toBe('function');
    expect(typeof AccessibilityDock).toBe('function');
  });
});
