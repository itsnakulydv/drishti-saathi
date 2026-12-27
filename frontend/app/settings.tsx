import React, { useEffect, useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AccessibleButton } from '@/src/components/AccessibleButton';
import { LanguageSelector } from '@/src/components/LanguageSelector';
import { SectionCard } from '@/src/components/SectionCard';
import { StatusBadge } from '@/src/components/StatusBadge';
import { useApp } from '@/src/context/AppContext';
import { useScan } from '@/src/context/ScanContext';
import { interpolate } from '@/src/i18n';
import { testAiProviderConnection } from '@/src/services/api';
import {
  clearByokKey,
  DEFAULT_BYOK_MODEL,
  getByokKey,
  saveByokKey,
} from '@/src/services/byokStorage';
import {
  clearBackendAccessToken,
  getBackendAccessToken,
  saveBackendAccessToken,
} from '@/src/services/localBackendAuth';
import { announceForScreenReader, speakText } from '@/src/services/speech';
import {
  BORDER_WIDTHS,
  DOCK_TOUCH_TARGET,
  FONT_FAMILIES,
  MIN_TOUCH_TARGET,
  RADII,
  scaledFont,
  SPACING,
} from '@/src/theme/tokens';
import {
  ByokConnectionStatus,
  ByokProviderId,
  SpeechRateOption,
  TextScaleOption,
  ThemeMode,
} from '@/src/types/api';
import { getAppConfig } from '@/src/utils/config';

const DEFAULT_GEMINI_MODELS = [DEFAULT_BYOK_MODEL, 'gemini-2.5-flash', 'gemini-2.5-pro'];

export default function SettingsScreen() {
  const {
    palette,
    settings,
    t,
    highContrast,
    reducedMotion,
    blueprintGrid,
    backendStatus,
    backendAiMode,
    lastHealth,
    byokConfigured,
    byokPrefs,
    byokStatus,
    setThemeMode,
    setHighContrast,
    setReducedMotion,
    setBlueprintGrid,
    setTextScale,
    setAutoSpeak,
    setSpeechRate,
    setDemoMode,
    setByokStatus,
    setByokPreferences,
    refreshByokState,
    refreshBackendHealth,
  } = useApp();
  const { recentScans, clearHistory, resetDemoState } = useScan();
  const [demoResetFeedback, setDemoResetFeedback] = useState<string | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [tokenInput, setTokenInput] = useState('');
  const [hasSavedToken, setHasSavedToken] = useState(false);
  const [tokenFeedback, setTokenFeedback] = useState<string | null>(null);
  const [byokKeyInput, setByokKeyInput] = useState('');
  const [showByokKey, setShowByokKey] = useState(false);
  const [byokFeedback, setByokFeedback] = useState<string | null>(null);
  const [supportedModels, setSupportedModels] = useState<string[]>(DEFAULT_GEMINI_MODELS);

  const config = getAppConfig();

  useEffect(() => {
    let active = true;
    void (async () => {
      const existing = await getBackendAccessToken();
      if (active) {
        setHasSavedToken(Boolean(existing));
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleSaveToken = async () => {
    const trimmed = tokenInput.trim();
    if (!trimmed) {
      setTokenFeedback(t.settings.tokenEmptyError);
      announceForScreenReader(t.settings.tokenEmptyError);
      return;
    }
    await saveBackendAccessToken(trimmed);
    setTokenInput('');
    setHasSavedToken(true);
    setTokenFeedback(t.settings.tokenSaved);
    announceForScreenReader(t.settings.tokenSaved);
  };

  const handleClearToken = async () => {
    await clearBackendAccessToken();
    setTokenInput('');
    setHasSavedToken(false);
    setTokenFeedback(t.settings.tokenCleared);
    announceForScreenReader(t.settings.tokenCleared);
  };

  const handleSaveByokKey = async () => {
    const trimmed = byokKeyInput.trim();
    if (!trimmed) {
      setByokFeedback(t.byok.emptyKeyError);
      announceForScreenReader(t.byok.emptyKeyError);
      return;
    }
    await saveByokKey(trimmed);
    setByokKeyInput('');
    setShowByokKey(false);
    await refreshByokState();
    setByokStatus('connected');
    setByokFeedback(t.byok.savedNotice);
    announceForScreenReader(t.byok.savedNotice);
  };

  const handleRemoveByokKey = async () => {
    await clearByokKey();
    setByokKeyInput('');
    setShowByokKey(false);
    await refreshByokState();
    setByokStatus('not_configured');
    setByokFeedback(t.byok.removedNotice);
    announceForScreenReader(t.byok.removedNotice);
  };

  const handleTestByokConnection = async () => {
    const candidateKey = byokKeyInput.trim() || (await getByokKey()) || '';
    if (!candidateKey) {
      setByokFeedback(t.byok.emptyKeyError);
      announceForScreenReader(t.byok.emptyKeyError);
      return;
    }

    setByokStatus('testing');
    setByokFeedback(null);
    try {
      const result = await testAiProviderConnection({
        provider: byokPrefs.provider,
        apiKey: candidateKey,
        model: byokPrefs.model,
      });
      setByokStatus(result.status);
      if (Array.isArray(result.supported_models) && result.supported_models.length > 0) {
        const merged = Array.from(
          new Set([byokPrefs.model, ...DEFAULT_GEMINI_MODELS, ...result.supported_models])
        );
        setSupportedModels(merged);
      }
      const statusText = t.byok.statuses[result.status] || result.status;
      setByokFeedback(result.message || statusText);
      announceForScreenReader(statusText);
    } catch (err) {
      const nextStatus: ByokConnectionStatus = 'connection_failed';
      setByokStatus(nextStatus);
      const msg = err instanceof Error ? err.message : t.byok.statuses.connection_failed;
      setByokFeedback(msg);
      announceForScreenReader(t.byok.statuses.connection_failed);
    }
  };

  const getByokStatusTone = (status: ByokConnectionStatus) => {
    switch (status) {
      case 'connected':
        return {
          bg: palette.successBg,
          border: palette.success,
          fg: palette.successText,
          icon: 'checkmark-circle' as const,
        };
      case 'testing':
        return {
          bg: palette.infoBg,
          border: palette.info,
          fg: palette.infoText,
          icon: 'sync' as const,
        };
      case 'not_configured':
        return {
          bg: palette.surfaceElevated,
          border: palette.borderStrong,
          fg: palette.textSecondary,
          icon: 'ellipse-outline' as const,
        };
      default:
        return {
          bg: palette.dangerBg,
          border: palette.danger,
          fg: palette.dangerText,
          icon: 'alert-circle' as const,
        };
    }
  };

  const handleCheckHealth = async () => {
    setCheckingHealth(true);
    const result = await refreshBackendHealth();
    setCheckingHealth(false);
    announceForScreenReader(
      result.ok
        ? result.aiMode === 'mock'
          ? t.status.onlineMock
          : t.status.online
        : t.status.offline
    );
  };

  const handleTestSpeech = () => {
    speakText(t.settings.testSpeechSample, {
      language: settings.language,
      rate: settings.speechRate,
    });
  };

  const handleSafeDemoReset = async () => {
    await resetDemoState();
    setDemoResetFeedback(t.settings.safeDemoResetDone);
    announceForScreenReader(t.settings.safeDemoResetDone);
  };

  const handleClearHistory = () => {
    Alert.alert(
      t.settings.clearHistoryConfirmTitle,
      t.settings.clearHistoryConfirmBody,
      [
        { text: t.settings.cancel, style: 'cancel' },
        {
          text: t.settings.clear,
          style: 'destructive',
          onPress: () => {
            void clearHistory();
            announceForScreenReader(t.settings.historyCleared);
          },
        },
      ]
    );
  };

  const themeOptions: { value: ThemeMode; label: string }[] = [
    { value: 'dark', label: t.settings.themeDark },
    { value: 'light', label: t.settings.themeLight },
  ];

  const scaleOptions: { value: TextScaleOption; label: string }[] = [
    { value: 'standard', label: t.settings.textStandard },
    { value: 'large', label: t.settings.textLarge },
    { value: 'extraLarge', label: t.settings.textExtraLarge },
    { value: 'maximum', label: t.settings.textMaximum },
  ];

  const rateOptions: { value: SpeechRateOption; label: string }[] = [
    { value: 'slow', label: t.settings.rateSlow },
    { value: 'normal', label: t.settings.rateNormal },
    { value: 'fast', label: t.settings.rateFast },
  ];

  const renderSegmented = <T extends string>(
    label: string,
    options: { value: T; label: string }[],
    current: T,
    onSelect: (val: T) => void
  ) => (
    <View style={styles.optionGroup}>
      <Text
        style={[
          styles.fieldLabel,
          { color: palette.text, fontSize: scaledFont(15, settings.textScale) },
        ]}
      >
        {label}
      </Text>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={label}
        style={[
          styles.segmentTrack,
          { backgroundColor: palette.background, borderColor: palette.border },
        ]}
      >
        {options.map((opt) => {
          const selected = current === opt.value;
          return (
            <Pressable
              key={opt.value}
              onPress={() => onSelect(opt.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected, checked: selected }}
              style={[
                styles.segmentItem,
                {
                  backgroundColor: selected ? palette.accent : 'transparent',
                },
              ]}
            >
              <Text
                style={[
                  styles.segmentText,
                  {
                    color: selected ? palette.accentText : palette.text,
                    fontSize: scaledFont(13, settings.textScale),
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

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['bottom', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Display & Accessibility */}
        <SectionCard title={t.settings.accessibilitySection} icon="contrast">
          {renderSegmented(t.settings.themeLabel, themeOptions, settings.themeMode, setThemeMode)}
          {renderSegmented(t.settings.textSizeLabel, scaleOptions, settings.textScale, setTextScale)}

          <View style={[styles.switchRow, { borderColor: palette.border }]}>
            <View style={styles.switchTextWrap}>
              <Text
                style={[
                  styles.fieldLabel,
                  { color: palette.text, fontSize: scaledFont(15, settings.textScale) },
                ]}
              >
                {t.settings.highContrastLabel}
              </Text>
            </View>
            <Switch
              value={highContrast}
              onValueChange={setHighContrast}
              accessibilityLabel={t.settings.highContrastLabel}
              trackColor={{ false: palette.border, true: palette.accent }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View style={[styles.switchRow, { borderColor: palette.border }]}>
            <View style={styles.switchTextWrap}>
              <Text
                style={[
                  styles.fieldLabel,
                  { color: palette.text, fontSize: scaledFont(15, settings.textScale) },
                ]}
              >
                {t.settings.reducedMotionLabel}
              </Text>
            </View>
            <Switch
              value={reducedMotion}
              onValueChange={setReducedMotion}
              accessibilityLabel={t.settings.reducedMotionLabel}
              trackColor={{ false: palette.border, true: palette.accent }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View style={[styles.switchRow, { borderColor: palette.border }]}>
            <View style={styles.switchTextWrap}>
              <Text
                style={[
                  styles.fieldLabel,
                  { color: palette.text, fontSize: scaledFont(15, settings.textScale) },
                ]}
              >
                {t.settings.blueprintGridLabel}
              </Text>
            </View>
            <Switch
              value={blueprintGrid}
              onValueChange={setBlueprintGrid}
              accessibilityLabel={t.settings.blueprintGridLabel}
              trackColor={{ false: palette.border, true: palette.accent }}
              thumbColor="#FFFFFF"
            />
          </View>
        </SectionCard>

        {/* Language & Speech */}
        <SectionCard title={t.settings.languageSection} icon="volume-high">
          <LanguageSelector />

          <View style={[styles.switchRow, { borderColor: palette.border }]}>
            <View style={styles.switchTextWrap}>
              <Text
                style={[
                  styles.fieldLabel,
                  { color: palette.text, fontSize: scaledFont(15, settings.textScale) },
                ]}
              >
                {t.settings.autoSpeakLabel}
              </Text>
              <Text
                style={[
                  styles.helperText,
                  { color: palette.textSecondary, fontSize: scaledFont(13, settings.textScale) },
                ]}
              >
                {t.settings.autoSpeakDesc}
              </Text>
            </View>
            <Switch
              value={settings.autoSpeak}
              onValueChange={setAutoSpeak}
              accessibilityLabel={t.settings.autoSpeakLabel}
              trackColor={{ false: palette.border, true: palette.accent }}
              thumbColor={settings.themeMode === 'dark' ? '#FFFFFF' : '#FFFFFF'}
            />
          </View>

          {renderSegmented(
            t.settings.speechRateLabel,
            rateOptions,
            settings.speechRate,
            setSpeechRate
          )}

          <AccessibleButton
            label={t.settings.testSpeechButton}
            icon="play-circle"
            variant="secondary"
            onPress={handleTestSpeech}
          />
        </SectionCard>

        {/* AI Provider & API Key (BYOK) */}
        <SectionCard title={t.byok.sectionTitle} icon="sparkles">
          <Text
            style={[
              styles.helperText,
              { color: palette.textSecondary, fontSize: scaledFont(13, settings.textScale) },
            ]}
          >
            {t.byok.sectionDesc}
          </Text>

          {/* Status badge */}
          {(() => {
            const tone = getByokStatusTone(byokStatus);
            const label = `${t.byok.statusLabel}: ${t.byok.statuses[byokStatus]}`;
            return (
              <View
                accessible
                accessibilityRole="text"
                accessibilityLabel={label}
                style={[
                  styles.byokStatusPill,
                  { backgroundColor: tone.bg, borderColor: tone.border },
                ]}
              >
                <Ionicons name={tone.icon} size={16} color={tone.fg} />
                <Text
                  style={[
                    styles.byokStatusText,
                    { color: tone.fg, fontSize: scaledFont(13, settings.textScale) },
                  ]}
                >
                  {label}
                </Text>
              </View>
            );
          })()}

          {/* Provider selector */}
          {renderSegmented<ByokProviderId>(
            t.byok.providerLabel,
            [{ value: 'google_gemini', label: t.byok.providerGoogleGemini }],
            byokPrefs.provider,
            (provider) => void setByokPreferences({ ...byokPrefs, provider })
          )}

          {/* Model selector */}
          <View style={styles.optionGroup}>
            <Text
              style={[
                styles.fieldLabel,
                { color: palette.text, fontSize: scaledFont(15, settings.textScale) },
              ]}
            >
              {t.byok.modelLabel}
            </Text>
            <View style={styles.modelChips}>
              {supportedModels.slice(0, 6).map((modelId) => {
                const selected = byokPrefs.model === modelId;
                return (
                  <Pressable
                    key={modelId}
                    onPress={() => void setByokPreferences({ ...byokPrefs, model: modelId })}
                    accessibilityRole="button"
                    accessibilityLabel={`${t.byok.modelLabel}: ${modelId}`}
                    accessibilityHint={modelId}
                    accessibilityState={{ selected }}
                    style={[
                      styles.modelChip,
                      {
                        backgroundColor: selected ? palette.accent : palette.surfaceElevated,
                        borderColor: palette.borderStrong,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.modelChipText,
                        {
                          color: selected ? palette.accentText : palette.text,
                          fontFamily: FONT_FAMILIES.mono,
                          fontSize: scaledFont(12, settings.textScale),
                        },
                      ]}
                    >
                      {modelId}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* API Key input + Show/Hide toggle */}
          <View style={styles.byokInputRow}>
            <TextInput
              testID="settings-byok-input"
              value={byokKeyInput}
              onChangeText={(val) => {
                setByokKeyInput(val);
                if (byokFeedback) setByokFeedback(null);
              }}
              placeholder={t.byok.apiKeyPlaceholder}
              placeholderTextColor={palette.textSecondary}
              accessibilityLabel={t.byok.apiKeyLabel}
              secureTextEntry={!showByokKey}
              autoCapitalize="none"
              autoCorrect={false}
              style={[
                styles.tokenInput,
                styles.byokInputFlex,
                {
                  color: palette.text,
                  backgroundColor: palette.background,
                  borderColor: palette.border,
                  fontSize: scaledFont(15, settings.textScale),
                },
              ]}
            />
            <Pressable
              testID="settings-byok-toggle-visibility"
              onPress={() => setShowByokKey((prev) => !prev)}
              accessibilityRole="button"
              accessibilityLabel={showByokKey ? t.byok.hideKey : t.byok.showKey}
              accessibilityHint={showByokKey ? t.byok.hideKey : t.byok.showKey}
              accessibilityState={{ selected: showByokKey }}
              style={[
                styles.byokVisibilityBtn,
                {
                  backgroundColor: palette.surfaceElevated,
                  borderColor: palette.borderStrong,
                },
              ]}
            >
              <Ionicons
                name={showByokKey ? 'eye-off' : 'eye'}
                size={20}
                color={palette.text}
              />
            </Pressable>
          </View>

          {byokFeedback ? (
            <Text
              accessibilityRole="alert"
              style={[
                styles.tokenFeedback,
                {
                  color:
                    byokStatus === 'connected' ? palette.successText : palette.infoText,
                  fontSize: scaledFont(13, settings.textScale),
                },
              ]}
            >
              {byokFeedback}
            </Text>
          ) : null}

          <AccessibleButton
            testID="settings-byok-test"
            label={
              byokStatus === 'testing'
                ? t.byok.testingConnection
                : t.byok.testConnectionButton
            }
            icon="pulse"
            variant="secondary"
            loading={byokStatus === 'testing'}
            onPress={() => void handleTestByokConnection()}
          />

          <View style={styles.tokenActions}>
            <AccessibleButton
              testID="settings-byok-save"
              label={byokConfigured ? t.byok.replaceKeyButton : t.byok.saveKeyButton}
              icon="save"
              variant="primary"
              fullWidth={false}
              style={styles.tokenBtn}
              onPress={() => void handleSaveByokKey()}
            />
            <AccessibleButton
              testID="settings-byok-remove"
              label={t.byok.removeKeyButton}
              icon="trash"
              variant="danger"
              disabled={!byokConfigured && !byokKeyInput}
              fullWidth={false}
              style={styles.tokenBtn}
              onPress={() => void handleRemoveByokKey()}
            />
          </View>

          {Platform.OS === 'web' ? (
            <View
              accessible
              accessibilityRole="text"
              style={[
                styles.byokNoticeBox,
                { backgroundColor: palette.warningBg, borderColor: palette.warning },
              ]}
            >
              <Text
                style={[
                  styles.byokNoticeText,
                  { color: palette.warningText, fontSize: scaledFont(12, settings.textScale) },
                ]}
              >
                {t.byok.webMemoryWarning}
              </Text>
            </View>
          ) : null}

          <Text
            style={[
              styles.helperText,
              { color: palette.textSecondary, fontSize: scaledFont(12, settings.textScale) },
            ]}
          >
            {t.byok.billingDisclosure}
          </Text>
        </SectionCard>

        {/* Backend connection & Demo Mode */}
        <SectionCard title={t.settings.backendSection} icon="server">
          <StatusBadge status={backendStatus} aiMode={backendAiMode} />

          <View
            style={[
              styles.urlBox,
              { backgroundColor: palette.background, borderColor: palette.border },
            ]}
          >
            <Text
              style={[
                styles.urlLabel,
                { color: palette.textSecondary, fontSize: scaledFont(12, settings.textScale) },
              ]}
            >
              {t.settings.configuredUrlLabel}
            </Text>
            <Text
              selectable
              style={[
                styles.urlValue,
                { color: palette.text, fontSize: scaledFont(14, settings.textScale) },
              ]}
            >
              {config.apiBaseUrl}
            </Text>
            {lastHealth ? (
              <Text
                style={[
                  styles.healthDetail,
                  {
                    color: lastHealth.ok ? palette.successText : palette.dangerText,
                    fontSize: scaledFont(13, settings.textScale),
                  },
                ]}
              >
                {lastHealth.ok
                  ? interpolate(t.settings.healthOnline, { latency: lastHealth.latencyMs ?? 0 })
                  : interpolate(t.settings.healthOffline, {
                      reason: lastHealth.error || 'Unreachable',
                    })}
              </Text>
            ) : null}
            {lastHealth?.ok && lastHealth.aiMode ? (
              <Text
                style={[
                  styles.healthDetail,
                  {
                    color:
                      lastHealth.aiMode === 'mock' ? palette.warningText : palette.textSecondary,
                    fontSize: scaledFont(13, settings.textScale),
                  },
                ]}
              >
                {`${t.settings.aiModeLabel}: ${
                  lastHealth.aiMode === 'mock'
                    ? t.settings.aiModeMock
                    : lastHealth.model
                      ? `${t.settings.aiModeLive} (${lastHealth.model})`
                      : t.settings.aiModeLive
                }`}
              </Text>
            ) : null}
          </View>

          <AccessibleButton
            label={checkingHealth ? t.settings.checkingHealth : t.settings.checkHealthButton}
            icon="sync"
            variant="secondary"
            loading={checkingHealth}
            onPress={() => void handleCheckHealth()}
          />

          <View style={[styles.switchRow, { borderColor: palette.demoBorder }]}>
            <View style={styles.switchTextWrap}>
              <Text
                style={[
                  styles.fieldLabel,
                  { color: palette.text, fontSize: scaledFont(15, settings.textScale) },
                ]}
              >
                {t.settings.demoModeLabel}
              </Text>
              <Text
                style={[
                  styles.helperText,
                  { color: palette.textSecondary, fontSize: scaledFont(13, settings.textScale) },
                ]}
              >
                {t.settings.demoModeDesc}
              </Text>
            </View>
            <Switch
              value={settings.demoMode}
              onValueChange={setDemoMode}
              accessibilityLabel={t.settings.demoModeLabel}
              trackColor={{ false: palette.border, true: palette.demoBorder }}
              thumbColor="#FFFFFF"
            />
          </View>
        </SectionCard>

        {/* Development-only Local Backend Access Token */}
        {__DEV__ ? (
          <SectionCard title={t.settings.tokenSection} icon="key">
            <Text
              style={[
                styles.helperText,
                { color: palette.textSecondary, fontSize: scaledFont(13, settings.textScale) },
              ]}
            >
              {t.settings.tokenDesc}
            </Text>

            <Text
              style={[
                styles.tokenStatus,
                {
                  color: hasSavedToken ? palette.successText : palette.textSecondary,
                  fontSize: scaledFont(13, settings.textScale),
                },
              ]}
            >
              {hasSavedToken
                ? Platform.OS === 'web'
                  ? t.settings.tokenStatusConfiguredWeb
                  : t.settings.tokenStatusConfigured
                : t.settings.tokenStatusNotSet}
            </Text>

            <TextInput
              testID="settings-token-input"
              value={tokenInput}
              onChangeText={(val) => {
                setTokenInput(val);
                if (tokenFeedback) setTokenFeedback(null);
              }}
              placeholder={t.settings.tokenInputPlaceholder}
              placeholderTextColor={palette.textSecondary}
              accessibilityLabel={t.settings.tokenInputLabel}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              style={[
                styles.tokenInput,
                {
                  color: palette.text,
                  backgroundColor: palette.background,
                  borderColor: palette.border,
                  fontSize: scaledFont(15, settings.textScale),
                },
              ]}
            />

            {tokenFeedback ? (
              <Text
                accessibilityRole="alert"
                style={[
                  styles.tokenFeedback,
                  {
                    color: palette.infoText,
                    fontSize: scaledFont(13, settings.textScale),
                  },
                ]}
              >
                {tokenFeedback}
              </Text>
            ) : null}

            <View style={styles.tokenActions}>
              <AccessibleButton
                testID="settings-token-save"
                label={t.settings.tokenSaveButton}
                icon="save"
                variant="primary"
                fullWidth={false}
                style={styles.tokenBtn}
                onPress={() => void handleSaveToken()}
              />
              <AccessibleButton
                testID="settings-token-clear"
                label={t.settings.tokenClearButton}
                icon="close-circle"
                variant="secondary"
                disabled={!hasSavedToken && !tokenInput}
                fullWidth={false}
                style={styles.tokenBtn}
                onPress={() => void handleClearToken()}
              />
            </View>
          </SectionCard>
        ) : null}

        {/* Local data */}
        <SectionCard title={t.settings.dataSection} icon="trash">
          <AccessibleButton
            testID="settings-safe-demo-reset"
            label={t.settings.safeDemoResetButton}
            icon="refresh-circle"
            variant="secondary"
            onPress={() => void handleSafeDemoReset()}
          />
          <Text
            style={[
              styles.helperText,
              { color: palette.textSecondary, fontSize: scaledFont(12, settings.textScale) },
            ]}
          >
            {t.settings.safeDemoResetDesc}
          </Text>
          {demoResetFeedback ? (
            <Text
              accessibilityRole="alert"
              style={[
                styles.tokenFeedback,
                { color: palette.successText, fontSize: scaledFont(13, settings.textScale) },
              ]}
            >
              {demoResetFeedback}
            </Text>
          ) : null}
          <AccessibleButton
            label={interpolate(t.settings.clearHistoryButton, { count: recentScans.length })}
            icon="trash-outline"
            variant="danger"
            disabled={recentScans.length === 0}
            onPress={handleClearHistory}
          />
          <AccessibleButton
            label={t.settings.replayOnboarding}
            icon="compass"
            variant="secondary"
            onPress={() => router.push('/onboarding')}
          />
        </SectionCard>

        {/* Scope & Safety notice */}
        <SectionCard title={t.settings.safetySection} icon="shield-checkmark">
          <Text
            style={[
              styles.safetyBody,
              { color: palette.textSecondary, fontSize: scaledFont(14, settings.textScale) },
            ]}
          >
            {t.settings.safetyBody}
          </Text>
        </SectionCard>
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
  optionGroup: {
    gap: SPACING.xs + 2,
  },
  fieldLabel: {
    fontWeight: '700',
  },
  helperText: {
    lineHeight: 19,
    marginTop: 2,
  },
  segmentTrack: {
    flexDirection: 'row',
    borderWidth: 1.5,
    borderRadius: RADII.md,
    padding: 3,
    gap: 3,
  },
  segmentItem: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET - 6,
    borderRadius: RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xs,
    paddingVertical: SPACING.xs,
  },
  segmentText: {
    textAlign: 'center',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
    borderTopWidth: 1,
    paddingTop: SPACING.md,
  },
  switchTextWrap: {
    flex: 1,
  },
  urlBox: {
    borderWidth: 1.5,
    borderRadius: RADII.md,
    padding: SPACING.md,
    gap: 4,
  },
  urlLabel: {
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  urlValue: {
    fontWeight: '700',
  },
  healthDetail: {
    marginTop: 2,
    fontWeight: '700',
  },
  tokenStatus: {
    fontWeight: '700',
  },
  tokenInput: {
    borderWidth: 2,
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 2,
    minHeight: MIN_TOUCH_TARGET,
  },
  tokenFeedback: {
    fontWeight: '700',
  },
  tokenActions: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  tokenBtn: {
    flex: 1,
  },
  byokStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderWidth: BORDER_WIDTHS.thin,
    borderRadius: RADII.pill,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs + 2,
    gap: 6,
  },
  byokStatusText: {
    fontWeight: '700',
  },
  modelChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs + 2,
  },
  modelChip: {
    minHeight: DOCK_TOUCH_TARGET,
    borderWidth: BORDER_WIDTHS.thin,
    borderRadius: RADII.sm,
    paddingHorizontal: SPACING.sm + 2,
    justifyContent: 'center',
  },
  modelChipText: {
    fontWeight: '700',
  },
  byokInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  byokInputFlex: {
    flex: 1,
  },
  byokVisibilityBtn: {
    minWidth: MIN_TOUCH_TARGET,
    minHeight: MIN_TOUCH_TARGET,
    borderWidth: BORDER_WIDTHS.thin,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  byokNoticeBox: {
    borderWidth: 1.5,
    borderRadius: RADII.sm,
    padding: SPACING.sm + 2,
  },
  byokNoticeText: {
    lineHeight: 18,
    fontWeight: '600',
  },
  safetyBody: {
    lineHeight: 22,
  },
});
