import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '@/src/context/AppContext';
import { announceForScreenReader } from '@/src/services/speech';
import { MIN_TOUCH_TARGET, RADII, scaledFont, SPACING } from '@/src/theme/tokens';
import { AppLanguage } from '@/src/types/api';

interface LanguageSelectorProps {
  onChanged?: (lang: AppLanguage) => void;
}

export function LanguageSelector({ onChanged }: LanguageSelectorProps) {
  const { palette, settings, setLanguage, t } = useApp();

  const handleSelect = (lang: AppLanguage) => {
    if (lang === settings.language) return;
    if (Platform.OS !== 'web') {
      void Haptics.selectionAsync();
    }
    setLanguage(lang);
    announceForScreenReader(lang === 'hi' ? 'भाषा हिन्दी चुनी गई' : 'Language set to English');
    onChanged?.(lang);
  };

  const options: { code: AppLanguage; label: string; a11y: string }[] = [
    { code: 'en', label: 'English', a11y: 'English language' },
    { code: 'hi', label: 'हिन्दी', a11y: 'Hindi language' },
  ];

  return (
    <View style={styles.wrapper} accessibilityRole="radiogroup" accessibilityLabel={t.languageLabel}>
      <Text
        style={[
          styles.heading,
          {
            color: palette.textSecondary,
            fontSize: scaledFont(13, settings.textScale),
          },
        ]}
      >
        {t.languageLabel}
      </Text>
      <View
        style={[
          styles.track,
          {
            backgroundColor: palette.surface,
            borderColor: palette.border,
          },
        ]}
      >
        {options.map((opt) => {
          const selected = settings.language === opt.code;
          return (
            <Pressable
              key={opt.code}
              onPress={() => handleSelect(opt.code)}
              accessibilityRole="radio"
              accessibilityLabel={opt.a11y}
              accessibilityState={{ selected, checked: selected }}
              style={[
                styles.option,
                {
                  backgroundColor: selected ? palette.accent : 'transparent',
                  borderColor: selected ? palette.accent : 'transparent',
                },
              ]}
            >
              {selected ? (
                <Ionicons
                  name="checkmark-circle"
                  size={18}
                  color={palette.accentText}
                  style={styles.check}
                />
              ) : null}
              <Text
                style={[
                  styles.optionText,
                  {
                    color: selected ? palette.accentText : palette.text,
                    fontSize: scaledFont(16, settings.textScale),
                    fontWeight: selected ? '800' : '600',
                  },
                ]}
              >
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
  },
  heading: {
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: SPACING.xs + 2,
  },
  track: {
    flexDirection: 'row',
    borderWidth: 2,
    borderRadius: RADII.lg,
    padding: 4,
    gap: 4,
  },
  option: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: RADII.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.md,
  },
  check: {
    marginRight: 6,
  },
  optionText: {
    textAlign: 'center',
  },
});
