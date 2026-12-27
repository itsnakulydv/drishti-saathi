import * as Speech from 'expo-speech';
import { AccessibilityInfo, Platform } from 'react-native';
import { getLanguageMetadata } from '@/src/i18n/languages';
import { SPEECH_RATES } from '@/src/theme/tokens';
import { AppLanguage, SpeechRateOption } from '@/src/types/api';

export type SpeechStatus = 'idle' | 'speaking' | 'paused';

export interface SpeakOptions {
  language: AppLanguage;
  rate?: SpeechRateOption;
  onStatusChange?: (status: SpeechStatus) => void;
}

let lastSpokenText = '';
let lastSpeakOptions: SpeakOptions | null = null;
let activeUtteranceId = 0;

export function resolveSpeechLocale(language: AppLanguage): string {
  return getLanguageMetadata(language).ttsLocale;
}

/**
 * Checks whether a TTS voice matching the requested language is available.
 * Returns true as a fallback if the platform voice API is unavailable or still initializing
 * (empty voice list), and false only when voices are loaded and none match.
 */
export async function isLanguageVoiceAvailable(language: AppLanguage): Promise<boolean> {
  const prefix = resolveSpeechLocale(language).split('-')[0].toLowerCase();

  try {
    if (Platform.OS === 'web') {
      const synth =
        typeof window !== 'undefined'
          ? (window as unknown as {
              speechSynthesis?: { getVoices?: () => { lang?: string }[] };
            }).speechSynthesis
          : undefined;
      const voices = synth?.getVoices?.();
      if (!voices || voices.length === 0) {
        return true;
      }
      return voices.some((voice) =>
        (voice.lang || '').toLowerCase().startsWith(prefix)
      );
    }

    const getVoices = (
      Speech as unknown as {
        getAvailableVoicesAsync?: () => Promise<{ language?: string }[]>;
      }
    ).getAvailableVoicesAsync;
    if (typeof getVoices !== 'function') {
      return true;
    }

    const voices = await getVoices();
    if (!Array.isArray(voices) || voices.length === 0) {
      return true;
    }
    return voices.some((voice) =>
      (voice.language || '').toLowerCase().startsWith(prefix)
    );
  } catch {
    return true;
  }
}

export function stopSpeaking(onStatusChange?: (status: SpeechStatus) => void): void {
  activeUtteranceId += 1;
  try {
    void Speech.stop();
  } catch {
    // Ignore errors when stopping speech on unsupported platforms
  }
  onStatusChange?.('idle');
}

export function speakText(text: string, options: SpeakOptions): void {
  const cleaned = text.trim();
  if (!cleaned) {
    options.onStatusChange?.('idle');
    return;
  }

  // Ensure no overlapping speech utterances.
  stopSpeaking();
  const utteranceId = activeUtteranceId;
  lastSpokenText = cleaned;
  lastSpeakOptions = options;
  options.onStatusChange?.('speaking');

  Speech.speak(cleaned, {
    language: resolveSpeechLocale(options.language),
    rate: SPEECH_RATES[options.rate ?? 'normal'],
    pitch: 1.0,
    onDone: () => {
      if (activeUtteranceId === utteranceId) {
        options.onStatusChange?.('idle');
      }
    },
    onStopped: () => {
      if (activeUtteranceId === utteranceId) {
        options.onStatusChange?.('idle');
      }
    },
    onError: () => {
      if (activeUtteranceId === utteranceId) {
        options.onStatusChange?.('idle');
      }
    },
  });
}

export function replaySpeaking(overrideOptions?: Partial<SpeakOptions>): boolean {
  if (!lastSpokenText || !lastSpeakOptions) {
    return false;
  }
  speakText(lastSpokenText, {
    ...lastSpeakOptions,
    ...overrideOptions,
  });
  return true;
}

export async function pauseSpeaking(
  onStatusChange?: (status: SpeechStatus) => void
): Promise<boolean> {
  if (Platform.OS === 'android') {
    // expo-speech pause/resume is not reliably supported on Android; stop cleanly instead.
    stopSpeaking(onStatusChange);
    return false;
  }
  try {
    await Speech.pause();
    onStatusChange?.('paused');
    return true;
  } catch {
    stopSpeaking(onStatusChange);
    return false;
  }
}

export async function resumeSpeaking(
  onStatusChange?: (status: SpeechStatus) => void
): Promise<boolean> {
  if (Platform.OS === 'android') {
    return false;
  }
  try {
    await Speech.resume();
    onStatusChange?.('speaking');
    return true;
  } catch {
    onStatusChange?.('idle');
    return false;
  }
}

/**
 * Announces short status messages to TalkBack / VoiceOver without interrupting Speech TTS.
 */
export function announceForScreenReader(message: string): void {
  const trimmed = message.trim();
  if (!trimmed) return;
  try {
    AccessibilityInfo.announceForAccessibility(trimmed);
  } catch {
    // Safely ignore if unsupported
  }
}
