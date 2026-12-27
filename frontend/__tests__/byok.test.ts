import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { getTranslations } from '@/src/i18n';
import { SUPPORTED_LANGUAGES } from '@/src/i18n/languages';
import {
  analyzeImage,
  askFollowUpQuestion,
  testAiProviderConnection,
} from '@/src/services/api';
import {
  clearByokKey,
  getByokKey,
  saveByokKey,
  saveByokPreferences,
} from '@/src/services/byokStorage';

const mockGetItemAsync = jest.fn();
const mockSetItemAsync = jest.fn();
const mockDeleteItemAsync = jest.fn();

jest.mock('expo-secure-store', () => ({
  getItemAsync: (...args: unknown[]) => mockGetItemAsync(...args),
  setItemAsync: (...args: unknown[]) => mockSetItemAsync(...args),
  deleteItemAsync: (...args: unknown[]) => mockDeleteItemAsync(...args),
}));

describe('BYOK Storage, API, and 10-language i18n', () => {
  const originalOS = Platform.OS;
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    (Platform as { OS: string }).OS = originalOS;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    (Platform as { OS: string }).OS = originalOS;
  });

  test('byokStorage uses SecureStore on native for save/retrieve/replace/clear and never AsyncStorage', async () => {
    (Platform as { OS: string }).OS = 'ios';
    const asyncSetSpy = jest.spyOn(AsyncStorage, 'setItem');

    await saveByokKey('AIzaSyNativeKey111111');
    expect(mockSetItemAsync).toHaveBeenCalledWith(
      'drishti_saathi_byok_api_key_v1',
      'AIzaSyNativeKey111111'
    );

    mockGetItemAsync.mockResolvedValueOnce('AIzaSyNativeKey111111');
    expect(await getByokKey()).toBe('AIzaSyNativeKey111111');

    // Replace key
    await saveByokKey('AIzaSyNativeKey222222');
    expect(mockSetItemAsync).toHaveBeenLastCalledWith(
      'drishti_saathi_byok_api_key_v1',
      'AIzaSyNativeKey222222'
    );

    await clearByokKey();
    expect(mockDeleteItemAsync).toHaveBeenCalledWith('drishti_saathi_byok_api_key_v1');
    expect(asyncSetSpy).not.toHaveBeenCalled();
  });

  test('byokStorage uses module memory only on web (never SecureStore or AsyncStorage)', async () => {
    (Platform as { OS: string }).OS = 'web';
    const asyncSetSpy = jest.spyOn(AsyncStorage, 'setItem');

    await clearByokKey();
    expect(await getByokKey()).toBeNull();

    await saveByokKey('AIzaSyWebSessionKey9999');
    expect(await getByokKey()).toBe('AIzaSyWebSessionKey9999');
    expect(mockSetItemAsync).not.toHaveBeenCalled();
    expect(asyncSetSpy).not.toHaveBeenCalled();

    await clearByokKey();
    expect(await getByokKey()).toBeNull();
  });

  test('testAiProviderConnection sends X-AI-Provider-Key header and never puts key in URL', async () => {
    let capturedUrl = '';
    let capturedHeaders: Record<string, string> = {};

    globalThis.fetch = jest.fn().mockImplementation(async (url: string, init: RequestInit) => {
      capturedUrl = url;
      capturedHeaders = (init.headers || {}) as Record<string, string>;
      return {
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          provider: 'google_gemini',
          status: 'connected',
          configured_model: 'gemini-3.8-flash',
          supported_models: ['gemini-3.8-flash'],
          diagnostic_code: 'connected',
          message: 'Connected',
        }),
      };
    }) as unknown as typeof fetch;

    const result = await testAiProviderConnection({
      provider: 'google_gemini',
      apiKey: 'AIzaSyTestHeaderKey1234',
      model: 'gemini-3.8-flash',
      baseUrl: 'http://api.test:8000',
    });

    expect(result.status).toBe('connected');
    expect(capturedUrl).toBe('http://api.test:8000/ai/provider/test');
    expect(capturedUrl).not.toContain('AIzaSyTestHeaderKey1234');
    expect(capturedHeaders['X-AI-Provider-Key']).toBe('AIzaSyTestHeaderKey1234');
  });

  test('analyzeImage and askFollowUpQuestion send BYOK headers when saved and omit after clearByokKey', async () => {
    (Platform as { OS: string }).OS = 'web';
    await saveByokKey('AIzaSyActiveByokKey1234');
    await saveByokPreferences({ provider: 'google_gemini', model: 'gemini-3.8-flash' });

    const seenHeaders: Array<Record<string, string>> = [];
    globalThis.fetch = jest.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      if (url.startsWith('file://')) {
        return {
          ok: true,
          blob: async () => new Blob(['img'], { type: 'image/jpeg' }),
        };
      }
      seenHeaders.push((init?.headers || {}) as Record<string, string>);
      if (url.endsWith('/analyze')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            language: 'en',
            description: 'Notice',
            extracted_text: 'Room 204',
            important_details: ['Room: 204'],
            action_summary: 'Go to Room 204',
            spoken_response: 'Go to Room 204',
            uncertainty: [],
          }),
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          answer: 'Room 204',
          spoken_response: 'Room 204',
          uncertainty: [],
        }),
      };
    }) as unknown as typeof fetch;

    await analyzeImage(
      { uri: 'file:///test.jpg', fileName: 'test.jpg', mimeType: 'image/jpeg' },
      'en',
      { baseUrl: 'http://api.test:8000' }
    );
    await askFollowUpQuestion(
      'Room?',
      'en',
      {
        description: 'Notice',
        extracted_text: 'Room 204',
        important_details: ['Room: 204'],
        action_summary: 'Go to Room 204',
        uncertainty: [],
        language: 'en',
        conversation_history: [],
      },
      { baseUrl: 'http://api.test:8000' }
    );

    expect(seenHeaders[0]['X-AI-Provider']).toBe('google_gemini');
    expect(seenHeaders[0]['X-AI-Provider-Key']).toBe('AIzaSyActiveByokKey1234');
    expect(seenHeaders[0]['X-AI-Model']).toBe('gemini-3.8-flash');
    expect(seenHeaders[1]['X-AI-Provider-Key']).toBe('AIzaSyActiveByokKey1234');

    await clearByokKey();
    await askFollowUpQuestion(
      'Room?',
      'en',
      {
        description: 'Notice',
        extracted_text: 'Room 204',
        important_details: ['Room: 204'],
        action_summary: 'Go to Room 204',
        uncertainty: [],
        language: 'en',
        conversation_history: [],
      },
      { baseUrl: 'http://api.test:8000' }
    );
    expect(seenHeaders[2]['X-AI-Provider-Key']).toBeUndefined();
  });

  test('all 10 languages include complete BYOK i18n keys and all 9 status labels', () => {
    const enByok = getTranslations('en').byok;
    const enStatusKeys = Object.keys(enByok.statuses).sort();
    expect(enStatusKeys).toHaveLength(9);

    for (const lang of SUPPORTED_LANGUAGES) {
      const byok = getTranslations(lang.code).byok;
      expect(Object.keys(byok).sort()).toEqual(Object.keys(enByok).sort());
      expect(Object.keys(byok.statuses).sort()).toEqual(enStatusKeys);
      expect(byok.sectionTitle.trim().length).toBeGreaterThan(0);
      expect(byok.billingDisclosure.trim().length).toBeGreaterThan(0);
    }
  });
});
