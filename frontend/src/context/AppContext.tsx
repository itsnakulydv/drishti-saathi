import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { AccessibilityInfo, I18nManager, Platform } from 'react-native';
import { getTranslations } from '@/src/i18n';
import { TranslationKeys } from '@/src/i18n/en';
import { getFallbackLanguageOptions, isRTLLanguage } from '@/src/i18n/languages';
import { checkBackendHealth, fetchSupportedLanguages } from '@/src/services/api';
import {
  DEFAULT_BYOK_PREFERENCES,
  getByokKey,
  getByokPreferences,
  saveByokPreferences,
} from '@/src/services/byokStorage';
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from '@/src/services/storage';
import { ColorPalette, getPalette } from '@/src/theme/tokens';
import {
  AppLanguage,
  AppSettings,
  BackendAiMode,
  BackendStatus,
  ByokConnectionStatus,
  ByokPreferences,
  HealthCheckResult,
  LanguageOption,
  SpeechRateOption,
  TextScaleOption,
  ThemeMode,
} from '@/src/types/api';

interface AppContextValue {
  settings: AppSettings;
  hydrated: boolean;
  palette: ColorPalette;
  t: TranslationKeys;
  isRTL: boolean;
  highContrast: boolean;
  reducedMotion: boolean;
  blueprintGrid: boolean;
  onboardingCompleted: boolean;
  supportedLanguages: LanguageOption[];
  backendStatus: BackendStatus;
  backendAiMode: BackendAiMode | null;
  lastHealth: HealthCheckResult | null;
  byokConfigured: boolean;
  byokPrefs: ByokPreferences;
  byokStatus: ByokConnectionStatus;
  setLanguage: (language: AppLanguage) => void;
  setThemeMode: (mode: ThemeMode) => void;
  setHighContrast: (enabled: boolean) => void;
  setTextScale: (scale: TextScaleOption) => void;
  setAutoSpeak: (enabled: boolean) => void;
  setSpeechRate: (rate: SpeechRateOption) => void;
  setDemoMode: (enabled: boolean) => void;
  setReducedMotion: (enabled: boolean) => void;
  setBlueprintGrid: (enabled: boolean) => void;
  setOnboardingCompleted: (completed: boolean) => void;
  setByokStatus: (status: ByokConnectionStatus) => void;
  setByokPreferences: (prefs: ByokPreferences) => Promise<void>;
  refreshByokState: () => Promise<void>;
  refreshBackendHealth: () => Promise<HealthCheckResult>;
  refreshSupportedLanguages: () => Promise<LanguageOption[]>;
}

const AppContext = createContext<AppContextValue | null>(null);

function applyDirectionSideEffects(language: AppLanguage, rtl: boolean): void {
  if (Platform.OS === 'web') {
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.dir = rtl ? 'rtl' : 'ltr';
      document.documentElement.lang = language;
    }
    return;
  }

  try {
    I18nManager.allowRTL(rtl);
    if (I18nManager.isRTL !== rtl) {
      I18nManager.forceRTL(rtl);
    }
  } catch {
    // Non-fatal in environments where I18nManager is mocked or restricted
  }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [hydrated, setHydrated] = useState(false);
  const [systemReducedMotion, setSystemReducedMotion] = useState(false);
  const [supportedLanguages, setSupportedLanguages] = useState<LanguageOption[]>(() =>
    getFallbackLanguageOptions()
  );
  const [liveStatus, setLiveStatus] = useState<'checking' | 'online' | 'offline'>('checking');
  const [lastHealth, setLastHealth] = useState<HealthCheckResult | null>(null);
  const [byokConfigured, setByokConfigured] = useState(false);
  const [byokPrefs, setByokPrefs] = useState<ByokPreferences>(DEFAULT_BYOK_PREFERENCES);
  const [byokStatus, setByokStatus] = useState<ByokConnectionStatus>('not_configured');

  const refreshByokState = useCallback(async () => {
    const [key, prefs] = await Promise.all([getByokKey(), getByokPreferences()]);
    const configured = Boolean(key);
    setByokConfigured(configured);
    setByokPrefs(prefs);
    setByokStatus((prev) => {
      if (!configured) return 'not_configured';
      return prev === 'not_configured' ? 'connected' : prev;
    });
  }, []);

  const setByokPreferences = useCallback(async (prefs: ByokPreferences) => {
    setByokPrefs(prefs);
    await saveByokPreferences(prefs);
  }, []);

  const updateSettings = useCallback((updater: (prev: AppSettings) => AppSettings) => {
    setSettings((prev) => {
      const next = updater(prev);
      void saveSettings(next);
      return next;
    });
  }, []);

  const refreshBackendHealth = useCallback(async (): Promise<HealthCheckResult> => {
    setLiveStatus('checking');
    const result = await checkBackendHealth();
    setLastHealth(result);
    setLiveStatus(result.ok ? 'online' : 'offline');
    return result;
  }, []);

  const refreshSupportedLanguages = useCallback(async (): Promise<LanguageOption[]> => {
    try {
      const remote = await fetchSupportedLanguages();
      if (remote.length > 0) {
        setSupportedLanguages(remote);
        return remote;
      }
    } catch {
      // Keep local fallback metadata when backend is unreachable
    }
    return getFallbackLanguageOptions();
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      const [stored] = await Promise.all([loadSettings(), refreshByokState()]);
      if (!active) return;
      setSettings(stored);
      setHydrated(true);
      await Promise.all([refreshBackendHealth(), refreshSupportedLanguages()]);
    })();
    return () => {
      active = false;
    };
  }, [refreshBackendHealth, refreshByokState, refreshSupportedLanguages]);

  useEffect(() => {
    let active = true;
    try {
      void AccessibilityInfo.isReduceMotionEnabled()
        .then((enabled) => {
          if (active) {
            setSystemReducedMotion(Boolean(enabled));
          }
        })
        .catch(() => {});

      const subscription = AccessibilityInfo.addEventListener?.(
        'reduceMotionChanged',
        (enabled: boolean) => {
          if (active) {
            setSystemReducedMotion(Boolean(enabled));
          }
        }
      );

      return () => {
        active = false;
        subscription?.remove?.();
      };
    } catch {
      return () => {
        active = false;
      };
    }
  }, []);

  const isRTL = useMemo(() => isRTLLanguage(settings.language), [settings.language]);

  useEffect(() => {
    applyDirectionSideEffects(settings.language, isRTL);
  }, [settings.language, isRTL]);

  const setLanguage = useCallback(
    (language: AppLanguage) => updateSettings((prev) => ({ ...prev, language })),
    [updateSettings]
  );

  const setThemeMode = useCallback(
    (themeMode: ThemeMode) =>
      updateSettings((prev) => ({
        ...prev,
        themeMode,
        highContrast: themeMode === 'dark',
      })),
    [updateSettings]
  );

  const setHighContrast = useCallback(
    (highContrast: boolean) =>
      updateSettings((prev) => ({
        ...prev,
        highContrast,
        themeMode: highContrast ? 'dark' : 'light',
      })),
    [updateSettings]
  );

  const setTextScale = useCallback(
    (textScale: TextScaleOption) => updateSettings((prev) => ({ ...prev, textScale })),
    [updateSettings]
  );

  const setAutoSpeak = useCallback(
    (autoSpeak: boolean) => updateSettings((prev) => ({ ...prev, autoSpeak })),
    [updateSettings]
  );

  const setSpeechRate = useCallback(
    (speechRate: SpeechRateOption) => updateSettings((prev) => ({ ...prev, speechRate })),
    [updateSettings]
  );

  const setDemoMode = useCallback(
    (demoMode: boolean) => updateSettings((prev) => ({ ...prev, demoMode })),
    [updateSettings]
  );

  const setReducedMotion = useCallback(
    (reducedMotion: boolean) => updateSettings((prev) => ({ ...prev, reducedMotion })),
    [updateSettings]
  );

  const setBlueprintGrid = useCallback(
    (blueprintGrid: boolean) => updateSettings((prev) => ({ ...prev, blueprintGrid })),
    [updateSettings]
  );

  const setOnboardingCompleted = useCallback(
    (onboardingCompleted: boolean) =>
      updateSettings((prev) => ({ ...prev, onboardingCompleted })),
    [updateSettings]
  );

  const palette = useMemo(
    () => getPalette(settings.themeMode, settings.highContrast),
    [settings.themeMode, settings.highContrast]
  );
  const t = useMemo(() => getTranslations(settings.language), [settings.language]);
  const reducedMotion = settings.reducedMotion || systemReducedMotion;
  const backendStatus: BackendStatus = settings.demoMode ? 'demo' : liveStatus;
  const backendAiMode: BackendAiMode | null = lastHealth?.ok ? (lastHealth.aiMode ?? null) : null;

  const value = useMemo<AppContextValue>(
    () => ({
      settings,
      hydrated,
      palette,
      t,
      isRTL,
      highContrast: settings.highContrast,
      reducedMotion,
      blueprintGrid: settings.blueprintGrid,
      onboardingCompleted: settings.onboardingCompleted,
      supportedLanguages,
      backendStatus,
      backendAiMode,
      lastHealth,
      byokConfigured,
      byokPrefs,
      byokStatus,
      setLanguage,
      setThemeMode,
      setHighContrast,
      setTextScale,
      setAutoSpeak,
      setSpeechRate,
      setDemoMode,
      setReducedMotion,
      setBlueprintGrid,
      setOnboardingCompleted,
      setByokStatus,
      setByokPreferences,
      refreshByokState,
      refreshBackendHealth,
      refreshSupportedLanguages,
    }),
    [
      settings,
      hydrated,
      palette,
      t,
      isRTL,
      reducedMotion,
      supportedLanguages,
      backendStatus,
      backendAiMode,
      lastHealth,
      byokConfigured,
      byokPrefs,
      byokStatus,
      setLanguage,
      setThemeMode,
      setHighContrast,
      setTextScale,
      setAutoSpeak,
      setSpeechRate,
      setDemoMode,
      setReducedMotion,
      setBlueprintGrid,
      setOnboardingCompleted,
      setByokPreferences,
      refreshByokState,
      refreshBackendHealth,
      refreshSupportedLanguages,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
