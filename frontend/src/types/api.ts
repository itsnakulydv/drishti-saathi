export type AppLanguage = 'en' | 'hi';

export type ThemeMode = 'dark' | 'light';

export type TextScaleOption = 'standard' | 'large' | 'extraLarge';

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
}

export interface SelectedImageAsset {
  uri: string;
  fileName?: string | null;
  mimeType?: string | null;
  width?: number;
  height?: number;
}
