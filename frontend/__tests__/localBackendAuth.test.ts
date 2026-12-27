import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  clearBackendAccessToken,
  getBackendAccessToken,
  saveBackendAccessToken,
} from '@/src/services/localBackendAuth';

const mockGetItemAsync = jest.fn();
const mockSetItemAsync = jest.fn();
const mockDeleteItemAsync = jest.fn();

jest.mock('expo-secure-store', () => ({
  getItemAsync: (...args: unknown[]) => mockGetItemAsync(...args),
  setItemAsync: (...args: unknown[]) => mockSetItemAsync(...args),
  deleteItemAsync: (...args: unknown[]) => mockDeleteItemAsync(...args),
}));

describe('localBackendAuth', () => {
  const originalOS = Platform.OS;

  beforeEach(() => {
    jest.clearAllMocks();
    (Platform as { OS: string }).OS = originalOS;
  });

  afterAll(() => {
    (Platform as { OS: string }).OS = originalOS;
  });

  test('uses expo-secure-store on native platforms and never logs token', async () => {
    (Platform as { OS: string }).OS = 'ios';
    const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    mockGetItemAsync.mockResolvedValueOnce('secret-native-token');

    await saveBackendAccessToken('  secret-native-token  ');
    expect(mockSetItemAsync).toHaveBeenCalledWith(
      'drishti_saathi_local_backend_token',
      'secret-native-token'
    );

    const fetched = await getBackendAccessToken();
    expect(fetched).toBe('secret-native-token');
    expect(mockGetItemAsync).toHaveBeenCalledWith('drishti_saathi_local_backend_token');

    await clearBackendAccessToken();
    expect(mockDeleteItemAsync).toHaveBeenCalledWith('drishti_saathi_local_backend_token');

    expect(logSpy).not.toHaveBeenCalled();
    expect(warnSpy).not.toHaveBeenCalled();
    expect(errorSpy).not.toHaveBeenCalled();
    logSpy.mockRestore();
    warnSpy.mockRestore();
    errorSpy.mockRestore();
  });

  test('saving blank token clears existing token on native', async () => {
    (Platform as { OS: string }).OS = 'android';
    await saveBackendAccessToken('   ');
    expect(mockSetItemAsync).not.toHaveBeenCalled();
    expect(mockDeleteItemAsync).toHaveBeenCalledWith('drishti_saathi_local_backend_token');
  });

  test('uses in-memory session storage only on web (never SecureStore or AsyncStorage)', async () => {
    (Platform as { OS: string }).OS = 'web';
    const asyncSetSpy = jest.spyOn(AsyncStorage, 'setItem');
    const asyncGetSpy = jest.spyOn(AsyncStorage, 'getItem');

    await clearBackendAccessToken();
    expect(await getBackendAccessToken()).toBeNull();

    await saveBackendAccessToken('web-session-token');
    expect(await getBackendAccessToken()).toBe('web-session-token');
    expect(mockSetItemAsync).not.toHaveBeenCalled();
    expect(mockGetItemAsync).not.toHaveBeenCalled();
    expect(asyncSetSpy).not.toHaveBeenCalled();
    expect(asyncGetSpy).not.toHaveBeenCalled();

    await clearBackendAccessToken();
    expect(await getBackendAccessToken()).toBeNull();
  });
});
