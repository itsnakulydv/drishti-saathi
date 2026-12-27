import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getTranslations } from '@/src/i18n';
import { TranslationKeys } from '@/src/i18n/en';
import { checkBackendHealth } from '@/src/services/api';
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from '@/src/services/storage';
import { ColorPalette, getPalette } from '@/src/theme/tokens';
import {
  AppLanguage,
  AppSettings,
  BackendAiMode,
  BackendStatus,
  HealthCheckResult,
  SpeechRateOption,
  TextScaleOption,
  ThemeMode,
} from '@/src/types/api';

interface AppContextValue {
  settings: AppSettings;
  hydrated: boolean;
  palette: ColorPalette;
  t: TranslationKeys;
  backendStatus: BackendStatus;
  backendAiMode: BackendAiMode | null;
  lastHealth: HealthCheckResult | null;
  setLanguage: (language: AppLanguage) => void;
  setThemeMode: (mode: ThemeMode) => void;
  setTextScale: (scale: TextScaleOption) => void;
  setAutoSpeak: (enabled: boolean) => void;
  setSpeechRate: (rate: SpeechRateOption) => void;
  setDemoMode: (enabled: boolean) => void;
  refreshBackendHealth: () => Promise<HealthCheckResult>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [hydrated, setHydrated] = useState(false);
  const [liveStatus, setLiveStatus] = useState<'checking' | 'online' | 'offline'>('checking');
  const [lastHealth, setLastHealth] = useState<HealthCheckResult | null>(null);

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

  useEffect(() => {
    let active = true;
    void (async () => {
      const stored = await loadSettings();
      if (!active) return;
      setSettings(stored);
      setHydrated(true);
      await refreshBackendHealth();
    })();
    return () => {
      active = false;
    };
  }, [refreshBackendHealth]);

  const setLanguage = useCallback(
    (language: AppLanguage) => updateSettings((prev) => ({ ...prev, language })),
    [updateSettings]
  );

  const setThemeMode = useCallback(
    (themeMode: ThemeMode) => updateSettings((prev) => ({ ...prev, themeMode })),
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

  const palette = useMemo(() => getPalette(settings.themeMode), [settings.themeMode]);
  const t = useMemo(() => getTranslations(settings.language), [settings.language]);
  const backendStatus: BackendStatus = settings.demoMode ? 'demo' : liveStatus;
  const backendAiMode: BackendAiMode | null = lastHealth?.ok ? (lastHealth.aiMode ?? null) : null;

  const value = useMemo<AppContextValue>(
    () => ({
      settings,
      hydrated,
      palette,
      t,
      backendStatus,
      backendAiMode,
      lastHealth,
      setLanguage,
      setThemeMode,
      setTextScale,
      setAutoSpeak,
      setSpeechRate,
      setDemoMode,
      refreshBackendHealth,
    }),
    [
      settings,
      hydrated,
      palette,
      t,
      backendStatus,
      backendAiMode,
      lastHealth,
      setLanguage,
      setThemeMode,
      setTextScale,
      setAutoSpeak,
      setSpeechRate,
      setDemoMode,
      refreshBackendHealth,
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
