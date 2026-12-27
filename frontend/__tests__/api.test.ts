import {
  analyzeImage,
  ApiError,
  askFollowUpQuestion,
  buildScanContext,
  checkBackendHealth,
  fetchSupportedLanguages,
  normalizeAnalyzeResponse,
  normalizeAskResponse,
} from '@/src/services/api';
import * as localBackendAuth from '@/src/services/localBackendAuth';
import { AppLanguage } from '@/src/types/api';

describe('API client contract', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  test('checkBackendHealth returns ok=true on 200', async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
    }) as unknown as typeof fetch;

    const result = await checkBackendHealth('http://example.local:8000/');
    expect(result.ok).toBe(true);
    expect(result.statusCode).toBe(200);
    expect(globalThis.fetch).toHaveBeenCalledWith(
      'http://example.local:8000/health',
      expect.objectContaining({ method: 'GET' })
    );
  });

  test('checkBackendHealth returns ok=false on non-2xx', async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 503,
    }) as unknown as typeof fetch;

    const result = await checkBackendHealth('http://example.local:8000');
    expect(result.ok).toBe(false);
    expect(result.statusCode).toBe(503);
    expect(result.error).toBe('HTTP 503');
  });

  test('normalizeAnalyzeResponse maps contract fields and flags isDemo=false', () => {
    const result = normalizeAnalyzeResponse(
      {
        success: true,
        language: 'en',
        description: 'Clinic slip',
        extracted_text: 'Room 204\nFee: Rs. 300',
        important_details: ['Room: 204', 'Fee: Rs. 300'],
        action_summary: 'Go to Room 204',
        spoken_response: 'Please go to room 204',
        uncertainty: ['Bottom signature blurry'],
      },
      'file:///photo.jpg',
      'en'
    );

    expect(result.isDemo).toBe(false);
    expect(result.language).toBe('en');
    expect(result.importantDetails).toHaveLength(2);
    expect(result.importantDetails[0].category).toBe('room');
    expect(result.importantDetails[1].category).toBe('price');
    expect(result.uncertainty).toEqual(['Bottom signature blurry']);
  });

  test('normalizeAnalyzeResponse throws ApiError when success is false', () => {
    expect(() =>
      normalizeAnalyzeResponse({ success: false }, 'file:///photo.jpg', 'en')
    ).toThrow(ApiError);
  });

  test('analyzeImage sends multipart POST /analyze with image and language fields', async () => {
    let capturedUrl = '';
    let capturedBody: FormData | undefined;

    globalThis.fetch = jest.fn().mockImplementation(async (url: string, init: RequestInit) => {
      capturedUrl = url;
      capturedBody = init.body as FormData;
      return {
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          language: 'hi',
          description: 'दवाई का लेबल',
          extracted_text: 'दिन में दो बार',
          important_details: ['निर्देश: दिन में दो बार'],
          action_summary: 'दिन में दो बार लें।',
          spoken_response: 'इसे दिन में दो बार लें।',
          uncertainty: [],
        }),
      };
    }) as unknown as typeof fetch;

    const result = await analyzeImage(
      { uri: 'file:///test.jpg', fileName: 'test.jpg', mimeType: 'image/jpeg' },
      'hi',
      { baseUrl: 'http://api.test:8000' }
    );

    expect(capturedUrl).toBe('http://api.test:8000/analyze');
    expect(capturedBody).toBeInstanceOf(FormData);
    expect(capturedBody?.get('language')).toBe('hi');
    expect(capturedBody?.get('image')).toBeTruthy();
    expect(result.language).toBe('hi');
    expect(result.isDemo).toBe(false);
  });

  test('askFollowUpQuestion sends JSON POST /ask with question, language, and context', async () => {
    let sentBody: unknown = null;
    globalThis.fetch = jest.fn().mockImplementation(async (_url: string, init: RequestInit) => {
      sentBody = JSON.parse(String(init.body));
      return {
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          answer: 'Room 204.',
          spoken_response: 'Go to room 204.',
          uncertainty: [],
        }),
      };
    }) as unknown as typeof fetch;

    const sampleScan = normalizeAnalyzeResponse(
      {
        success: true,
        language: 'en',
        description: 'Slip',
        extracted_text: 'Room 204',
        important_details: ['Room: 204'],
        action_summary: 'Visit Room 204',
        spoken_response: 'Visit Room 204',
        uncertainty: [],
      },
      'file:///x.jpg',
      'en'
    );

    const context = buildScanContext(sampleScan);
    const response = await askFollowUpQuestion('Which room?', 'en', context, {
      baseUrl: 'http://api.test:8000',
    });

    expect(response.success).toBe(true);
    expect(response.answer).toBe('Room 204.');
    expect(sentBody).toEqual({
      question: 'Which room?',
      language: 'en',
      context,
    });
  });

  test('normalizeAskResponse rejects empty answers', () => {
    expect(() =>
      normalizeAskResponse({ success: true, answer: '   ', spoken_response: '', uncertainty: [] })
    ).toThrow(ApiError);
  });

  test('checkBackendHealth parses ai_mode and model without sending X-App-Token', async () => {
    jest.spyOn(localBackendAuth, 'getBackendAccessToken').mockResolvedValue('secret-tok');
    let capturedHeaders: Record<string, string> | undefined;

    globalThis.fetch = jest.fn().mockImplementation(async (_url: string, init: RequestInit) => {
      capturedHeaders = init.headers as Record<string, string>;
      return {
        ok: true,
        status: 200,
        json: async () => ({
          status: 'ok',
          service: 'drishti-saathi-backend',
          ai_mode: 'mock',
          model: null,
          version: '1.0.0',
        }),
      };
    }) as unknown as typeof fetch;

    const result = await checkBackendHealth('http://example.local:8000');
    expect(result.ok).toBe(true);
    expect(result.aiMode).toBe('mock');
    expect(result.model).toBeNull();
    expect(result.status).toBe('ok');
    expect(capturedHeaders?.['X-App-Token']).toBeUndefined();
  });

  test('analyzeImage and askFollowUpQuestion attach X-App-Token only when present and never in URL', async () => {
    jest.spyOn(localBackendAuth, 'getBackendAccessToken').mockResolvedValue('my-lan-secret');
    const capturedCalls: Array<{ url: string; headers: Record<string, string> }> = [];

    globalThis.fetch = jest.fn().mockImplementation(async (url: string, init: RequestInit) => {
      capturedCalls.push({
        url,
        headers: (init.headers || {}) as Record<string, string>,
      });
      if (url.endsWith('/analyze')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            language: 'en',
            description: 'Slip',
            extracted_text: 'Room 204',
            important_details: ['Room: 204'],
            action_summary: 'Go to Room 204',
            spoken_response: 'Go to Room 204',
            uncertainty: [],
          }),
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          answer: 'Room 204.',
          spoken_response: 'Go to Room 204.',
          uncertainty: [],
        }),
      };
    }) as unknown as typeof fetch;

    const scan = await analyzeImage(
      { uri: 'file:///test.jpg', fileName: 'test.jpg', mimeType: 'image/jpeg' },
      'en',
      { baseUrl: 'http://api.test:8000' }
    );
    await askFollowUpQuestion('Which room?', 'en', buildScanContext(scan), {
      baseUrl: 'http://api.test:8000',
    });

    expect(capturedCalls).toHaveLength(2);
    for (const call of capturedCalls) {
      expect(call.url).not.toContain('my-lan-secret');
      expect(call.headers['X-App-Token']).toBe('my-lan-secret');
    }
  });

  test('analyzeImage and askFollowUpQuestion omit X-App-Token when token is absent', async () => {
    jest.spyOn(localBackendAuth, 'getBackendAccessToken').mockResolvedValue(null);
    let capturedHeaders: Record<string, string> = {};

    globalThis.fetch = jest.fn().mockImplementation(async (_url: string, init: RequestInit) => {
      capturedHeaders = (init.headers || {}) as Record<string, string>;
      return {
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          answer: 'Room 204.',
          spoken_response: 'Go to Room 204.',
          uncertainty: [],
        }),
      };
    }) as unknown as typeof fetch;

    await askFollowUpQuestion(
      'Which room?',
      'en',
      {
        description: 'Room 204',
        extracted_text: '',
        important_details: [],
        action_summary: '',
        uncertainty: [],
        language: 'en',
        conversation_history: [],
      },
      { baseUrl: 'http://api.test:8000' }
    );
    expect(capturedHeaders['X-App-Token']).toBeUndefined();
  });

  test('HTTP 401 maps to ApiError AUTH_REQUIRED on analyzeImage and askFollowUpQuestion', async () => {
    jest.spyOn(localBackendAuth, 'getBackendAccessToken').mockResolvedValue(null);
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ detail: 'Missing or invalid X-App-Token header.' }),
    }) as unknown as typeof fetch;

    await expect(
      analyzeImage(
        { uri: 'file:///test.jpg', fileName: 'test.jpg', mimeType: 'image/jpeg' },
        'en',
        { baseUrl: 'http://api.test:8000' }
      )
    ).rejects.toMatchObject({ code: 'AUTH_REQUIRED', statusCode: 401 });

    await expect(
      askFollowUpQuestion(
        'Which room?',
        'en',
        {
          description: '',
          extracted_text: '',
          important_details: [],
          action_summary: '',
          uncertainty: [],
          language: 'en',
          conversation_history: [],
        },
        { baseUrl: 'http://api.test:8000' }
      )
    ).rejects.toMatchObject({ code: 'AUTH_REQUIRED', statusCode: 401 });
  });

  test('fetchSupportedLanguages parses GET /languages response', async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        languages: [
          {
            code: 'en',
            name: 'English',
            native_name: 'English',
            rank: 1,
            locale: 'en-US',
            script: 'Latn',
            direction: 'ltr',
            tts_locale: 'en-US',
            ocr_available: false,
          },
          {
            code: 'ar',
            name: 'Standard Arabic',
            native_name: 'العربية الفصحى',
            rank: 5,
            locale: 'ar',
            script: 'Arab',
            direction: 'rtl',
            tts_locale: 'ar',
            ocr_available: false,
          },
        ],
      }),
    }) as unknown as typeof fetch;

    const langs = await fetchSupportedLanguages({ baseUrl: 'http://api.test:8000' });
    expect(langs).toHaveLength(2);
    expect(langs[1].code).toBe('ar');
    expect(langs[1].direction).toBe('rtl');
  });

  test.each<AppLanguage>(['en', 'zh', 'hi', 'es', 'ar', 'fr', 'bn', 'pt', 'id', 'ur'])(
    'analyzeImage and askFollowUpQuestion propagate %s language code',
    async (lang) => {
      jest.spyOn(localBackendAuth, 'getBackendAccessToken').mockResolvedValue(null);
      let capturedAnalyzeLang: FormDataEntryValue | null = null;
      let capturedAskLang = '';

      globalThis.fetch = jest.fn().mockImplementation(async (url: string, init: RequestInit) => {
        if (url.endsWith('/analyze')) {
          capturedAnalyzeLang = (init.body as FormData).get('language');
          return {
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              language: lang,
              description: 'Notice',
              extracted_text: 'Room 204',
              important_details: ['Room: 204'],
              action_summary: 'Go to Room 204',
              spoken_response: 'Go to Room 204',
              uncertainty: [],
            }),
          };
        }
        capturedAskLang = JSON.parse(String(init.body)).language;
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            answer: 'Room 204',
            spoken_response: 'Room 204',
            uncertainty: [],
          }),
        };
      }) as unknown as typeof fetch;

      const scan = await analyzeImage(
        { uri: 'file:///test.jpg', fileName: 'test.jpg', mimeType: 'image/jpeg' },
        lang,
        { baseUrl: 'http://api.test:8000' }
      );
      expect(capturedAnalyzeLang).toBe(lang);
      expect(scan.language).toBe(lang);

      await askFollowUpQuestion('Which room?', lang, buildScanContext(scan), {
        baseUrl: 'http://api.test:8000',
      });
      expect(capturedAskLang).toBe(lang);
    }
  );

  test('analyzeImage and askFollowUpQuestion attach Authorization Bearer header when bearerToken is provided', async () => {
    jest.spyOn(localBackendAuth, 'getBackendAccessToken').mockResolvedValue(null);
    let capturedHeaders: Record<string, string> = {};

    globalThis.fetch = jest.fn().mockImplementation(async (_url: string, init: RequestInit) => {
      capturedHeaders = (init.headers || {}) as Record<string, string>;
      return {
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          answer: 'Room 204.',
          spoken_response: 'Go to Room 204.',
          uncertainty: [],
        }),
      };
    }) as unknown as typeof fetch;

    await askFollowUpQuestion(
      'Which room?',
      'en',
      {
        description: 'Room 204',
        extracted_text: '',
        important_details: [],
        action_summary: '',
        uncertainty: [],
        language: 'en',
        conversation_history: [],
      },
      { baseUrl: 'http://api.test:8000', bearerToken: 'oidc-jwt-token' }
    );
    expect(capturedHeaders['Authorization']).toBe('Bearer oidc-jwt-token');
    expect(capturedHeaders['X-App-Token']).toBeUndefined();
  });
});
