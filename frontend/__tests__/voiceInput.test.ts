import { Platform } from 'react-native';

const listeners: Record<string, Array<(event: unknown) => void>> = {};
const mockModule = {
  requestPermissionsAsync: jest.fn(),
  start: jest.fn(),
  stop: jest.fn(),
  abort: jest.fn(),
  addListener: jest.fn((eventName: string, listener: (event: unknown) => void) => {
    listeners[eventName] = listeners[eventName] || [];
    listeners[eventName].push(listener);
    return {
      remove: jest.fn(() => {
        listeners[eventName] = (listeners[eventName] || []).filter((fn) => fn !== listener);
      }),
    };
  }),
};

let moduleLinked = false;

jest.mock('expo-speech-recognition', () => ({
  get ExpoSpeechRecognitionModule() {
    return moduleLinked ? mockModule : undefined;
  },
}));

import { voiceInputAdapter } from '@/src/services/voiceInput';

describe('voiceInputAdapter', () => {
  const originalOS = Platform.OS;

  beforeEach(() => {
    jest.clearAllMocks();
    moduleLinked = false;
    for (const key of Object.keys(listeners)) {
      delete listeners[key];
    }
  });

  afterEach(() => {
    (Platform as { OS: string }).OS = originalOS;
    delete (globalThis as unknown as { window?: unknown }).window;
  });

  test('reports REQUIRES_DEV_CLIENT honestly on native when ExpoSpeechRecognitionModule is unlinked', () => {
    (Platform as { OS: string }).OS = 'android';
    moduleLinked = false;
    expect(voiceInputAdapter.getAvailability()).toEqual({
      available: false,
      reason: 'REQUIRES_DEV_CLIENT',
    });
    expect(voiceInputAdapter.isAvailable()).toBe(false);

    const onError = jest.fn();
    const onEnd = jest.fn();
    voiceInputAdapter.start('en', {
      onTranscript: jest.fn(),
      onError,
      onEnd,
    });
    expect(onError).toHaveBeenCalledWith('REQUIRES_DEV_CLIENT');
    expect(onEnd).toHaveBeenCalled();
  });

  test('native ExpoSpeechRecognitionModule handles permission granted, result, stop, and cancel', async () => {
    (Platform as { OS: string }).OS = 'ios';
    moduleLinked = true;
    mockModule.requestPermissionsAsync.mockResolvedValueOnce({ granted: true });

    expect(voiceInputAdapter.getAvailability()).toEqual({ available: true });

    const onTranscript = jest.fn();
    const onError = jest.fn();
    const onEnd = jest.fn();

    voiceInputAdapter.start('hi', { onTranscript, onError, onEnd });
    await Promise.resolve();
    await Promise.resolve();

    expect(mockModule.requestPermissionsAsync).toHaveBeenCalled();
    expect(mockModule.start).toHaveBeenCalledWith({
      lang: 'hi-IN',
      interimResults: true,
      continuous: false,
    });

    listeners.result?.forEach((fn) =>
      fn({ isFinal: true, results: [{ transcript: 'कमरा 204' }] })
    );
    expect(onTranscript).toHaveBeenCalledWith('कमरा 204', true);

    listeners.error?.forEach((fn) => fn({ error: 'no-speech' }));
    expect(onError).toHaveBeenCalledWith('NO_SPEECH');

    listeners.end?.forEach((fn) => fn({}));
    expect(onEnd).toHaveBeenCalled();

    // Start again to verify stop() and cancel() (abort())
    mockModule.requestPermissionsAsync.mockResolvedValueOnce({ granted: true });
    voiceInputAdapter.start('en', { onTranscript, onError, onEnd });
    await Promise.resolve();
    await Promise.resolve();

    voiceInputAdapter.stop();
    expect(mockModule.stop).toHaveBeenCalled();

    voiceInputAdapter.cancel();
    expect(mockModule.abort).toHaveBeenCalled();
  });

  test('native ExpoSpeechRecognitionModule handles permission denied', async () => {
    (Platform as { OS: string }).OS = 'android';
    moduleLinked = true;
    mockModule.requestPermissionsAsync.mockResolvedValueOnce({ granted: false });

    const onError = jest.fn();
    const onEnd = jest.fn();
    voiceInputAdapter.start('en', {
      onTranscript: jest.fn(),
      onError,
      onEnd,
    });
    await Promise.resolve();
    await Promise.resolve();

    expect(mockModule.start).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledWith('PERMISSION_DENIED');
    expect(onEnd).toHaveBeenCalled();
  });

  test('reports UNSUPPORTED on web when SpeechRecognition is absent', () => {
    (Platform as { OS: string }).OS = 'web';
    (globalThis as unknown as { window?: Record<string, unknown> }).window = {};
    expect(voiceInputAdapter.getAvailability()).toEqual({
      available: false,
      reason: 'UNSUPPORTED',
    });
  });

  test('reports available on web when SpeechRecognition is present', () => {
    (Platform as { OS: string }).OS = 'web';
    (globalThis as unknown as { window?: Record<string, unknown> }).window = {
      SpeechRecognition: jest.fn(),
    };
    expect(voiceInputAdapter.getAvailability()).toEqual({ available: true });
    expect(voiceInputAdapter.isAvailable()).toBe(true);
  });
});
