import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '@/src/context/AppContext';
import {
  BORDER_WIDTHS,
  FONT_FAMILIES,
  getGalleryShadow,
  RADII,
  scaledFont,
  SHADOW_OFFSETS,
  SPACING,
} from '@/src/theme/tokens';

interface EmptyStateProps {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
  tone?: 'neutral' | 'danger' | 'warning';
  children?: React.ReactNode;
}

export function EmptyState({
  icon,
  title,
  body,
  tone = 'neutral',
  children,
}: EmptyStateProps) {
  const { palette, settings } = useApp();

  const colors = (() => {
    switch (tone) {
      case 'danger':
        return {
          bg: palette.dangerBg,
          border: palette.danger,
          icon: palette.danger,
          text: palette.dangerText,
        };
      case 'warning':
        return {
          bg: palette.warningBg,
          border: palette.warning,
          icon: palette.warning,
          text: palette.warningText,
        };
      default:
        return {
          bg: palette.surface,
          border: palette.borderStrong,
          icon: palette.accent,
          text: palette.text,
        };
    }
  })();

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.bg,
          borderColor: colors.border,
        },
        getGalleryShadow(palette, SHADOW_OFFSETS.md),
      ]}
    >
      <View
        style={[
          styles.iconFrame,
          {
            backgroundColor: palette.background,
            borderColor: colors.border,
          },
        ]}
      >
        <Ionicons name={icon} size={32} color={colors.icon} />
      </View>
      <Text
        accessibilityRole="header"
        style={[
          styles.title,
          {
            color: colors.text,
            fontFamily: FONT_FAMILIES.display,
            fontSize: scaledFont(21, settings.textScale),
          },
        ]}
      >
        {title}
      </Text>
      <Text
        style={[
          styles.body,
          {
            color: tone === 'neutral' ? palette.textSecondary : colors.text,
            fontFamily: FONT_FAMILIES.sans,
            fontSize: scaledFont(15, settings.textScale),
          },
        ]}
      >
        {body}
      </Text>
      {children ? <View style={styles.actions}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: BORDER_WIDTHS.strong,
    borderRadius: RADII.md,
    padding: SPACING.xl,
    alignItems: 'center',
  },
  iconFrame: {
    width: 60,
    height: 60,
    borderRadius: RADII.sm,
    borderWidth: BORDER_WIDTHS.strong,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.md,
  },
  title: {
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: SPACING.xs,
  },
  body: {
    textAlign: 'center',
    lineHeight: 22,
  },
  actions: {
    width: '100%',
    marginTop: SPACING.lg,
    gap: SPACING.sm,
  },
});
