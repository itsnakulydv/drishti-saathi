import React from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AccessibleButton } from '@/src/components/AccessibleButton';
import { useApp } from '@/src/context/AppContext';
import { SpeechStatus } from '@/src/services/speech';
import {
  BORDER_WIDTHS,
  FONT_FAMILIES,
  getGalleryShadow,
  MIN_TOUCH_TARGET,
  RADII,
  scaledFont,
  SHADOW_OFFSETS,
  SPACING,
} from '@/src/theme/tokens';

interface SpeechControlBarProps {
  status: SpeechStatus;
  onPlay: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
}

export function SpeechControlBar({
  status,
  onPlay,
  onPause,
  onResume,
  onStop,
}: SpeechControlBarProps) {
  const { palette, settings, t } = useApp();
  const supportsPause = Platform.OS !== 'android';

  const statusText =
    status === 'speaking'
      ? t.results.speaking
      : status === 'paused'
        ? t.results.paused
        : t.results.ready;

  const statusIcon =
    status === 'speaking'
      ? 'volume-high'
      : status === 'paused'
        ? 'pause-circle'
        : 'volume-medium-outline';

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: palette.surface,
          borderColor: status === 'speaking' ? palette.accent : palette.borderStrong,
        },
        getGalleryShadow(palette, SHADOW_OFFSETS.md),
      ]}
    >
      <View style={styles.statusRow} accessible accessibilityRole="text">
        <Ionicons
          name={statusIcon}
          size={20}
          color={status === 'speaking' ? palette.accent : palette.textSecondary}
        />
        <Text
          style={[
            styles.statusLabel,
            {
              color: palette.text,
              fontFamily: FONT_FAMILIES.mono,
              fontSize: scaledFont(13, settings.textScale),
            },
          ]}
        >
          {t.results.spokenControls}: {statusText}
        </Text>
      </View>

      <View style={styles.buttonsRow}>
        <AccessibleButton
          label={status === 'idle' ? t.results.play : t.results.replay}
          icon={status === 'idle' ? 'play' : 'refresh'}
          onPress={onPlay}
          variant="primary"
          minHeight={MIN_TOUCH_TARGET}
          style={styles.buttonFlex}
          fullWidth={false}
        />

        {supportsPause && status === 'speaking' ? (
          <AccessibleButton
            label={t.results.pause}
            icon="pause"
            onPress={onPause}
            variant="secondary"
            minHeight={MIN_TOUCH_TARGET}
            style={styles.buttonFlex}
            fullWidth={false}
          />
        ) : null}

        {supportsPause && status === 'paused' ? (
          <AccessibleButton
            label={t.results.resume}
            icon="play-circle"
            onPress={onResume}
            variant="secondary"
            minHeight={MIN_TOUCH_TARGET}
            style={styles.buttonFlex}
            fullWidth={false}
          />
        ) : null}

        {status !== 'idle' ? (
          <AccessibleButton
            label={t.results.stop}
            icon="stop"
            onPress={onStop}
            variant="danger"
            minHeight={MIN_TOUCH_TARGET}
            style={styles.buttonFlex}
            fullWidth={false}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: BORDER_WIDTHS.strong,
    borderRadius: RADII.md,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs + 2,
  },
  statusLabel: {
    fontWeight: '700',
    flexShrink: 1,
  },
  buttonsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  buttonFlex: {
    flexGrow: 1,
    minWidth: 110,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
});
