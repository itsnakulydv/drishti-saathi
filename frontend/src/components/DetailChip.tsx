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
import { DetailCategory, ImportantDetail } from '@/src/types/api';

const CATEGORY_ICONS: Record<DetailCategory, keyof typeof Ionicons.glyphMap> = {
  date: 'calendar',
  time: 'time',
  room: 'business',
  price: 'pricetag',
  location: 'location',
  instruction: 'list',
  phone: 'call',
  general: 'information-circle',
};

interface DetailChipProps {
  detail: ImportantDetail;
}

export function DetailChip({ detail }: DetailChipProps) {
  const { palette, settings, t } = useApp();
  const categoryName = t.results.categories[detail.category];
  const labelText = detail.label || categoryName;
  const icon = CATEGORY_ICONS[detail.category];

  const pigmentColor = (() => {
    switch (detail.category) {
      case 'date':
      case 'time':
        return palette.cobalt;
      case 'room':
      case 'location':
        return palette.emerald;
      case 'price':
        return palette.saffron;
      case 'instruction':
        return palette.vermilion;
      case 'phone':
        return palette.plum;
      default:
        return palette.accent;
    }
  })();

  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={`${labelText}: ${detail.value}`}
      style={[
        styles.card,
        {
          backgroundColor: palette.surfaceElevated,
          borderColor: palette.borderStrong,
        },
        getGalleryShadow(palette, SHADOW_OFFSETS.sm),
      ]}
    >
      <View
        style={[
          styles.iconWrap,
          {
            backgroundColor: palette.background,
            borderColor: pigmentColor,
          },
        ]}
      >
        <Ionicons name={icon} size={20} color={pigmentColor} />
      </View>

      <View style={styles.textWrap}>
        <Text
          style={[
            styles.label,
            {
              color: palette.textSecondary,
              fontFamily: FONT_FAMILIES.mono,
              fontSize: scaledFont(11, settings.textScale),
            },
          ]}
        >
          {labelText.toUpperCase()}
        </Text>
        <Text
          style={[
            styles.value,
            {
              color: palette.text,
              fontFamily: FONT_FAMILIES.sans,
              fontSize: scaledFont(17, settings.textScale),
            },
          ]}
        >
          {detail.value}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: BORDER_WIDTHS.thin,
    borderRadius: RADII.md,
    padding: SPACING.md,
    gap: SPACING.md,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: RADII.sm,
    borderWidth: BORDER_WIDTHS.strong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    flex: 1,
  },
  label: {
    fontWeight: '700',
    letterSpacing: 0.7,
    marginBottom: 2,
  },
  value: {
    fontWeight: '700',
    lineHeight: 24,
  },
});
