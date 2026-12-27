import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '@/src/context/AppContext';
import { MIN_TOUCH_TARGET, RADII, scaledFont, SPACING } from '@/src/theme/tokens';
import { ScanResult } from '@/src/types/api';
import { formatRelativeTime } from '@/src/utils/details';

interface RecentScanItemProps {
  scan: ScanResult;
  onPress: () => void;
}

export function RecentScanItem({ scan, onPress }: RecentScanItemProps) {
  const { palette, settings, t } = useApp();
  const timeLabel = formatRelativeTime(scan.createdAt, settings.language);
  const headline = scan.actionSummary || scan.description || scan.extractedText;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${scan.isDemo ? `${t.demo.badge}. ` : ''}${headline}. ${timeLabel}`}
      accessibilityHint={t.home.lastScanHint}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: palette.surface,
          borderColor: scan.isDemo ? palette.demoBorder : palette.border,
          opacity: pressed ? 0.82 : 1,
        },
      ]}
    >
      {scan.imageUri ? (
        <Image source={{ uri: scan.imageUri }} style={styles.thumb} accessibilityIgnoresInvertColors />
      ) : (
        <View
          style={[
            styles.thumbPlaceholder,
            { backgroundColor: palette.surfaceElevated, borderColor: palette.border },
          ]}
        >
          <Ionicons name="image-outline" size={24} color={palette.textSecondary} />
        </View>
      )}

      <View style={styles.body}>
        <View style={styles.metaRow}>
          <Text
            style={[
              styles.metaText,
              {
                color: palette.textSecondary,
                fontSize: scaledFont(12, settings.textScale),
              },
            ]}
          >
            {scan.language === 'hi' ? 'हिन्दी' : 'EN'} • {timeLabel}
          </Text>
          {scan.isDemo ? (
            <View
              style={[
                styles.demoTag,
                { backgroundColor: palette.demoBg, borderColor: palette.demoBorder },
              ]}
            >
              <Text
                style={[
                  styles.demoTagText,
                  {
                    color: palette.demoText,
                    fontSize: scaledFont(11, settings.textScale),
                  },
                ]}
              >
                {t.demo.badge}
              </Text>
            </View>
          ) : null}
        </View>

        <Text
          numberOfLines={2}
          style={[
            styles.headline,
            {
              color: palette.text,
              fontSize: scaledFont(15, settings.textScale),
            },
          ]}
        >
          {headline}
        </Text>
      </View>

      <Ionicons name="chevron-forward" size={22} color={palette.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: MIN_TOUCH_TARGET + 20,
    borderWidth: 1.5,
    borderRadius: RADII.lg,
    padding: SPACING.md,
    gap: SPACING.md,
  },
  thumb: {
    width: 58,
    height: 58,
    borderRadius: RADII.md,
    backgroundColor: '#222',
  },
  thumbPlaceholder: {
    width: 58,
    height: 58,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
    gap: 4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    flexWrap: 'wrap',
  },
  metaText: {
    fontWeight: '700',
  },
  demoTag: {
    borderWidth: 1,
    borderRadius: RADII.sm,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  demoTagText: {
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  headline: {
    fontWeight: '600',
    lineHeight: 21,
  },
});
