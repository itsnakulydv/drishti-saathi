import React, { useEffect, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { router, Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AccessibilityDock } from '@/src/components/AccessibilityDock';
import { BlueprintGridOverlay } from '@/src/components/BlueprintGridOverlay';
import { StatusBadge } from '@/src/components/StatusBadge';
import { AppProvider, useApp } from '@/src/context/AppContext';
import { ScanProvider, useScan } from '@/src/context/ScanContext';
import { speakText } from '@/src/services/speech';
import {
  BORDER_WIDTHS,
  DOCK_TOUCH_TARGET,
  FONT_FAMILIES,
  getWebFocusStyle,
  RADII,
  scaledFont,
  SPACING,
} from '@/src/theme/tokens';

function RootNavigator() {
  const {
    palette,
    settings,
    t,
    isRTL,
    highContrast,
    blueprintGrid,
    hydrated,
    onboardingCompleted,
    backendStatus,
    backendAiMode,
  } = useApp();
  const { activeScan } = useScan();
  const { width } = useWindowDimensions();
  const pathname = usePathname();
  const [focusedRoute, setFocusedRoute] = useState<string | null>(null);

  const isWide = width >= 768;

  useEffect(() => {
    if (hydrated && !onboardingCompleted && pathname === '/') {
      router.replace('/onboarding');
    }
  }, [hydrated, onboardingCompleted, pathname]);

  const navItems: {
    route: string;
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
  }[] = [
    { route: '/', label: t.results.homeButton, icon: 'home' },
    { route: '/scan', label: t.scan.title, icon: 'camera' },
    { route: '/results', label: t.results.title, icon: 'document-text' },
    { route: '/ask', label: t.ask.title, icon: 'chatbubbles' },
    { route: '/settings', label: t.settings.title, icon: 'settings' },
  ];

  const handleDockSpeak = () => {
    const text =
      activeScan?.spokenResponse ||
      activeScan?.actionSummary ||
      activeScan?.description ||
      `${t.appName}. ${t.tagline}`;
    speakText(text, {
      language: activeScan?.language ?? settings.language,
      rate: settings.speechRate,
    });
  };

  return (
    <View
      style={[
        styles.shell,
        {
          backgroundColor: palette.background,
          direction: isRTL ? 'rtl' : 'ltr',
        },
      ]}
    >
      <StatusBar style={highContrast || settings.themeMode === 'dark' ? 'light' : 'dark'} />

      <BlueprintGridOverlay visible={blueprintGrid} />

      {/* Tablet / Desktop Bauhaus Top Navigation Bar */}
      {isWide && pathname !== '/onboarding' ? (
        <View
          style={[
            styles.topNav,
            {
              backgroundColor: palette.surface,
              borderBottomColor: palette.borderStrong,
            },
          ]}
        >
          <View style={styles.navBrand}>
            <Text
              accessibilityRole="header"
              style={[
                styles.navBrandText,
                {
                  color: palette.text,
                  fontFamily: FONT_FAMILIES.display,
                  fontSize: scaledFont(20, settings.textScale),
                },
              ]}
            >
              {t.appName}
            </Text>
            <StatusBadge status={backendStatus} aiMode={backendAiMode} />
          </View>

          <View style={styles.navLinks}>
            {navItems.map((item) => {
              const selected = pathname === item.route;
              return (
                <Pressable
                  key={item.route}
                  onPress={() => router.push(item.route as '/')}
                  onFocus={() => setFocusedRoute(item.route)}
                  onBlur={() => setFocusedRoute(null)}
                  accessibilityRole="button"
                  accessibilityLabel={item.label}
                  accessibilityHint={item.label}
                  accessibilityState={{ selected }}
                  style={({ pressed }) => [
                    styles.navBtn,
                    {
                      backgroundColor: selected ? palette.accent : palette.surfaceElevated,
                      borderColor: palette.borderStrong,
                      opacity: pressed ? 0.85 : 1,
                    },
                    getWebFocusStyle(palette, focusedRoute === item.route),
                  ]}
                >
                  <Ionicons
                    name={item.icon}
                    size={16}
                    color={selected ? palette.accentText : palette.text}
                  />
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.navBtnText,
                      {
                        color: selected ? palette.accentText : palette.text,
                        fontSize: scaledFont(13, settings.textScale),
                      },
                    ]}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      <View style={styles.stackWrap}>
        <Stack
          screenOptions={{
            headerStyle: {
              backgroundColor: palette.surface,
            },
            headerTintColor: palette.text,
            headerTitleStyle: {
              fontWeight: '800',
              fontSize: 19,
            },
            headerBackTitle: t.results.homeButton,
            contentStyle: {
              backgroundColor: palette.background,
            },
            headerShadowVisible: false,
            headerShown: !isWide,
          }}
        >
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="onboarding" options={{ headerShown: false }} />
          <Stack.Screen name="scan" options={{ title: t.scan.title }} />
          <Stack.Screen name="results" options={{ title: t.results.title }} />
          <Stack.Screen name="ask" options={{ title: t.ask.title }} />
          <Stack.Screen name="settings" options={{ title: t.settings.title }} />
        </Stack>
      </View>

      {pathname !== '/onboarding' ? (
        <AccessibilityDock
          onSpeakSummary={handleDockSpeak}
          compact={!isWide}
        />
      ) : null}
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <ScanProvider>
          <RootNavigator />
        </ScanProvider>
      </AppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  shell: {
    flex: 1,
  },
  topNav: {
    borderBottomWidth: BORDER_WIDTHS.strong,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
    flexWrap: 'wrap',
  },
  navBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  navBrandText: {
    fontWeight: '800',
  },
  navLinks: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: SPACING.xs + 2,
  },
  navBtn: {
    minHeight: DOCK_TOUCH_TARGET,
    borderWidth: BORDER_WIDTHS.thin,
    borderRadius: RADII.sm,
    paddingHorizontal: SPACING.sm + 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  navBtnText: {
    fontWeight: '700',
  },
  stackWrap: {
    flex: 1,
  },
});
