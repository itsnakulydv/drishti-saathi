import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '@/src/context/AppContext';
import {
  BAUHAUS_PIGMENTS,
  BORDER_WIDTHS,
  DOCK_TOUCH_TARGET,
  FONT_FAMILIES,
  getGalleryShadow,
  getWebFocusStyle,
  RADII,
  scaledFont,
  SHADOW_OFFSETS,
  SPACING,
} from '@/src/theme/tokens';

/**
 * Interactive Bauhaus 3D geometric Braille aperture sculpture & 5-layer pipeline stage.
 * Supports drag-to-tilt, Exploded View (5 Z-axis layers), Scan Pulse rings,
 * and Auto-Orbit (automatically paused when Reduced Motion is active).
 */
export function HeroStage3D() {
  const { palette, settings, t, reducedMotion } = useApp();

  const [exploded, setExploded] = useState(false);
  const [autoOrbit, setAutoOrbit] = useState(!reducedMotion);
  const [tilt, setTilt] = useState({ x: -10, y: 14 });
  const [pulseCount, setPulseCount] = useState(0);
  const [focusedBtn, setFocusedBtn] = useState<string | null>(null);

  const orbitAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducedMotion) {
      setAutoOrbit(false);
      orbitAnim.stopAnimation();
      return;
    }
  }, [reducedMotion, orbitAnim]);

  useEffect(() => {
    if (!autoOrbit || reducedMotion) {
      orbitAnim.stopAnimation();
      return;
    }
    const loop = Animated.loop(
      Animated.timing(orbitAnim, {
        toValue: 1,
        duration: 9000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    loop.start();
    return () => loop.stop();
  }, [autoOrbit, reducedMotion, orbitAnim]);

  const triggerPulse = () => {
    setPulseCount((c) => c + 1);
    if (reducedMotion) {
      return;
    }
    pulseAnim.setValue(0);
    Animated.timing(pulseAnim, {
      toValue: 1,
      duration: 950,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderMove: (_, gesture) => {
        setTilt({
          x: Math.max(-28, Math.min(28, -gesture.dy * 0.25)),
          y: Math.max(-36, Math.min(36, gesture.dx * 0.25)),
        });
      },
    })
  ).current;

  const orbitSpin = orbitAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const pulseScale = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.85, 1.45],
  });

  const pulseOpacity = pulseAnim.interpolate({
    inputRange: [0, 0.25, 1],
    outputRange: [0, 0.85, 0],
  });

  const layers = [
    {
      id: 'L1',
      color: BAUHAUS_PIGMENTS.cobalt,
      label: t.scan.captureButton,
      code: '01 · INPUT',
      offset: exploded ? -36 : 0,
    },
    {
      id: 'L2',
      color: BAUHAUS_PIGMENTS.emerald,
      label: t.scan.ocrMeshToggle,
      code: '02 · OCR',
      offset: exploded ? -18 : 0,
    },
    {
      id: 'L3',
      color: BAUHAUS_PIGMENTS.saffron,
      label: t.settings.backendSection,
      code: '03 · API',
      offset: 0,
    },
    {
      id: 'L4',
      color: BAUHAUS_PIGMENTS.plum,
      label: t.settings.aiModeLabel,
      code: '04 · AI',
      offset: exploded ? 18 : 0,
    },
    {
      id: 'L5',
      color: BAUHAUS_PIGMENTS.vermilion,
      label: t.results.spokenControls,
      code: '05 · TTS',
      offset: exploded ? 36 : 0,
    },
  ];

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: palette.surface,
          borderColor: palette.borderStrong,
          borderWidth: BORDER_WIDTHS.strong,
        },
        getGalleryShadow(palette, SHADOW_OFFSETS.lg),
      ]}
    >
      <View style={styles.headerRow}>
        <Text
          accessibilityRole="header"
          style={[
            styles.title,
            {
              color: palette.text,
              fontFamily: FONT_FAMILIES.display,
              fontSize: scaledFont(20, settings.textScale),
            },
          ]}
        >
          {t.home.heroTitle}
        </Text>
        <View
          style={[
            styles.badge,
            { backgroundColor: palette.surfaceElevated, borderColor: palette.borderStrong },
          ]}
        >
          <Text
            style={[
              styles.badgeText,
              {
                color: palette.text,
                fontFamily: FONT_FAMILIES.mono,
                fontSize: scaledFont(11, settings.textScale),
              },
            ]}
          >
            {`3D · ${Math.round(tilt.y)}°`}
          </Text>
        </View>
      </View>

      {/* Interactive 3D Stage */}
      <View
        {...panResponder.panHandlers}
        accessible
        accessibilityRole="image"
        accessibilityLabel={`${t.home.heroTitle}. ${exploded ? t.home.explodedView : ''}`}
        style={[
          styles.stage,
          {
            backgroundColor: palette.background,
            borderColor: palette.borderStrong,
          },
        ]}
      >
        {/* Pulse Rings */}
        {!reducedMotion && pulseCount > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.pulseRing,
              {
                borderColor: palette.cobalt,
                opacity: pulseOpacity,
                transform: [{ scale: pulseScale }],
              },
            ]}
          />
        ) : null}

        {reducedMotion && pulseCount > 0 ? (
          <View
            pointerEvents="none"
            style={[
              styles.pulseRing,
              { borderColor: palette.emerald, opacity: 0.55 },
            ]}
          />
        ) : null}

        {/* Geometric Braille Aperture Sculpture */}
        <Animated.View
          style={[
            styles.sculptureWrap,
            {
              transform: [
                { perspective: 600 },
                { rotateX: `${tilt.x}deg` },
                { rotateY: `${tilt.y}deg` },
                { rotateZ: autoOrbit && !reducedMotion ? orbitSpin : '0deg' },
              ],
            },
          ]}
        >
          <View
            style={[
              styles.outerRing,
              {
                borderColor: palette.borderStrong,
                backgroundColor: palette.surfaceElevated,
              },
            ]}
          >
            {/* 6-dot Braille aperture geometry */}
            <View style={styles.brailleGrid}>
              <View style={[styles.brailleDot, { backgroundColor: BAUHAUS_PIGMENTS.cobalt, borderColor: palette.borderStrong }]} />
              <View style={[styles.brailleDot, { backgroundColor: BAUHAUS_PIGMENTS.saffron, borderColor: palette.borderStrong }]} />
              <View style={[styles.brailleDot, { backgroundColor: BAUHAUS_PIGMENTS.vermilion, borderColor: palette.borderStrong }]} />
              <View style={[styles.brailleDot, { backgroundColor: BAUHAUS_PIGMENTS.emerald, borderColor: palette.borderStrong }]} />
              <View style={[styles.brailleDot, { backgroundColor: BAUHAUS_PIGMENTS.plum, borderColor: palette.borderStrong }]} />
              <View style={[styles.brailleDot, { backgroundColor: palette.accent, borderColor: palette.borderStrong }]} />
            </View>
          </View>
        </Animated.View>

        {/* 5 Z-axis Exploded Layers */}
        {exploded ? (
          <View style={styles.layersColumn}>
            {layers.map((layer) => (
              <View
                key={layer.id}
                style={[
                  styles.layerBar,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.borderStrong,
                    transform: [{ translateX: layer.offset * 0.25 }],
                  },
                ]}
              >
                <View style={[styles.layerSwatch, { backgroundColor: layer.color }]} />
                <Text
                  style={[
                    styles.layerCode,
                    {
                      color: palette.textSecondary,
                      fontFamily: FONT_FAMILIES.mono,
                      fontSize: scaledFont(11, settings.textScale),
                    },
                  ]}
                >
                  {layer.code}
                </Text>
                <Text
                  numberOfLines={1}
                  style={[
                    styles.layerLabel,
                    {
                      color: palette.text,
                      fontSize: scaledFont(12, settings.textScale),
                    },
                  ]}
                >
                  {layer.label}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>

      {/* Control Buttons (>=48dp) */}
      <View style={styles.controlsRow}>
        <Pressable
          onPress={() => setExploded((prev) => !prev)}
          onFocus={() => setFocusedBtn('explode')}
          onBlur={() => setFocusedBtn(null)}
          accessibilityRole="button"
          accessibilityLabel={t.home.explodedView}
          accessibilityHint={t.home.explodedView}
          accessibilityState={{ selected: exploded }}
          style={({ pressed }) => [
            styles.ctrlBtn,
            {
              backgroundColor: exploded ? palette.accent : palette.surfaceElevated,
              borderColor: palette.borderStrong,
              opacity: pressed ? 0.85 : 1,
            },
            getWebFocusStyle(palette, focusedBtn === 'explode'),
          ]}
        >
          <Ionicons
            name="layers"
            size={18}
            color={exploded ? palette.accentText : palette.text}
          />
          <Text
            style={[
              styles.ctrlText,
              {
                color: exploded ? palette.accentText : palette.text,
                fontSize: scaledFont(12, settings.textScale),
              },
            ]}
          >
            {t.home.explodedView}
          </Text>
        </Pressable>

        <Pressable
          onPress={triggerPulse}
          onFocus={() => setFocusedBtn('pulse')}
          onBlur={() => setFocusedBtn(null)}
          accessibilityRole="button"
          accessibilityLabel={t.home.scanPulse}
          accessibilityHint={t.home.scanPulse}
          style={({ pressed }) => [
            styles.ctrlBtn,
            {
              backgroundColor: palette.surfaceElevated,
              borderColor: palette.borderStrong,
              opacity: pressed ? 0.85 : 1,
            },
            getWebFocusStyle(palette, focusedBtn === 'pulse'),
          ]}
        >
          <Ionicons name="radio" size={18} color={palette.cobalt} />
          <Text
            style={[
              styles.ctrlText,
              {
                color: palette.text,
                fontSize: scaledFont(12, settings.textScale),
              },
            ]}
          >
            {t.home.scanPulse}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => {
            if (!reducedMotion) {
              setAutoOrbit((prev) => !prev);
            }
          }}
          disabled={reducedMotion}
          onFocus={() => setFocusedBtn('orbit')}
          onBlur={() => setFocusedBtn(null)}
          accessibilityRole="button"
          accessibilityLabel={t.home.autoOrbit}
          accessibilityHint={t.home.autoOrbit}
          accessibilityState={{ selected: autoOrbit && !reducedMotion, disabled: reducedMotion }}
          style={({ pressed }) => [
            styles.ctrlBtn,
            {
              backgroundColor: reducedMotion
                ? palette.disabledBg
                : autoOrbit
                  ? palette.accent
                  : palette.surfaceElevated,
              borderColor: palette.borderStrong,
              opacity: pressed && !reducedMotion ? 0.85 : 1,
            },
            getWebFocusStyle(palette, focusedBtn === 'orbit'),
          ]}
        >
          <Ionicons
            name="sync"
            size={18}
            color={
              reducedMotion
                ? palette.disabledText
                : autoOrbit
                  ? palette.accentText
                  : palette.text
            }
          />
          <Text
            style={[
              styles.ctrlText,
              {
                color: reducedMotion
                  ? palette.disabledText
                  : autoOrbit
                    ? palette.accentText
                    : palette.text,
                fontSize: scaledFont(12, settings.textScale),
              },
            ]}
          >
            {t.home.autoOrbit}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: RADII.md,
    padding: SPACING.md,
    gap: SPACING.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  title: {
    fontWeight: '800',
    flex: 1,
  },
  badge: {
    borderWidth: BORDER_WIDTHS.thin,
    borderRadius: RADII.sm,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
  },
  badgeText: {
    fontWeight: '700',
  },
  stage: {
    borderWidth: BORDER_WIDTHS.thin,
    borderRadius: RADII.md,
    minHeight: 190,
    padding: SPACING.md,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    gap: SPACING.md,
  },
  pulseRing: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    borderWidth: 3,
  },
  sculptureWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  outerRing: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: BORDER_WIDTHS.strong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brailleGrid: {
    width: 60,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'center',
  },
  brailleDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
  },
  layersColumn: {
    width: '100%',
    paddingHorizontal: SPACING.sm,
    gap: 6,
  },
  layerBar: {
    width: '92%',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: RADII.sm,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 6,
    gap: SPACING.sm,
  },
  layerSwatch: {
    width: 10,
    height: 18,
    borderRadius: 2,
  },
  layerCode: {
    fontWeight: '700',
  },
  layerLabel: {
    fontWeight: '700',
    flex: 1,
  },
  controlsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  ctrlBtn: {
    flexGrow: 1,
    flexBasis: 'auto',
    minWidth: 136,
    minHeight: DOCK_TOUCH_TARGET,
    borderWidth: BORDER_WIDTHS.thin,
    borderRadius: RADII.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    gap: 6,
  },
  ctrlText: {
    fontWeight: '700',
  },
});
