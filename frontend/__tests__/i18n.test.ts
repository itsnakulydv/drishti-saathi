import { ar } from '@/src/i18n/ar';
import { bn } from '@/src/i18n/bn';
import { en, TranslationKeys } from '@/src/i18n/en';
import { es } from '@/src/i18n/es';
import { fr } from '@/src/i18n/fr';
import { hi } from '@/src/i18n/hi';
import { id } from '@/src/i18n/id';
import { getTranslations, interpolate } from '@/src/i18n';
import { isRTLLanguage, SUPPORTED_LANGUAGES } from '@/src/i18n/languages';
import { pt } from '@/src/i18n/pt';
import { ur } from '@/src/i18n/ur';
import { zh } from '@/src/i18n/zh';
import { AppLanguage } from '@/src/types/api';

const ALL_DICTIONARIES: Record<AppLanguage, TranslationKeys> = {
  en,
  zh,
  hi,
  es,
  ar,
  fr,
  bn,
  pt,
  id,
  ur,
};

function collectKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  return Object.keys(obj).flatMap((key) => {
    const full = prefix ? `${prefix}.${key}` : key;
    const value = obj[key];
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return collectKeys(value as Record<string, unknown>, full);
    }
    return [full];
  });
}

function collectLeafStrings(obj: Record<string, unknown>, prefix = ''): Array<[string, string]> {
  return Object.keys(obj).flatMap((key) => {
    const full = prefix ? `${prefix}.${key}` : key;
    const value = obj[key];
    if (typeof value === 'string') {
      return [[full, value]];
    }
    if (Array.isArray(value)) {
      return value.map((item, idx) => [`${full}[${idx}]`, String(item)] as [string, string]);
    }
    if (value && typeof value === 'object') {
      return collectLeafStrings(value as Record<string, unknown>, full);
    }
    return [];
  });
}

function hasScriptRange(text: string, start: string, end: string): boolean {
  return Array.from(text).some((ch) => ch >= start && ch <= end);
}

describe('10-language i18n & RTL parity', () => {
  const enKeys = collectKeys(en as unknown as Record<string, unknown>).sort();

  test.each(Object.keys(ALL_DICTIONARIES) as AppLanguage[])(
    '%s dictionary has identical keys, zero empty strings, and no silent English fallback',
    (lang) => {
      const dict = getTranslations(lang);
      const keys = collectKeys(dict as unknown as Record<string, unknown>).sort();
      expect(keys).toEqual(enKeys);
      expect(dict.ask.quickQuestions.length).toBe(en.ask.quickQuestions.length);

      const leaves = collectLeafStrings(dict as unknown as Record<string, unknown>);
      for (const [path, value] of leaves) {
        expect(value.trim().length).toBeGreaterThan(0);
        if (path === '') {
          throw new Error('Unexpected empty path');
        }
      }

      if (lang !== 'en') {
        expect(dict.tagline).not.toBe(en.tagline);
        expect(dict.results.actionSummaryTitle).not.toBe(en.results.actionSummaryTitle);
        expect(dict.settings.title).not.toBe(en.settings.title);
      }
    }
  );

  test('non-Latin dictionaries use their native scripts', () => {
    expect(hasScriptRange(zh.results.actionSummaryTitle, '\u4e00', '\u9fff')).toBe(true);
    expect(hasScriptRange(hi.results.actionSummaryTitle, '\u0900', '\u097f')).toBe(true);
    expect(hasScriptRange(ar.results.actionSummaryTitle, '\u0600', '\u06ff')).toBe(true);
    expect(hasScriptRange(bn.results.actionSummaryTitle, '\u0980', '\u09ff')).toBe(true);
    expect(hasScriptRange(ur.results.actionSummaryTitle, '\u0600', '\u06ff')).toBe(true);
  });

  test('SUPPORTED_LANGUAGES has 10 entries in rank order with ar/ur marked rtl and others ltr', () => {
    expect(SUPPORTED_LANGUAGES).toHaveLength(10);
    expect(SUPPORTED_LANGUAGES.map((l) => l.code)).toEqual([
      'en',
      'zh',
      'hi',
      'es',
      'ar',
      'fr',
      'bn',
      'pt',
      'id',
      'ur',
    ]);
    for (const lang of SUPPORTED_LANGUAGES) {
      if (lang.code === 'ar' || lang.code === 'ur') {
        expect(lang.direction).toBe('rtl');
        expect(isRTLLanguage(lang.code)).toBe(true);
      } else {
        expect(lang.direction).toBe('ltr');
        expect(isRTLLanguage(lang.code)).toBe(false);
      }
    }
  });

  test('interpolate replaces template variables cleanly', () => {
    expect(interpolate('Saved {count} items', { count: 4 })).toBe('Saved 4 items');
    expect(interpolate('Keep {missing}', {})).toBe('Keep {missing}');
  });
});
