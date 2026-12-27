import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '@/src/context/AppContext';
import { RADII, scaledFont, SPACING } from '@/src/theme/tokens';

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

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: highlighted ? palette.accentMuted : palette.surface,
          borderColor: highlighted ? palette.borderStrong : palette.border,
          borderWidth: highlighted ? 2.5 : 1.5,
        },
      ]}
    >
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <Ionicons
            name={icon}
            size={22}
            color={highlighted ? palette.accent : palette.text}
            style={styles.icon}
          />
          <Text
            accessibilityRole="header"
            style={[
              styles.title,
              {
                color: palette.text,
                fontSize: scaledFont(17, settings.textScale),
              },
            ]}
          >
            {title}
          </Text>
        </View>

        {onReadAloud ? (
          <Pressable
            onPress={onReadAloud}
            accessibilityRole="button"
            accessibilityLabel={readAloudLabel || `${t.results.readSection}: ${title}`}
            hitSlop={8}
            style={({ pressed }) => [
              styles.listenBtn,
              {
                backgroundColor: palette.surfaceElevated,
                borderColor: palette.border,
                opacity: pressed ? 0.75 : 1,
              },
            ]}
          >
            <Ionicons name="volume-high" size={18} color={palette.accent} />
          </Pressable>
        ) : null}
      </View>

      <View style={styles.body}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADII.lg,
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
  },
  icon: {
    marginRight: SPACING.sm,
  },
  title: {
    fontWeight: '800',
    flexShrink: 1,
  },
  listenBtn: {
    width: 40,
    height: 40,
    borderRadius: RADII.pill,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    gap: SPACING.sm,
  },
});
