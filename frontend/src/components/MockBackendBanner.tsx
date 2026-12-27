import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '@/src/context/AppContext';
import { RADII, scaledFont, SPACING } from '@/src/theme/tokens';

interface MockBackendBannerProps {
  compact?: boolean;
}

/**
 * High-contrast, TalkBack/VoiceOver-accessible warning banner shown when
 * the connected backend is running in simulated/mock AI mode (AI_PROVIDER=mock).
 * Distinct from frontend Demo Mode (DemoBanner).
 */
export function MockBackendBanner({ compact = false }: MockBackendBannerProps) {
  const { palette, settings, t } = useApp();

  return (
    <View
      accessible
      accessibilityRole="alert"
      accessibilityLabel={`${t.mockBackend.bannerTitle}. ${t.mockBackend.bannerBody}`}
      style={[
        styles.container,
        {
          backgroundColor: palette.warningBg,
          borderColor: palette.warning,
          paddingVertical: compact ? SPACING.sm : SPACING.md,
        },
      ]}
    >
      <View style={styles.headerRow}>
        <Ionicons
          name="warning"
          size={20}
          color={palette.warningText}
          style={styles.icon}
        />
        <Text
          style={[
            styles.title,
            {
              color: palette.warningText,
              fontSize: scaledFont(14, settings.textScale),
            },
          ]}
        >
          {t.mockBackend.bannerTitle}
        </Text>
      </View>
      {!compact ? (
        <Text
          style={[
            styles.body,
            {
              color: palette.warningText,
              fontSize: scaledFont(13, settings.textScale),
            },
          ]}
        >
          {t.mockBackend.bannerBody}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 2,
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  icon: {
    marginRight: SPACING.sm,
  },
  title: {
    fontWeight: '800',
    flexShrink: 1,
    letterSpacing: 0.3,
  },
  body: {
    marginTop: SPACING.xs,
    lineHeight: 20,
  },
});
