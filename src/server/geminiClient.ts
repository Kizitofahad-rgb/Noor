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
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    // speechMetadata and speechConfig require v1beta (SDK 3.0+ defaults to v1).
    sharedTtsClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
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
 * Retries a transient Gemini API operation with exponential backoff.
 */
export async function withGeminiRetry<T>(
  operation: () => Promise<T>,
  maxAttempts = 2
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await operation();
    } catch (err: any) {
      lastError = err;
      const status = err?.status || err?.code;
      const isTransient = status === 429 || status === 503 || status === 500;
      if (!isTransient || attempt >= maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 450 * attempt));
    }
  }
  throw lastError;
}
