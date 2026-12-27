import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import type * as SecureStoreTypes from 'expo-secure-store';
import { ByokPreferences, ByokProviderId } from '@/src/types/api';

const BYOK_KEY_STORAGE_KEY = 'drishti_saathi_byok_api_key_v1';
const BYOK_PREFS_STORAGE_KEY = '@drishti_saathi/byok_prefs_v1';

export const DEFAULT_BYOK_MODEL = 'gemini-3.8-flash';
export const DEFAULT_BYOK_PREFERENCES: ByokPreferences = {
  provider: 'google_gemini',
  model: DEFAULT_BYOK_MODEL,
};

// Web stores the user's BYOK key in module memory ONLY (never localStorage or sessionStorage).
let webSessionByokKey: string | null = null;

function getSecureStore(): typeof SecureStoreTypes | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-secure-store') as typeof SecureStoreTypes;
  } catch {
    return null;
  }
}

/**
 * Retrieves the user's BYOK AI provider API key.
 * Uses expo-secure-store on iOS/Android and module memory only on web.
 * Never logs or exposes the key.
 */
export async function getByokKey(): Promise<string | null> {
  if (Platform.OS === 'web') {
    const trimmed = webSessionByokKey?.trim();
    return trimmed ? trimmed : null;
  }

  try {
    const store = getSecureStore();
    if (!store) return null;
    const raw = await store.getItemAsync(BYOK_KEY_STORAGE_KEY);
    const trimmed = raw?.trim();
    return trimmed ? trimmed : null;
  } catch {
    return null;
  }
}

/**
 * Saves the user's BYOK AI provider API key.
 * Clears any stored key if the provided value is blank.
 */
export async function saveByokKey(apiKey: string): Promise<void> {
  const trimmed = apiKey.trim();
  if (!trimmed) {
    await clearByokKey();
    return;
  }

  if (Platform.OS === 'web') {
    webSessionByokKey = trimmed;
    return;
  }

  const store = getSecureStore();
  if (!store) {
    throw new Error('SecureStore is unavailable on this platform.');
  }
  await store.setItemAsync(BYOK_KEY_STORAGE_KEY, trimmed);
}

/**
 * Clears any stored BYOK AI provider API key.
 */
export async function clearByokKey(): Promise<void> {
  if (Platform.OS === 'web') {
    webSessionByokKey = null;
    return;
  }

  try {
    const store = getSecureStore();
    if (!store) return;
    await store.deleteItemAsync(BYOK_KEY_STORAGE_KEY);
  } catch {
    // Ignore deletion errors if key does not exist
  }
}

function normalizeProvider(raw: unknown): ByokProviderId {
  return raw === 'google_gemini' ? 'google_gemini' : 'google_gemini';
}

/**
 * Reads non-secret BYOK provider/model preferences from AsyncStorage.
 */
export async function getByokPreferences(): Promise<ByokPreferences> {
  try {
    const raw = await AsyncStorage.getItem(BYOK_PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_BYOK_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<ByokPreferences>;
    const model =
      typeof parsed.model === 'string' && parsed.model.trim()
        ? parsed.model.trim()
        : DEFAULT_BYOK_MODEL;
    return {
      provider: normalizeProvider(parsed.provider),
      model,
    };
  } catch {
    return DEFAULT_BYOK_PREFERENCES;
  }
}

/**
 * Persists non-secret BYOK provider/model preferences in AsyncStorage.
 */
export async function saveByokPreferences(prefs: ByokPreferences): Promise<void> {
  const normalized: ByokPreferences = {
    provider: normalizeProvider(prefs.provider),
    model: prefs.model.trim() || DEFAULT_BYOK_MODEL,
  };
  try {
    await AsyncStorage.setItem(BYOK_PREFS_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // Non-fatal persistence failure
  }
}
