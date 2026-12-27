import { Platform } from 'react-native';
import {
  AnalyzeApiResponse,
  AppLanguage,
  AskApiRequest,
  AskApiResponse,
  BackendAiMode,
  HealthCheckResult,
  ScanContextPayload,
  ScanResult,
  SelectedImageAsset,
} from '@/src/types/api';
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

  const language: AppLanguage =
    data.language === 'hi' || data.language === 'en' ? data.language : requestedLanguage;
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
 * POST /analyze
 * Multipart fields:
 * - image: uploaded image
 * - language: "en" or "hi"
 */
export async function analyzeImage(
  asset: SelectedImageAsset,
  language: AppLanguage,
  options?: { signal?: AbortSignal; baseUrl?: string }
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

    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    const token = await getBackendAccessToken();
    if (token) {
      headers['X-App-Token'] = token;
    }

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
  options?: { signal?: AbortSignal; baseUrl?: string }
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
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };
    const token = await getBackendAccessToken();
    if (token) {
      headers['X-App-Token'] = token;
    }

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
