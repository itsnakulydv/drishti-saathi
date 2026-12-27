import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '@/src/context/AppContext';
import {
  BORDER_WIDTHS,
  DOCK_TOUCH_TARGET,
  FONT_FAMILIES,
  getGalleryShadow,
  getWebFocusStyle,
  RADII,
  scaledFont,
  SHADOW_OFFSETS,
  SPACING,
} from '@/src/theme/tokens';

interface SectionCardProps {
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
  children: React.ReactNode;
  highlighted?: boolean;
  onReadAloud?: () => void;
  readAloudLabel?: string;
}

export function SectionCard({
  title,
  icon,
  children,
  highlighted = false,
  onReadAloud,
  readAloudLabel,
}: SectionCardProps) {
  const { palette, settings, t } = useApp();
  const [listenFocused, setListenFocused] = useState(false);

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: highlighted ? palette.accentMuted : palette.surface,
          borderColor: highlighted ? palette.accent : palette.borderStrong,
          borderWidth: BORDER_WIDTHS.strong,
        },
        getGalleryShadow(palette, SHADOW_OFFSETS.md),
      ]}
    >
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <View
            style={[
              styles.iconBadge,
              {
                backgroundColor: highlighted ? palette.accent : palette.surfaceElevated,
                borderColor: palette.borderStrong,
              },
            ]}
          >
            <Ionicons
              name={icon}
              size={20}
              color={highlighted ? palette.accentText : palette.text}
            />
          </View>
          <Text
            accessibilityRole="header"
            style={[
              styles.title,
              {
                color: palette.text,
                fontFamily: FONT_FAMILIES.display,
                fontSize: scaledFont(20, settings.textScale),
              },
            ]}
          >
            {title}
          </Text>
        </View>

        {onReadAloud ? (
          <Pressable
            onPress={onReadAloud}
            onFocus={() => setListenFocused(true)}
            onBlur={() => setListenFocused(false)}
            accessibilityRole="button"
            accessibilityLabel={readAloudLabel || `${t.results.readSection}: ${title}`}
            accessibilityHint={t.results.readSection}
            style={({ pressed }) => [
              styles.listenBtn,
              {
                backgroundColor: palette.surfaceElevated,
                borderColor: palette.borderStrong,
                opacity: pressed ? 0.8 : 1,
              },
              getWebFocusStyle(palette, listenFocused),
            ]}
          >
            <Ionicons name="volume-high" size={20} color={palette.accent} />
          </Pressable>
        ) : null}
      </View>

      <View
        style={[
          styles.rule,
          { backgroundColor: highlighted ? palette.accent : palette.border },
        ]}
      />

      <View style={styles.body}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADII.md,
    padding: SPACING.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.sm,
    gap: SPACING.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: SPACING.sm,
  },
  iconBadge: {
    width: 34,
    height: 34,
    borderRadius: RADII.sm,
    borderWidth: BORDER_WIDTHS.thin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontWeight: '700',
    flexShrink: 1,
  },
  rule: {
    height: 1.5,
    marginBottom: SPACING.md,
    opacity: 0.35,
  },
  listenBtn: {
    width: DOCK_TOUCH_TARGET,
    height: DOCK_TOUCH_TARGET,
    borderRadius: RADII.sm,
    borderWidth: BORDER_WIDTHS.thin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    gap: SPACING.sm,
  },
});
