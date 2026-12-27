import { Platform } from 'react-native';
import { AppLanguage } from '@/src/types/api';

export interface VoiceInputCallbacks {
  onTranscript: (text: string, isFinal: boolean) => void;
  onError: (message: string) => void;
  onEnd: () => void;
}

/**
 * Clean adapter interface for speech-to-text follow-up questions.
 *
 * In standard Expo Go, native speech recognition modules (such as
 * `expo-speech-recognition`) are not bundled. This adapter:
 * 1. Uses the browser Web Speech API when running on Web.
 * 2. Reports `isAvailable() === false` cleanly on native Expo Go so the UI
 *    can present accessible keyboard-dictation guidance and focus the input.
 * 3. Allows plugging in `expo-speech-recognition` later in a custom dev build
 *    without changing screen code.
 */
export interface VoiceInputAdapter {
  isAvailable: () => boolean;
  start: (language: AppLanguage, callbacks: VoiceInputCallbacks) => void;
  stop: () => void;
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

let activeRecognition: WebSpeechRecognitionInstance | null = null;

export const voiceInputAdapter: VoiceInputAdapter = {
  isAvailable(): boolean {
    return getWebSpeechConstructor() !== null;
  },

  start(language: AppLanguage, callbacks: VoiceInputCallbacks): void {
    const Ctor = getWebSpeechConstructor();
    if (!Ctor) {
      callbacks.onError('UNAVAILABLE');
      callbacks.onEnd();
      return;
    }

    try {
      activeRecognition?.stop();
      const recognition = new Ctor();
      recognition.lang = language === 'hi' ? 'hi-IN' : 'en-IN';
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
        callbacks.onTranscript(fullTranscript.trim(), hasFinal);
      };

      recognition.onerror = (event) => {
        callbacks.onError(event.error || 'UNKNOWN');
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
  },

  stop(): void {
    try {
      activeRecognition?.stop();
    } catch {
      // Ignore stop errors
    } finally {
      activeRecognition = null;
    }
  },
};
