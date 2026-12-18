import 'dotenv/config';
import { GoogleGenAI } from '@google/genai';

export const TEXT_MODEL = 'gemini-3.5-flash-lite';
export const TTS_MODEL = 'gemini-3.8-flash-lite-tts';
export const TRANSCRIBE_MODEL = 'gemini-3.5-transcribe';

export const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    timeout: 35_000,
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

export const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    timeout: 35_000,
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
}

export async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let attempt = 0;
  let lastError: unknown;
  while (attempt <= maxRetries) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      const status = extractStatusCode(error);
      const isTransient = status === 429 || status === 503 || status === 502 || status === 504;
      if (!isTransient || attempt === maxRetries) {
        throw error;
      }
      const delayMs = 450 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      attempt += 1;
    }
  }
  throw lastError;
}

export function extractStatusCode(error: unknown): number {
  if (error && typeof error === 'object') {
    const maybe = error as { status?: unknown; code?: unknown; statusCode?: unknown };
    const code = maybe.status ?? maybe.statusCode ?? maybe.code;
    if (typeof code === 'number' && code >= 400 && code < 600) {
      return code;
    }
  }
  return 500;
}

export function formatGeminiError(error: unknown): { status: number; message: string } {
  const status = extractStatusCode(error);
  const raw = error instanceof Error ? error.message : String(error ?? 'Unknown error');

  if (status === 401 || status === 403 || raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID')) {
    return {
      status: 503,
      message: 'The AI service rejected the server API key. Please verify the Gemini API key in Settings > Secrets.',
    };
  }
  if (status === 429 || raw.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'The AI tutor is receiving too many requests right now. Please wait a moment and try again.',
    };
  }
  if (status === 404 || raw.includes('NOT_FOUND')) {
    return {
      status: 502,
      message: 'The configured Gemini model could not be reached. Please try again shortly.',
    };
  }
  if (status >= 400 && status < 500) {
    return {
      status: 400,
      message: 'The request could not be processed by the AI tutor. Please check your input and try again.',
    };
  }
  if (
    status === 504 ||
    (error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')) ||
    raw.toLowerCase().includes('timed out')
  ) {
    return {
      status: 504,
      message: 'The AI tutor took too long to respond. Please try again with a shorter prompt or retry in a moment.',
    };
  }
  return {
    status: 502,
    message: 'Unable to reach the AI tutor right now. Please try again in a few seconds.',
  };
}
