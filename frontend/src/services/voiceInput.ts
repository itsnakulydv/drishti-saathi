import { Platform } from 'react-native';
import { getLanguageMetadata } from '@/src/i18n/languages';
import { AppLanguage } from '@/src/types/api';

export type VoiceInputErrorCode =
  | 'UNAVAILABLE'
  | 'REQUIRES_DEV_CLIENT'
  | 'UNSUPPORTED'
  | 'PERMISSION_DENIED'
  | 'NO_MICROPHONE'
  | 'NO_SPEECH'
  | 'TIMEOUT'
  | 'NETWORK_ERROR'
  | 'ABORTED'
  | 'START_FAILED'
  | 'UNKNOWN';

export type VoiceUnavailableReason = 'REQUIRES_DEV_CLIENT' | 'UNSUPPORTED';

export interface VoiceAvailabilityResult {
  available: boolean;
  reason?: VoiceUnavailableReason;
}

export interface VoiceInputCallbacks {
  onTranscript: (text: string, isFinal: boolean) => void;
  onError: (code: VoiceInputErrorCode | string) => void;
  onEnd: () => void;
}

export interface VoiceInputAdapter {
  getAvailability: () => VoiceAvailabilityResult;
  isAvailable: () => boolean;
  start: (language: AppLanguage, callbacks: VoiceInputCallbacks) => void;
  stop: () => void;
  cancel: () => void;
}

interface NativeSubscription {
  remove: () => void;
}

interface NativeSpeechRecognitionModuleLike {
  requestPermissionsAsync: () => Promise<{ granted: boolean }>;
  start: (options: {
    lang?: string;
    interimResults?: boolean;
    continuous?: boolean;
  }) => void;
  stop: () => void;
  abort: () => void;
  addListener: (
    eventName: 'result' | 'error' | 'end',
    listener: (event: unknown) => void
  ) => NativeSubscription;
}

interface WebSpeechRecognitionEvent {
  results: {
    [index: number]: {
      isFinal: boolean;
      [altIndex: number]: { transcript: string };
    };
    length: number;
  };
}

interface WebSpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: WebSpeechRecognitionEvent) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

type WebSpeechCtor = new () => WebSpeechRecognitionInstance;

function getWebSpeechConstructor(): WebSpeechCtor | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return null;
  }
  const win = window as unknown as {
    SpeechRecognition?: WebSpeechCtor;
    webkitSpeechRecognition?: WebSpeechCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function getNativeSpeechRecognitionModule(): NativeSpeechRecognitionModuleLike | null {
  if (Platform.OS === 'web') {
    return null;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const pkg = require('expo-speech-recognition') as {
      ExpoSpeechRecognitionModule?: NativeSpeechRecognitionModuleLike;
    };
    const mod = pkg?.ExpoSpeechRecognitionModule;
    if (
      mod &&
      typeof mod.requestPermissionsAsync === 'function' &&
      typeof mod.start === 'function' &&
      typeof mod.stop === 'function' &&
      typeof mod.abort === 'function' &&
      typeof mod.addListener === 'function'
    ) {
      return mod;
    }
  } catch {
    // Native module is not linked (e.g. stock Expo Go without a custom dev client)
  }
  return null;
}

function mapSpeechErrorCode(rawError?: string): VoiceInputErrorCode {
  switch (rawError) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'PERMISSION_DENIED';
    case 'audio-capture':
      return 'NO_MICROPHONE';
    case 'no-speech':
      return 'NO_SPEECH';
    case 'speech-timeout':
      return 'TIMEOUT';
    case 'network':
      return 'NETWORK_ERROR';
    case 'aborted':
      return 'ABORTED';
    default:
      return 'UNKNOWN';
  }
}

let activeRecognition: WebSpeechRecognitionInstance | null = null;
let activeNativeModule: NativeSpeechRecognitionModuleLike | null = null;
let activeNativeSubscriptions: NativeSubscription[] = [];

function cleanupNativeSubscriptions(): void {
  for (const sub of activeNativeSubscriptions) {
    try {
      sub.remove();
    } catch {
      // Ignore cleanup errors
    }
  }
  activeNativeSubscriptions = [];
  activeNativeModule = null;
}

export const voiceInputAdapter: VoiceInputAdapter = {
  getAvailability(): VoiceAvailabilityResult {
    if (Platform.OS === 'web') {
      return getWebSpeechConstructor() !== null
        ? { available: true }
        : { available: false, reason: 'UNSUPPORTED' };
    }

    return getNativeSpeechRecognitionModule() !== null
      ? { available: true }
      : { available: false, reason: 'REQUIRES_DEV_CLIENT' };
  },

  isAvailable(): boolean {
    return this.getAvailability().available;
  },

  start(language: AppLanguage, callbacks: VoiceInputCallbacks): void {
    const availability = this.getAvailability();
    if (!availability.available) {
      callbacks.onError(availability.reason ?? 'UNAVAILABLE');
      callbacks.onEnd();
      return;
    }

    const locale = getLanguageMetadata(language).ttsLocale;

    if (Platform.OS === 'web') {
      const Ctor = getWebSpeechConstructor();
      if (!Ctor) {
        callbacks.onError('UNSUPPORTED');
        callbacks.onEnd();
        return;
      }

      try {
        activeRecognition?.stop();
        const recognition = new Ctor();
        recognition.lang = locale;
        recognition.interimResults = true;
        recognition.continuous = false;

        recognition.onresult = (event: WebSpeechRecognitionEvent) => {
          let fullTranscript = '';
          let hasFinal = false;
          for (let i = 0; i < event.results.length; i++) {
            const result = event.results[i];
            if (result && result[0]) {
              fullTranscript += result[0].transcript;
              if (result.isFinal) {
                hasFinal = true;
              }
            }
          }
          const cleaned = fullTranscript.trim();
          if (cleaned) {
            callbacks.onTranscript(cleaned, hasFinal);
          }
        };

        recognition.onerror = (event) => {
          callbacks.onError(mapSpeechErrorCode(event.error));
        };

        recognition.onend = () => {
          activeRecognition = null;
          callbacks.onEnd();
        };

        activeRecognition = recognition;
        recognition.start();
      } catch {
        activeRecognition = null;
        callbacks.onError('START_FAILED');
        callbacks.onEnd();
      }
      return;
    }

    // Native (iOS / Android) via ExpoSpeechRecognitionModule
    const nativeMod = getNativeSpeechRecognitionModule();
    if (!nativeMod) {
      callbacks.onError('REQUIRES_DEV_CLIENT');
      callbacks.onEnd();
      return;
    }

    cleanupNativeSubscriptions();
    let finalized = false;
    const finishOnce = () => {
      if (finalized) return;
      finalized = true;
      cleanupNativeSubscriptions();
      callbacks.onEnd();
    };

    void (async () => {
      try {
        const permission = await nativeMod.requestPermissionsAsync();
        if (!permission?.granted) {
          callbacks.onError('PERMISSION_DENIED');
          finishOnce();
          return;
        }

        const resultSub = nativeMod.addListener('result', (rawEvent: unknown) => {
          const event = rawEvent as {
            isFinal?: boolean;
            results?: { transcript?: string }[];
          } | null;
          const transcript = (event?.results?.[0]?.transcript || '').trim();
          if (transcript) {
            callbacks.onTranscript(transcript, Boolean(event?.isFinal));
          }
        });

        const errorSub = nativeMod.addListener('error', (rawEvent: unknown) => {
          const event = rawEvent as { error?: string } | null;
          callbacks.onError(mapSpeechErrorCode(event?.error));
          finishOnce();
        });

        const endSub = nativeMod.addListener('end', () => {
          finishOnce();
        });

        activeNativeModule = nativeMod;
        activeNativeSubscriptions = [resultSub, errorSub, endSub];

        nativeMod.start({
          lang: locale,
          interimResults: true,
          continuous: false,
        });
      } catch {
        callbacks.onError('START_FAILED');
        finishOnce();
      }
    })();
  },

  stop(): void {
    try {
      activeRecognition?.stop();
    } catch {
      // Ignore web stop errors
    } finally {
      activeRecognition = null;
    }

    try {
      activeNativeModule?.stop();
    } catch {
      // Ignore native stop errors
    }
  },

  cancel(): void {
    try {
      if (activeRecognition?.abort) {
        activeRecognition.abort();
      } else {
        activeRecognition?.stop();
      }
    } catch {
      // Ignore web cancel errors
    } finally {
      activeRecognition = null;
    }

    try {
      activeNativeModule?.abort();
    } catch {
      // Ignore native abort errors
    } finally {
      cleanupNativeSubscriptions();
    }
  },
};
