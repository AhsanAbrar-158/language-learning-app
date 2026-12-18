import type {
  ConversationTurnResponse,
  GeneratedQuiz,
  GuidedLesson,
  LanguageCode,
  LearningPlan,
  PronunciationFeedback,
  QuizQuestionType,
  TeachingMode,
  TranslationResult,
  VoiceName,
} from '../types/app';

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  let payload: unknown = null;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }
  if (!res.ok) {
    const msg =
      payload && typeof payload === 'object' && 'error' in payload && typeof (payload as { error?: unknown }).error === 'string'
        ? (payload as { error: string }).error
        : `Request failed with status ${res.status}.`;
    throw new Error(msg);
  }
  return payload as T;
}

export interface StreamChatParams {
  messages: Array<{ role: 'user' | 'assistant'; text: string }>;
  prompt: string;
  image?: { data: string; mimeType: string } | null;
  inputLanguage: LanguageCode;
  responseLanguage: LanguageCode;
  mode: TeachingMode;
  subject: string;
  studentAge: string;
  studentName: string;
  contextHint?: string;
  signal?: AbortSignal;
  onDelta: (chunk: string) => void;
}

export async function streamTutorChat(params: StreamChatParams): Promise<string> {
  const res = await fetch('/api/ai/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: params.signal,
    body: JSON.stringify({
      messages: params.messages,
      prompt: params.prompt,
      image: params.image ?? undefined,
      inputLanguage: params.inputLanguage,
      responseLanguage: params.responseLanguage,
      mode: params.mode,
      subject: params.subject,
      studentAge: params.studentAge,
      studentName: params.studentName,
      contextHint: params.contextHint,
    }),
  });

  if (!res.ok) {
    let errMsg = `Tutor request failed (${res.status}).`;
    try {
      const data = (await res.json()) as { error?: string };
      if (data?.error) errMsg = data.error;
    } catch {
      // ignore parse failure
    }
    throw new Error(errMsg);
  }

  if (!res.body) {
    throw new Error('Streaming response body was unavailable.');
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let sepIndex = buffer.indexOf('\n\n');
    while (sepIndex !== -1) {
      const rawEvent = buffer.slice(0, sepIndex).trim();
      buffer = buffer.slice(sepIndex + 2);
      sepIndex = buffer.indexOf('\n\n');

      if (!rawEvent.startsWith('data:')) continue;
      const jsonStr = rawEvent.replace(/^data:\s*/, '');
      try {
        const parsed = JSON.parse(jsonStr) as { delta?: string; done?: boolean; error?: string };
        if (parsed.error) {
          throw new Error(parsed.error);
        }
        if (parsed.delta) {
          fullText += parsed.delta;
          params.onDelta(parsed.delta);
        }
      } catch (err) {
        if (err instanceof Error && err.message !== 'Unexpected end of JSON input') {
          throw err;
        }
      }
    }
  }

  if (!fullText.trim()) {
    throw new Error('The AI tutor returned an empty response. Please try again.');
  }
  return fullText;
}

export function generateQuiz(params: {
  topic: string;
  subject: string;
  language: LanguageCode;
  explanationLanguage: LanguageCode;
  difficulty: TeachingMode;
  questionType: QuizQuestionType;
  count: number;
}): Promise<GeneratedQuiz> {
  return postJson<GeneratedQuiz>('/api/ai/quiz', params);
}

export function gradeQuizOpenAnswers(params: {
  topic: string;
  explanationLanguage: LanguageCode;
  objectiveSummary: string;
  items: Array<{ questionId: string; prompt: string; expected: string; studentAnswer: string }>;
}): Promise<{
  grades: Array<{ questionId: string; isCorrect: boolean; feedback: string }>;
  summaryFeedback: string;
  improvementSuggestions: string[];
}> {
  return postJson('/api/ai/quiz/grade', params);
}

export function generateLearningPlan(params: {
  goal: string;
  currentLevel: TeachingMode;
  language: LanguageCode;
  dailyMinutes: number;
  weeks: number;
  subjects: string[];
}): Promise<Omit<LearningPlan, 'id' | 'ownerId' | 'completedTaskIds' | 'totalTasks' | 'createdAt' | 'updatedAt'>> {
  return postJson('/api/ai/plan', params);
}

export function generateGuidedLesson(params: {
  subject: string;
  topic: string;
  language: LanguageCode;
  mode: TeachingMode;
}): Promise<GuidedLesson> {
  return postJson<GuidedLesson>('/api/ai/lesson', params);
}

export function translateText(params: {
  text: string;
  sourceLanguage: LanguageCode;
  targetLanguage: LanguageCode;
}): Promise<TranslationResult> {
  return postJson<TranslationResult>('/api/ai/language', { action: 'translate', ...params });
}

export function generateVocabulary(params: {
  topic: string;
  sourceLanguage: LanguageCode;
  targetLanguage: LanguageCode;
  level: TeachingMode;
}): Promise<{
  items: Array<{
    term: string;
    translation: string;
    transliteration: string;
    example: string;
    exampleTranslation: string;
  }>;
}> {
  return postJson('/api/ai/language', { action: 'vocab', ...params });
}

export function generatePronunciationPhrases(params: {
  topic: string;
  sourceLanguage: LanguageCode;
  targetLanguage: LanguageCode;
  level: TeachingMode;
}): Promise<{
  phrases: Array<{
    text: string;
    transliteration: string;
    translation: string;
    focusTip: string;
  }>;
}> {
  return postJson('/api/ai/language', { action: 'pronunciation_phrases', ...params });
}

export function evaluatePronunciation(params: {
  expectedPhrase: string;
  spokenTranscript: string;
  sourceLanguage: LanguageCode;
  targetLanguage: LanguageCode;
}): Promise<PronunciationFeedback> {
  return postJson<PronunciationFeedback>('/api/ai/language', { action: 'pronunciation_eval', ...params });
}

export function sendConversationTurn(params: {
  scenario: string;
  sourceLanguage: LanguageCode;
  targetLanguage: LanguageCode;
  level: TeachingMode;
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
  userMessage?: string;
}): Promise<ConversationTurnResponse> {
  return postJson<ConversationTurnResponse>('/api/ai/language', { action: 'conversation', ...params });
}

export function synthesizeSpeech(params: {
  text: string;
  language: LanguageCode;
  voice: VoiceName;
}): Promise<{ audioBase64: string; mimeType: string }> {
  return postJson('/api/ai/tts', params);
}

export function transcribeAudio(params: {
  data: string;
  mimeType: string;
  language: LanguageCode;
}): Promise<{ transcript: string }> {
  return postJson('/api/ai/transcribe', params);
}
