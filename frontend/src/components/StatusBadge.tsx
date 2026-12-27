import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '@/src/context/AppContext';
import { RADII, scaledFont, SPACING } from '@/src/theme/tokens';
import { BackendAiMode, BackendStatus } from '@/src/types/api';

interface StatusBadgeProps {
  status: BackendStatus;
  aiMode?: BackendAiMode | null;
  onPress?: () => void;
}

/**
 * Displays server status using icon + border + text label (never color alone).
 */
export function StatusBadge({ status, aiMode, onPress }: StatusBadgeProps) {
  const { palette, settings, t } = useApp();

  const meta = (() => {
    switch (status) {
      case 'online': {
        if (aiMode === 'mock') {
          return {
            bg: palette.warningBg,
            border: palette.warning,
            fg: palette.warningText,
            icon: 'warning' as const,
            label: t.status.onlineMock,
          };
        }
        return {
          bg: palette.successBg,
          border: palette.success,
          fg: palette.successText,
          icon: 'checkmark-circle' as const,
          label: aiMode === 'antigravity_cli' ? t.status.onlineLive : t.status.online,
        };
      }
      case 'offline':
        return {
          bg: palette.dangerBg,
          border: palette.danger,
          fg: palette.dangerText,
          icon: 'cloud-offline' as const,
          label: t.status.offline,
        };
      case 'demo':
        return {
          bg: palette.demoBg,
          border: palette.demoBorder,
          fg: palette.demoText,
          icon: 'flask' as const,
          label: t.status.demo,
        };
      case 'checking':
      default:
        return {
          bg: palette.infoBg,
          border: palette.info,
          fg: palette.infoText,
          icon: 'sync' as const,
          label: t.status.checking,
        };
    }
  })();

  const content = (
    <View
      style={[
        styles.pill,
        {
          backgroundColor: meta.bg,
          borderColor: meta.border,
        },
      ]}
    >
      <Ionicons name={meta.icon} size={16} color={meta.fg} style={styles.icon} />
      <Text
        style={[
          styles.label,
          {
            color: meta.fg,
            fontSize: scaledFont(13, settings.textScale),
          },
        ]}
      >
        {meta.label}
      </Text>
    </View>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${meta.label}. Tap to refresh`}
        style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}
      >
        {content}
      </Pressable>
    );
  }

  return (
    <View accessible accessibilityRole="text" accessibilityLabel={meta.label}>
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderWidth: 1.5,
    borderRadius: RADII.pill,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs + 2,
  },
  icon: {
    marginRight: 6,
  },
  label: {
    fontWeight: '700',
  },
});
