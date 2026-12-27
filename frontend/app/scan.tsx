import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CameraType, CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { AccessibleButton } from '@/src/components/AccessibleButton';
import { DemoBanner } from '@/src/components/DemoBanner';
import { EmptyState } from '@/src/components/EmptyState';
import { MockBackendBanner } from '@/src/components/MockBackendBanner';
import { useApp } from '@/src/context/AppContext';
import { useScan } from '@/src/context/ScanContext';
import { analyzeImage, ApiError } from '@/src/services/api';
import { getByokKey } from '@/src/services/byokStorage';
import { DEMO_SCENE_IDS, DemoSceneId, getDemoAnalyzeResult } from '@/src/services/demoService';
import { announceForScreenReader, speakText, stopSpeaking } from '@/src/services/speech';
import {
  BAUHAUS_PIGMENTS,
  BORDER_WIDTHS,
  DOCK_TOUCH_TARGET,
  FONT_FAMILIES,
  MIN_TOUCH_TARGET,
  RADII,
  scaledFont,
  SPACING,
} from '@/src/theme/tokens';
import { SelectedImageAsset } from '@/src/types/api';
import { getAppConfig } from '@/src/utils/config';

type ScanErrorState = {
  message: string;
  canOfferDemo: boolean;
  isAuthError?: boolean;
};

export default function ScanScreen() {
  const {
    palette,
    settings,
    t,
    backendAiMode,
    byokConfigured,
    lastHealth,
    setAutoSpeak,
    refreshBackendHealth,
  } = useApp();
  const { recordNewScan } = useScan();
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const isSubmittingRef = useRef(false);

  const [facing, setFacing] = useState<CameraType>('back');
  const [torch, setTorch] = useState(false);
  const [ocrMesh, setOcrMesh] = useState(true);
  const [selectedScene, setSelectedScene] = useState<DemoSceneId>('classroom');
  const [captured, setCaptured] = useState<SelectedImageAsset | null>(null);
  const [capturing, setCapturing] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<ScanErrorState | null>(null);

  const config = getAppConfig();

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      stopSpeaking();
    };
  }, []);

  const handleCapture = async () => {
    if (!cameraRef.current || capturing) return;
    setError(null);
    setCapturing(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.8,
        skipProcessing: false,
      });
      if (photo?.uri) {
        if (Platform.OS !== 'web') {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
        setCaptured({
          uri: photo.uri,
          fileName: `drishti-scan-${Date.now()}.jpg`,
          mimeType: 'image/jpeg',
          width: photo.width,
          height: photo.height,
        });
        announceForScreenReader(t.scan.previewTitle);
      }
    } catch {
      setError({ message: t.scan.cameraError, canOfferDemo: false });
    } finally {
      setCapturing(false);
    }
  };

  const handlePickGallery = async () => {
    setError(null);
    try {
      const permResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permResult.granted) {
        setError({ message: t.scan.permissionDeniedHint, canOfferDemo: false });
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        setCaptured({
          uri: asset.uri,
          fileName: asset.fileName || `drishti-gallery-${Date.now()}.jpg`,
          mimeType: asset.mimeType || 'image/jpeg',
          width: asset.width,
          height: asset.height,
        });
        announceForScreenReader(t.scan.previewTitle);
      }
    } catch {
      setError({ message: t.scan.galleryError, canOfferDemo: false });
    }
  };

  const handleRetake = () => {
    setCaptured(null);
    setError(null);
  };

  const handleRunDemoAnalysis = async (imageUri: string, sceneId: DemoSceneId = selectedScene) => {
    if (analyzing || isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setError(null);
    setAnalyzing(true);
    try {
      if (settings.autoSpeak) {
        speakText(t.scan.analyzingSpoken, {
          language: settings.language,
          rate: settings.speechRate,
        });
      }
      const demoResult = await getDemoAnalyzeResult(imageUri, settings.language, sceneId);
      recordNewScan(demoResult);
      router.replace('/results');
    } finally {
      isSubmittingRef.current = false;
      setAnalyzing(false);
    }
  };

  const getSceneLabel = (sceneId: DemoSceneId): string => {
    switch (sceneId) {
      case 'hindi_notice':
        return t.scan.sceneHindiNotice;
      case 'study_desk':
        return t.scan.sceneStudyDesk;
      case 'medicine_label':
        return t.scan.sceneMedicineLabel;
      case 'classroom':
      default:
        return t.scan.sceneClassroom;
    }
  };

  const handleAnalyze = async () => {
    if (!captured || analyzing || isSubmittingRef.current) return;

    if (settings.demoMode) {
      await handleRunDemoAnalysis(captured.uri);
      return;
    }

    isSubmittingRef.current = true;
    setError(null);
    setAnalyzing(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    if (settings.autoSpeak) {
      speakText(t.scan.analyzingSpoken, {
        language: settings.language,
        rate: settings.speechRate,
      });
    } else {
      announceForScreenReader(t.scan.analyzingTitle);
    }

    try {
      const [scanResult, activeByokKey] = await Promise.all([
        analyzeImage(captured, settings.language, {
          signal: controller.signal,
        }),
        getByokKey(),
      ]);
      const health =
        lastHealth?.ok && lastHealth.aiMode ? lastHealth : await refreshBackendHealth();
      if (lastHealth?.ok && lastHealth.aiMode) {
        void refreshBackendHealth();
      }
      recordNewScan({
        ...scanResult,
        isBackendMock: activeByokKey ? false : health.aiMode === 'mock',
      });
      router.replace('/results');
    } catch (err) {
      stopSpeaking();
      if (err instanceof ApiError && err.code === 'CANCELLED') {
        return;
      }

      if (err instanceof ApiError && err.code === 'AUTH_REQUIRED') {
        setError({
          message: t.scan.authRequiredError,
          canOfferDemo: config.enableDemoFallback,
          isAuthError: true,
        });
      } else if (err instanceof ApiError && err.code === 'TIMEOUT') {
        setError({
          message: t.scan.timeoutError,
          canOfferDemo: config.enableDemoFallback,
        });
      } else if (err instanceof ApiError && err.code === 'OFFLINE') {
        setError({
          message: t.scan.offlineError,
          canOfferDemo: config.enableDemoFallback,
        });
      } else {
        setError({
          message: err instanceof Error ? err.message : t.scan.offlineError,
          canOfferDemo: config.enableDemoFallback,
        });
      }
      void refreshBackendHealth();
    } finally {
      abortControllerRef.current = null;
      isSubmittingRef.current = false;
      setAnalyzing(false);
    }
  };

  const handleCancelAnalysis = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    isSubmittingRef.current = false;
    stopSpeaking();
    setAnalyzing(false);
  };

  // Loading state while checking camera permission
  if (!permission && !captured) {
    return (
      <SafeAreaView style={[styles.safe, styles.centered, { backgroundColor: palette.background }]}>
        <ActivityIndicator size="large" color={palette.accent} />
      </SafeAreaView>
    );
  }

  // Analyzing state
  if (analyzing && captured) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]}>
        <ScrollView contentContainerStyle={styles.centeredScroll}>
          {settings.demoMode ? (
            <DemoBanner compact />
          ) : !byokConfigured && backendAiMode === 'mock' ? (
            <MockBackendBanner compact />
          ) : null}
          <Image
            source={{ uri: captured.uri }}
            style={[styles.analyzingImage, { borderColor: palette.borderStrong }]}
            resizeMode="contain"
          />
          <ActivityIndicator size="large" color={palette.accent} style={styles.spinner} />
          <Text
            accessibilityRole="header"
            style={[
              styles.stateTitle,
              {
                color: palette.text,
                fontSize: scaledFont(22, settings.textScale),
              },
            ]}
          >
            {t.scan.analyzingTitle}
          </Text>
          <Text
            style={[
              styles.stateBody,
              {
                color: palette.textSecondary,
                fontSize: scaledFont(16, settings.textScale),
              },
            ]}
          >
            {t.scan.analyzingBody}
          </Text>
          <AccessibleButton
            label={t.scan.cancelAnalysis}
            icon="close-circle"
            variant="danger"
            onPress={handleCancelAnalysis}
            style={styles.cancelBtn}
          />
        </ScrollView>
      </SafeAreaView>
    );
  }

  // Image preview + confirm / error state
  if (captured) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['bottom', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.previewContent}>
          {settings.demoMode ? (
            <DemoBanner compact />
          ) : !byokConfigured && backendAiMode === 'mock' ? (
            <MockBackendBanner compact />
          ) : null}

          <Text
            accessibilityRole="header"
            style={[
              styles.previewTitle,
              {
                color: palette.text,
                fontSize: scaledFont(20, settings.textScale),
              },
            ]}
          >
            {t.scan.previewTitle}
          </Text>
          <Text
            style={[
              styles.previewHint,
              {
                color: palette.textSecondary,
                fontSize: scaledFont(14, settings.textScale),
              },
            ]}
          >
            {t.scan.previewHint}
          </Text>

          <View
            style={[
              styles.previewImageFrame,
              { backgroundColor: palette.surface, borderColor: palette.borderStrong },
            ]}
          >
            <Image
              source={{ uri: captured.uri }}
              style={styles.previewImage}
              resizeMode="contain"
              accessibilityLabel={t.scan.previewTitle}
            />
            {ocrMesh ? (
              <View pointerEvents="none" style={styles.ocrMeshOverlay}>
                <View style={[styles.ocrBox, styles.ocrBoxTop, { borderColor: BAUHAUS_PIGMENTS.emerald }]} />
                <View style={[styles.ocrBox, styles.ocrBoxMid, { borderColor: BAUHAUS_PIGMENTS.emerald }]} />
                <View style={[styles.ocrBox, styles.ocrBoxLow, { borderColor: BAUHAUS_PIGMENTS.emerald }]} />
              </View>
            ) : null}
          </View>

          {/* OCR Mesh & Voice-First Toggles */}
          <View style={styles.toggleRow}>
            <Pressable
              onPress={() => setOcrMesh((prev) => !prev)}
              accessibilityRole="button"
              accessibilityLabel={t.scan.ocrMeshToggle}
              accessibilityHint={t.scan.ocrMeshToggle}
              accessibilityState={{ selected: ocrMesh }}
              style={[
                styles.modeChip,
                {
                  backgroundColor: ocrMesh ? BAUHAUS_PIGMENTS.emerald : palette.surfaceElevated,
                  borderColor: palette.borderStrong,
                },
              ]}
            >
              <Ionicons
                name="grid"
                size={16}
                color={ocrMesh ? BAUHAUS_PIGMENTS.cream : palette.text}
              />
              <Text
                style={[
                  styles.modeChipText,
                  {
                    color: ocrMesh ? BAUHAUS_PIGMENTS.cream : palette.text,
                    fontSize: scaledFont(13, settings.textScale),
                  },
                ]}
              >
                {t.scan.ocrMeshToggle}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setAutoSpeak(!settings.autoSpeak)}
              accessibilityRole="button"
              accessibilityLabel={t.scan.voiceFirstToggle}
              accessibilityHint={t.settings.autoSpeakDesc}
              accessibilityState={{ selected: settings.autoSpeak }}
              style={[
                styles.modeChip,
                {
                  backgroundColor: settings.autoSpeak ? palette.accent : palette.surfaceElevated,
                  borderColor: palette.borderStrong,
                },
              ]}
            >
              <Ionicons
                name="volume-high"
                size={16}
                color={settings.autoSpeak ? palette.accentText : palette.text}
              />
              <Text
                style={[
                  styles.modeChipText,
                  {
                    color: settings.autoSpeak ? palette.accentText : palette.text,
                    fontSize: scaledFont(13, settings.textScale),
                  },
                ]}
              >
                {t.scan.voiceFirstToggle}
              </Text>
            </Pressable>
          </View>

          {error ? (
            <EmptyState icon="cloud-offline" title={t.scan.errorTitle} body={error.message} tone="danger">
              {error.isAuthError ? (
                <AccessibleButton
                  label={t.scan.openSettingsButton}
                  icon="settings"
                  variant="primary"
                  onPress={() => router.push('/settings')}
                />
              ) : null}
              <AccessibleButton
                label={t.scan.retryButton}
                icon="refresh"
                variant={error.isAuthError ? 'secondary' : 'primary'}
                onPress={handleAnalyze}
              />
              {error.canOfferDemo ? (
                <AccessibleButton
                  label={t.demo.tryDemoButton}
                  icon="flask"
                  variant="demo"
                  onPress={() => void handleRunDemoAnalysis(captured.uri)}
                />
              ) : null}
            </EmptyState>
          ) : null}

          <View style={styles.previewActions}>
            <AccessibleButton
              testID="scan-analyze-button"
              label={settings.demoMode ? t.demo.tryDemoButton : t.scan.analyzeButton}
              icon={settings.demoMode ? 'flask' : 'sparkles'}
              variant={settings.demoMode ? 'demo' : 'primary'}
              minHeight={MIN_TOUCH_TARGET + 12}
              onPress={handleAnalyze}
              accessibilityHint={t.scan.analyzeHint}
            />
            <View style={styles.secondaryRow}>
              <AccessibleButton
                label={t.scan.retakeButton}
                icon="camera-reverse"
                variant="secondary"
                onPress={handleRetake}
                fullWidth={false}
                style={styles.halfBtn}
              />
              <AccessibleButton
                label={t.scan.chooseAnotherButton}
                icon="images"
                variant="secondary"
                onPress={handlePickGallery}
                fullWidth={false}
                style={styles.halfBtn}
              />
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // Camera permission not yet granted
  if (permission && !permission.granted) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['bottom', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.centeredScroll}>
          <EmptyState
            icon="camera-outline"
            title={t.scan.permissionTitle}
            body={
              permission.canAskAgain
                ? t.scan.permissionBody
                : t.scan.permissionDeniedHint
            }
          >
            {permission.canAskAgain ? (
              <AccessibleButton
                label={t.scan.grantPermission}
                icon="checkmark-circle"
                variant="primary"
                onPress={() => void requestPermission()}
              />
            ) : (
              <AccessibleButton
                label={t.scan.openSettings}
                icon="settings"
                variant="primary"
                onPress={() => void Linking.openSettings()}
              />
            )}
            <AccessibleButton
              label={t.scan.pickGallery}
              icon="images"
              variant="secondary"
              onPress={handlePickGallery}
              accessibilityHint={t.scan.pickGalleryHint}
            />
            <AccessibleButton
              label={t.scan.backHome}
              icon="home"
              variant="ghost"
              onPress={() => router.back()}
            />

            {/* Split-Pane Live Scan Simulator */}
            <View
              style={[
                styles.simulatorBox,
                { backgroundColor: palette.surface, borderColor: palette.borderStrong },
              ]}
            >
              <Text
                accessibilityRole="header"
                style={[
                  styles.simulatorTitle,
                  {
                    color: palette.text,
                    fontFamily: FONT_FAMILIES.display,
                    fontSize: scaledFont(18, settings.textScale),
                  },
                ]}
              >
                {t.scan.demoScenesTitle}
              </Text>
              <View style={styles.sceneGrid}>
                {DEMO_SCENE_IDS.map((sceneId) => {
                  const label = getSceneLabel(sceneId);
                  return (
                    <AccessibleButton
                      key={sceneId}
                      label={label}
                      icon="flask"
                      variant={selectedScene === sceneId ? 'demo' : 'secondary'}
                      onPress={() => {
                        setSelectedScene(sceneId);
                        void handleRunDemoAnalysis(`demo://${sceneId}`, sceneId);
                      }}
                      accessibilityHint={t.demo.tryDemoButton}
                    />
                  );
                })}
              </View>
            </View>
          </EmptyState>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // Live Camera capture UI
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: '#000' }]} edges={['bottom', 'left', 'right']}>
      <View style={styles.cameraContainer}>
        {mode === 'upload' ? (
          <View style={[styles.uploadModeBanner, { backgroundColor: palette.surface, borderBottomColor: palette.borderStrong }]}>
            <AccessibleButton
              label={t.scan.pickGallery}
              icon="images"
              variant="primary"
              onPress={handlePickGallery}
              accessibilityHint={t.scan.pickGalleryHint}
            />
          </View>
        ) : null}
        <CameraView
          ref={cameraRef}
          style={styles.camera}
          facing={facing}
          enableTorch={torch}
        />

        {/* Top overlay banner for Demo Mode or error */}
        <View style={styles.topOverlay}>
          {settings.demoMode ? (
            <DemoBanner compact />
          ) : !byokConfigured && backendAiMode === 'mock' ? (
            <MockBackendBanner compact />
          ) : null}
          {error ? (
            <View
              accessibilityRole="alert"
              style={[
                styles.inlineError,
                { backgroundColor: palette.dangerBg, borderColor: palette.danger },
              ]}
            >
              <Ionicons name="alert-circle" size={20} color={palette.danger} />
              <Text
                style={[
                  styles.inlineErrorText,
                  {
                    color: palette.dangerText,
                    fontSize: scaledFont(14, settings.textScale),
                  },
                ]}
              >
                {error.message}
              </Text>
            </View>
          ) : null}
        </View>

        {/* Bottom accessible camera controls + Live Scan Simulator */}
        <View style={[styles.controlsBar, { backgroundColor: palette.background, borderTopColor: palette.borderStrong }]}>
          <View style={styles.simulatorStrip}>
            <Text
              style={[
                styles.simulatorStripLabel,
                {
                  color: palette.textSecondary,
                  fontFamily: FONT_FAMILIES.mono,
                  fontSize: scaledFont(11, settings.textScale),
                },
              ]}
            >
              {t.scan.demoScenesTitle.toUpperCase()}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.sceneScroll}>
              {DEMO_SCENE_IDS.map((sceneId) => (
                <Pressable
                  key={sceneId}
                  onPress={() => {
                    setSelectedScene(sceneId);
                    void handleRunDemoAnalysis(`demo://${sceneId}`, sceneId);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={getSceneLabel(sceneId)}
                  accessibilityHint={t.demo.tryDemoButton}
                  style={[
                    styles.sceneChip,
                    { backgroundColor: palette.demoBg, borderColor: palette.demoBorder },
                  ]}
                >
                  <Ionicons name="flask" size={14} color={palette.demoText} />
                  <Text
                    style={[
                      styles.sceneChipText,
                      { color: palette.demoText, fontSize: scaledFont(12, settings.textScale) },
                    ]}
                  >
                    {getSceneLabel(sceneId)}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
          <View style={styles.utilityRow}>
            <Pressable
              onPress={() => setTorch((prev) => !prev)}
              accessibilityRole="button"
              accessibilityLabel={torch ? t.scan.flashOn : t.scan.flashOff}
              accessibilityState={{ selected: torch }}
              style={[
                styles.utilityBtn,
                {
                  backgroundColor: torch ? palette.accent : palette.surfaceElevated,
                  borderColor: torch ? palette.accent : palette.border,
                },
              ]}
            >
              <Ionicons
                name={torch ? 'flash' : 'flash-off'}
                size={22}
                color={torch ? palette.accentText : palette.text}
              />
              <Text
                style={[
                  styles.utilityLabel,
                  {
                    color: torch ? palette.accentText : palette.text,
                    fontSize: scaledFont(12, settings.textScale),
                  },
                ]}
              >
                {torch ? t.scan.flashOn : t.scan.flashOff}
              </Text>
            </Pressable>

            <Pressable
              onPress={handlePickGallery}
              accessibilityRole="button"
              accessibilityLabel={t.scan.pickGallery}
              accessibilityHint={t.scan.pickGalleryHint}
              style={[
                styles.utilityBtn,
                { backgroundColor: palette.surfaceElevated, borderColor: palette.border },
              ]}
            >
              <Ionicons name="images" size={22} color={palette.text} />
              <Text
                style={[
                  styles.utilityLabel,
                  {
                    color: palette.text,
                    fontSize: scaledFont(12, settings.textScale),
                  },
                ]}
              >
                {t.scan.pickGallery}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setFacing((prev) => (prev === 'back' ? 'front' : 'back'))}
              accessibilityRole="button"
              accessibilityLabel={t.scan.flipCamera}
              style={[
                styles.utilityBtn,
                { backgroundColor: palette.surfaceElevated, borderColor: palette.border },
              ]}
            >
              <Ionicons name="camera-reverse" size={22} color={palette.text} />
              <Text
                style={[
                  styles.utilityLabel,
                  {
                    color: palette.text,
                    fontSize: scaledFont(12, settings.textScale),
                  },
                ]}
              >
                {t.scan.flipCamera}
              </Text>
            </Pressable>
          </View>

          <AccessibleButton
            testID="camera-capture-button"
            label={t.scan.captureButton}
            icon="camera"
            iconSize={28}
            variant="primary"
            minHeight={68}
            loading={capturing}
            onPress={handleCapture}
            accessibilityHint={t.scan.captureHint}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  centered: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  centeredScroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: SPACING.lg,
    gap: SPACING.lg,
  },
  cameraContainer: {
    flex: 1,
    position: 'relative',
  },
  camera: {
    flex: 1,
  },
  topOverlay: {
    position: 'absolute',
    top: SPACING.md,
    left: SPACING.md,
    right: SPACING.md,
    gap: SPACING.sm,
  },
  inlineError: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 2,
    borderRadius: RADII.md,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  inlineErrorText: {
    flex: 1,
    fontWeight: '700',
  },
  controlsBar: {
    borderTopWidth: 2,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  utilityRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  utilityBtn: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET,
    borderWidth: 1.5,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.xs,
    gap: 2,
  },
  utilityLabel: {
    fontWeight: '700',
    textAlign: 'center',
  },
  previewContent: {
    padding: SPACING.lg,
    paddingBottom: SPACING.xxxl,
    gap: SPACING.md,
  },
  previewTitle: {
    fontWeight: '800',
  },
  previewHint: {
    lineHeight: 20,
  },
  previewImageFrame: {
    borderWidth: 2,
    borderRadius: RADII.lg,
    overflow: 'hidden',
    height: 340,
    width: '100%',
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  previewActions: {
    gap: SPACING.md,
    marginTop: SPACING.xs,
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  halfBtn: {
    flex: 1,
  },
  analyzingImage: {
    width: '100%',
    height: 220,
    borderRadius: RADII.lg,
    borderWidth: 2,
  },
  spinner: {
    marginTop: SPACING.sm,
  },
  stateTitle: {
    fontWeight: '800',
    textAlign: 'center',
  },
  stateBody: {
    textAlign: 'center',
    lineHeight: 24,
  },
  cancelBtn: {
    marginTop: SPACING.md,
  },
  ocrMeshOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    padding: SPACING.lg,
    justifyContent: 'space-around',
  },
  ocrBox: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderRadius: RADII.sm,
  },
  ocrBoxTop: {
    height: 44,
    width: '72%',
  },
  ocrBoxMid: {
    height: 68,
    width: '92%',
  },
  ocrBoxLow: {
    height: 40,
    width: '60%',
  },
  toggleRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  modeChip: {
    flex: 1,
    minHeight: DOCK_TOUCH_TARGET,
    borderWidth: BORDER_WIDTHS.thin,
    borderRadius: RADII.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.sm,
    gap: 6,
  },
  modeChipText: {
    fontWeight: '700',
  },
  simulatorBox: {
    width: '100%',
    borderWidth: BORDER_WIDTHS.strong,
    borderRadius: RADII.md,
    padding: SPACING.md,
    gap: SPACING.sm,
    marginTop: SPACING.md,
  },
  simulatorTitle: {
    fontWeight: '800',
  },
  sceneGrid: {
    gap: SPACING.xs + 2,
  },
  uploadModeBanner: {
    padding: SPACING.md,
    borderBottomWidth: BORDER_WIDTHS.strong,
  },
  simulatorStrip: {
    gap: 6,
  },
  simulatorStripLabel: {
    fontWeight: '700',
  },
  sceneScroll: {
    gap: SPACING.xs + 2,
  },
  sceneChip: {
    minHeight: DOCK_TOUCH_TARGET,
    borderWidth: 1.5,
    borderRadius: RADII.sm,
    paddingHorizontal: SPACING.sm + 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sceneChipText: {
    fontWeight: '700',
  },
});
