import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '@/src/context/AppContext';
import { RADII, scaledFont, SPACING } from '@/src/theme/tokens';

interface UncertaintyCardProps {
  items: string[];
  compact?: boolean;
}

export function UncertaintyCard({ items, compact = false }: UncertaintyCardProps) {
  const { palette, settings, t } = useApp();

  if (!items || items.length === 0) {
    return null;
  }

  return (
    <View
      accessible
      accessibilityRole="alert"
      accessibilityLabel={`${t.results.uncertaintyTitle}. ${items.join('. ')}`}
      style={[
        styles.container,
        {
          backgroundColor: palette.warningBg,
          borderColor: palette.warning,
          padding: compact ? SPACING.md : SPACING.lg,
        },
      ]}
    >
      <View style={styles.headerRow}>
        <Ionicons name="warning" size={22} color={palette.warning} style={styles.icon} />
        <Text
          style={[
            styles.title,
            {
              color: palette.warningText,
              fontSize: scaledFont(compact ? 14 : 16, settings.textScale),
            },
          ]}
        >
          {t.results.uncertaintyTitle}
        </Text>
      </View>

      {!compact ? (
        <Text
          style={[
            styles.note,
            {
              color: palette.warningText,
              fontSize: scaledFont(13, settings.textScale),
            },
          ]}
        >
          {t.results.uncertaintyNote}
        </Text>
      ) : null}

      <View style={styles.list}>
        {items.map((item, idx) => (
          <Text
            key={`u-${idx}`}
            style={[
              styles.item,
              {
                color: palette.warningText,
                fontSize: scaledFont(compact ? 13 : 15, settings.textScale),
              },
            ]}
          >
            • {item}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 2,
    borderRadius: RADII.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.xs,
  },
  icon: {
    marginRight: SPACING.sm,
  },
  title: {
    fontWeight: '800',
    flexShrink: 1,
  },
  note: {
    marginBottom: SPACING.sm,
    lineHeight: 20,
    opacity: 0.95,
  },
  list: {
    gap: 4,
  },
  item: {
    lineHeight: 22,
    fontWeight: '600',
  },
});
