import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ai,
  audioAi,
  formatGeminiError,
  isGeminiConfigured,
  TEXT_MODEL,
  TRANSCRIBE_MODEL,
  TTS_MODEL,
  withRetry,
} from './server/gemini.ts';
import {
  buildTutorSystemInstruction,
  CONVERSATION_SCHEMA,
  GUIDED_LESSON_SCHEMA,
  LEARNING_PLAN_SCHEMA,
  PRONUNCIATION_EVAL_SCHEMA,
  PRONUNCIATION_PHRASES_SCHEMA,
  QUIZ_GRADE_SCHEMA,
  QUIZ_SCHEMA,
  TRANSLATE_SCHEMA,
  VOCAB_SCHEMA,
} from './server/prompts.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const ALLOWED_VOICES = new Set(['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr']);
const ALLOWED_MODES = new Set(['Beginner', 'Intermediate', 'Advanced']);
const ALLOWED_IMAGE_MIME = new Set(['image/png', 'image/jpeg', 'image/webp']);
const ALLOWED_AUDIO_MIME = new Set(['audio/webm', 'audio/mp3', 'audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp4']);

const LANGUAGE_NAMES: Record<string, { name: string; bcp47: string }> = {
  en: { name: 'English', bcp47: 'en-US' },
  ur: { name: 'Urdu', bcp47: 'ur-PK' },
  ar: { name: 'Arabic', bcp47: 'ar-SA' },
  hi: { name: 'Hindi', bcp47: 'hi-IN' },
  es: { name: 'Spanish', bcp47: 'es-ES' },
  fr: { name: 'French', bcp47: 'fr-FR' },
  de: { name: 'German', bcp47: 'de-DE' },
  zh: { name: 'Chinese', bcp47: 'zh-CN' },
  ja: { name: 'Japanese', bcp47: 'ja-JP' },
  tr: { name: 'Turkish', bcp47: 'tr-TR' },
  pt: { name: 'Portuguese', bcp47: 'pt-BR' },
  it: { name: 'Italian', bcp47: 'it-IT' },
  bn: { name: 'Bengali', bcp47: 'bn-BD' },
  pa: { name: 'Punjabi', bcp47: 'pa-IN' },
};

function resolveLang(code: unknown): { code: string; name: string; bcp47: string } {
  const key = typeof code === 'string' ? code.trim().toLowerCase() : 'en';
  const found = LANGUAGE_NAMES[key] ?? LANGUAGE_NAMES.en;
  return { code: LANGUAGE_NAMES[key] ? key : 'en', name: found.name, bcp47: found.bcp47 };
}

function cleanStr(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function parseJsonSafe<T>(raw: string | undefined, fallbackError: string): T {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) {
    throw new Error(fallbackError);
  }
  const stripped = trimmed.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  return JSON.parse(stripped) as T;
}

// Simple per-IP in-memory rate limiter for AI routes
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function aiRateLimit(req: Request, res: Response, next: NextFunction): void {
  const key = req.ip || 'local';
  const now = Date.now();
  const existing = rateBuckets.get(key);
  if (!existing || existing.resetAt < now) {
    rateBuckets.set(key, { count: 1, resetAt: now + 60_000 });
    next();
    return;
  }
  if (existing.count >= 60) {
    res.status(429).json({ error: 'Rate limit exceeded. Please wait a minute before making more AI requests.' });
    return;
  }
  existing.count += 1;
  next();
}

function requireGeminiKey(_req: Request, res: Response, next: NextFunction): void {
  if (!isGeminiConfigured()) {
    res.status(503).json({
      error: 'Gemini API key is not configured on the server. Please add GEMINI_API_KEY in Settings > Secrets.',
    });
    return;
  }
  next();
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, configured: isGeminiConfigured() });
  });

  // 1. AI Chat Tutor (SSE streaming with optional homework image & stateless replay)
  app.post('/api/ai/chat', aiRateLimit, requireGeminiKey, async (req, res) => {
    const prompt = cleanStr(req.body?.prompt, 6000);
    const image = req.body?.image as { data?: unknown; mimeType?: unknown } | undefined;
    const hasImage = Boolean(image && typeof image.data === 'string' && image.data.length > 0);

    if (!prompt && !hasImage) {
      res.status(400).json({ error: 'Please enter a question or attach a homework image.' });
      return;
    }

    let imageBlock: { type: 'image'; mime_type: string; data: string } | null = null;
    if (hasImage && image) {
      const mime = typeof image.mimeType === 'string' ? image.mimeType.trim().toLowerCase() : '';
      const base64 = typeof image.data === 'string' ? image.data.trim() : '';
      if (!ALLOWED_IMAGE_MIME.has(mime)) {
        res.status(400).json({ error: 'Only PNG, JPEG, and WebP images are supported.' });
        return;
      }
      if (base64.length > 8_000_000) {
        res.status(400).json({ error: 'Image is too large. Please upload an image under 6 MB.' });
        return;
      }
      imageBlock = { type: 'image', mime_type: mime, data: base64 };
    }

    const inputLang = resolveLang(req.body?.inputLanguage);
    const responseLang = resolveLang(req.body?.responseLanguage);
    const mode = ALLOWED_MODES.has(req.body?.mode) ? String(req.body.mode) : 'Intermediate';
    const subject = cleanStr(req.body?.subject, 80) || 'General Knowledge';
    const studentAge = cleanStr(req.body?.studentAge, 20) || '18-24';
    const studentName = cleanStr(req.body?.studentName, 80) || 'Student';
    const contextHint = cleanStr(req.body?.contextHint, 500);

    const historyRaw = Array.isArray(req.body?.messages) ? req.body.messages.slice(-12) : [];
    const steps: Array<Record<string, unknown>> = [];

    for (const item of historyRaw) {
      if (!item || typeof item !== 'object') continue;
      const role = (item as { role?: unknown }).role;
      const text = cleanStr((item as { text?: unknown }).text, 6000);
      if (!text) continue;
      if (role === 'user') {
        steps.push({ type: 'user_input', content: [{ type: 'text', text }] });
      } else if (role === 'assistant') {
        steps.push({ type: 'model_output', content: [{ type: 'text', text }] });
      }
    }

    const currentContent: Array<Record<string, unknown>> = [];
    if (imageBlock) {
      currentContent.push(imageBlock);
    }
    currentContent.push({
      type: 'text',
      text: prompt || 'Please examine this homework image carefully and explain how to solve it step by step.',
    });

    const input =
      steps.length > 0
        ? [...steps, { type: 'user_input', content: currentContent }]
        : currentContent;

    const systemInstruction = buildTutorSystemInstruction({
      inputLanguageName: inputLang.name,
      responseLanguageName: responseLang.name,
      mode,
      subject,
      studentAge,
      studentName,
      contextHint,
    });

    const wantsStream = req.query.stream !== '0';

    try {
      if (!wantsStream) {
        const interaction = await withRetry(() =>
          ai.interactions.create({
            model: TEXT_MODEL,
            input: input as never,
            system_instruction: systemInstruction,
            generation_config: { thinking_level: 'low' },
            store: false,
          }),
        );
        res.json({ text: interaction.output_text ?? '' });
        return;
      }

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      const stream = await withRetry(() =>
        ai.interactions.create({
          model: TEXT_MODEL,
          input: input as never,
          system_instruction: systemInstruction,
          generation_config: { thinking_level: 'low' },
          stream: true,
          store: false,
        }),
      );

      for await (const event of stream) {
        if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
          res.write(`data: ${JSON.stringify({ delta: event.delta.text })}\n\n`);
        }
      }
      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (error) {
      const formatted = formatGeminiError(error);
      console.error('Chat API error:', error);
      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ error: formatted.message })}\n\n`);
        res.end();
      } else {
        res.status(formatted.status).json({ error: formatted.message });
      }
    }
  });

  // 2. Quiz Generator
  app.post('/api/ai/quiz', aiRateLimit, requireGeminiKey, async (req, res) => {
    const topic = cleanStr(req.body?.topic, 160);
    if (!topic) {
      res.status(400).json({ error: 'Please enter a quiz topic.' });
      return;
    }
    const subject = cleanStr(req.body?.subject, 80) || 'General Knowledge';
    const lang = resolveLang(req.body?.language);
    const expLang = resolveLang(req.body?.explanationLanguage || req.body?.language);
    const difficulty = ALLOWED_MODES.has(req.body?.difficulty) ? String(req.body.difficulty) : 'Intermediate';
    const allowedTypes = new Set(['mixed', 'mcq', 'true_false', 'fill_blank', 'short_answer']);
    const questionType = allowedTypes.has(req.body?.questionType) ? String(req.body.questionType) : 'mixed';
    const countRaw = Number(req.body?.count);
    const count = Number.isFinite(countRaw) ? Math.min(10, Math.max(3, Math.round(countRaw))) : 5;

    const prompt = [
      `Create a ${difficulty}-level quiz with exactly ${count} questions on the topic "${topic}" under the subject "${subject}".`,
      `Write the title, prompts, options, hints, and expected answers in natural ${lang.name}.`,
      `Write each explanation in natural ${expLang.name}.`,
      questionType === 'mixed'
        ? 'Mix question types across mcq, true_false, fill_blank, and short_answer.'
        : `Every question must have type "${questionType}".`,
      'Rules per question type:',
      '- mcq: provide exactly 4 distinct options in "options"; "correctAnswer" must match one option verbatim.',
      '- true_false: provide exactly 2 options ["True", "False"] (translated naturally into the quiz language); "correctAnswer" must match one option verbatim.',
      '- fill_blank: include "_____" in the prompt; set "options" to []; put the primary answer in "correctAnswer" and any valid synonyms in "acceptableAnswers".',
      '- short_answer: set "options" to []; put a concise model answer in "correctAnswer" and key acceptable variants in "acceptableAnswers".',
      'Use sequential IDs like "q1", "q2", etc. Explanations must be encouraging, accurate, and easy to understand.',
    ].join('\n');

    try {
      const interaction = await withRetry(() =>
        ai.interactions.create({
          model: TEXT_MODEL,
          input: prompt,
          system_instruction: 'You are an expert multilingual educator creating accurate, fair, clearly explained quizzes.',
          generation_config: { thinking_level: 'low' },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: QUIZ_SCHEMA,
          },
          store: false,
        }),
      );
      const parsed = parseJsonSafe<{ title: string; questions: unknown[] }>(
        interaction.output_text,
        'Empty quiz response',
      );
      res.json({
        title: parsed.title || `${topic} Quiz`,
        topic,
        subject,
        language: lang.code,
        explanationLanguage: expLang.code,
        difficulty,
        questionType,
        questions: Array.isArray(parsed.questions) ? parsed.questions : [],
      });
    } catch (error) {
      const formatted = formatGeminiError(error);
      console.error('Quiz API error:', error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 3. Quiz Grading (for short answers / fill-in-the-blank + constructive summary)
  app.post('/api/ai/quiz/grade', aiRateLimit, requireGeminiKey, async (req, res) => {
    const topic = cleanStr(req.body?.topic, 160) || 'Quiz';
    const expLang = resolveLang(req.body?.explanationLanguage);
    const items = Array.isArray(req.body?.items) ? req.body.items.slice(0, 15) : [];
    const objectiveSummary = cleanStr(req.body?.objectiveSummary, 500);

    const prompt = [
      `Grade the student's quiz responses for "${topic}" with warmth, fairness, and precision.`,
      `Write all feedback and improvement suggestions in natural ${expLang.name}.`,
      objectiveSummary ? `Overall quiz snapshot: ${objectiveSummary}` : '',
      'For each open-ended item below, decide if the student demonstrated understanding of the correct answer (accept minor spelling mistakes and equivalent phrasing) and give a concise, encouraging 1-2 sentence feedback note:',
      JSON.stringify(items),
      'Provide a supportive "summaryFeedback" paragraph and 2-3 concrete "improvementSuggestions".',
    ]
      .filter(Boolean)
      .join('\n\n');

    try {
      const interaction = await withRetry(() =>
        ai.interactions.create({
          model: TEXT_MODEL,
          input: prompt,
          system_instruction: 'You are a supportive AI teacher grading quiz answers fairly.',
          generation_config: { thinking_level: 'low' },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: QUIZ_GRADE_SCHEMA,
          },
          store: false,
        }),
      );
      const parsed = parseJsonSafe(interaction.output_text, 'Empty grading response');
      res.json(parsed);
    } catch (error) {
      const formatted = formatGeminiError(error);
      console.error('Quiz grade API error:', error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 4. Personalized Learning Plan Generator
  app.post('/api/ai/plan', aiRateLimit, requireGeminiKey, async (req, res) => {
    const goal = cleanStr(req.body?.goal, 500);
    if (!goal) {
      res.status(400).json({ error: 'Please describe your learning goal.' });
      return;
    }
    const currentLevel = ALLOWED_MODES.has(req.body?.currentLevel) ? String(req.body.currentLevel) : 'Intermediate';
    const lang = resolveLang(req.body?.language);
    const dailyRaw = Number(req.body?.dailyMinutes);
    const dailyMinutes = Number.isFinite(dailyRaw) ? Math.min(240, Math.max(15, Math.round(dailyRaw))) : 45;
    const weeksRaw = Number(req.body?.weeks);
    const weeks = Number.isFinite(weeksRaw) ? Math.min(8, Math.max(2, Math.round(weeksRaw))) : 4;
    const subjects = Array.isArray(req.body?.subjects)
      ? req.body.subjects.map((s: unknown) => cleanStr(s, 80)).filter(Boolean).slice(0, 10)
      : [];

    if (subjects.length === 0) {
      res.status(400).json({ error: 'Please choose at least one subject of interest.' });
      return;
    }

    const prompt = [
      `Design a realistic, motivating personalized study plan in natural ${lang.name}.`,
      `Goal: ${goal}`,
      `Current level: ${currentLevel}`,
      `Daily study budget: ${dailyMinutes} minutes`,
      `Duration: ${weeks} weeks`,
      `Subjects of interest: ${subjects.join(', ')}`,
      'Requirements:',
      '- dailyRoutine: 3 to 4 blocks whose durationMinutes sum to approximately the daily study budget.',
      '- weeklySchedule: exactly 7 entries (Monday through Sunday, translated naturally into the plan language). Each day has 2 to 3 concrete, actionable tasks with unique IDs like "mon-1", "mon-2", etc., realistic minutes, and type ("Concept", "Practice", "Quiz", "Speaking", or "Review").',
      `- milestones: exactly ${weeks} entries (week 1 to week ${weeks}) with clear target and checkpoint.`,
    ].join('\n');

    try {
      const interaction = await withRetry(() =>
        ai.interactions.create({
          model: TEXT_MODEL,
          input: prompt,
          system_instruction: 'You are an expert academic coach who creates clear, sustainable, personalized learning plans.',
          generation_config: { thinking_level: 'low' },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: LEARNING_PLAN_SCHEMA,
          },
          store: false,
        }),
      );
      const parsed = parseJsonSafe<Record<string, unknown>>(interaction.output_text, 'Empty plan response');
      res.json({
        ...parsed,
        goal,
        currentLevel,
        language: lang.code,
        dailyMinutes,
        weeks,
        subjects,
      });
    } catch (error) {
      const formatted = formatGeminiError(error);
      console.error('Plan API error:', error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 5. Guided Subject Lesson Generator
  app.post('/api/ai/lesson', aiRateLimit, requireGeminiKey, async (req, res) => {
    const subject = cleanStr(req.body?.subject, 80);
    const topic = cleanStr(req.body?.topic, 160);
    if (!subject || !topic) {
      res.status(400).json({ error: 'Please provide both a subject and a topic.' });
      return;
    }
    const lang = resolveLang(req.body?.language);
    const mode = ALLOWED_MODES.has(req.body?.mode) ? String(req.body.mode) : 'Intermediate';

    const prompt = [
      `Write a structured, engaging ${mode}-level guided lesson on "${topic}" in the subject "${subject}".`,
      `Write the entire lesson in natural, grammatically accurate ${lang.name}.`,
      'Include: a crisp overview (2-3 sentences), 3-4 keyConcepts, one vivid realLifeExample, 3-5 stepByStepWalkthrough steps, a concise summary, and 3 checkQuestions with clear answers.',
    ].join('\n');

    try {
      const interaction = await withRetry(() =>
        ai.interactions.create({
          model: TEXT_MODEL,
          input: prompt,
          system_instruction: 'You are a patient, crystal-clear multilingual teacher creating interactive mini-lessons.',
          generation_config: { thinking_level: 'low' },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: GUIDED_LESSON_SCHEMA,
          },
          store: false,
        }),
      );
      const parsed = parseJsonSafe<Record<string, unknown>>(interaction.output_text, 'Empty lesson response');
      res.json({ ...parsed, subject, language: lang.code, mode });
    } catch (error) {
      const formatted = formatGeminiError(error);
      console.error('Lesson API error:', error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 6. Language Studio (translate, vocab, pronunciation phrases/eval, conversation)
  app.post('/api/ai/language', aiRateLimit, requireGeminiKey, async (req, res) => {
    const action = cleanStr(req.body?.action, 40);
    const sourceLang = resolveLang(req.body?.sourceLanguage);
    const targetLang = resolveLang(req.body?.targetLanguage);
    const level = ALLOWED_MODES.has(req.body?.level) ? String(req.body.level) : 'Intermediate';

    try {
      if (action === 'translate') {
        const text = cleanStr(req.body?.text, 8000);
        if (!text) {
          res.status(400).json({ error: 'Please enter text to translate.' });
          return;
        }
        const interaction = await withRetry(() =>
          ai.interactions.create({
            model: TEXT_MODEL,
            input: `Translate the following text from ${sourceLang.name} into natural, grammatically accurate ${targetLang.name}. Preserve tone, meaning, and formatting (including Markdown if present). Provide a romanized transliteration (or empty string if ${targetLang.name} uses the same Latin script), a brief grammar or usage note written in ${sourceLang.name}, up to 2 natural alternative phrasings (or empty array for long texts), and one short example sentence with translation.\n\nText:\n${text}`,
            system_instruction: 'You are an expert multilingual translator and language teacher.',
            generation_config: { thinking_level: 'low' },
            response_format: { type: 'text', mime_type: 'application/json', schema: TRANSLATE_SCHEMA },
            store: false,
          }),
        );
        res.json(parseJsonSafe(interaction.output_text, 'Empty translation response'));
        return;
      }

      if (action === 'vocab') {
        const topic = cleanStr(req.body?.topic, 120) || 'Everyday Conversation';
        const interaction = await withRetry(() =>
          ai.interactions.create({
            model: TEXT_MODEL,
            input: `Generate 6 practical ${level}-level ${targetLang.name} vocabulary words or expressions about "${topic}", explained for a ${sourceLang.name} speaker. For each item include: term (in ${targetLang.name}), translation (in ${sourceLang.name}), transliteration (romanized pronunciation guide, or empty string if unnecessary), example (natural sentence in ${targetLang.name}), and exampleTranslation (in ${sourceLang.name}).`,
            system_instruction: 'You are a helpful multilingual vocabulary coach.',
            generation_config: { thinking_level: 'low' },
            response_format: { type: 'text', mime_type: 'application/json', schema: VOCAB_SCHEMA },
            store: false,
          }),
        );
        res.json(parseJsonSafe(interaction.output_text, 'Empty vocabulary response'));
        return;
      }

      if (action === 'pronunciation_phrases') {
        const topic = cleanStr(req.body?.topic, 120) || 'Daily Greetings';
        const interaction = await withRetry(() =>
          ai.interactions.create({
            model: TEXT_MODEL,
            input: `Create 4 natural ${level}-level speaking practice sentences in ${targetLang.name} for the topic "${topic}". Provide text in ${targetLang.name}, romanized transliteration, translation in ${sourceLang.name}, and a concise pronunciation focusTip in ${sourceLang.name}.`,
            system_instruction: 'You are a supportive pronunciation coach.',
            generation_config: { thinking_level: 'low' },
            response_format: { type: 'text', mime_type: 'application/json', schema: PRONUNCIATION_PHRASES_SCHEMA },
            store: false,
          }),
        );
        res.json(parseJsonSafe(interaction.output_text, 'Empty phrases response'));
        return;
      }

      if (action === 'pronunciation_eval') {
        const expected = cleanStr(req.body?.expectedPhrase, 500);
        const spoken = cleanStr(req.body?.spokenTranscript, 500);
        if (!expected || !spoken) {
          res.status(400).json({ error: 'Both the target phrase and your spoken text are required.' });
          return;
        }
        const interaction = await withRetry(() =>
          ai.interactions.create({
            model: TEXT_MODEL,
            input: `Compare the student's spoken ${targetLang.name} transcript with the target phrase.\nTarget: "${expected}"\nStudent said: "${spoken}"\nGive an encouraging score from 0 to 100, a short clarityLabel (e.g. "Clear & Accurate", "Good Progress", "Keep Practicing"), warm encouragement in ${sourceLang.name}, matchedWell (list of words/parts done well), tipsToImprove (1-3 specific actionable tips in ${sourceLang.name}), and suggestedRetry (the phrase broken gently with pauses or stress guidance).`,
            system_instruction: 'You are a kind, encouraging pronunciation tutor who never discourages learners.',
            generation_config: { thinking_level: 'low' },
            response_format: { type: 'text', mime_type: 'application/json', schema: PRONUNCIATION_EVAL_SCHEMA },
            store: false,
          }),
        );
        res.json(parseJsonSafe(interaction.output_text, 'Empty evaluation response'));
        return;
      }

      if (action === 'conversation') {
        const scenario = cleanStr(req.body?.scenario, 160) || 'Ordering coffee at a cafe';
        const userMessage = cleanStr(req.body?.userMessage, 1500);
        const turns = Array.isArray(req.body?.history) ? req.body.history.slice(-8) : [];
        const historyText = turns
          .map((t: unknown) => {
            if (!t || typeof t !== 'object') return '';
            const r = (t as { role?: unknown }).role === 'user' ? 'Student' : 'Partner';
            const m = cleanStr((t as { text?: unknown }).text, 500);
            return m ? `${r}: ${m}` : '';
          })
          .filter(Boolean)
          .join('\n');

        const prompt = userMessage
          ? `Scenario: ${scenario}. Level: ${level}.\nConversation so far:\n${historyText}\nStudent: ${userMessage}\nRespond naturally in ${targetLang.name} (1-3 sentences) to keep the roleplay moving. Provide transliteration (if helpful, else empty string), translation into ${sourceLang.name}, gentle grammarFeedback on the student's last line written in ${sourceLang.name} (praise what worked, note any correction kindly), and 3 short suggestedResponses in ${targetLang.name} the student could say next.`
          : `Start a friendly ${level}-level roleplay conversation in ${targetLang.name} for the scenario: "${scenario}". Greet the student in 1-2 natural sentences. Provide transliteration (if helpful, else empty string), translation into ${sourceLang.name}, empty grammarFeedback, and 3 short suggestedResponses in ${targetLang.name}.`;

        const interaction = await withRetry(() =>
          ai.interactions.create({
            model: TEXT_MODEL,
            input: prompt,
            system_instruction: 'You are a warm, natural conversation partner and language teacher.',
            generation_config: { thinking_level: 'low' },
            response_format: { type: 'text', mime_type: 'application/json', schema: CONVERSATION_SCHEMA },
            store: false,
          }),
        );
        res.json(parseJsonSafe(interaction.output_text, 'Empty conversation response'));
        return;
      }

      res.status(400).json({ error: 'Unsupported language action.' });
    } catch (error) {
      const formatted = formatGeminiError(error);
      console.error('Language API error:', error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 7. Gemini Text-to-Speech (v1beta audioAi)
  app.post('/api/ai/tts', aiRateLimit, requireGeminiKey, async (req, res) => {
    const rawText = cleanStr(req.body?.text, 2200);
    if (!rawText) {
      res.status(400).json({ error: 'Please provide text to speak.' });
      return;
    }
    // Strip heavy markdown markers for cleaner speech synthesis
    const plainText = rawText
      .replace(/```[\s\S]*?```/g, ' code snippet ')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/[#>*_~|-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 1800);

    const lang = resolveLang(req.body?.language);
    const voice = ALLOWED_VOICES.has(req.body?.voice) ? String(req.body.voice) : 'Kore';

    try {
      const interaction = await withRetry(() =>
        audioAi.interactions.create({
          model: TTS_MODEL,
          input: [
            {
              type: 'text',
              text: plainText,
              annotations: [
                {
                  type: 'speech_metadata',
                  style: 'Warm, clear, encouraging personal teacher speaking distinctly',
                },
              ],
            },
          ] as never,
          response_format: { type: 'audio' } as never,
          generation_config: {
            speech_config: [
              {
                language: lang.bcp47,
                voice,
              },
            ],
          } as never,
          store: false,
        }),
      );
      const audio = interaction.output_audio;
      if (!audio?.data) {
        res.status(502).json({ error: 'No audio was returned by the speech service.' });
        return;
      }
      res.json({ audioBase64: audio.data, mimeType: audio.mime_type || 'audio/wav' });
    } catch (error) {
      const formatted = formatGeminiError(error);
      console.error('TTS API error:', error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 8. Gemini Audio Transcription (v1beta audioAi)
  app.post('/api/ai/transcribe', aiRateLimit, requireGeminiKey, async (req, res) => {
    const data = typeof req.body?.data === 'string' ? req.body.data.trim() : '';
    const mimeRaw = typeof req.body?.mimeType === 'string' ? req.body.mimeType.split(';')[0].trim().toLowerCase() : 'audio/webm';
    const lang = resolveLang(req.body?.language);

    if (!data) {
      res.status(400).json({ error: 'No audio data received.' });
      return;
    }
    if (data.length > 10_000_000) {
      res.status(400).json({ error: 'Audio recording is too long. Please keep recordings under 60 seconds.' });
      return;
    }
    const mime = ALLOWED_AUDIO_MIME.has(mimeRaw) ? mimeRaw : 'audio/webm';

    try {
      const interaction = await withRetry(() =>
        audioAi.interactions.create({
          model: TRANSCRIBE_MODEL,
          input: [
            {
              type: 'audio',
              data,
              mime_type: mime,
            },
            {
              type: 'text',
              text: `Transcribe the spoken audio accurately in ${lang.name} (preserving its native script and natural punctuation). Return only the transcript.`,
            },
          ] as never,
          store: false,
        }),
      );
      const transcript = (interaction.output_text ?? '').trim();
      res.json({ transcript });
    } catch (error) {
      const formatted = formatGeminiError(error);
      console.error('Transcribe API error:', error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Unhandled server error:', err);
    res.status(500).json({ error: 'An unexpected server error occurred.' });
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Polyglot AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
