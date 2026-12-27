import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AccessibleButton } from '@/src/components/AccessibleButton';
import { LanguageSelector } from '@/src/components/LanguageSelector';
import { useApp } from '@/src/context/AppContext';
import {
  BAUHAUS_PIGMENTS,
  BORDER_WIDTHS,
  FONT_FAMILIES,
  getGalleryShadow,
  RADII,
  scaledFont,
  SHADOW_OFFSETS,
  SPACING,
} from '@/src/theme/tokens';

export default function OnboardingScreen() {
  const { palette, settings, t, setOnboardingCompleted } = useApp();
  const [step, setStep] = useState(0);

  const steps = [
    {
      icon: 'camera' as const,
      color: BAUHAUS_PIGMENTS.cobalt,
      title: t.onboarding.stepScanTitle,
      body: t.onboarding.stepScanBody,
      note: null,
    },
    {
      icon: 'volume-high' as const,
      color: BAUHAUS_PIGMENTS.emerald,
      title: t.onboarding.stepSpeakTitle,
      body: t.onboarding.stepSpeakBody,
      note: null,
    },
    {
      icon: 'shield-checkmark' as const,
      color: BAUHAUS_PIGMENTS.saffron,
      title: t.onboarding.stepPrivacyTitle,
      body: t.onboarding.stepPrivacyBody,
      note: t.onboarding.stepPermissionsNote,
    },
  ];

  const current = steps[step];
  const isLast = step === steps.length - 1;

  const finishOnboarding = () => {
    setOnboardingCompleted(true);
    router.replace('/');
  };

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: palette.background }]}
      edges={['top', 'bottom', 'left', 'right']}
    >
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.topRow}>
          <Text
            accessibilityRole="header"
            style={[
              styles.appName,
              {
                color: palette.text,
                fontFamily: FONT_FAMILIES.display,
                fontSize: scaledFont(24, settings.textScale),
              },
            ]}
          >
            {t.onboarding.title}
          </Text>
          <AccessibleButton
            label={t.onboarding.skip}
            variant="ghost"
            fullWidth={false}
            onPress={finishOnboarding}
            accessibilityHint={t.onboarding.skip}
          />
        </View>

        <Text
          style={[
            styles.subtitle,
            {
              color: palette.textSecondary,
              fontSize: scaledFont(15, settings.textScale),
            },
          ]}
        >
          {t.onboarding.subtitle}
        </Text>

        <LanguageSelector />

        <View
          style={[
            styles.card,
            {
              backgroundColor: palette.surface,
              borderColor: palette.borderStrong,
              borderWidth: BORDER_WIDTHS.strong,
            },
            getGalleryShadow(palette, SHADOW_OFFSETS.lg),
          ]}
        >
          <View style={[styles.iconBadge, { backgroundColor: current.color, borderColor: palette.borderStrong }]}>
            <Ionicons name={current.icon} size={30} color={BAUHAUS_PIGMENTS.cream} />
          </View>

          <Text
            style={[
              styles.stepCounter,
              {
                color: palette.textSecondary,
                fontFamily: FONT_FAMILIES.mono,
                fontSize: scaledFont(12, settings.textScale),
              },
            ]}
          >
            {`${step + 1} / ${steps.length}`}
          </Text>

          <Text
            accessibilityRole="header"
            style={[
              styles.stepTitle,
              {
                color: palette.text,
                fontFamily: FONT_FAMILIES.display,
                fontSize: scaledFont(22, settings.textScale),
              },
            ]}
          >
            {current.title}
          </Text>

          <Text
            style={[
              styles.stepBody,
              {
                color: palette.text,
                fontSize: scaledFont(16, settings.textScale),
              },
            ]}
          >
            {current.body}
          </Text>

          {current.note ? (
            <View
              style={[
                styles.noteBox,
                { backgroundColor: palette.infoBg, borderColor: palette.info },
              ]}
            >
              <Text
                style={[
                  styles.noteText,
                  {
                    color: palette.infoText,
                    fontSize: scaledFont(13, settings.textScale),
                  },
                ]}
              >
                {current.note}
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.actionsRow}>
          <AccessibleButton
            label={isLast ? t.onboarding.getStarted : t.onboarding.next}
            icon={isLast ? 'checkmark-circle' : 'arrow-forward'}
            variant="primary"
            onPress={() => {
              if (isLast) {
                finishOnboarding();
              } else {
                setStep((s) => s + 1);
              }
            }}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  scrollContent: {
    padding: SPACING.lg,
    paddingBottom: SPACING.xxxl,
    gap: SPACING.lg,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  appName: {
    flex: 1,
    fontWeight: '800',
  },
  subtitle: {
    lineHeight: 22,
  },
  card: {
    borderRadius: RADII.md,
    padding: SPACING.xl,
    gap: SPACING.md,
  },
  iconBadge: {
    width: 60,
    height: 60,
    borderRadius: RADII.sm,
    borderWidth: BORDER_WIDTHS.thin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCounter: {
    fontWeight: '700',
  },
  stepTitle: {
    fontWeight: '800',
  },
  stepBody: {
    lineHeight: 24,
  },
  noteBox: {
    borderWidth: 1.5,
    borderRadius: RADII.sm,
    padding: SPACING.md,
  },
  noteText: {
    lineHeight: 20,
    fontWeight: '600',
  },
  actionsRow: {
    gap: SPACING.sm,
  },
});
