import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useApp } from '@/src/context/AppContext';

interface BlueprintGridOverlayProps {
  visible?: boolean;
}

const NATIVE_VERTICAL_STEPS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const NATIVE_HORIZONTAL_STEPS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];

/**
 * Subtle non-interactive Bauhaus architectural drafting grid overlay.
 * Hidden from screen readers and pointer events.
 */
export function BlueprintGridOverlay({ visible }: BlueprintGridOverlayProps) {
  const { palette, settings } = useApp();
  const isVisible =
    visible ?? Boolean((settings as { blueprintGrid?: boolean }).blueprintGrid);

  if (!isVisible) {
    return null;
  }

  if (Platform.OS === 'web') {
    const webGridStyle = {
      backgroundImage: [
        `linear-gradient(to right, ${palette.gridLine} 1px, transparent 1px)`,
        `linear-gradient(to bottom, ${palette.gridLine} 1px, transparent 1px)`,
        `linear-gradient(to right, ${palette.gridLineStrong} 1px, transparent 1px)`,
        `linear-gradient(to bottom, ${palette.gridLineStrong} 1px, transparent 1px)`,
      ].join(', '),
      backgroundSize: '28px 28px, 28px 28px, 112px 112px, 112px 112px',
    };

    return (
      <View
        pointerEvents="none"
        accessible={false}
        importantForAccessibility="no-hide-descendants"
        aria-hidden
        style={[styles.overlay, webGridStyle as object]}
      />
    );
  }

  return (
    <View
      pointerEvents="none"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={styles.overlay}
    >
      {NATIVE_VERTICAL_STEPS.map((step) => (
        <View
          key={`v-${step}`}
          style={[
            styles.vLine,
            {
              left: `${(step * 100) / (NATIVE_VERTICAL_STEPS.length + 1)}%`,
              backgroundColor: step % 4 === 0 ? palette.gridLineStrong : palette.gridLine,
            },
          ]}
        />
      ))}
      {NATIVE_HORIZONTAL_STEPS.map((step) => (
        <View
          key={`h-${step}`}
          style={[
            styles.hLine,
            {
              top: `${(step * 100) / (NATIVE_HORIZONTAL_STEPS.length + 1)}%`,
              backgroundColor: step % 4 === 0 ? palette.gridLineStrong : palette.gridLine,
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 1,
  },
  vLine: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1,
  },
  hLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
  },
});
