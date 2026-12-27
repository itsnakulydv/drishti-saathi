import React, { useState } from 'react';
import { I18nManager, Image, Pressable, StyleSheet, Text, View } from 'react-native';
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
import { ScanResult } from '@/src/types/api';
import { formatRelativeTime } from '@/src/utils/details';

interface RecentScanItemProps {
  scan: ScanResult;
  onPress: () => void;
}

export function RecentScanItem({ scan, onPress }: RecentScanItemProps) {
  const { palette, settings, t } = useApp();
  const [focused, setFocused] = useState(false);
  const isRTL = Boolean((useApp() as unknown as { isRTL?: boolean }).isRTL) || I18nManager.isRTL;
  const timeLabel = formatRelativeTime(
    scan.createdAt,
    settings.language === 'hi' ? 'hi' : 'en'
  );
  const headline = scan.actionSummary || scan.description || scan.extractedText;

  return (
    <Pressable
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      accessibilityRole="button"
      accessibilityLabel={`${scan.isDemo ? `${t.demo.badge}. ` : ''}${headline}. ${timeLabel}`}
      accessibilityHint={t.home.lastScanHint}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: palette.surface,
          borderColor: scan.isDemo ? palette.demoBorder : palette.borderStrong,
          opacity: pressed ? 0.9 : 1,
        },
        getGalleryShadow(palette, SHADOW_OFFSETS.sm),
        getWebFocusStyle(palette, focused),
      ]}
    >
      {scan.imageUri ? (
        <Image
          source={{ uri: scan.imageUri }}
          style={[styles.thumb, { borderColor: palette.borderStrong }]}
          accessibilityIgnoresInvertColors
        />
      ) : (
        <View
          style={[
            styles.thumbPlaceholder,
            { backgroundColor: palette.surfaceElevated, borderColor: palette.borderStrong },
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
                fontFamily: FONT_FAMILIES.mono,
                fontSize: scaledFont(11, settings.textScale),
              },
            ]}
          >
            {scan.language.toUpperCase()} • {timeLabel}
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
                    fontFamily: FONT_FAMILIES.mono,
                    fontSize: scaledFont(10, settings.textScale),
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
              fontFamily: FONT_FAMILIES.sans,
              fontSize: scaledFont(15, settings.textScale),
            },
          ]}
        >
          {headline}
        </Text>
      </View>

      <Ionicons
        name={isRTL ? 'chevron-back' : 'chevron-forward'}
        size={22}
        color={palette.text}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: MIN_TOUCH_TARGET + 20,
    borderWidth: BORDER_WIDTHS.thin,
    borderRadius: RADII.md,
    padding: SPACING.md,
    gap: SPACING.md,
  },
  thumb: {
    width: 58,
    height: 58,
    borderRadius: RADII.sm,
    borderWidth: BORDER_WIDTHS.thin,
    backgroundColor: '#181512',
  },
  thumbPlaceholder: {
    width: 58,
    height: 58,
    borderRadius: RADII.sm,
    borderWidth: BORDER_WIDTHS.thin,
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
    letterSpacing: 0.4,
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
