import { Platform } from 'react-native';
import type * as SecureStoreTypes from 'expo-secure-store';

const TOKEN_STORAGE_KEY = 'drishti_saathi_local_backend_token';

// Web uses in-memory session storage only (never localStorage or AsyncStorage).
let webSessionToken: string | null = null;

function getSecureStore(): typeof SecureStoreTypes | null {
  try {
    // Lazy require avoids importing native/ESM module on web or unmocked Node test environments.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-secure-store') as typeof SecureStoreTypes;
  } catch {
    return null;
  }
}

/**
 * Retrieves the development-only local backend access token.
 * Uses expo-secure-store on iOS/Android and in-memory session storage on web.
 * Never logs or exposes the token.
 */
export async function getBackendAccessToken(): Promise<string | null> {
  if (Platform.OS === 'web') {
    const trimmed = webSessionToken?.trim();
    return trimmed ? trimmed : null;
  }

  try {
    const store = getSecureStore();
    if (!store) return null;
    const raw = await store.getItemAsync(TOKEN_STORAGE_KEY);
    const trimmed = raw?.trim();
    return trimmed ? trimmed : null;
  } catch {
    return null;
  }
}

/**
 * Saves the development-only local backend access token.
 * Clears any stored token if the provided value is blank.
 */
export async function saveBackendAccessToken(token: string): Promise<void> {
  const trimmed = token.trim();
  if (!trimmed) {
    await clearBackendAccessToken();
    return;
  }

  if (Platform.OS === 'web') {
    webSessionToken = trimmed;
    return;
  }

  const store = getSecureStore();
  if (!store) {
    throw new Error('SecureStore is unavailable on this platform.');
  }
  await store.setItemAsync(TOKEN_STORAGE_KEY, trimmed);
}

/**
 * Clears any stored development-only local backend access token.
 */
export async function clearBackendAccessToken(): Promise<void> {
  if (Platform.OS === 'web') {
    webSessionToken = null;
    return;
  }

  try {
    const store = getSecureStore();
    if (!store) return;
    await store.deleteItemAsync(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore deletion errors if key does not exist
  }
}
