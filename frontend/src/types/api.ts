export type AppLanguage =
  | 'en'
  | 'zh'
  | 'hi'
  | 'es'
  | 'ar'
  | 'fr'
  | 'bn'
  | 'pt'
  | 'id'
  | 'ur';

export type TextDirection = 'ltr' | 'rtl';

export type ThemeMode = 'dark' | 'light';

export type TextScaleOption = 'standard' | 'large' | 'extraLarge' | 'maximum';

export type SpeechRateOption = 'slow' | 'normal' | 'fast';

export type DetailCategory =
  | 'date'
  | 'time'
  | 'room'
  | 'price'
  | 'location'
  | 'instruction'
  | 'phone'
  | 'general';

export interface ImportantDetail {
  id: string;
  label: string;
  value: string;
  category: DetailCategory;
  raw: string;
}

/**
 * Metadata for a supported language returned by GET /languages.
 */
export interface LanguageOption {
  code: AppLanguage;
  name: string;
  native_name: string;
  rank: number;
  locale: string;
  script: string;
  direction: TextDirection;
  tts_locale: string;
  ocr_available: boolean;
}

export interface LanguagesApiResponse {
  languages: LanguageOption[];
}

/**
 * Exact API contract response shape for POST /analyze.
 */
export interface AnalyzeApiResponse {
  success: boolean;
  language: AppLanguage;
  description: string;
  extracted_text: string;
  important_details: unknown[];
  action_summary: string;
  spoken_response: string;
  uncertainty: string[];
}

/**
 * Exact API contract request shape for POST /ask.
 */
export interface AskApiRequest {
  question: string;
  language: AppLanguage;
  context: ScanContextPayload;
}

/**
 * Exact API contract response shape for POST /ask.
 */
export interface AskApiResponse {
  success: boolean;
  answer: string;
  spoken_response: string;
  uncertainty: string[];
}

export interface ConversationTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  spokenResponse?: string;
  uncertainty?: string[];
  timestamp: string;
  isDemo?: boolean;
}

export interface ScanContextPayload {
  description: string;
  extracted_text: string;
  important_details: unknown[];
  action_summary: string;
  uncertainty: string[];
  language: AppLanguage;
  conversation_history?: { role: 'user' | 'assistant'; text: string }[];
}

export interface ScanResult {
  id: string;
  imageUri: string;
  createdAt: string;
  language: AppLanguage;
  description: string;
  extractedText: string;
  importantDetails: ImportantDetail[];
  rawImportantDetails: unknown[];
  actionSummary: string;
  spokenResponse: string;
  uncertainty: string[];
  isDemo: boolean;
  isBackendMock?: boolean;
  conversation: ConversationTurn[];
}

export type BackendStatus = 'checking' | 'online' | 'offline' | 'demo';

export type BackendAiMode = 'mock' | 'antigravity_cli';

export type ByokProviderId = 'google_gemini';

export type ByokConnectionStatus =
  | 'not_configured'
  | 'connected'
  | 'invalid_api_key'
  | 'quota_exceeded'
  | 'rate_limited'
  | 'provider_unavailable'
  | 'unsupported_model'
  | 'connection_failed'
  | 'testing';

export interface ByokPreferences {
  provider: ByokProviderId;
  model: string;
}

export interface ProviderTestResponse {
  success: boolean;
  provider: ByokProviderId;
  status: Exclude<ByokConnectionStatus, 'not_configured' | 'testing'>;
  configured_model: string;
  supported_models: string[];
  diagnostic_code: string;
  message: string;
}

export interface HealthCheckResult {
  ok: boolean;
  statusCode?: number;
  latencyMs?: number;
  aiMode?: BackendAiMode;
  model?: string | null;
  status?: string;
  error?: string;
}

export interface AppSettings {
  language: AppLanguage;
  themeMode: ThemeMode;
  textScale: TextScaleOption;
  autoSpeak: boolean;
  speechRate: SpeechRateOption;
  demoMode: boolean;
  highContrast: boolean;
  reducedMotion: boolean;
  blueprintGrid: boolean;
  onboardingCompleted: boolean;
}

export interface SelectedImageAsset {
  uri: string;
  fileName?: string | null;
  mimeType?: string | null;
  width?: number;
  height?: number;
}
