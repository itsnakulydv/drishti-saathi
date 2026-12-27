import { Platform } from 'react-native';
import { isSupportedLanguage } from '@/src/i18n/languages';
import {
  AnalyzeApiResponse,
  AppLanguage,
  AskApiRequest,
  AskApiResponse,
  BackendAiMode,
  ByokProviderId,
  HealthCheckResult,
  LanguageOption,
  LanguagesApiResponse,
  ProviderTestResponse,
  ScanContextPayload,
  ScanResult,
  SelectedImageAsset,
} from '@/src/types/api';
import { getByokKey, getByokPreferences } from '@/src/services/byokStorage';
import { getBackendAccessToken } from '@/src/services/localBackendAuth';
import { getAppConfig } from '@/src/utils/config';
import { createId, normalizeImportantDetails } from '@/src/utils/details';

export type ApiErrorCode =
  | 'OFFLINE'
  | 'TIMEOUT'
  | 'AUTH_REQUIRED'
  | 'HTTP'
  | 'INVALID_RESPONSE'
  | 'CANCELLED';

export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly statusCode?: number;

  constructor(code: ApiErrorCode, message: string, statusCode?: number) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

interface FetchSignalBundle {
  signal: AbortSignal;
  cleanup: () => void;
  didTimeout: () => boolean;
}

function createTimeoutSignal(timeoutMs: number, externalSignal?: AbortSignal): FetchSignalBundle {
  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => {
    controller.abort();
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup: () => {
      clearTimeout(timer);
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }
    },
  };
}

function inferImageMeta(asset: SelectedImageAsset): { name: string; type: string } {
  const fallbackName = asset.fileName?.trim() || `scan-${Date.now()}.jpg`;
  const lower = `${fallbackName} ${asset.uri}`.toLowerCase();

  if (asset.mimeType && asset.mimeType.startsWith('image/')) {
    return { name: fallbackName, type: asset.mimeType };
  }
  if (lower.includes('.png')) {
    return { name: fallbackName.endsWith('.png') ? fallbackName : `${fallbackName}.png`, type: 'image/png' };
  }
  if (lower.includes('.webp')) {
    return { name: fallbackName.endsWith('.webp') ? fallbackName : `${fallbackName}.webp`, type: 'image/webp' };
  }
  return { name: fallbackName, type: 'image/jpeg' };
}

function mapFetchError(error: unknown, didTimeout: boolean, externalAborted?: boolean): ApiError {
  if (error instanceof ApiError) {
    return error;
  }
  if (externalAborted) {
    return new ApiError('CANCELLED', 'Request was cancelled.');
  }
  if (didTimeout) {
    return new ApiError('TIMEOUT', 'The server request timed out.');
  }
  const message =
    error instanceof Error ? error.message : 'Unable to reach the backend server.';
  return new ApiError('OFFLINE', message);
}

function parseUncertainty(raw: unknown): string[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter((item) => item.length > 0);
}

async function buildAuthHeaders(
  baseHeaders: Record<string, string>,
  bearerToken?: string,
  options?: { includeByok?: boolean }
): Promise<Record<string, string>> {
  const headers: Record<string, string> = { ...baseHeaders };

  const trimmedBearer = bearerToken?.trim();
  if (trimmedBearer) {
    headers['Authorization'] = `Bearer ${trimmedBearer}`;
  }

  const localToken = await getBackendAccessToken();
  if (localToken) {
    headers['X-App-Token'] = localToken;
  }

  if (options?.includeByok) {
    const byokKey = await getByokKey();
    if (byokKey) {
      const prefs = await getByokPreferences();
      headers['X-AI-Provider'] = prefs.provider;
      headers['X-AI-Provider-Key'] = byokKey;
      if (prefs.model.trim()) {
        headers['X-AI-Model'] = prefs.model.trim();
      }
    }
  }

  return headers;
}

function parseBackendAiMode(raw: unknown): BackendAiMode | undefined {
  if (raw === 'mock' || raw === 'antigravity_cli') {
    return raw;
  }
  return undefined;
}

/**
 * GET /health
 * Never sends X-App-Token; parses ai_mode, model, and status from backend JSON.
 */
export async function checkBackendHealth(baseUrlOverride?: string): Promise<HealthCheckResult> {
  const config = getAppConfig();
  const baseUrl = (baseUrlOverride || config.apiBaseUrl).replace(/\/+$/, '');
  const startedAt = Date.now();
  const bundle = createTimeoutSignal(config.healthTimeoutMs);

  try {
    const response = await fetch(`${baseUrl}/health`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: bundle.signal,
    });
    const latencyMs = Date.now() - startedAt;

    if (!response.ok) {
      return {
        ok: false,
        statusCode: response.status,
        latencyMs,
        error: `HTTP ${response.status}`,
      };
    }

    let aiMode: BackendAiMode | undefined;
    let model: string | null | undefined;
    let status: string | undefined;

    try {
      const payload = (await response.json()) as Record<string, unknown> | null;
      if (payload && typeof payload === 'object') {
        aiMode = parseBackendAiMode(payload.ai_mode);
        if (typeof payload.model === 'string' || payload.model === null) {
          model = payload.model;
        }
        if (typeof payload.status === 'string') {
          status = payload.status;
        }
      }
    } catch {
      // Health endpoint returned 200 without parseable JSON; keep ok: true
    }

    return {
      ok: true,
      statusCode: response.status,
      latencyMs,
      aiMode,
      model,
      status,
    };
  } catch (error) {
    return {
      ok: false,
      latencyMs: Date.now() - startedAt,
      error: bundle.didTimeout()
        ? 'Timed out'
        : error instanceof Error
          ? error.message
          : 'Unreachable',
    };
  } finally {
    bundle.cleanup();
  }
}

/**
 * Validates and converts raw POST /analyze JSON into our app's ScanResult model.
 */
export function normalizeAnalyzeResponse(
  payload: unknown,
  imageUri: string,
  requestedLanguage: AppLanguage
): ScanResult {
  if (!payload || typeof payload !== 'object') {
    throw new ApiError('INVALID_RESPONSE', 'Backend returned an empty or non-JSON response.');
  }

  const data = payload as Partial<AnalyzeApiResponse>;
  if (data.success !== true) {
    throw new ApiError(
      'INVALID_RESPONSE',
      'Backend could not complete image analysis (success was false).'
    );
  }

  const language: AppLanguage = isSupportedLanguage(data.language)
    ? data.language
    : requestedLanguage;
  const description = typeof data.description === 'string' ? data.description.trim() : '';
  const extractedText =
    typeof data.extracted_text === 'string' ? data.extracted_text.trim() : '';
  const rawImportantDetails = Array.isArray(data.important_details)
    ? data.important_details
    : [];
  const actionSummary =
    typeof data.action_summary === 'string' ? data.action_summary.trim() : '';
  const spokenResponse =
    typeof data.spoken_response === 'string' && data.spoken_response.trim()
      ? data.spoken_response.trim()
      : actionSummary || description;
  const uncertainty = parseUncertainty(data.uncertainty);

  return {
    id: createId('scan'),
    imageUri,
    createdAt: new Date().toISOString(),
    language,
    description,
    extractedText,
    importantDetails: normalizeImportantDetails(rawImportantDetails),
    rawImportantDetails,
    actionSummary,
    spokenResponse,
    uncertainty,
    isDemo: false,
    conversation: [],
  };
}

/**
 * GET /languages
 * Fetches the 10 supported languages and live OCR pack availability from the backend.
 */
export async function fetchSupportedLanguages(options?: {
  signal?: AbortSignal;
  baseUrl?: string;
}): Promise<LanguageOption[]> {
  const config = getAppConfig();
  const baseUrl = (options?.baseUrl || config.apiBaseUrl).replace(/\/+$/, '');
  const bundle = createTimeoutSignal(config.healthTimeoutMs, options?.signal);

  try {
    const response = await fetch(`${baseUrl}/languages`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: bundle.signal,
    });

    if (!response.ok) {
      throw new ApiError(
        'HTTP',
        `Backend returned HTTP ${response.status} while fetching languages.`,
        response.status
      );
    }

    let json: unknown;
    try {
      json = await response.json();
    } catch {
      throw new ApiError('INVALID_RESPONSE', 'Backend returned invalid JSON for /languages.');
    }

    const data = json as Partial<LanguagesApiResponse> | null;
    if (!data || !Array.isArray(data.languages)) {
      throw new ApiError('INVALID_RESPONSE', 'Backend /languages response is missing languages.');
    }

    return data.languages.filter(
      (item): item is LanguageOption =>
        Boolean(item) &&
        typeof item === 'object' &&
        isSupportedLanguage((item as LanguageOption).code)
    );
  } catch (error) {
    throw mapFetchError(error, bundle.didTimeout(), options?.signal?.aborted);
  } finally {
    bundle.cleanup();
  }
}

/**
 * POST /analyze
 * Multipart fields:
 * - image: uploaded image
 * - language: supported AppLanguage code
 */
export async function analyzeImage(
  asset: SelectedImageAsset,
  language: AppLanguage,
  options?: { signal?: AbortSignal; baseUrl?: string; bearerToken?: string }
): Promise<ScanResult> {
  const config = getAppConfig();
  const baseUrl = (options?.baseUrl || config.apiBaseUrl).replace(/\/+$/, '');
  const bundle = createTimeoutSignal(config.apiTimeoutMs, options?.signal);

  try {
    const formData = new FormData();
    const meta = inferImageMeta(asset);

    if (Platform.OS === 'web') {
      const blobResponse = await fetch(asset.uri);
      const blob = await blobResponse.blob();
      formData.append('image', blob, meta.name);
    } else {
      formData.append('image', {
        uri: asset.uri,
        name: meta.name,
        type: meta.type,
      } as unknown as Blob);
    }

    formData.append('language', language);

    const headers = await buildAuthHeaders(
      { Accept: 'application/json' },
      options?.bearerToken,
      { includeByok: true }
    );

    const response = await fetch(`${baseUrl}/analyze`, {
      method: 'POST',
      headers,
      body: formData,
      signal: bundle.signal,
    });

    if (response.status === 401) {
      throw new ApiError(
        'AUTH_REQUIRED',
        'Local backend access token is missing or invalid. Open Settings -> Local Backend Access Token to enter it.',
        401
      );
    }

    if (!response.ok) {
      throw new ApiError(
        'HTTP',
        `Backend returned HTTP ${response.status} while analyzing image.`,
        response.status
      );
    }

    let json: unknown;
    try {
      json = await response.json();
    } catch {
      throw new ApiError('INVALID_RESPONSE', 'Backend returned invalid JSON for /analyze.');
    }

    return normalizeAnalyzeResponse(json, asset.uri, language);
  } catch (error) {
    throw mapFetchError(error, bundle.didTimeout(), options?.signal?.aborted);
  } finally {
    bundle.cleanup();
  }
}

/**
 * Builds the structured `context` object sent to POST /ask.
 */
export function buildScanContext(scan: ScanResult): ScanContextPayload {
  return {
    description: scan.description,
    extracted_text: scan.extractedText,
    important_details: scan.rawImportantDetails,
    action_summary: scan.actionSummary,
    uncertainty: scan.uncertainty,
    language: scan.language,
    conversation_history: scan.conversation.slice(-6).map((turn) => ({
      role: turn.role,
      text: turn.text,
    })),
  };
}

/**
 * Validates raw POST /ask JSON response.
 */
export function normalizeAskResponse(payload: unknown): AskApiResponse {
  if (!payload || typeof payload !== 'object') {
    throw new ApiError('INVALID_RESPONSE', 'Backend returned an empty or non-JSON response.');
  }

  const data = payload as Partial<AskApiResponse>;
  if (data.success !== true) {
    throw new ApiError(
      'INVALID_RESPONSE',
      'Backend could not answer the question (success was false).'
    );
  }

  const answer = typeof data.answer === 'string' ? data.answer.trim() : '';
  if (!answer) {
    throw new ApiError('INVALID_RESPONSE', 'Backend returned an empty answer.');
  }

  const spokenResponse =
    typeof data.spoken_response === 'string' && data.spoken_response.trim()
      ? data.spoken_response.trim()
      : answer;

  return {
    success: true,
    answer,
    spoken_response: spokenResponse,
    uncertainty: parseUncertainty(data.uncertainty),
  };
}

/**
 * POST /ask
 * JSON body: { question, language, context }
 */
export async function askFollowUpQuestion(
  question: string,
  language: AppLanguage,
  context: ScanContextPayload,
  options?: { signal?: AbortSignal; baseUrl?: string; bearerToken?: string }
): Promise<AskApiResponse> {
  const config = getAppConfig();
  const baseUrl = (options?.baseUrl || config.apiBaseUrl).replace(/\/+$/, '');
  const bundle = createTimeoutSignal(config.apiTimeoutMs, options?.signal);

  const body: AskApiRequest = {
    question: question.trim(),
    language,
    context,
  };

  try {
    const headers = await buildAuthHeaders(
      {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      options?.bearerToken,
      { includeByok: true }
    );

    const response = await fetch(`${baseUrl}/ask`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: bundle.signal,
    });

    if (response.status === 401) {
      throw new ApiError(
        'AUTH_REQUIRED',
        'Local backend access token is missing or invalid. Open Settings -> Local Backend Access Token to enter it.',
        401
      );
    }

    if (!response.ok) {
      throw new ApiError(
        'HTTP',
        `Backend returned HTTP ${response.status} while answering question.`,
        response.status
      );
    }

    let json: unknown;
    try {
      json = await response.json();
    } catch {
      throw new ApiError('INVALID_RESPONSE', 'Backend returned invalid JSON for /ask.');
    }

    return normalizeAskResponse(json);
  } catch (error) {
    throw mapFetchError(error, bundle.didTimeout(), options?.signal?.aborted);
  } finally {
    bundle.cleanup();
  }
}

/**
 * POST /ai/provider/test
 * Tests a user-supplied BYOK AI provider API key via X-AI-Provider-Key header.
 * Never puts the key in the URL, query string, or JSON body.
 */
export async function testAiProviderConnection(params: {
  provider?: ByokProviderId;
  apiKey: string;
  model?: string;
  baseUrl?: string;
  bearerToken?: string;
  signal?: AbortSignal;
}): Promise<ProviderTestResponse> {
  const config = getAppConfig();
  const baseUrl = (params.baseUrl || config.apiBaseUrl).replace(/\/+$/, '');
  const bundle = createTimeoutSignal(config.apiTimeoutMs, params.signal);
  const provider: ByokProviderId = params.provider ?? 'google_gemini';
  const trimmedKey = params.apiKey.trim();

  if (!trimmedKey) {
    bundle.cleanup();
    throw new ApiError('AUTH_REQUIRED', 'Enter an API key before testing.', 401);
  }

  try {
    const headers = await buildAuthHeaders(
      {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'X-AI-Provider': provider,
        'X-AI-Provider-Key': trimmedKey,
      },
      params.bearerToken
    );

    const response = await fetch(`${baseUrl}/ai/provider/test`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        provider,
        model: params.model?.trim() || null,
      }),
      signal: bundle.signal,
    });

    if (response.status === 401) {
      throw new ApiError(
        'AUTH_REQUIRED',
        'Authentication failed (HTTP 401). Check your Local Backend Access Token or API key.',
        401
      );
    }

    if (!response.ok) {
      throw new ApiError(
        'HTTP',
        `Backend returned HTTP ${response.status} while testing AI provider.`,
        response.status
      );
    }

    let json: unknown;
    try {
      json = await response.json();
    } catch {
      throw new ApiError('INVALID_RESPONSE', 'Backend returned invalid JSON for /ai/provider/test.');
    }

    if (!json || typeof json !== 'object') {
      throw new ApiError('INVALID_RESPONSE', 'Backend returned empty response for /ai/provider/test.');
    }

    return json as ProviderTestResponse;
  } catch (error) {
    throw mapFetchError(error, bundle.didTimeout(), params.signal?.aborted);
  } finally {
    bundle.cleanup();
  }
}
