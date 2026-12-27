import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '@/src/context/AppContext';
import { RADII, scaledFont, SPACING } from '@/src/theme/tokens';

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
          border: palette.border,
          icon: palette.textSecondary,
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
      ]}
    >
      <Ionicons name={icon} size={36} color={colors.icon} style={styles.icon} />
      <Text
        accessibilityRole="header"
        style={[
          styles.title,
          {
            color: colors.text,
            fontSize: scaledFont(18, settings.textScale),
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
    borderWidth: 2,
    borderStyle: 'solid',
    borderRadius: RADII.lg,
    padding: SPACING.xl,
    alignItems: 'center',
  },
  icon: {
    marginBottom: SPACING.sm,
  },
  title: {
    fontWeight: '800',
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
