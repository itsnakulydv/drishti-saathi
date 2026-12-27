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
import { router } from 'expo-router';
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
import { getDemoAnalyzeResult } from '@/src/services/demoService';
import { announceForScreenReader, speakText, stopSpeaking } from '@/src/services/speech';
import { MIN_TOUCH_TARGET, RADII, scaledFont, SPACING } from '@/src/theme/tokens';
import { SelectedImageAsset } from '@/src/types/api';
import { getAppConfig } from '@/src/utils/config';

type ScanErrorState = {
  message: string;
  canOfferDemo: boolean;
  isAuthError?: boolean;
};

export default function ScanScreen() {
  const { palette, settings, t, backendAiMode, lastHealth, refreshBackendHealth } = useApp();
  const { recordNewScan } = useScan();
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const [facing, setFacing] = useState<CameraType>('back');
  const [torch, setTorch] = useState(false);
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
        quality: 0.85,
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

  const handleRunDemoAnalysis = async (imageUri: string) => {
    setError(null);
    setAnalyzing(true);
    try {
      if (settings.autoSpeak) {
        speakText(t.scan.analyzingSpoken, {
          language: settings.language,
          rate: settings.speechRate,
        });
      }
      const demoResult = await getDemoAnalyzeResult(imageUri, settings.language);
      recordNewScan(demoResult);
      router.replace('/results');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleAnalyze = async () => {
    if (!captured || analyzing) return;

    if (settings.demoMode) {
      await handleRunDemoAnalysis(captured.uri);
      return;
    }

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
      const scanResult = await analyzeImage(captured, settings.language, {
        signal: controller.signal,
      });
      const health =
        lastHealth?.ok && lastHealth.aiMode ? lastHealth : await refreshBackendHealth();
      if (lastHealth?.ok && lastHealth.aiMode) {
        void refreshBackendHealth();
      }
      recordNewScan({
        ...scanResult,
        isBackendMock: health.aiMode === 'mock',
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
      setAnalyzing(false);
    }
  };

  const handleCancelAnalysis = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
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
          ) : backendAiMode === 'mock' ? (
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
          ) : backendAiMode === 'mock' ? (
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
          </EmptyState>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // Live Camera capture UI
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: '#000' }]} edges={['bottom', 'left', 'right']}>
      <View style={styles.cameraContainer}>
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
          ) : backendAiMode === 'mock' ? (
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

        {/* Bottom accessible camera controls */}
        <View style={[styles.controlsBar, { backgroundColor: palette.background, borderTopColor: palette.border }]}>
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
});
