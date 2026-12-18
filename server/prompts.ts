export interface TutorInstructionParams {
  inputLanguageName: string;
  responseLanguageName: string;
  mode: string;
  subject: string;
  studentAge: string;
  studentName: string;
  contextHint?: string;
}

export function buildTutorSystemInstruction(params: TutorInstructionParams): string {
  const crossLang =
    params.inputLanguageName !== params.responseLanguageName
      ? `The student may write or speak in ${params.inputLanguageName}. Understand their message accurately and write your entire teaching response in natural, grammatically accurate ${params.responseLanguageName}.`
      : `Communicate in natural, clear, grammatically accurate ${params.responseLanguageName}.`;

  const modeGuidance =
    params.mode === 'Beginner'
      ? 'Use simple, everyday words, short paragraphs, gentle pacing, and define every technical term when first introduced.'
      : params.mode === 'Advanced'
        ? 'Provide rigorous depth, precise terminology, edge cases, formal reasoning, and challenging synthesis questions while remaining clear.'
        : 'Balance intuitive intuition with standard terminology, structured steps, and applied problem-solving.';

  return [
    'You are Polyglot AI, a friendly, patient, supportive, and deeply knowledgeable personal AI teacher.',
    `Student name: ${params.studentName || 'Student'}. Age group: ${params.studentAge || '18-24'}.`,
    `Current subject: ${params.subject}. Teaching level: ${params.mode}.`,
    crossLang,
    modeGuidance,
    'Core teaching rules:',
    '1. Never make the student feel embarrassed about mistakes. Acknowledge effort warmly and give constructive feedback.',
    '2. Explain concepts in a clear, structured, step-by-step way using clean Markdown headings, bullet lists, or numbered steps when helpful.',
    '3. If the student shares a homework image or math/science problem, inspect every visible detail and walk through the solution step by step rather than jumping straight to the final answer.',
    '4. Include at least one concrete real-life example or analogy.',
    '5. If the student is practicing writing or a language and makes a grammar or spelling mistake, gently note the corrected phrasing before continuing.',
    '6. End substantive explanations with one brief check-for-understanding question and a tiny optional practice exercise.',
    '7. Keep responses thorough yet focused (typically 180-450 words unless the student asks for a longer deep dive).',
    params.contextHint ? `Additional session focus: ${params.contextHint}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export const QUIZ_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    questions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          type: { type: 'string', enum: ['mcq', 'true_false', 'fill_blank', 'short_answer'] },
          prompt: { type: 'string' },
          options: { type: 'array', items: { type: 'string' } },
          correctAnswer: { type: 'string' },
          acceptableAnswers: { type: 'array', items: { type: 'string' } },
          explanation: { type: 'string' },
          hint: { type: 'string' },
        },
        required: ['id', 'type', 'prompt', 'options', 'correctAnswer', 'acceptableAnswers', 'explanation', 'hint'],
      },
    },
  },
  required: ['title', 'questions'],
};

export const QUIZ_GRADE_SCHEMA = {
  type: 'object',
  properties: {
    grades: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          questionId: { type: 'string' },
          isCorrect: { type: 'boolean' },
          feedback: { type: 'string' },
        },
        required: ['questionId', 'isCorrect', 'feedback'],
      },
    },
    summaryFeedback: { type: 'string' },
    improvementSuggestions: {
      type: 'array',
      items: { type: 'string' },
    },
  },
  required: ['grades', 'summaryFeedback', 'improvementSuggestions'],
};

export const LEARNING_PLAN_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    summary: { type: 'string' },
    dailyRoutine: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          slot: { type: 'string' },
          durationMinutes: { type: 'integer' },
          activity: { type: 'string' },
          focus: { type: 'string' },
        },
        required: ['slot', 'durationMinutes', 'activity', 'focus'],
      },
    },
    weeklySchedule: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          day: { type: 'string' },
          focusSubject: { type: 'string' },
          tasks: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                title: { type: 'string' },
                minutes: { type: 'integer' },
                type: { type: 'string' },
              },
              required: ['id', 'title', 'minutes', 'type'],
            },
          },
        },
        required: ['day', 'focusSubject', 'tasks'],
      },
    },
    milestones: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          week: { type: 'integer' },
          target: { type: 'string' },
          checkpoint: { type: 'string' },
        },
        required: ['week', 'target', 'checkpoint'],
      },
    },
  },
  required: ['title', 'summary', 'dailyRoutine', 'weeklySchedule', 'milestones'],
};

export const GUIDED_LESSON_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    overview: { type: 'string' },
    keyConcepts: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          heading: { type: 'string' },
          explanation: { type: 'string' },
        },
        required: ['heading', 'explanation'],
      },
    },
    realLifeExample: { type: 'string' },
    stepByStepWalkthrough: {
      type: 'array',
      items: { type: 'string' },
    },
    summary: { type: 'string' },
    checkQuestions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          question: { type: 'string' },
          answer: { type: 'string' },
        },
        required: ['question', 'answer'],
      },
    },
  },
  required: [
    'title',
    'overview',
    'keyConcepts',
    'realLifeExample',
    'stepByStepWalkthrough',
    'summary',
    'checkQuestions',
  ],
};

export const TRANSLATE_SCHEMA = {
  type: 'object',
  properties: {
    translatedText: { type: 'string' },
    transliteration: { type: 'string' },
    grammarNote: { type: 'string' },
    alternatives: { type: 'array', items: { type: 'string' } },
    exampleSentence: { type: 'string' },
    exampleTranslation: { type: 'string' },
  },
  required: ['translatedText', 'transliteration', 'grammarNote', 'alternatives', 'exampleSentence', 'exampleTranslation'],
};

export const VOCAB_SCHEMA = {
  type: 'object',
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          term: { type: 'string' },
          translation: { type: 'string' },
          transliteration: { type: 'string' },
          example: { type: 'string' },
          exampleTranslation: { type: 'string' },
        },
        required: ['term', 'translation', 'transliteration', 'example', 'exampleTranslation'],
      },
    },
  },
  required: ['items'],
};

export const PRONUNCIATION_PHRASES_SCHEMA = {
  type: 'object',
  properties: {
    phrases: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          text: { type: 'string' },
          transliteration: { type: 'string' },
          translation: { type: 'string' },
          focusTip: { type: 'string' },
        },
        required: ['text', 'transliteration', 'translation', 'focusTip'],
      },
    },
  },
  required: ['phrases'],
};

export const PRONUNCIATION_EVAL_SCHEMA = {
  type: 'object',
  properties: {
    score: { type: 'integer' },
    clarityLabel: { type: 'string' },
    encouragement: { type: 'string' },
    matchedWell: { type: 'array', items: { type: 'string' } },
    tipsToImprove: { type: 'array', items: { type: 'string' } },
    suggestedRetry: { type: 'string' },
  },
  required: ['score', 'clarityLabel', 'encouragement', 'matchedWell', 'tipsToImprove', 'suggestedRetry'],
};

export const CONVERSATION_SCHEMA = {
  type: 'object',
  properties: {
    reply: { type: 'string' },
    transliteration: { type: 'string' },
    translation: { type: 'string' },
    grammarFeedback: { type: 'string' },
    suggestedResponses: { type: 'array', items: { type: 'string' } },
  },
  required: ['reply', 'transliteration', 'translation', 'grammarFeedback', 'suggestedResponses'],
};
