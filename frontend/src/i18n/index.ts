import { ar } from '@/src/i18n/ar';
import { bn } from '@/src/i18n/bn';
import { en, TranslationKeys } from '@/src/i18n/en';
import { es } from '@/src/i18n/es';
import { fr } from '@/src/i18n/fr';
import { hi } from '@/src/i18n/hi';
import { id } from '@/src/i18n/id';
import { pt } from '@/src/i18n/pt';
import { ur } from '@/src/i18n/ur';
import { zh } from '@/src/i18n/zh';
import { AppLanguage } from '@/src/types/api';

const DICTIONARIES: Record<AppLanguage, TranslationKeys> = {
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

export function getTranslations(language: AppLanguage): TranslationKeys {
  return DICTIONARIES[language] ?? en;
}

export function interpolate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : `{${key}}`
  );
}
