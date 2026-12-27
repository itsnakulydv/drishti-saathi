import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppProvider, useApp } from '@/src/context/AppContext';
import { ScanProvider } from '@/src/context/ScanContext';

function RootNavigator() {
  const { palette, settings, t } = useApp();

  return (
    <>
      <StatusBar style={settings.themeMode === 'dark' ? 'light' : 'dark'} />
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
          headerShadowVisible: true,
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="scan" options={{ title: t.scan.title }} />
        <Stack.Screen name="results" options={{ title: t.results.title }} />
        <Stack.Screen name="ask" options={{ title: t.ask.title }} />
        <Stack.Screen name="settings" options={{ title: t.settings.title }} />
      </Stack>
    </>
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
