import React from 'react';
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
import { MIN_TOUCH_TARGET, RADII, scaledFont, SPACING } from '@/src/theme/tokens';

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
  iconSize = 24,
  disabled = false,
  loading = false,
  minHeight = MIN_TOUCH_TARGET + 4,
  accessibilityHint,
  style,
  fullWidth = true,
  testID,
}: AccessibleButtonProps) {
  const { palette, settings } = useApp();
  const isDisabled = disabled || loading;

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
          border: palette.accent,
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

  return (
    <Pressable
      testID={testID}
      onPress={handlePress}
      disabled={isDisabled}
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
          borderWidth: variant === 'ghost' ? 1.5 : 2,
          opacity: pressed ? 0.85 : 1,
          transform: [{ scale: pressed ? 0.985 : 1 }],
          width: fullWidth ? '100%' : undefined,
        },
        style,
      ]}
    >
      <View style={styles.contentRow}>
        {loading ? (
          <ActivityIndicator size="small" color={colors.fg} style={styles.icon} />
        ) : icon ? (
          <Ionicons name={icon} size={iconSize} color={colors.fg} style={styles.icon} />
        ) : null}
        <View style={styles.textWrap}>
          <Text
            style={[
              styles.label,
              {
                color: colors.fg,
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
    borderRadius: RADII.lg,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    marginRight: SPACING.sm,
  },
  textWrap: {
    alignItems: 'center',
    flexShrink: 1,
  },
  label: {
    fontWeight: '700',
    textAlign: 'center',
  },
  subtitle: {
    marginTop: 2,
    opacity: 0.9,
    textAlign: 'center',
  },
});
