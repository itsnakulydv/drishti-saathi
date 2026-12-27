import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '@/src/context/AppContext';
import {
  BAUHAUS_PIGMENTS,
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

/**
 * Expandable 6-phase Drishti Saathi roadmap accordion.
 */
export function RoadmapAccordion() {
  const { palette, settings, t } = useApp();
  const [openPhase, setOpenPhase] = useState<number | null>(6);
  const [focusedPhase, setFocusedPhase] = useState<number | null>(null);

  const phases = [
    {
      num: 1,
      color: BAUHAUS_PIGMENTS.cobalt,
      heading: `01 · ${t.scan.title}`,
      summary: t.onboarding.stepScanBody,
    },
    {
      num: 2,
      color: BAUHAUS_PIGMENTS.emerald,
      heading: `02 · ${t.results.extractedTextTitle}`,
      summary: `${t.scan.ocrMeshToggle} · ${t.results.importantDetailsTitle}`,
    },
    {
      num: 3,
      color: BAUHAUS_PIGMENTS.saffron,
      heading: `03 · ${t.results.spokenControls}`,
      summary: t.onboarding.stepSpeakBody,
    },
    {
      num: 4,
      color: BAUHAUS_PIGMENTS.plum,
      heading: `04 · ${t.ask.title}`,
      summary: t.ask.emptyBody,
    },
    {
      num: 5,
      color: BAUHAUS_PIGMENTS.vermilion,
      heading: `05 · ${t.languageLabel} (10) & RTL`,
      summary: t.onboarding.subtitle,
    },
    {
      num: 6,
      color: BAUHAUS_PIGMENTS.cobalt,
      heading: `06 · ${t.settings.accessibilitySection}`,
      summary: t.onboarding.stepPrivacyBody,
    },
  ];

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: palette.surface,
          borderColor: palette.borderStrong,
          borderWidth: BORDER_WIDTHS.strong,
        },
        getGalleryShadow(palette, SHADOW_OFFSETS.md),
      ]}
    >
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
        {t.home.roadmapTitle}
      </Text>

      <View style={styles.list}>
        {phases.map((phase) => {
          const expanded = openPhase === phase.num;
          return (
            <View
              key={phase.num}
              style={[
                styles.item,
                {
                  backgroundColor: palette.background,
                  borderColor: palette.borderStrong,
                },
              ]}
            >
              <Pressable
                onPress={() => setOpenPhase(expanded ? null : phase.num)}
                onFocus={() => setFocusedPhase(phase.num)}
                onBlur={() => setFocusedPhase(null)}
                accessibilityRole="button"
                accessibilityLabel={phase.heading}
                accessibilityHint={phase.summary}
                accessibilityState={{ expanded }}
                style={({ pressed }) => [
                  styles.trigger,
                  { opacity: pressed ? 0.85 : 1 },
                  getWebFocusStyle(palette, focusedPhase === phase.num),
                ]}
              >
                <View style={[styles.swatch, { backgroundColor: phase.color }]} />
                <Text
                  style={[
                    styles.itemTitle,
                    {
                      color: palette.text,
                      fontSize: scaledFont(14, settings.textScale),
                    },
                  ]}
                >
                  {phase.heading}
                </Text>
                <Ionicons
                  name={expanded ? 'chevron-up' : 'chevron-down'}
                  size={18}
                  color={palette.textSecondary}
                />
              </Pressable>

              {expanded ? (
                <Text
                  style={[
                    styles.itemBody,
                    {
                      color: palette.textSecondary,
                      fontSize: scaledFont(13, settings.textScale),
                    },
                  ]}
                >
                  {phase.summary}
                </Text>
              ) : null}
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADII.md,
    padding: SPACING.md,
    gap: SPACING.md,
  },
  title: {
    fontWeight: '800',
  },
  list: {
    gap: SPACING.xs + 2,
  },
  item: {
    borderWidth: 1.5,
    borderRadius: RADII.sm,
    overflow: 'hidden',
  },
  trigger: {
    minHeight: DOCK_TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.sm + 2,
    gap: SPACING.sm,
  },
  swatch: {
    width: 8,
    height: 20,
    borderRadius: 2,
  },
  itemTitle: {
    flex: 1,
    fontWeight: '700',
  },
  itemBody: {
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.sm + 2,
    lineHeight: 20,
  },
});
