import * as Speech from 'expo-speech';
import { AccessibilityInfo, Platform } from 'react-native';
import { SPEECH_RATES } from '@/src/theme/tokens';
import { AppLanguage, SpeechRateOption } from '@/src/types/api';

export type SpeechStatus = 'idle' | 'speaking' | 'paused';

export interface SpeakOptions {
  language: AppLanguage;
  rate?: SpeechRateOption;
  onStatusChange?: (status: SpeechStatus) => void;
}

function resolveLocale(language: AppLanguage): string {
  return language === 'hi' ? 'hi-IN' : 'en-IN';
}

export function stopSpeaking(onStatusChange?: (status: SpeechStatus) => void): void {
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

  stopSpeaking();
  options.onStatusChange?.('speaking');

  Speech.speak(cleaned, {
    language: resolveLocale(options.language),
    rate: SPEECH_RATES[options.rate ?? 'normal'],
    pitch: 1.0,
    onDone: () => options.onStatusChange?.('idle'),
    onStopped: () => options.onStatusChange?.('idle'),
    onError: () => options.onStatusChange?.('idle'),
  });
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
