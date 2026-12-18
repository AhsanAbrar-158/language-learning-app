export type PageId =
  | 'landing'
  | 'auth'
  | 'dashboard'
  | 'chat'
  | 'languages'
  | 'subjects'
  | 'quizzes'
  | 'plans'
  | 'analytics'
  | 'saved'
  | 'profile'
  | 'settings';

export type LanguageCode =
  | 'en'
  | 'ur'
  | 'ar'
  | 'hi'
  | 'es'
  | 'fr'
  | 'de'
  | 'zh'
  | 'ja'
  | 'tr'
  | 'pt'
  | 'it'
  | 'bn'
  | 'pa';

export type TeachingMode = 'Beginner' | 'Intermediate' | 'Advanced';

export type ThemeMode = 'light' | 'dark';

export type VoiceName = 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';

export type QuizQuestionType =
  | 'mixed'
  | 'mcq'
  | 'true_false'
  | 'fill_blank'
  | 'short_answer';

export type SingleQuestionType = Exclude<QuizQuestionType, 'mixed'>;

export type AgeGroup = 'Under 13' | '13-17' | '18-24' | '25-34' | '35+';

export interface LanguageOption {
  code: LanguageCode;
  name: string;
  nativeName: string;
  bcp47: string;
  dir: 'ltr' | 'rtl';
  region: string;
  greeting: string;
  samplePrompt: string;
}

export interface SubjectCategory {
  id: string;
  name: string;
  description: string;
  starterTopics: string[];
  isCustom?: boolean;
}

export interface UserProfile {
  ownerId: string;
  displayName: string;
  photoURL: string;
  bio: string;
  ageGroup: AgeGroup;
  nativeLanguage: LanguageCode;
  preferredLanguage: LanguageCode;
  learningLevel: TeachingMode;
  dailyGoalMinutes: number;
  theme: ThemeMode;
  voiceName: VoiceName;
  voiceSpeed: number;
  customSubjects: string[];
  streakDays: number;
  totalMinutes: number;
  completedLessons: number;
  lastActiveDate: string;
  selectedPlanTier?: string;
}

export interface ChatMessage {
  id: string;
  ownerId: string;
  conversationId: string;
  role: 'user' | 'assistant';
  text: string;
  language: LanguageCode;
  hasImage?: boolean;
  imagePreviewUrl?: string;
  createdAt: string;
  isError?: boolean;
}

export interface Conversation {
  id: string;
  ownerId: string;
  title: string;
  subject: string;
  inputLanguage: LanguageCode;
  responseLanguage: LanguageCode;
  mode: TeachingMode;
  messageCount: number;
  lastMessagePreview: string;
  createdAt: string;
  updatedAt: string;
}

export interface SavedLesson {
  id: string;
  ownerId: string;
  title: string;
  subject: string;
  language: LanguageCode;
  mode: TeachingMode;
  content: string;
  sourceType: 'chat' | 'subject' | 'language';
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface QuizQuestion {
  id: string;
  type: SingleQuestionType;
  prompt: string;
  options: string[];
  correctAnswer: string;
  acceptableAnswers: string[];
  explanation: string;
  hint: string;
}

export interface GeneratedQuiz {
  title: string;
  topic: string;
  subject: string;
  language: LanguageCode;
  explanationLanguage: LanguageCode;
  difficulty: TeachingMode;
  questionType: QuizQuestionType;
  questions: QuizQuestion[];
}

export interface GradedQuestionResult {
  questionId: string;
  userAnswer: string;
  isCorrect: boolean;
  correctAnswer: string;
  explanation: string;
  feedback?: string;
}

export interface QuizAttempt {
  id: string;
  ownerId: string;
  title: string;
  topic: string;
  subject: string;
  language: LanguageCode;
  difficulty: TeachingMode;
  questionType: QuizQuestionType;
  score: number;
  totalQuestions: number;
  percentage: number;
  summaryFeedback: string;
  status: 'completed';
  createdAt: string;
}

export interface PlanRoutineSlot {
  slot: string;
  durationMinutes: number;
  activity: string;
  focus: string;
}

export interface PlanTask {
  id: string;
  title: string;
  minutes: number;
  type: string;
}

export interface PlanDaySchedule {
  day: string;
  focusSubject: string;
  tasks: PlanTask[];
}

export interface PlanMilestone {
  week: number;
  target: string;
  checkpoint: string;
}

export interface LearningPlan {
  id: string;
  ownerId: string;
  title: string;
  goal: string;
  currentLevel: TeachingMode;
  language: LanguageCode;
  dailyMinutes: number;
  weeks: number;
  summary: string;
  subjects: string[];
  dailyRoutine: PlanRoutineSlot[];
  weeklySchedule: PlanDaySchedule[];
  milestones: PlanMilestone[];
  completedTaskIds: string[];
  totalTasks: number;
  createdAt: string;
  updatedAt: string;
}

export interface StudyLog {
  id: string;
  ownerId: string;
  date: string;
  subject: string;
  language: LanguageCode;
  minutes: number;
  activityType: 'chat' | 'quiz' | 'lesson' | 'voice' | 'plan';
  createdAt: string;
}

export interface VocabItem {
  id: string;
  ownerId: string;
  term: string;
  translation: string;
  transliteration: string;
  language: LanguageCode;
  sourceLanguage: LanguageCode;
  example: string;
  exampleTranslation?: string;
  mastered: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ChatLaunchIntent {
  prompt?: string;
  subject?: string;
  inputLanguage?: LanguageCode;
  responseLanguage?: LanguageCode;
  mode?: TeachingMode;
  contextHint?: string;
  autoSend?: boolean;
}

export interface QuizLaunchIntent {
  topic?: string;
  subject?: string;
  language?: LanguageCode;
  difficulty?: TeachingMode;
}

export interface GuidedLesson {
  title: string;
  subject: string;
  language: LanguageCode;
  mode: TeachingMode;
  overview: string;
  keyConcepts: Array<{ heading: string; explanation: string }>;
  realLifeExample: string;
  stepByStepWalkthrough: string[];
  summary: string;
  checkQuestions: Array<{ question: string; answer: string }>;
}

export interface TranslationResult {
  translatedText: string;
  transliteration: string;
  grammarNote: string;
  alternatives: string[];
  exampleSentence: string;
  exampleTranslation: string;
}

export interface PronunciationFeedback {
  score: number;
  clarityLabel: string;
  encouragement: string;
  matchedWell: string[];
  tipsToImprove: string[];
  suggestedRetry: string;
}

export interface ConversationTurnResponse {
  reply: string;
  transliteration: string;
  translation: string;
  grammarFeedback: string;
  suggestedResponses: string[];
}
