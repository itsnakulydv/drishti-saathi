import React, { useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '@/src/context/AppContext';
import {
  BORDER_WIDTHS,
  FONT_FAMILIES,
  getGalleryShadow,
  getWebFocusStyle,
  MIN_TOUCH_TARGET,
  RADII,
  scaledFont,
  SHADOW_OFFSETS,
  SPACING,
} from '@/src/theme/tokens';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'demo';

interface AccessibleButtonProps {
  label: string;
  subtitle?: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: keyof typeof Ionicons.glyphMap;
  iconSize?: number;
  disabled?: boolean;
  loading?: boolean;
  minHeight?: number;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
  fullWidth?: boolean;
  testID?: string;
}

export function AccessibleButton({
  label,
  subtitle,
  onPress,
  variant = 'primary',
  icon,
  iconSize = 22,
  disabled = false,
  loading = false,
  minHeight = MIN_TOUCH_TARGET + 4,
  accessibilityHint,
  style,
  fullWidth = true,
  testID,
}: AccessibleButtonProps) {
  const { palette, settings } = useApp();
  const [focused, setFocused] = useState(false);
  const isDisabled = disabled || loading;
  const reducedMotion = Boolean(
    (settings as unknown as { reducedMotion?: boolean }).reducedMotion
  );

  const colors = (() => {
    if (isDisabled) {
      return {
        bg: palette.disabledBg,
        border: palette.border,
        fg: palette.disabledText,
      };
    }
    switch (variant) {
      case 'primary':
        return {
          bg: palette.accent,
          border: palette.borderStrong,
          fg: palette.accentText,
        };
      case 'secondary':
        return {
          bg: palette.surfaceElevated,
          border: palette.borderStrong,
          fg: palette.text,
        };
      case 'danger':
        return {
          bg: palette.dangerBg,
          border: palette.danger,
          fg: palette.dangerText,
        };
      case 'demo':
        return {
          bg: palette.demoBg,
          border: palette.demoBorder,
          fg: palette.demoText,
        };
      case 'ghost':
        return {
          bg: 'transparent',
          border: palette.border,
          fg: palette.text,
        };
    }
  })();

  const handlePress = () => {
    if (isDisabled) return;
    if (Platform.OS !== 'web') {
      void Haptics.impactAsync(
        variant === 'primary'
          ? Haptics.ImpactFeedbackStyle.Medium
          : Haptics.ImpactFeedbackStyle.Light
      );
    }
    onPress();
  };

  const hasShadow = !isDisabled && variant !== 'ghost';

  return (
    <Pressable
      testID={testID}
      onPress={handlePress}
      disabled={isDisabled}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${label}. ${subtitle}` : label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        {
          minHeight,
          backgroundColor: colors.bg,
          borderColor: colors.border,
          borderWidth: variant === 'ghost' ? BORDER_WIDTHS.thin : BORDER_WIDTHS.strong,
          opacity: pressed && !isDisabled ? 0.92 : 1,
          transform:
            pressed && !isDisabled && !reducedMotion
              ? [{ translateX: 2 }, { translateY: 2 }]
              : [],
          width: fullWidth ? '100%' : undefined,
        },
        hasShadow
          ? getGalleryShadow(
              palette,
              pressed && !reducedMotion ? SHADOW_OFFSETS.sm : SHADOW_OFFSETS.md
            )
          : undefined,
        getWebFocusStyle(palette, focused),
        style,
      ]}
    >
      <View style={styles.contentRow}>
        {loading ? (
          <ActivityIndicator size="small" color={colors.fg} />
        ) : icon ? (
          <Ionicons name={icon} size={iconSize} color={colors.fg} />
        ) : null}
        <View style={styles.textWrap}>
          <Text
            style={[
              styles.label,
              {
                color: colors.fg,
                fontFamily: FONT_FAMILIES.sans,
                fontSize: scaledFont(17, settings.textScale),
              },
            ]}
          >
            {label}
          </Text>
          {subtitle ? (
            <Text
              style={[
                styles.subtitle,
                {
                  color: colors.fg,
                  fontFamily: FONT_FAMILIES.sans,
                  fontSize: scaledFont(13, settings.textScale),
                },
              ]}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  textWrap: {
    alignItems: 'center',
    flexShrink: 1,
  },
  label: {
    fontWeight: '700',
    textAlign: 'center',
    letterSpacing: 0.2,
  },
  subtitle: {
    marginTop: 2,
    opacity: 0.9,
    textAlign: 'center',
  },
});
