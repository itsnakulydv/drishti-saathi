import { en, TranslationKeys } from '@/src/i18n/en';
import { hi } from '@/src/i18n/hi';
import { AppLanguage } from '@/src/types/api';

const DICTIONARIES: Record<AppLanguage, TranslationKeys> = {
  en,
  hi,
};

export function getTranslations(language: AppLanguage): TranslationKeys {
  return DICTIONARIES[language] ?? en;
}

export function interpolate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : `{${key}}`
  );
}
