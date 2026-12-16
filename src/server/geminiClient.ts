import { GoogleGenAI } from '@google/genai';

/**
 * Shared module-scope server-side Gemini clients configured with required User-Agent headers.
 * Reads GEMINI_API_KEY exclusively from server environment variables.
 */
let cachedApiKey = '';
let sharedAiClient: GoogleGenAI | null = null;
let sharedTtsClient: GoogleGenAI | null = null;

function ensureClients() {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    cachedApiKey = '';
    sharedAiClient = null;
    sharedTtsClient = null;
    return;
  }

  if (apiKey !== cachedApiKey || !sharedAiClient || !sharedTtsClient) {
    cachedApiKey = apiKey;
    sharedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        timeout: 12000,
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    // audioAi: Gemini 3.8 TTS & speech_metadata require v1beta (SDK 3.0+ defaults to v1).
    sharedTtsClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        timeout: 18000,
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
}

export function getGeminiClient(): GoogleGenAI | null {
  ensureClients();
  return sharedAiClient;
}

export function getGeminiTtsClient(): GoogleGenAI | null {
  ensureClients();
  return sharedTtsClient;
}

/**
 * Races an async Gemini operation against a hard deadline so stalled upstream calls
 * immediately yield to fallback audio/text engines rather than freezing playback.
 */
export async function withTimeout<T>(operation: Promise<T>, timeoutMs: number, label = 'Gemini'): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    return await Promise.race([
      operation,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => {
          const err: any = new Error(`${label} request timed out after ${timeoutMs}ms`);
          err.status = 504;
          reject(err);
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Retries a transient Gemini API operation with bounded timeout and exponential backoff.
 */
export async function withGeminiRetry<T>(
  operation: () => Promise<T>,
  maxAttempts = 2,
  timeoutMs = 12000
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await withTimeout(operation(), timeoutMs, 'Gemini');
    } catch (err: any) {
      lastError = err;
      const status = err?.status || err?.code;
      const isTransient = status === 429 || status === 503 || status === 500;
      if (!isTransient || attempt >= maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 400 * attempt));
    }
  }
  throw lastError;
}
