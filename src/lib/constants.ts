import type {
  AgeGroup,
  LanguageCode,
  LanguageOption,
  SubjectCategory,
  TeachingMode,
  UserProfile,
  VoiceName,
} from '../types/app';

export const LANGUAGES: LanguageOption[] = [
  {
    code: 'en',
    name: 'English',
    nativeName: 'English',
    bcp47: 'en-US',
    dir: 'ltr',
    region: 'Global',
    greeting: 'Ready to learn something new today?',
    samplePrompt: 'Explain how photosynthesis works using an everyday example.',
  },
  {
    code: 'ur',
    name: 'Urdu',
    nativeName: 'اردو',
    bcp47: 'ur-PK',
    dir: 'rtl',
    region: 'South Asia',
    greeting: 'آج کچھ نیا سیکھنے کے لیے تیار ہیں؟',
    samplePrompt: 'نیوٹن کے تیسرے قانون کو آسان اردو میں مثال کے ساتھ سمجھائیں۔',
  },
  {
    code: 'ar',
    name: 'Arabic',
    nativeName: 'العربية',
    bcp47: 'ar-SA',
    dir: 'rtl',
    region: 'MENA',
    greeting: 'هل أنت مستعد لتعلم شيء جديد اليوم؟',
    samplePrompt: 'اشرح نظرية فيثاغورس بخطوات بسيطة مع مثال من الحياة اليومية.',
  },
  {
    code: 'hi',
    name: 'Hindi',
    nativeName: 'हिन्दी',
    bcp47: 'hi-IN',
    dir: 'ltr',
    region: 'South Asia',
    greeting: 'आज कुछ नया सीखने के लिए तैयार हैं?',
    samplePrompt: 'पाइथन में लूप कैसे काम करते हैं, सरल उदाहरण के साथ बताइए।',
  },
  {
    code: 'es',
    name: 'Spanish',
    nativeName: 'Español',
    bcp47: 'es-ES',
    dir: 'ltr',
    region: 'Europe & Americas',
    greeting: '¿Listo para aprender algo nuevo hoy?',
    samplePrompt: 'Explica la diferencia entre "por" y "para" con ejemplos claros.',
  },
  {
    code: 'fr',
    name: 'French',
    nativeName: 'Français',
    bcp47: 'fr-FR',
    dir: 'ltr',
    region: 'Europe & Global',
    greeting: 'Prêt à apprendre quelque chose de nouveau ?',
    samplePrompt: 'Explique le passé composé étape par étape pour un débutant.',
  },
  {
    code: 'de',
    name: 'German',
    nativeName: 'Deutsch',
    bcp47: 'de-DE',
    dir: 'ltr',
    region: 'Central Europe',
    greeting: 'Bereit, heute etwas Neues zu lernen?',
    samplePrompt: 'Erkläre den Unterschied zwischen Nominativ und Akkusativ einfach.',
  },
  {
    code: 'zh',
    name: 'Chinese',
    nativeName: '中文',
    bcp47: 'zh-CN',
    dir: 'ltr',
    region: 'East Asia',
    greeting: '准备好今天学习新知识了吗？',
    samplePrompt: '用简单的日常例子解释什么是人工智能中的神经网络。',
  },
  {
    code: 'ja',
    name: 'Japanese',
    nativeName: '日本語',
    bcp47: 'ja-JP',
    dir: 'ltr',
    region: 'East Asia',
    greeting: '今日も新しいことを学ぶ準備はできていますか？',
    samplePrompt: '「は」と「が」の違いを初心者向けにやさしく教えてください。',
  },
  {
    code: 'tr',
    name: 'Turkish',
    nativeName: 'Türkçe',
    bcp47: 'tr-TR',
    dir: 'ltr',
    region: 'Eurasia',
    greeting: 'Bugün yeni bir şey öğrenmeye hazır mısın?',
    samplePrompt: 'Türkçede ünlü uyumu kuralını kolay örneklerle anlatır mısın?',
  },
  {
    code: 'pt',
    name: 'Portuguese',
    nativeName: 'Português',
    bcp47: 'pt-BR',
    dir: 'ltr',
    region: 'Europe & Americas',
    greeting: 'Pronto para aprender algo novo hoje?',
    samplePrompt: 'Explique juros compostos de forma simples com um exemplo prático.',
  },
  {
    code: 'it',
    name: 'Italian',
    nativeName: 'Italiano',
    bcp47: 'it-IT',
    dir: 'ltr',
    region: 'Southern Europe',
    greeting: 'Pronto a imparare qualcosa di nuovo oggi?',
    samplePrompt: 'Spiega il Rinascimento italiano in modo chiaro e strutturato.',
  },
  {
    code: 'bn',
    name: 'Bengali',
    nativeName: 'বাংলা',
    bcp47: 'bn-BD',
    dir: 'ltr',
    region: 'South Asia',
    greeting: 'আজ নতুন কিছু শেখার জন্য প্রস্তুত?',
    samplePrompt: 'সহজ উদাহরণ দিয়ে বিদ্যুৎ প্রবাহ এবং ভোল্টেজের পার্থক্য বোঝান।',
  },
  {
    code: 'pa',
    name: 'Punjabi',
    nativeName: 'ਪੰਜਾਬੀ',
    bcp47: 'pa-IN',
    dir: 'ltr',
    region: 'South Asia',
    greeting: 'ਅੱਜ ਕੁਝ ਨਵਾਂ ਸਿੱਖਣ ਲਈ ਤਿਆਰ ਹੋ?',
    samplePrompt: 'ਸੌਰ ਮੰਡਲ ਦੇ ਗ੍ਰਹਿਆਂ ਬਾਰੇ ਆਸਾਨ ਭਾਸ਼ਾ ਵਿੱਚ ਸਮਝਾਓ।',
  },
];

export const LANGUAGE_MAP: Record<LanguageCode, LanguageOption> = LANGUAGES.reduce(
  (acc, lang) => {
    acc[lang.code] = lang;
    return acc;
  },
  {} as Record<LanguageCode, LanguageOption>,
);

export const TEACHING_MODES: TeachingMode[] = ['Beginner', 'Intermediate', 'Advanced'];

export const AGE_GROUPS: AgeGroup[] = ['Under 13', '13-17', '18-24', '25-34', '35+'];

export const VOICE_OPTIONS: Array<{ id: VoiceName; label: string; tone: string }> = [
  { id: 'Kore', label: 'Kore', tone: 'Warm & articulate' },
  { id: 'Puck', label: 'Puck', tone: 'Bright & encouraging' },
  { id: 'Charon', label: 'Charon', tone: 'Calm & measured' },
  { id: 'Fenrir', label: 'Fenrir', tone: 'Clear & steady' },
  { id: 'Zephyr', label: 'Zephyr', tone: 'Gentle & expressive' },
];

export const VOICE_SPEEDS = [0.75, 0.9, 1.0, 1.15, 1.25, 1.5];

export const BUILT_IN_SUBJECTS: SubjectCategory[] = [
  {
    id: 'language-learning',
    name: 'Language Learning',
    description: 'Vocabulary, grammar patterns, natural idioms, and everyday conversation across 14 languages.',
    starterTopics: ['Essential daily greetings', 'Verb tenses overview', 'Polite requests and travel phrases', 'Common false friends'],
  },
  {
    id: 'mathematics',
    name: 'Mathematics',
    description: 'Arithmetic foundations, algebra, geometry, trigonometry, calculus, and probability step by step.',
    starterTopics: ['Solving quadratic equations', 'Pythagorean theorem & triangles', 'Introduction to derivatives', 'Basic probability rules'],
  },
  {
    id: 'science',
    name: 'Science',
    description: 'Physics, chemistry, and biology explained with clear real-world analogies and structured models.',
    starterTopics: ['Newton’s laws of motion', 'Cell structure and mitosis', 'Chemical bonding basics', 'Waves, sound, and light'],
  },
  {
    id: 'computer-science',
    name: 'Computer Science',
    description: 'Algorithms, data structures, networking, operating systems, databases, and computing theory.',
    starterTopics: ['How the internet routes packets', 'Arrays vs linked lists', 'Big-O time complexity', 'Binary and hexadecimal math'],
  },
  {
    id: 'programming',
    name: 'Programming',
    description: 'Practical coding in Python, JavaScript, TypeScript, SQL, debugging habits, and clean architecture.',
    starterTopics: ['Python functions and loops', 'JavaScript async and await', 'Object-oriented basics', 'Reading error stack traces'],
  },
  {
    id: 'history',
    name: 'History',
    description: 'World civilizations, historical turning points, primary sources, and cause-and-effect timelines.',
    starterTopics: ['The Silk Road trade network', 'The Industrial Revolution', 'The Printing Press & Renaissance', 'Modern international institutions'],
  },
  {
    id: 'geography',
    name: 'Geography',
    description: 'Physical landscapes, climate systems, world regions, cartography, and human-environment links.',
    starterTopics: ['Plate tectonics and earthquakes', 'World climate zones', 'Major river basins', 'Urbanization trends'],
  },
  {
    id: 'general-knowledge',
    name: 'General Knowledge',
    description: 'Civics, economics literacy, astronomy, world culture, and curious everyday questions.',
    starterTopics: ['How inflation affects savings', 'Layers of Earth’s atmosphere', 'World wonders and architecture', 'Renewable energy sources'],
  },
  {
    id: 'english-grammar',
    name: 'English Grammar',
    description: 'Sentence structure, tenses, punctuation, articles, conditionals, and clear academic writing.',
    starterTopics: ['Present perfect vs past simple', 'Using a, an, and the', 'Active vs passive voice', 'Conditional sentences'],
  },
  {
    id: 'communication-skills',
    name: 'Communication Skills',
    description: 'Structured presentations, persuasive writing, active listening, interviews, and email clarity.',
    starterTopics: ['Structuring a 3-minute talk', 'Writing concise professional emails', 'Answering interview questions', 'Active listening habits'],
  },
  {
    id: 'exam-preparation',
    name: 'Exam Preparation',
    description: 'Active recall, timed drill strategies, error analysis, and structured revision plans for tests.',
    starterTopics: ['Building a 2-week revision plan', 'Spaced repetition strategy', 'Eliminating MCQ distractors', 'Managing exam time calmly'],
  },
];

export const DEFAULT_PROFILE: UserProfile = {
  ownerId: 'guest',
  displayName: 'Guest Learner',
  photoURL: '',
  bio: 'Exploring languages and core subjects with guided daily practice.',
  ageGroup: '18-24',
  nativeLanguage: 'en',
  preferredLanguage: 'en',
  learningLevel: 'Intermediate',
  dailyGoalMinutes: 30,
  theme: 'light',
  voiceName: 'Kore',
  voiceSpeed: 1.0,
  customSubjects: [],
  streakDays: 0,
  totalMinutes: 0,
  completedLessons: 0,
  lastActiveDate: '',
  selectedPlanTier: 'Starter',
};

export const SCHEMA_LIMITS = {
  displayName: 80,
  photoURL: 500,
  bio: 400,
  title: 160,
  subject: 80,
  topic: 160,
  messageText: 20000,
  lessonContent: 40000,
  notes: 4000,
  feedback: 4000,
  goal: 500,
  summary: 2000,
  preview: 240,
  vocabTerm: 200,
  vocabExample: 600,
  maxCustomSubjects: 25,
  maxPlanSubjects: 15,
  maxCompletedTaskIds: 120,
  maxDailyRoutine: 12,
  maxWeeklySchedule: 7,
  maxMilestones: 16,
  maxIdLength: 128,
} as const;

export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getLanguageName(code: LanguageCode): string {
  return LANGUAGE_MAP[code]?.name ?? 'English';
}

export function getLanguageOption(code: LanguageCode): LanguageOption {
  return LANGUAGE_MAP[code] ?? LANGUAGES[0];
}

export function formatLanguageLabel(lang: LanguageOption): string {
  return lang.name === lang.nativeName ? lang.name : `${lang.name} (${lang.nativeName})`;
}
