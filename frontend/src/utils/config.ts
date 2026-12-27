const DEFAULT_BASE_URL = 'http://localhost:8000';
const DEFAULT_TIMEOUT_MS = 25000;
const HEALTH_TIMEOUT_MS = 5000;

export interface AppConfig {
  apiBaseUrl: string;
  apiTimeoutMs: number;
  healthTimeoutMs: number;
  enableDemoFallback: boolean;
}

function normalizeBaseUrl(raw?: string): string {
  const value = (raw || '').trim();
  if (!value) {
    return DEFAULT_BASE_URL;
  }
  return value.replace(/\/+$/, '');
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return fallback;
  }
  return Math.round(parsed);
}

/**
 * Reads runtime configuration exclusively from EXPO_PUBLIC_* variables.
 * Never store or expose AI provider API keys in frontend config.
 */
export function getAppConfig(): AppConfig {
  const rawBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL;
  const rawTimeout = process.env.EXPO_PUBLIC_API_TIMEOUT_MS;
  const rawDemoFallback = process.env.EXPO_PUBLIC_ENABLE_DEMO_FALLBACK;

  return {
    apiBaseUrl: normalizeBaseUrl(rawBaseUrl),
    apiTimeoutMs: parsePositiveInt(rawTimeout, DEFAULT_TIMEOUT_MS),
    healthTimeoutMs: HEALTH_TIMEOUT_MS,
    enableDemoFallback: rawDemoFallback !== 'false',
  };
}
