import { AppLanguage, LanguageOption, TextDirection } from '@/src/types/api';

export interface LanguageMetadata {
  code: AppLanguage;
  name: string;
  nativeName: string;
  rank: number;
  locale: string;
  script: string;
  direction: TextDirection;
  ttsLocale: string;
  ocrNote: string;
}

export const SUPPORTED_LANGUAGES: readonly LanguageMetadata[] = [
  {
    code: 'en',
    name: 'English',
    nativeName: 'English',
    rank: 1,
    locale: 'en-US',
    script: 'Latn',
    direction: 'ltr',
    ttsLocale: 'en-US',
    ocrNote: 'Latin script (eng)',
  },
  {
    code: 'zh',
    name: 'Mandarin Chinese',
    nativeName: '中文（普通话）',
    rank: 2,
    locale: 'zh-CN',
    script: 'Hans',
    direction: 'ltr',
    ttsLocale: 'zh-CN',
    ocrNote: 'Simplified Chinese (chi_sim)',
  },
  {
    code: 'hi',
    name: 'Hindi',
    nativeName: 'हिन्दी',
    rank: 3,
    locale: 'hi-IN',
    script: 'Deva',
    direction: 'ltr',
    ttsLocale: 'hi-IN',
    ocrNote: 'Devanagari script (hin)',
  },
  {
    code: 'es',
    name: 'Spanish',
    nativeName: 'Español',
    rank: 4,
    locale: 'es-419',
    script: 'Latn',
    direction: 'ltr',
    ttsLocale: 'es-419',
    ocrNote: 'Latin script (spa)',
  },
  {
    code: 'ar',
    name: 'Standard Arabic',
    nativeName: 'العربية الفصحى',
    rank: 5,
    locale: 'ar',
    script: 'Arab',
    direction: 'rtl',
    ttsLocale: 'ar',
    ocrNote: 'Arabic script, RTL (ara)',
  },
  {
    code: 'fr',
    name: 'French',
    nativeName: 'Français',
    rank: 6,
    locale: 'fr-FR',
    script: 'Latn',
    direction: 'ltr',
    ttsLocale: 'fr-FR',
    ocrNote: 'Latin script (fra)',
  },
  {
    code: 'bn',
    name: 'Bengali',
    nativeName: 'বাংলা',
    rank: 7,
    locale: 'bn-BD',
    script: 'Beng',
    direction: 'ltr',
    ttsLocale: 'bn-BD',
    ocrNote: 'Bengali script (ben)',
  },
  {
    code: 'pt',
    name: 'Portuguese',
    nativeName: 'Português',
    rank: 8,
    locale: 'pt-BR',
    script: 'Latn',
    direction: 'ltr',
    ttsLocale: 'pt-BR',
    ocrNote: 'Latin script (por)',
  },
  {
    code: 'id',
    name: 'Indonesian',
    nativeName: 'Bahasa Indonesia',
    rank: 9,
    locale: 'id-ID',
    script: 'Latn',
    direction: 'ltr',
    ttsLocale: 'id-ID',
    ocrNote: 'Latin script (ind)',
  },
  {
    code: 'ur',
    name: 'Urdu',
    nativeName: 'اردو',
    rank: 10,
    locale: 'ur-PK',
    script: 'Arab',
    direction: 'rtl',
    ttsLocale: 'ur-PK',
    ocrNote: 'Urdu script, RTL (urd)',
  },
] as const;

export const LANGUAGE_MAP: Record<AppLanguage, LanguageMetadata> = SUPPORTED_LANGUAGES.reduce(
  (acc, item) => {
    acc[item.code] = item;
    return acc;
  },
  {} as Record<AppLanguage, LanguageMetadata>
);

export function isSupportedLanguage(code: unknown): code is AppLanguage {
  return typeof code === 'string' && Object.prototype.hasOwnProperty.call(LANGUAGE_MAP, code);
}

export function getLanguageMetadata(code: AppLanguage): LanguageMetadata {
  return LANGUAGE_MAP[code] ?? LANGUAGE_MAP.en;
}

export function isRTLLanguage(code: AppLanguage): boolean {
  return getLanguageMetadata(code).direction === 'rtl';
}

export function getFallbackLanguageOptions(): LanguageOption[] {
  return SUPPORTED_LANGUAGES.map((item) => ({
    code: item.code,
    name: item.name,
    native_name: item.nativeName,
    rank: item.rank,
    locale: item.locale,
    script: item.script,
    direction: item.direction,
    tts_locale: item.ttsLocale,
    ocr_available: true,
  }));
}
