import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '@/src/context/AppContext';
import {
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

type InspectorNodeId = 'user' | 'expo' | 'fastapi' | 'speech';

/**
 * Interactive Bauhaus Architecture Inspector:
 * User -> Expo App -> FastAPI -> Spoken Response
 * Includes endpoint inspection (/health, /languages, /analyze, /ask, X-App-Token)
 * and an Honest Status Ledger (Implemented/Mock-Verified vs Pending Live Verification).
 */
export function ArchitectureInspector() {
  const { palette, settings, t, backendAiMode } = useApp();
  const [selectedNode, setSelectedNode] = useState<InspectorNodeId>('fastapi');
  const [focusedId, setFocusedId] = useState<string | null>(null);

  const nodes: {
    id: InspectorNodeId;
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
    endpoint: string;
    detail: string;
  }[] = [
    {
      id: 'user',
      label: t.ask.youLabel,
      icon: 'person',
      endpoint: 'Camera / Voice / Keyboard',
      detail: `${t.scan.captureButton} · ${t.ask.voiceButton}`,
    },
    {
      id: 'expo',
      label: t.appName,
      icon: 'phone-portrait',
      endpoint: 'GET /languages · X-App-Token',
      detail: `${t.languageLabel} (10) · ${t.settings.tokenInputLabel}`,
    },
    {
      id: 'fastapi',
      label: t.settings.backendSection,
      icon: 'server',
      endpoint: 'GET /health · POST /analyze · POST /ask',
      detail:
        backendAiMode === 'mock'
          ? `${t.settings.aiModeLabel}: ${t.settings.aiModeMock}`
          : `${t.settings.aiModeLabel}: ${t.settings.aiModeLive}`,
    },
    {
      id: 'speech',
      label: t.results.spokenControls,
      icon: 'volume-high',
      endpoint: 'TTS (10 locales)',
      detail: `${t.results.play} · ${t.results.pause} · ${t.results.stop}`,
    },
  ];

  const active = nodes.find((n) => n.id === selectedNode) ?? nodes[2];

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: palette.surface,
          borderColor: palette.borderStrong,
          borderWidth: BORDER_WIDTHS.strong,
        },
        getGalleryShadow(palette, SHADOW_OFFSETS.md),
      ]}
    >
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
        {t.home.architectureTitle}
      </Text>

      {/* Interactive flow nodes */}
      <View style={styles.flowRow}>
        {nodes.map((node, idx) => {
          const isSelected = node.id === selectedNode;
          return (
            <React.Fragment key={node.id}>
              <Pressable
                onPress={() => setSelectedNode(node.id)}
                onFocus={() => setFocusedId(node.id)}
                onBlur={() => setFocusedId(null)}
                accessibilityRole="button"
                accessibilityLabel={`${node.label}: ${node.endpoint}`}
                accessibilityHint={node.detail}
                accessibilityState={{ selected: isSelected }}
                style={({ pressed }) => [
                  styles.nodeBtn,
                  {
                    backgroundColor: isSelected ? palette.accent : palette.surfaceElevated,
                    borderColor: palette.borderStrong,
                    opacity: pressed ? 0.85 : 1,
                  },
                  getWebFocusStyle(palette, focusedId === node.id),
                ]}
              >
                <Ionicons
                  name={node.icon}
                  size={18}
                  color={isSelected ? palette.accentText : palette.text}
                />
                <Text
                  numberOfLines={1}
                  style={[
                    styles.nodeLabel,
                    {
                      color: isSelected ? palette.accentText : palette.text,
                      fontSize: scaledFont(12, settings.textScale),
                    },
                  ]}
                >
                  {node.label}
                </Text>
              </Pressable>
              {idx < nodes.length - 1 ? (
                <Ionicons name="arrow-forward" size={16} color={palette.textSecondary} />
              ) : null}
            </React.Fragment>
          );
        })}
      </View>

      {/* Selected node inspector */}
      <View
        style={[
          styles.detailBox,
          {
            backgroundColor: palette.background,
            borderColor: palette.borderStrong,
          },
        ]}
      >
        <Text
          selectable
          style={[
            styles.endpointText,
            {
              color: palette.cobalt,
              fontFamily: FONT_FAMILIES.mono,
              fontSize: scaledFont(12, settings.textScale),
            },
          ]}
        >
          {active.endpoint}
        </Text>
        <Text
          style={[
            styles.detailText,
            {
              color: palette.text,
              fontSize: scaledFont(14, settings.textScale),
            },
          ]}
        >
          {active.detail}
        </Text>
      </View>

      {/* Honest Status Ledger */}
      <View style={styles.ledgerRow}>
        <View
          accessible
          accessibilityRole="text"
          style={[
            styles.ledgerPill,
            { backgroundColor: palette.successBg, borderColor: palette.success },
          ]}
        >
          <Ionicons name="checkmark-circle" size={16} color={palette.successText} />
          <Text
            style={[
              styles.ledgerText,
              {
                color: palette.successText,
                fontFamily: FONT_FAMILIES.mono,
                fontSize: scaledFont(11, settings.textScale),
              },
            ]}
          >
            {`${t.status.onlineMock} · /health /languages /analyze /ask`}
          </Text>
        </View>
        <View
          accessible
          accessibilityRole="text"
          style={[
            styles.ledgerPill,
            { backgroundColor: palette.warningBg, borderColor: palette.warning },
          ]}
        >
          <Ionicons name="time" size={16} color={palette.warningText} />
          <Text
            style={[
              styles.ledgerText,
              {
                color: palette.warningText,
                fontFamily: FONT_FAMILIES.mono,
                fontSize: scaledFont(11, settings.textScale),
              },
            ]}
          >
            {`${t.status.onlineLive} · TalkBack / VoiceOver E2E`}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADII.md,
    padding: SPACING.md,
    gap: SPACING.md,
  },
  title: {
    fontWeight: '800',
  },
  flowRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  nodeBtn: {
    minHeight: DOCK_TOUCH_TARGET,
    borderWidth: BORDER_WIDTHS.thin,
    borderRadius: RADII.sm,
    paddingHorizontal: SPACING.sm + 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  nodeLabel: {
    fontWeight: '700',
  },
  detailBox: {
    borderWidth: BORDER_WIDTHS.thin,
    borderRadius: RADII.sm,
    padding: SPACING.md,
    gap: 4,
  },
  endpointText: {
    fontWeight: '700',
  },
  detailText: {
    lineHeight: 20,
    fontWeight: '600',
  },
  ledgerRow: {
    gap: SPACING.xs + 2,
  },
  ledgerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderRadius: RADII.sm,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 6,
  },
  ledgerText: {
    fontWeight: '700',
    flex: 1,
  },
});
