import React, { useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '@/src/context/AppContext';
import { interpolate } from '@/src/i18n';
import { getLanguageMetadata, SUPPORTED_LANGUAGES } from '@/src/i18n/languages';
import { announceForScreenReader } from '@/src/services/speech';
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
import { AppLanguage } from '@/src/types/api';

interface LanguageSelectorProps {
  onChanged?: (lang: AppLanguage) => void;
  compact?: boolean;
}

export function LanguageSelector({ onChanged, compact = false }: LanguageSelectorProps) {
  const { palette, settings, setLanguage, t, isRTL, supportedLanguages } = useApp();
  const [query, setQuery] = useState('');
  const [focusedCode, setFocusedCode] = useState<string | null>(null);
  const [searchFocused, setSearchFocused] = useState(false);

  const ocrAvailabilityByCode = useMemo(() => {
    const map: Partial<Record<AppLanguage, boolean>> = {};
    for (const item of supportedLanguages) {
      map[item.code] = item.ocr_available;
    }
    return map;
  }, [supportedLanguages]);

  const filteredLanguages = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SUPPORTED_LANGUAGES;
    return SUPPORTED_LANGUAGES.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.nativeName.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        item.locale.toLowerCase().includes(q)
    );
  }, [query]);

  const handleSelect = (lang: AppLanguage) => {
    if (lang === settings.language) return;
    if (Platform.OS !== 'web') {
      void Haptics.selectionAsync();
    }
    setLanguage(lang);
    const meta = getLanguageMetadata(lang);
    announceForScreenReader(
      interpolate(t.languageSelectedNotice, { language: meta.nativeName })
    );
    onChanged?.(lang);
  };

  return (
    <View
      style={styles.wrapper}
      accessibilityRole="radiogroup"
      accessibilityLabel={t.languageLabel}
    >
      <View style={[styles.headerRow, isRTL && styles.rowReverse]}>
        <Text
          style={[
            styles.heading,
            {
              color: palette.textSecondary,
              fontSize: scaledFont(13, settings.textScale),
              fontFamily: FONT_FAMILIES.mono,
              textAlign: isRTL ? 'right' : 'left',
            },
          ]}
        >
          {t.languageLabel} ({SUPPORTED_LANGUAGES.length})
        </Text>
        <Text
          style={[
            styles.activeBadge,
            {
              color: palette.accentText,
              backgroundColor: palette.accent,
              borderColor: palette.borderStrong,
              fontSize: scaledFont(12, settings.textScale),
              fontFamily: FONT_FAMILIES.mono,
            },
          ]}
        >
          {getLanguageMetadata(settings.language).nativeName}
        </Text>
      </View>

      {!compact ? (
        <View
          style={[
            styles.searchBox,
            isRTL && styles.rowReverse,
            {
              backgroundColor: palette.surface,
              borderColor: searchFocused ? palette.focusRing : palette.borderStrong,
            },
            getWebFocusStyle(palette, searchFocused),
          ]}
        >
          <Ionicons
            name="search"
            size={18}
            color={palette.textSecondary}
            style={isRTL ? styles.searchIconRtl : styles.searchIcon}
          />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t.languageSearchPlaceholder}
            placeholderTextColor={palette.textSecondary}
            accessibilityLabel={t.languageSearchPlaceholder}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            style={[
              styles.searchInput,
              {
                color: palette.text,
                fontSize: scaledFont(15, settings.textScale),
                fontFamily: FONT_FAMILIES.sans,
                textAlign: isRTL ? 'right' : 'left',
                writingDirection: isRTL ? 'rtl' : 'ltr',
              },
            ]}
          />
          {query.length > 0 ? (
            <Pressable
              onPress={() => setQuery('')}
              accessibilityRole="button"
              accessibilityLabel={t.settings.clear}
              style={styles.clearBtn}
            >
              <Ionicons name="close-circle" size={20} color={palette.textSecondary} />
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {filteredLanguages.length === 0 ? (
        <View
          style={[
            styles.emptyBox,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
            },
          ]}
        >
          <Text
            style={{
              color: palette.textSecondary,
              fontSize: scaledFont(15, settings.textScale),
              fontFamily: FONT_FAMILIES.sans,
              textAlign: isRTL ? 'right' : 'left',
            }}
          >
            {t.languageNoResults}
          </Text>
        </View>
      ) : (
        <View style={[styles.grid, isRTL && styles.rowReverse]}>
          {filteredLanguages.map((opt) => {
            const selected = settings.language === opt.code;
            const isOptRtl = opt.direction === 'rtl';
            const ocrReady = ocrAvailabilityByCode[opt.code];

            return (
              <Pressable
                key={opt.code}
                onPress={() => handleSelect(opt.code)}
                onFocus={() => setFocusedCode(opt.code)}
                onBlur={() => setFocusedCode((prev) => (prev === opt.code ? null : prev))}
                accessibilityRole="radio"
                accessibilityLabel={`${opt.nativeName} (${opt.name})`}
                accessibilityHint={opt.ocrNote}
                accessibilityState={{ selected, checked: selected }}
                style={[
                  styles.option,
                  isOptRtl && styles.rowReverse,
                  {
                    backgroundColor: selected ? palette.accent : palette.surface,
                    borderColor:
                      focusedCode === opt.code
                        ? palette.focusRing
                        : selected
                          ? palette.borderStrong
                          : palette.border,
                  },
                  selected ? getGalleryShadow(palette, SHADOW_OFFSETS.sm) : null,
                  getWebFocusStyle(palette, focusedCode === opt.code),
                ]}
              >
                <View style={[styles.optionMain, isOptRtl && styles.optionMainRtl]}>
                  <Text
                    style={[
                      styles.nativeText,
                      {
                        color: selected ? palette.accentText : palette.text,
                        fontSize: scaledFont(16, settings.textScale),
                        fontFamily: FONT_FAMILIES.sans,
                        fontWeight: selected ? '800' : '700',
                        textAlign: isOptRtl ? 'right' : 'left',
                        writingDirection: isOptRtl ? 'rtl' : 'ltr',
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {opt.nativeName}
                  </Text>
                  <Text
                    style={[
                      styles.metaText,
                      {
                        color: selected ? palette.accentText : palette.textSecondary,
                        fontSize: scaledFont(12, settings.textScale),
                        fontFamily: FONT_FAMILIES.mono,
                        textAlign: isOptRtl ? 'right' : 'left',
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {opt.name} · {opt.locale}
                    {ocrReady === false ? ' (OCR fallback)' : ''}
                  </Text>
                </View>

                <View style={[styles.badgesRow, isOptRtl && styles.rowReverse]}>
                  {isOptRtl ? (
                    <View
                      style={[
                        styles.rtlPill,
                        {
                          borderColor: selected ? palette.accentText : palette.borderStrong,
                          backgroundColor: selected ? 'transparent' : palette.surfaceElevated,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          color: selected ? palette.accentText : palette.text,
                          fontSize: scaledFont(10, settings.textScale),
                          fontFamily: FONT_FAMILIES.mono,
                          fontWeight: '700',
                        }}
                      >
                        {t.languageRtlBadge}
                      </Text>
                    </View>
                  ) : null}
                  {selected ? (
                    <Ionicons name="checkmark-circle" size={20} color={palette.accentText} />
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.xs + 2,
    gap: SPACING.sm,
  },
  rowReverse: {
    flexDirection: 'row-reverse',
  },
  heading: {
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.7,
  },
  activeBadge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 2,
    borderWidth: BORDER_WIDTHS.thin,
    borderRadius: RADII.sm,
    fontWeight: '700',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: MIN_TOUCH_TARGET,
    borderWidth: BORDER_WIDTHS.strong,
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.md,
    marginBottom: SPACING.sm,
  },
  searchIcon: {
    marginRight: SPACING.sm,
  },
  searchIconRtl: {
    marginLeft: SPACING.sm,
  },
  searchInput: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET - 4,
    paddingVertical: SPACING.xs,
  },
  clearBtn: {
    minWidth: MIN_TOUCH_TARGET,
    minHeight: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBox: {
    borderWidth: BORDER_WIDTHS.strong,
    borderRadius: RADII.md,
    padding: SPACING.md,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  option: {
    flexGrow: 1,
    flexBasis: '48%',
    minWidth: 210,
    minHeight: MIN_TOUCH_TARGET + 8,
    borderWidth: BORDER_WIDTHS.strong,
    borderRadius: RADII.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    gap: SPACING.sm,
  },
  optionMain: {
    flex: 1,
    alignItems: 'flex-start',
  },
  optionMainRtl: {
    alignItems: 'flex-end',
  },
  nativeText: {
    marginBottom: 2,
  },
  metaText: {
    opacity: 0.9,
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  rtlPill: {
    borderWidth: BORDER_WIDTHS.thin,
    borderRadius: RADII.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
});
