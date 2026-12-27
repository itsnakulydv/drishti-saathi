import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AccessibleButton } from '@/src/components/AccessibleButton';
import { ArchitectureInspector } from '@/src/components/ArchitectureInspector';
import { DemoBanner } from '@/src/components/DemoBanner';
import { EmptyState } from '@/src/components/EmptyState';
import { HeroStage3D } from '@/src/components/HeroStage3D';
import { LanguageSelector } from '@/src/components/LanguageSelector';
import { MockBackendBanner } from '@/src/components/MockBackendBanner';
import { RecentScanItem } from '@/src/components/RecentScanItem';
import { RoadmapAccordion } from '@/src/components/RoadmapAccordion';
import { StatusBadge } from '@/src/components/StatusBadge';
import { useApp } from '@/src/context/AppContext';
import { useScan } from '@/src/context/ScanContext';
import { interpolate } from '@/src/i18n';
import { announceForScreenReader } from '@/src/services/speech';
import {
  BORDER_WIDTHS,
  FONT_FAMILIES,
  getGalleryShadow,
  getWebFocusStyle,
  MIN_TOUCH_TARGET,
  PRIMARY_SCAN_HEIGHT,
  RADII,
  scaledFont,
  SHADOW_OFFSETS,
  SPACING,
} from '@/src/theme/tokens';

export default function HomeScreen() {
  const { palette, settings, t, backendStatus, backendAiMode, refreshBackendHealth } = useApp();
  const { recentScans, activeScan, selectRecentScan, setActiveScan } = useScan();
  const [settingsFocused, setSettingsFocused] = useState(false);

  const hasScanContext = Boolean(activeScan || recentScans.length > 0);

  const handleOpenScan = () => {
    router.push('/scan');
  };

  const handleOpenUpload = () => {
    router.push('/scan?mode=upload');
  };

  const handleVoiceOrAsk = () => {
    if (activeScan) {
      router.push('/ask');
      return;
    }
    if (recentScans.length > 0) {
      setActiveScan(recentScans[0]);
      router.push('/ask');
      return;
    }
    Alert.alert(t.home.noScanAlertTitle, t.home.noScanAlertBody, [
      { text: t.settings.cancel, style: 'cancel' },
      { text: t.home.goToScan, onPress: () => router.push('/scan') },
    ]);
  };

  const handleOpenRecent = (scanId: string) => {
    const selected = selectRecentScan(scanId);
    if (selected) {
      router.push('/results');
    }
  };

  const handleRefreshStatus = () => {
    void (async () => {
      const result = await refreshBackendHealth();
      announceForScreenReader(
        result.ok
          ? result.aiMode === 'mock'
            ? t.status.onlineMock
            : t.status.online
          : t.status.offline
      );
    })();
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Top brand bar */}
        <View style={styles.header}>
          <View style={styles.brandBlock}>
            <View style={styles.brandRow}>
              <View
                style={[
                  styles.logoCircle,
                  { backgroundColor: palette.accentMuted, borderColor: palette.accent },
                ]}
              >
                <Ionicons name="eye" size={24} color={palette.accent} />
              </View>
              <View style={styles.brandTextWrap}>
                <Text
                  accessibilityRole="header"
                  style={[
                    styles.appName,
                    {
                      color: palette.text,
                      fontFamily: FONT_FAMILIES.display,
                      fontSize: scaledFont(28, settings.textScale),
                    },
                  ]}
                >
                  {t.appName}
                </Text>
                <Text
                  style={[
                    styles.tagline,
                    {
                      color: palette.textSecondary,
                      fontSize: scaledFont(13, settings.textScale),
                    },
                  ]}
                >
                  {t.tagline}
                </Text>
              </View>
            </View>
          </View>

          <Pressable
            onPress={() => router.push('/settings')}
            onFocus={() => setSettingsFocused(true)}
            onBlur={() => setSettingsFocused(false)}
            accessibilityRole="button"
            accessibilityLabel={t.home.settingsButton}
            accessibilityHint={t.home.settingsHint}
            style={({ pressed }) => [
              styles.settingsBtn,
              {
                backgroundColor: palette.surface,
                borderColor: palette.borderStrong,
                borderWidth: BORDER_WIDTHS.strong,
                opacity: pressed ? 0.8 : 1,
              },
              getGalleryShadow(palette, SHADOW_OFFSETS.sm),
              getWebFocusStyle(palette, settingsFocused),
            ]}
          >
            <Ionicons name="settings-sharp" size={26} color={palette.text} />
          </Pressable>
        </View>

        {/* Backend status pill */}
        <View style={styles.statusRow}>
          <StatusBadge
            status={backendStatus}
            aiMode={backendAiMode}
            onPress={settings.demoMode ? () => router.push('/settings') : handleRefreshStatus}
          />
        </View>

        {/* Prominent Demo Mode or Simulated Backend banner */}
        {settings.demoMode ? (
          <DemoBanner compact />
        ) : backendAiMode === 'mock' ? (
          <MockBackendBanner compact />
        ) : null}

        {/* Language selector */}
        <LanguageSelector />

        {/* Large primary Scan CTA */}
        <AccessibleButton
          testID="home-scan-button"
          label={t.home.scanButton}
          subtitle={t.home.scanButtonHint}
          icon="camera"
          iconSize={36}
          variant="primary"
          minHeight={PRIMARY_SCAN_HEIGHT}
          onPress={handleOpenScan}
          accessibilityHint={t.home.scanButtonHint}
          style={styles.scanCta}
        />

        {/* Upload Image & Voice-First actions */}
        <View style={styles.secondaryActionsRow}>
          <AccessibleButton
            testID="home-upload-button"
            label={t.home.uploadButton}
            subtitle={t.home.uploadButtonHint}
            icon="images"
            iconSize={24}
            variant="secondary"
            minHeight={MIN_TOUCH_TARGET + 18}
            onPress={handleOpenUpload}
            accessibilityHint={t.home.uploadButtonHint}
            fullWidth={false}
            style={styles.halfActionBtn}
          />
          <AccessibleButton
            testID="home-voice-button"
            label={hasScanContext ? t.home.voiceButton : t.home.voiceButtonNoScan}
            subtitle={hasScanContext ? t.home.voiceButtonHintWithScan : t.home.voiceButtonHintNoScan}
            icon="mic"
            iconSize={24}
            variant="secondary"
            minHeight={MIN_TOUCH_TARGET + 18}
            onPress={handleVoiceOrAsk}
            fullWidth={false}
            style={styles.halfActionBtn}
          />
        </View>

        {/* Interactive 3D Bauhaus Aperture Stage */}
        <HeroStage3D />

        {/* Architecture Inspector & Honest Status Ledger */}
        <ArchitectureInspector />

        {/* 6-Phase Roadmap Accordion */}
        <RoadmapAccordion />

        {/* Recent scans section */}
        <View style={styles.recentSection}>
          <View style={styles.recentHeader}>
            <Text
              accessibilityRole="header"
              style={[
                styles.sectionTitle,
                {
                  color: palette.text,
                  fontSize: scaledFont(20, settings.textScale),
                },
              ]}
            >
              {t.home.recentScansTitle}
            </Text>
            {recentScans.length > 0 ? (
              <Text
                style={[
                  styles.recentCount,
                  {
                    color: palette.textSecondary,
                    fontSize: scaledFont(13, settings.textScale),
                  },
                ]}
              >
                {interpolate(t.home.recentScansCount, { count: recentScans.length })}
              </Text>
            ) : null}
          </View>

          {recentScans.length === 0 ? (
            <EmptyState
              icon="scan-outline"
              title={t.home.emptyScansTitle}
              body={t.home.emptyScansBody}
            />
          ) : (
            <View style={styles.recentList}>
              {recentScans.map((scan) => (
                <RecentScanItem
                  key={scan.id}
                  scan={scan}
                  onPress={() => handleOpenRecent(scan.id)}
                />
              ))}
            </View>
          )}
        </View>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  brandBlock: {
    flex: 1,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  logoCircle: {
    width: 48,
    height: 48,
    borderRadius: RADII.md,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTextWrap: {
    flex: 1,
  },
  appName: {
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  tagline: {
    marginTop: 2,
    fontWeight: '600',
    lineHeight: 18,
  },
  settingsBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: RADII.md,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  scanCta: {
    borderRadius: RADII.md,
  },
  secondaryActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  halfActionBtn: {
    flex: 1,
    minWidth: 160,
  },
  recentSection: {
    marginTop: SPACING.sm,
    gap: SPACING.md,
  },
  recentHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: SPACING.xs,
  },
  sectionTitle: {
    fontWeight: '800',
  },
  recentCount: {
    fontWeight: '600',
  },
  recentList: {
    gap: SPACING.sm,
  },
});
