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

interface DemoBannerProps {
  compact?: boolean;
}

/**
 * High-contrast, non-color-only banner shown whenever sample/demo data is displayed.
 */
export function DemoBanner({ compact = false }: DemoBannerProps) {
  const { palette, settings, t } = useApp();

  return (
    <View
      accessible
      accessibilityRole="alert"
      accessibilityLabel={`${t.demo.bannerTitle}. ${t.demo.bannerBody}`}
      style={[
        styles.container,
        {
          backgroundColor: palette.demoBg,
          borderColor: palette.demoBorder,
          paddingVertical: compact ? SPACING.sm : SPACING.md,
        },
        getGalleryShadow(palette, SHADOW_OFFSETS.sm),
      ]}
    >
      <View style={styles.headerRow}>
        <Ionicons name="flask" size={20} color={palette.demoText} />
        <Text
          style={[
            styles.title,
            {
              color: palette.demoText,
              fontFamily: FONT_FAMILIES.mono,
              fontSize: scaledFont(13, settings.textScale),
            },
          ]}
        >
          {t.demo.bannerTitle}
        </Text>
      </View>
      {!compact ? (
        <Text
          style={[
            styles.body,
            {
              color: palette.demoText,
              fontFamily: FONT_FAMILIES.sans,
              fontSize: scaledFont(13, settings.textScale),
            },
          ]}
        >
          {t.demo.bannerBody}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: BORDER_WIDTHS.strong,
    borderStyle: 'dashed',
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  title: {
    fontWeight: '800',
    flexShrink: 1,
    letterSpacing: 0.4,
  },
  body: {
    marginTop: SPACING.xs,
    lineHeight: 20,
  },
});
