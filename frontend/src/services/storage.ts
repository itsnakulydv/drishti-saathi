import AsyncStorage from '@react-native-async-storage/async-storage';
import { isSupportedLanguage } from '@/src/i18n/languages';
import { AppSettings, ScanResult, TextScaleOption } from '@/src/types/api';

const SETTINGS_KEY = '@drishti_saathi/settings_v1';
const RECENT_SCANS_KEY = '@drishti_saathi/recent_scans_v1';
export const MAX_RECENT_SCANS = 10;

export const DEFAULT_SETTINGS: AppSettings = {
  language: 'en',
  themeMode: 'light',
  textScale: 'standard',
  autoSpeak: true,
  speechRate: 'normal',
  demoMode: false,
  highContrast: false,
  reducedMotion: false,
  blueprintGrid: false,
  onboardingCompleted: false,
};

function parseTextScale(value: unknown): TextScaleOption {
  if (
    value === 'large' ||
    value === 'extraLarge' ||
    value === 'maximum' ||
    value === 'standard'
  ) {
    return value;
  }
  return 'standard';
}

export async function loadSettings(): Promise<AppSettings> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    const highContrast =
      typeof parsed.highContrast === 'boolean'
        ? parsed.highContrast
        : parsed.themeMode === 'dark';

    return {
      language: isSupportedLanguage(parsed.language) ? parsed.language : 'en',
      themeMode: highContrast ? 'dark' : parsed.themeMode === 'dark' ? 'dark' : 'light',
      textScale: parseTextScale(parsed.textScale),
      autoSpeak: typeof parsed.autoSpeak === 'boolean' ? parsed.autoSpeak : true,
      speechRate:
        parsed.speechRate === 'slow' || parsed.speechRate === 'fast'
          ? parsed.speechRate
          : 'normal',
      demoMode: parsed.demoMode === true,
      highContrast,
      reducedMotion: parsed.reducedMotion === true,
      blueprintGrid: parsed.blueprintGrid === true,
      onboardingCompleted: parsed.onboardingCompleted === true,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  try {
    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Non-fatal persistence failure
  }
}

export async function loadRecentScans(): Promise<ScanResult[]> {
  try {
    const raw = await AsyncStorage.getItem(RECENT_SCANS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, MAX_RECENT_SCANS) as ScanResult[];
  } catch {
    return [];
  }
}

export async function saveRecentScans(scans: ScanResult[]): Promise<void> {
  try {
    await AsyncStorage.setItem(
      RECENT_SCANS_KEY,
      JSON.stringify(scans.slice(0, MAX_RECENT_SCANS))
    );
  } catch {
    // Non-fatal persistence failure
  }
}

export async function clearRecentScansStorage(): Promise<void> {
  try {
    await AsyncStorage.removeItem(RECENT_SCANS_KEY);
  } catch {
    // Non-fatal persistence failure
  }
}
