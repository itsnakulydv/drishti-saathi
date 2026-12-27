import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '@/src/context/AppContext';
import { speakText, stopSpeaking } from '@/src/services/speech';
import {
  BORDER_WIDTHS,
  DOCK_TOUCH_TARGET,
  ExtendedTextScaleOption,
  FONT_FAMILIES,
  getGalleryShadow,
  getWebFocusStyle,
  RADII,
  scaledFont,
  SPACING,
} from '@/src/theme/tokens';
import { TextScaleOption } from '@/src/types/api';

const SCALE_ORDER: ExtendedTextScaleOption[] = [
  'standard',
  'large',
  'extraLarge',
  'maximum',
];

interface AccessibilityDockProps {
  /** Optional callback to speak the active screen's summary. */
  onSpeakSummary?: () => void;
  /** Fallback text to speak when onSpeakSummary is not provided. */
  summaryText?: string;
  /** Whether speech is currently playing. */
  isSpeaking?: boolean;
  /** Optional compact layout for smaller viewports. */
  compact?: boolean;
}

interface DockButtonProps {
  label: string;
  shortLabel: string;
  icon?: keyof typeof Ionicons.glyphMap;
  active?: boolean;
  disabled?: boolean;
  accessibilityHint?: string;
  onPress: () => void;
  accentColor?: string;
  testID?: string;
}

function DockButton({
  label,
  shortLabel,
  icon,
  active = false,
  disabled = false,
  accessibilityHint,
  onPress,
  accentColor,
  testID,
}: DockButtonProps) {
  const { palette, settings } = useApp();
  const [focused, setFocused] = useState(false);

  const bg = disabled
    ? palette.disabledBg
    : active
      ? accentColor || palette.accent
      : palette.surfaceElevated;
  const fg = disabled
    ? palette.disabledText
    : active
      ? palette.accentText
      : palette.text;

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled, selected: active }}
      style={({ pressed }) => [
        styles.dockBtn,
        {
          backgroundColor: bg,
          borderColor: palette.borderStrong,
          opacity: pressed && !disabled ? 0.85 : 1,
        },
        getWebFocusStyle(palette, focused),
      ]}
    >
      {icon ? <Ionicons name={icon} size={18} color={fg} /> : null}
      <Text
        numberOfLines={1}
        style={[
          styles.dockBtnText,
          {
            color: fg,
            fontFamily: FONT_FAMILIES.mono,
            fontSize: scaledFont(12, settings.textScale),
          },
        ]}
      >
        {shortLabel}
      </Text>
    </Pressable>
  );
}

/**
 * Persistent Bauhaus Accessibility Control Dock (>=48dp targets).
 * Controls: Invert Cream <-> Darkroom, Type Scale A-/A/A+, Motion Full <-> Reduced,
 * Blueprint Grid toggle, and Speak Active Summary.
 */
export function AccessibilityDock({
  onSpeakSummary,
  summaryText,
  isSpeaking = false,
  compact = false,
}: AccessibilityDockProps) {
  const { palette, settings, t, setThemeMode, setTextScale } = useApp();

  // Safely read extended context fields added by @i18n-voice
  const appExt = useApp() as unknown as {
    setHighContrast?: (val: boolean) => void;
    setReducedMotion?: (val: boolean) => void;
    setBlueprintGrid?: (val: boolean) => void;
  };
  const settingsExt = settings as unknown as {
    highContrast?: boolean;
    reducedMotion?: boolean;
    blueprintGrid?: boolean;
  };
  const tExt = t as unknown as {
    accessibilityDock?: {
      dockLabel?: string;
      invert?: string;
      invertHint?: string;
      decreaseText?: string;
      resetText?: string;
      increaseText?: string;
      motion?: string;
      motionReduced?: string;
      motionFull?: string;
      grid?: string;
      speak?: string;
      speakHint?: string;
    };
  };

  const isDarkroom = Boolean(settingsExt.highContrast) || settings.themeMode === 'dark';
  const isReducedMotion = Boolean(settingsExt.reducedMotion);
  const isGridVisible = Boolean(settingsExt.blueprintGrid);

  const currentScale: ExtendedTextScaleOption = settings.textScale;
  const scaleIdx = Math.max(0, SCALE_ORDER.indexOf(currentScale));

  const handleToggleInvert = () => {
    const nextDark = !isDarkroom;
    if (appExt.setHighContrast) {
      appExt.setHighContrast(nextDark);
    }
    setThemeMode(nextDark ? 'dark' : 'light');
  };

  const handleDecreaseScale = () => {
    if (scaleIdx > 0) {
      setTextScale(SCALE_ORDER[scaleIdx - 1] as TextScaleOption);
    }
  };

  const handleResetScale = () => {
    setTextScale('standard');
  };

  const handleIncreaseScale = () => {
    if (scaleIdx < SCALE_ORDER.length - 1) {
      setTextScale(SCALE_ORDER[scaleIdx + 1] as TextScaleOption);
    }
  };

  const handleToggleMotion = () => {
    appExt.setReducedMotion?.(!isReducedMotion);
  };

  const handleToggleGrid = () => {
    appExt.setBlueprintGrid?.(!isGridVisible);
  };

  const handleSpeak = () => {
    if (onSpeakSummary) {
      onSpeakSummary();
      return;
    }
    if (isSpeaking) {
      stopSpeaking();
      return;
    }
    const textToRead = summaryText || `${t.appName}. ${t.tagline}`;
    speakText(textToRead, {
      language: settings.language,
      rate: settings.speechRate,
    });
  };

  const labels = tExt.accessibilityDock;

  return (
    <View
      accessibilityRole="toolbar"
      accessibilityLabel={labels?.dockLabel || 'Accessibility Controls'}
      style={[
        styles.dock,
        {
          backgroundColor: palette.surface,
          borderColor: palette.borderStrong,
          padding: compact ? SPACING.xs : SPACING.sm,
        },
        getGalleryShadow(palette, 3),
      ]}
    >
      <DockButton
        testID="dock-invert"
        icon={isDarkroom ? 'sunny' : 'contrast'}
        shortLabel={labels?.invert || (isDarkroom ? 'CREAM' : 'DARK')}
        label={`${labels?.invert || 'Invert contrast'}: ${isDarkroom ? 'Indigo Darkroom' : 'Gallery Cream'}`}
        accessibilityHint={labels?.invertHint || 'Switch between Gallery Cream and Indigo Darkroom high contrast'}
        active={isDarkroom}
        onPress={handleToggleInvert}
      />

      <View style={styles.scaleGroup}>
        <DockButton
          testID="dock-scale-down"
          shortLabel="A-"
          label={labels?.decreaseText || 'Decrease text size'}
          disabled={scaleIdx <= 0}
          onPress={handleDecreaseScale}
        />
        <DockButton
          testID="dock-scale-reset"
          shortLabel={
            currentScale === 'standard'
              ? 'A'
              : currentScale === 'large'
                ? 'A+'
                : currentScale === 'extraLarge'
                  ? 'A++'
                  : 'MAX'
          }
          label={`${labels?.resetText || 'Reset text size'}: ${currentScale}`}
          active={currentScale !== 'standard'}
          onPress={handleResetScale}
        />
        <DockButton
          testID="dock-scale-up"
          shortLabel="A+"
          label={labels?.increaseText || 'Increase text size'}
          disabled={scaleIdx >= SCALE_ORDER.length - 1}
          onPress={handleIncreaseScale}
        />
      </View>

      <DockButton
        testID="dock-motion"
        icon={isReducedMotion ? 'pause-circle-outline' : 'aperture-outline'}
        shortLabel={isReducedMotion ? (labels?.motionReduced || 'REDUCED') : (labels?.motionFull || 'MOTION')}
        label={`${labels?.motion || 'Motion'}: ${isReducedMotion ? 'Reduced' : 'Full'}`}
        active={isReducedMotion}
        onPress={handleToggleMotion}
      />

      <DockButton
        testID="dock-grid"
        icon="grid-outline"
        shortLabel={labels?.grid || 'GRID'}
        label={`${labels?.grid || 'Blueprint Grid'}: ${isGridVisible ? 'On' : 'Off'}`}
        active={isGridVisible}
        onPress={handleToggleGrid}
      />

      <DockButton
        testID="dock-speak"
        icon={isSpeaking ? 'stop-circle' : 'volume-high'}
        shortLabel={labels?.speak || 'SPEAK'}
        label={labels?.speak || 'Speak active summary'}
        accessibilityHint={labels?.speakHint || 'Read aloud the current screen summary'}
        active={isSpeaking}
        accentColor={palette.emerald}
        onPress={handleSpeak}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  dock: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.xs + 2,
    borderWidth: BORDER_WIDTHS.strong,
    borderRadius: RADII.md,
    ...(Platform.OS === 'web' ? { zIndex: 20 } : {}),
  },
  scaleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  dockBtn: {
    minHeight: DOCK_TOUCH_TARGET,
    minWidth: DOCK_TOUCH_TARGET,
    paddingHorizontal: SPACING.sm + 2,
    borderWidth: BORDER_WIDTHS.thin,
    borderRadius: RADII.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  dockBtnText: {
    fontWeight: '700',
    letterSpacing: 0.4,
  },
});
