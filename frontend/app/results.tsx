import React, { useCallback, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AccessibleButton } from '@/src/components/AccessibleButton';
import { DemoBanner } from '@/src/components/DemoBanner';
import { DetailChip } from '@/src/components/DetailChip';
import { EmptyState } from '@/src/components/EmptyState';
import { MockBackendBanner } from '@/src/components/MockBackendBanner';
import { SectionCard } from '@/src/components/SectionCard';
import { SpeechControlBar } from '@/src/components/SpeechControlBar';
import { UncertaintyCard } from '@/src/components/UncertaintyCard';
import { useApp } from '@/src/context/AppContext';
import { useScan } from '@/src/context/ScanContext';
import { interpolate } from '@/src/i18n';
import {
  pauseSpeaking,
  resumeSpeaking,
  speakText,
  SpeechStatus,
  stopSpeaking,
} from '@/src/services/speech';
import {
  BORDER_WIDTHS,
  DOCK_TOUCH_TARGET,
  MIN_TOUCH_TARGET,
  RADII,
  scaledFont,
  SPACING,
} from '@/src/theme/tokens';

export default function ResultsScreen() {
  const { palette, settings, t, backendAiMode } = useApp();
  const { activeScan } = useScan();
  const [speechStatus, setSpeechStatus] = useState<SpeechStatus>('idle');
  const [extractedExpanded, setExtractedExpanded] = useState(false);
  const autoSpokenScanIdRef = useRef<string | null>(null);

  const handlePlaySummary = useCallback(() => {
    if (!activeScan) return;
    const text =
      activeScan.spokenResponse ||
      activeScan.actionSummary ||
      activeScan.description ||
      activeScan.extractedText;
    speakText(text, {
      language: activeScan.language,
      rate: settings.speechRate,
      onStatusChange: setSpeechStatus,
    });
  }, [activeScan, settings.speechRate]);

  const handlePause = useCallback(() => {
    void pauseSpeaking(setSpeechStatus);
  }, []);

  const handleResume = useCallback(() => {
    void resumeSpeaking(setSpeechStatus);
  }, []);

  const handleStop = useCallback(() => {
    stopSpeaking(setSpeechStatus);
  }, []);

  const readSection = useCallback(
    (text: string) => {
      if (!activeScan || !text.trim()) return;
      speakText(text, {
        language: activeScan.language,
        rate: settings.speechRate,
        onStatusChange: setSpeechStatus,
      });
    },
    [activeScan, settings.speechRate]
  );

  useFocusEffect(
    useCallback(() => {
      if (
        activeScan &&
        settings.autoSpeak &&
        autoSpokenScanIdRef.current !== activeScan.id
      ) {
        autoSpokenScanIdRef.current = activeScan.id;
        handlePlaySummary();
      }
      return () => {
        stopSpeaking(setSpeechStatus);
      };
    }, [activeScan, settings.autoSpeak, handlePlaySummary])
  );

  if (!activeScan) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['bottom', 'left', 'right']}>
        <View style={styles.emptyWrap}>
          <EmptyState
            icon="document-text-outline"
            title={t.results.noActiveScanTitle}
            body={t.results.noActiveScanBody}
          >
            <AccessibleButton
              label={t.home.scanButton}
              icon="camera"
              variant="primary"
              onPress={() => router.replace('/scan')}
            />
            <AccessibleButton
              label={t.results.homeButton}
              icon="home"
              variant="secondary"
              onPress={() => router.replace('/')}
            />
          </EmptyState>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['bottom', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Prominent Demo banner whenever displaying sample data, or Mock Backend banner when simulated */}
        {activeScan.isDemo ? (
          <DemoBanner />
        ) : activeScan.isBackendMock || backendAiMode === 'mock' ? (
          <MockBackendBanner />
        ) : null}

        {/* Speech control bar */}
        <SpeechControlBar
          status={speechStatus}
          onPlay={handlePlaySummary}
          onPause={handlePause}
          onResume={handleResume}
          onStop={handleStop}
        />

        {/* Uncertainty warnings (prominent near top for safety) */}
        <UncertaintyCard items={activeScan.uncertainty} />

        {/* Short actionable summary */}
        {activeScan.actionSummary ? (
          <SectionCard
            title={t.results.actionSummaryTitle}
            icon="bulb"
            highlighted
            onReadAloud={() => readSection(activeScan.actionSummary)}
          >
            <Text
              selectable
              style={[
                styles.summaryText,
                {
                  color: palette.text,
                  fontSize: scaledFont(18, settings.textScale),
                },
              ]}
            >
              {activeScan.actionSummary}
            </Text>
          </SectionCard>
        ) : null}

        {/* Primary follow-up CTA */}
        <AccessibleButton
          testID="results-ask-button"
          label={t.results.askFollowUpButton}
          subtitle={
            activeScan.conversation.length > 0
              ? interpolate(t.results.followUpCount, {
                  count: Math.floor(activeScan.conversation.length / 2),
                })
              : t.results.askFollowUpHint
          }
          icon="chatbubbles"
          variant="primary"
          minHeight={MIN_TOUCH_TARGET + 14}
          onPress={() => router.push('/ask')}
        />

        {/* Highlighted important details */}
        <SectionCard
          title={t.results.importantDetailsTitle}
          icon="bookmark"
          onReadAloud={
            activeScan.importantDetails.length > 0
              ? () =>
                  readSection(
                    activeScan.importantDetails.map((d) => d.raw).join('. ')
                  )
              : undefined
          }
        >
          {activeScan.importantDetails.length === 0 ? (
            <Text
              style={[
                styles.mutedText,
                {
                  color: palette.textSecondary,
                  fontSize: scaledFont(15, settings.textScale),
                },
              ]}
            >
              {t.results.noImportantDetails}
            </Text>
          ) : (
            <View style={styles.detailsList}>
              {activeScan.importantDetails.map((detail) => (
                <DetailChip key={detail.id} detail={detail} />
              ))}
            </View>
          )}
        </SectionCard>

        {/* Visual description */}
        {activeScan.description ? (
          <SectionCard
            title={t.results.descriptionTitle}
            icon="eye"
            onReadAloud={() => readSection(activeScan.description)}
          >
            <Text
              selectable
              style={[
                styles.bodyText,
                {
                  color: palette.text,
                  fontSize: scaledFont(16, settings.textScale),
                },
              ]}
            >
              {activeScan.description}
            </Text>
          </SectionCard>
        ) : null}

        {/* Expandable original extracted text */}
        <SectionCard
          title={t.results.extractedTextTitle}
          icon="document-text"
          onReadAloud={
            activeScan.extractedText
              ? () => readSection(activeScan.extractedText)
              : undefined
          }
        >
          {activeScan.extractedText ? (
            <View style={styles.extractedWrap}>
              <Pressable
                onPress={() => setExtractedExpanded((prev) => !prev)}
                accessibilityRole="button"
                accessibilityLabel={t.results.extractedTextTitle}
                accessibilityHint={t.results.extractedTextTitle}
                accessibilityState={{ expanded: extractedExpanded }}
                style={[
                  styles.expandBtn,
                  {
                    backgroundColor: palette.surfaceElevated,
                    borderColor: palette.borderStrong,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.expandBtnText,
                    { color: palette.text, fontSize: scaledFont(14, settings.textScale) },
                  ]}
                >
                  {t.results.extractedTextTitle}
                </Text>
                <Ionicons
                  name={extractedExpanded ? 'chevron-up' : 'chevron-down'}
                  size={18}
                  color={palette.text}
                />
              </Pressable>

              {extractedExpanded ? (
                <View
                  style={[
                    styles.extractedBox,
                    {
                      backgroundColor: palette.surfaceElevated,
                      borderColor: palette.border,
                    },
                  ]}
                >
                  <Text
                    selectable
                    style={[
                      styles.extractedText,
                      {
                        color: palette.text,
                        fontSize: scaledFont(15, settings.textScale),
                      },
                    ]}
                  >
                    {activeScan.extractedText}
                  </Text>
                </View>
              ) : null}
            </View>
          ) : (
            <Text
              style={[
                styles.mutedText,
                {
                  color: palette.textSecondary,
                  fontSize: scaledFont(15, settings.textScale),
                },
              ]}
            >
              {t.results.noTextExtracted}
            </Text>
          )}
        </SectionCard>

        {/* Thumbnail preview of scanned image */}
        {activeScan.imageUri ? (
          <View
            style={[
              styles.imageCard,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <Image
              source={{ uri: activeScan.imageUri }}
              style={styles.scannedImage}
              resizeMode="contain"
              accessibilityLabel={activeScan.description || t.results.title}
            />
          </View>
        ) : null}

        {/* Safety scope reminder */}
        <View
          accessible
          accessibilityRole="text"
          style={[
            styles.safetyNote,
            { backgroundColor: palette.infoBg, borderColor: palette.info },
          ]}
        >
          <Ionicons name="information-circle" size={20} color={palette.info} style={styles.safetyIcon} />
          <Text
            style={[
              styles.safetyText,
              {
                color: palette.infoText,
                fontSize: scaledFont(13, settings.textScale),
              },
            ]}
          >
            {t.results.safetyReminder}
          </Text>
        </View>

        {/* Bottom navigation actions */}
        <View style={styles.footerRow}>
          <AccessibleButton
            label={t.results.newScanButton}
            icon="camera"
            variant="secondary"
            fullWidth={false}
            style={styles.footerBtn}
            onPress={() => router.replace('/scan')}
          />
          <AccessibleButton
            label={t.results.homeButton}
            icon="home"
            variant="ghost"
            fullWidth={false}
            style={styles.footerBtn}
            onPress={() => router.replace('/')}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  emptyWrap: {
    flex: 1,
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  scrollContent: {
    padding: SPACING.lg,
    paddingBottom: SPACING.xxxl,
    gap: SPACING.lg,
  },
  summaryText: {
    fontWeight: '700',
    lineHeight: 27,
  },
  bodyText: {
    lineHeight: 25,
  },
  mutedText: {
    lineHeight: 22,
    fontStyle: 'italic',
  },
  detailsList: {
    gap: SPACING.sm,
  },
  extractedWrap: {
    gap: SPACING.sm,
  },
  expandBtn: {
    minHeight: DOCK_TOUCH_TARGET,
    borderWidth: BORDER_WIDTHS.thin,
    borderRadius: RADII.sm,
    paddingHorizontal: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  expandBtnText: {
    fontWeight: '700',
  },
  extractedBox: {
    borderWidth: 1.5,
    borderRadius: RADII.md,
    padding: SPACING.md,
  },
  extractedText: {
    lineHeight: 24,
    fontWeight: '500',
  },
  imageCard: {
    borderWidth: 1.5,
    borderRadius: RADII.lg,
    padding: SPACING.sm,
    height: 220,
  },
  scannedImage: {
    width: '100%',
    height: '100%',
    borderRadius: RADII.md,
  },
  safetyNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderWidth: 1.5,
    borderRadius: RADII.md,
    padding: SPACING.md,
  },
  safetyIcon: {
    marginRight: SPACING.sm,
    marginTop: 2,
  },
  safetyText: {
    flex: 1,
    lineHeight: 20,
    fontWeight: '600',
  },
  footerRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  footerBtn: {
    flex: 1,
  },
});
