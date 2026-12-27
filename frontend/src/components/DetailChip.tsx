import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '@/src/context/AppContext';
import { RADII, scaledFont, SPACING } from '@/src/theme/tokens';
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
      ]}
    >
      <View
        style={[
          styles.iconWrap,
          {
            backgroundColor: palette.accentMuted,
            borderColor: palette.borderStrong,
          },
        ]}
      >
        <Ionicons name={icon} size={20} color={palette.accent} />
      </View>

      <View style={styles.textWrap}>
        <Text
          style={[
            styles.label,
            {
              color: palette.textSecondary,
              fontSize: scaledFont(12, settings.textScale),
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
    borderWidth: 1.5,
    borderRadius: RADII.md,
    padding: SPACING.md,
    gap: SPACING.md,
  },
  iconWrap: {
    width: 42,
    height: 42,
    borderRadius: RADII.md,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    flex: 1,
  },
  label: {
    fontWeight: '800',
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  value: {
    fontWeight: '700',
    lineHeight: 24,
  },
});
