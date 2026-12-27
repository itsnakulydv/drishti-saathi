import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AccessibleButton } from '@/src/components/AccessibleButton';
import { DemoBanner } from '@/src/components/DemoBanner';
import { EmptyState } from '@/src/components/EmptyState';
import { MockBackendBanner } from '@/src/components/MockBackendBanner';
import { UncertaintyCard } from '@/src/components/UncertaintyCard';
import { useApp } from '@/src/context/AppContext';
import { useScan } from '@/src/context/ScanContext';
import { ApiError, askFollowUpQuestion, buildScanContext } from '@/src/services/api';
import { getDemoAskResult } from '@/src/services/demoService';
import {
  announceForScreenReader,
  speakText,
  SpeechStatus,
  stopSpeaking,
} from '@/src/services/speech';
import { voiceInputAdapter } from '@/src/services/voiceInput';
import { MIN_TOUCH_TARGET, RADII, scaledFont, SPACING } from '@/src/theme/tokens';
import { ConversationTurn } from '@/src/types/api';
import { getAppConfig } from '@/src/utils/config';
import { createId } from '@/src/utils/details';

export default function AskScreen() {
  const { palette, settings, t, backendAiMode } = useApp();
  const { activeScan, appendConversationTurns } = useScan();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const inFlightRef = useRef(false);

  const [question, setQuestion] = useState('');
  const [sending, setSending] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [speechStatus, setSpeechStatus] = useState<SpeechStatus>('idle');
  const [pendingFailedQuestion, setPendingFailedQuestion] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isAuthError, setIsAuthError] = useState(false);

  const config = getAppConfig();
  const voiceAvailability = voiceInputAdapter.getAvailability();

  useFocusEffect(
    useCallback(() => {
      return () => {
        voiceInputAdapter.cancel();
        stopSpeaking(setSpeechStatus);
      };
    }, [])
  );

  useEffect(() => {
    if (activeScan?.conversation.length) {
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 120);
    }
  }, [activeScan?.conversation.length]);

  const speakAnswer = (text: string) => {
    if (!activeScan) return;
    speakText(text, {
      language: settings.language,
      rate: settings.speechRate,
      onStatusChange: setSpeechStatus,
    });
  };

  const submitQuestion = async (rawQuestion: string, forceDemo = false) => {
    if (!activeScan) return;
    const trimmed = rawQuestion.trim();
    if (!trimmed || sending || inFlightRef.current) return;

    inFlightRef.current = true;
    setErrorMsg(null);
    setIsAuthError(false);
    setPendingFailedQuestion(null);
    setVoiceNotice(null);
    setSending(true);
    announceForScreenReader(t.ask.thinking);

    const context = buildScanContext(activeScan);
    const useDemo = forceDemo || settings.demoMode || activeScan.isDemo;

    try {
      const response = useDemo
        ? await getDemoAskResult(trimmed, settings.language, context)
        : await askFollowUpQuestion(trimmed, settings.language, context);

      const userTurn: ConversationTurn = {
        id: createId('user'),
        role: 'user',
        text: trimmed,
        timestamp: new Date().toISOString(),
        isDemo: useDemo,
      };

      const assistantTurn: ConversationTurn = {
        id: createId('assistant'),
        role: 'assistant',
        text: response.answer,
        spokenResponse: response.spoken_response,
        uncertainty: response.uncertainty,
        timestamp: new Date().toISOString(),
        isDemo: useDemo,
      };

      appendConversationTurns(activeScan.id, [userTurn, assistantTurn]);
      setQuestion('');

      if (settings.autoSpeak) {
        speakAnswer(response.spoken_response || response.answer);
      }
    } catch (err) {
      setPendingFailedQuestion(trimmed);
      if (err instanceof ApiError && err.code === 'AUTH_REQUIRED') {
        setIsAuthError(true);
        setErrorMsg(t.ask.authRequiredError);
      } else if (err instanceof ApiError && err.code === 'TIMEOUT') {
        setErrorMsg(t.scan.timeoutError);
      } else {
        setErrorMsg(t.ask.offlineError);
      }
    } finally {
      inFlightRef.current = false;
      setSending(false);
    }
  };

  const handleToggleVoiceInput = () => {
    if (listening) {
      voiceInputAdapter.stop();
      setListening(false);
      return;
    }

    if (!voiceInputAdapter.isAvailable()) {
      setVoiceNotice(t.ask.voiceFallbackNotice);
      announceForScreenReader(t.ask.voiceFallbackNotice);
      inputRef.current?.focus();
      return;
    }

    setVoiceNotice(null);
    setListening(true);
    stopSpeaking(setSpeechStatus);
    announceForScreenReader(t.ask.voiceListening);

    voiceInputAdapter.start(settings.language, {
      onTranscript: (transcript) => {
        setQuestion(transcript);
      },
      onError: (code) => {
        if (code !== 'ABORTED') {
          setVoiceNotice(t.ask.voiceErrorNotice);
          announceForScreenReader(t.ask.voiceErrorNotice);
        }
        setListening(false);
      },
      onEnd: () => {
        setListening(false);
      },
    });
  };

  if (!activeScan) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['bottom', 'left', 'right']}>
        <View style={styles.emptyCenter}>
          <EmptyState
            icon="chatbubbles-outline"
            title={t.ask.noScanTitle}
            body={t.ask.noScanBody}
          >
            <AccessibleButton
              label={t.ask.startScan}
              icon="camera"
              variant="primary"
              onPress={() => router.replace('/scan')}
            />
          </EmptyState>
        </View>
      </SafeAreaView>
    );
  }

  const isDemoContext = settings.demoMode || activeScan.isDemo;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['bottom', 'left', 'right']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 92 : 0}
      >
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Compact current scan context header */}
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel={`${t.ask.contextLabel}: ${activeScan.actionSummary || activeScan.description}. ${t.ask.backToResults}`}
            style={[
              styles.contextCard,
              { backgroundColor: palette.surface, borderColor: palette.borderStrong },
            ]}
          >
            {activeScan.imageUri ? (
              <Image source={{ uri: activeScan.imageUri }} style={styles.contextThumb} />
            ) : (
              <View style={[styles.contextThumb, styles.thumbFallback, { backgroundColor: palette.surfaceElevated }]}>
                <Ionicons name="image" size={20} color={palette.textSecondary} />
              </View>
            )}
            <View style={styles.contextTextWrap}>
              <Text
                style={[
                  styles.contextLabel,
                  {
                    color: palette.accent,
                    fontSize: scaledFont(12, settings.textScale),
                  },
                ]}
              >
                {t.ask.contextLabel.toUpperCase()}
              </Text>
              <Text
                numberOfLines={2}
                style={[
                  styles.contextSummary,
                  {
                    color: palette.text,
                    fontSize: scaledFont(14, settings.textScale),
                  },
                ]}
              >
                {activeScan.actionSummary || activeScan.description || activeScan.extractedText}
              </Text>
            </View>
            <Ionicons name="chevron-back" size={20} color={palette.textSecondary} />
          </Pressable>

          {isDemoContext ? (
            <DemoBanner compact />
          ) : activeScan.isBackendMock || backendAiMode === 'mock' ? (
            <MockBackendBanner compact />
          ) : null}

          {/* Stop speaking floating bar when TTS is active */}
          {speechStatus !== 'idle' ? (
            <AccessibleButton
              label={t.results.stop}
              icon="stop-circle"
              variant="danger"
              minHeight={MIN_TOUCH_TARGET}
              onPress={() => stopSpeaking(setSpeechStatus)}
            />
          ) : null}

          {/* Quick suggested questions */}
          <View style={styles.quickSection}>
            <Text
              accessibilityRole="header"
              style={[
                styles.quickHeading,
                {
                  color: palette.textSecondary,
                  fontSize: scaledFont(13, settings.textScale),
                },
              ]}
            >
              {t.ask.quickTitle}
            </Text>
            <View style={styles.quickChips}>
              {t.ask.quickQuestions.map((qText, idx) => (
                <Pressable
                  key={`q-${idx}`}
                  disabled={sending}
                  onPress={() => void submitQuestion(qText)}
                  accessibilityRole="button"
                  accessibilityLabel={qText}
                  style={({ pressed }) => [
                    styles.chip,
                    {
                      backgroundColor: palette.surfaceElevated,
                      borderColor: palette.border,
                      opacity: pressed || sending ? 0.7 : 1,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      {
                        color: palette.text,
                        fontSize: scaledFont(14, settings.textScale),
                      },
                    ]}
                  >
                    {qText}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          {/* Conversation thread */}
          {activeScan.conversation.length === 0 ? (
            <EmptyState
              icon="chatbubble-ellipses-outline"
              title={t.ask.emptyTitle}
              body={t.ask.emptyBody}
            />
          ) : (
            <View style={styles.thread}>
              {activeScan.conversation.map((turn) => {
                const isUser = turn.role === 'user';
                return (
                  <View
                    key={turn.id}
                    style={[
                      styles.bubble,
                      isUser ? styles.userBubble : styles.assistantBubble,
                      {
                        backgroundColor: isUser ? palette.accentMuted : palette.surface,
                        borderColor: isUser ? palette.accent : palette.border,
                      },
                    ]}
                  >
                    <View style={styles.bubbleHeader}>
                      <View style={styles.bubbleRoleRow}>
                        <Ionicons
                          name={isUser ? 'person' : 'sparkles'}
                          size={16}
                          color={isUser ? palette.accent : palette.textSecondary}
                        />
                        <Text
                          style={[
                            styles.bubbleRole,
                            {
                              color: isUser ? palette.accent : palette.textSecondary,
                              fontSize: scaledFont(12, settings.textScale),
                            },
                          ]}
                        >
                          {isUser ? t.ask.youLabel : t.ask.assistantLabel}
                          {turn.isDemo ? ` (${t.demo.badge})` : ''}
                        </Text>
                      </View>

                      {!isUser ? (
                        <Pressable
                          onPress={() => speakAnswer(turn.spokenResponse || turn.text)}
                          accessibilityRole="button"
                          accessibilityLabel={t.ask.readAnswer}
                          hitSlop={8}
                          style={[
                            styles.readBtn,
                            {
                              backgroundColor: palette.surfaceElevated,
                              borderColor: palette.border,
                            },
                          ]}
                        >
                          <Ionicons name="volume-high" size={16} color={palette.accent} />
                          <Text
                            style={[
                              styles.readBtnText,
                              {
                                color: palette.text,
                                fontSize: scaledFont(12, settings.textScale),
                              },
                            ]}
                          >
                            {t.ask.readAnswer}
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>

                    <Text
                      selectable
                      style={[
                        styles.bubbleText,
                        {
                          color: palette.text,
                          fontSize: scaledFont(16, settings.textScale),
                        },
                      ]}
                    >
                      {turn.text}
                    </Text>

                    {!isUser && turn.uncertainty && turn.uncertainty.length > 0 ? (
                      <View style={styles.bubbleWarning}>
                        <UncertaintyCard items={turn.uncertainty} compact />
                      </View>
                    ) : null}
                  </View>
                );
              })}
            </View>
          )}

          {/* Sending indicator */}
          {sending ? (
            <View
              style={[
                styles.thinkingRow,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <ActivityIndicator size="small" color={palette.accent} />
              <Text
                style={[
                  styles.thinkingText,
                  {
                    color: palette.text,
                    fontSize: scaledFont(15, settings.textScale),
                  },
                ]}
              >
                {t.ask.thinking}
              </Text>
            </View>
          ) : null}

          {/* Voice guidance / fallback notice */}
          {voiceNotice || !voiceAvailability.available ? (
            <View
              accessibilityRole="alert"
              style={[
                styles.noticeBox,
                { backgroundColor: palette.infoBg, borderColor: palette.info },
              ]}
            >
              <Ionicons name="mic-outline" size={20} color={palette.info} />
              <Text
                style={[
                  styles.noticeText,
                  {
                    color: palette.infoText,
                    fontSize: scaledFont(14, settings.textScale),
                  },
                ]}
              >
                {voiceNotice || t.ask.voiceFallbackNotice}
              </Text>
            </View>
          ) : null}

          {/* Error state with retry and explicit Demo Mode button */}
          {errorMsg ? (
            <EmptyState icon="cloud-offline" title={t.ask.errorTitle} body={errorMsg} tone="danger">
              {isAuthError ? (
                <AccessibleButton
                  label={t.scan.openSettingsButton}
                  icon="settings"
                  variant="primary"
                  onPress={() => router.push('/settings')}
                />
              ) : null}
              {pendingFailedQuestion ? (
                <AccessibleButton
                  label={t.ask.retryButton}
                  icon="refresh"
                  variant={isAuthError ? 'secondary' : 'primary'}
                  onPress={() => void submitQuestion(pendingFailedQuestion)}
                />
              ) : null}
              {pendingFailedQuestion && config.enableDemoFallback ? (
                <AccessibleButton
                  label={t.demo.tryDemoButton}
                  icon="flask"
                  variant="demo"
                  onPress={() => void submitQuestion(pendingFailedQuestion, true)}
                />
              ) : null}
            </EmptyState>
          ) : null}
        </ScrollView>

        {/* Bottom accessible input composer */}
        <View
          style={[
            styles.composer,
            { backgroundColor: palette.surface, borderTopColor: palette.border },
          ]}
        >
          <TextInput
            ref={inputRef}
            value={question}
            onChangeText={setQuestion}
            placeholder={t.ask.inputPlaceholder}
            placeholderTextColor={palette.textSecondary}
            accessibilityLabel={t.ask.inputLabel}
            multiline
            maxLength={400}
            returnKeyType="send"
            onSubmitEditing={() => void submitQuestion(question)}
            style={[
              styles.input,
              {
                color: palette.text,
                backgroundColor: palette.background,
                borderColor: listening ? palette.accent : palette.border,
                fontSize: scaledFont(16, settings.textScale),
              },
            ]}
          />

          <View style={styles.composerActions}>
            {voiceAvailability.available ? (
              <AccessibleButton
                testID="ask-voice-button"
                label={listening ? t.ask.voiceStopButton : t.ask.voiceButton}
                icon={listening ? 'mic-off' : 'mic'}
                variant={listening ? 'danger' : 'secondary'}
                minHeight={MIN_TOUCH_TARGET}
                fullWidth={false}
                style={styles.composerBtn}
                onPress={handleToggleVoiceInput}
              />
            ) : null}
            <AccessibleButton
              testID="ask-send-button"
              label={t.ask.sendButton}
              icon="send"
              variant="primary"
              minHeight={MIN_TOUCH_TARGET}
              disabled={!question.trim() || sending}
              loading={sending}
              fullWidth={false}
              style={styles.composerBtn}
              onPress={() => void submitQuestion(question)}
              accessibilityHint={t.ask.sendHint}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  emptyCenter: {
    flex: 1,
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  scrollContent: {
    padding: SPACING.lg,
    paddingBottom: SPACING.xxl,
    gap: SPACING.md,
  },
  contextCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 2,
    borderRadius: RADII.lg,
    padding: SPACING.sm,
    gap: SPACING.md,
  },
  contextThumb: {
    width: 48,
    height: 48,
    borderRadius: RADII.sm,
  },
  thumbFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  contextTextWrap: {
    flex: 1,
  },
  contextLabel: {
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  contextSummary: {
    fontWeight: '600',
    lineHeight: 19,
  },
  quickSection: {
    gap: SPACING.xs + 2,
  },
  quickHeading: {
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  quickChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  chip: {
    borderWidth: 1.5,
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 2,
    minHeight: 44,
    justifyContent: 'center',
  },
  chipText: {
    fontWeight: '600',
  },
  thread: {
    gap: SPACING.md,
  },
  bubble: {
    borderWidth: 2,
    borderRadius: RADII.lg,
    padding: SPACING.md,
    gap: SPACING.xs + 2,
  },
  userBubble: {
    marginLeft: SPACING.xl,
  },
  assistantBubble: {
    marginRight: SPACING.md,
  },
  bubbleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  bubbleRoleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  bubbleRole: {
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  readBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: SPACING.sm + 2,
    paddingVertical: 4,
    minHeight: 34,
  },
  readBtnText: {
    fontWeight: '700',
  },
  bubbleText: {
    lineHeight: 24,
  },
  bubbleWarning: {
    marginTop: SPACING.xs,
  },
  thinkingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    borderWidth: 1.5,
    borderRadius: RADII.md,
    padding: SPACING.md,
  },
  thinkingText: {
    fontWeight: '700',
  },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.sm,
    borderWidth: 1.5,
    borderRadius: RADII.md,
    padding: SPACING.md,
  },
  noticeText: {
    flex: 1,
    lineHeight: 20,
    fontWeight: '600',
  },
  composer: {
    borderTopWidth: 2,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  input: {
    borderWidth: 2,
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 2,
    minHeight: MIN_TOUCH_TARGET,
    maxHeight: 110,
  },
  composerActions: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  composerBtn: {
    flex: 1,
  },
});
