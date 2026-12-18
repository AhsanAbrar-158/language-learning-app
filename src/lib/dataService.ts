import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type {
  ChatMessage,
  Conversation,
  LearningPlan,
  QuizAttempt,
  SavedLesson,
  StudyLog,
  UserProfile,
  VocabItem,
} from '../types/app';
import { DEFAULT_PROFILE, getTodayIso, SCHEMA_LIMITS } from './constants';
import { db, handleFirestoreError, OperationType } from './firebase';
import { generateSafeId, isSafeHttpUrl, sanitizeText } from './learningLogic';

const GUEST_KEY = 'polyglot_ai_guest_store_v1';

interface LocalStore {
  profile: UserProfile;
  conversations: Conversation[];
  messages: Record<string, ChatMessage[]>;
  savedLessons: SavedLesson[];
  quizAttempts: QuizAttempt[];
  learningPlans: LearningPlan[];
  studyLogs: StudyLog[];
  vocabulary: VocabItem[];
}

function defaultGuestStore(): LocalStore {
  const today = getTodayIso();
  const makeDate = (offsetDays: number) => {
    const dt = new Date(`${today}T12:00:00Z`);
    dt.setUTCDate(dt.getUTCDate() - offsetDays);
    return dt.toISOString().slice(0, 10);
  };
  return {
    profile: {
      ...DEFAULT_PROFILE,
      ownerId: 'guest',
      displayName: 'Guest Learner',
      streakDays: 3,
      totalMinutes: 115,
      completedLessons: 2,
      lastActiveDate: today,
    },
    conversations: [],
    messages: {},
    savedLessons: [
      {
        id: 'sample_lesson_1',
        ownerId: 'guest',
        title: 'Understanding Quadratic Equations',
        subject: 'Mathematics',
        language: 'en',
        mode: 'Intermediate',
        sourceType: 'subject',
        content:
          '### Overview\nA quadratic equation has the standard form `ax^2 + bx + c = 0` where `a` is not zero. Its graph is a smooth U-shaped curve called a **parabola**.\n\n### Three Ways to Solve\n1. **Factoring** when the roots are neat integers.\n2. **Completing the square** to see the vertex clearly.\n3. **Quadratic formula**: `x = (-b ± sqrt(b^2 - 4ac)) / (2a)` — works every time.\n\n### Real-Life Example\nWhen you toss a basketball toward a hoop, its height over time follows a parabola. The roots tell you when it leaves and returns to starting height.',
        notes: 'Check the discriminant b^2 - 4ac first to count real roots.',
        createdAt: `${makeDate(1)}T10:00:00.000Z`,
        updatedAt: `${makeDate(1)}T10:00:00.000Z`,
      },
    ],
    quizAttempts: [
      {
        id: 'sample_quiz_1',
        ownerId: 'guest',
        title: 'Everyday Spanish Greetings',
        topic: 'Greetings & Introductions',
        subject: 'Language Learning',
        language: 'es',
        difficulty: 'Beginner',
        questionType: 'mixed',
        score: 4,
        totalQuestions: 5,
        percentage: 80,
        summaryFeedback: 'Strong recall of polite greetings and introductions. Review time-of-day distinctions such as buenas tardes vs buenas noches.',
        status: 'completed',
        createdAt: `${makeDate(1)}T14:30:00.000Z`,
      },
    ],
    learningPlans: [],
    studyLogs: [
      { id: 'log_s1', ownerId: 'guest', date: makeDate(2), subject: 'Language Learning', language: 'es', minutes: 30, activityType: 'lesson', createdAt: `${makeDate(2)}T16:00:00.000Z` },
      { id: 'log_s2', ownerId: 'guest', date: makeDate(1), subject: 'Mathematics', language: 'en', minutes: 45, activityType: 'lesson', createdAt: `${makeDate(1)}T10:00:00.000Z` },
      { id: 'log_s3', ownerId: 'guest', date: makeDate(1), subject: 'Language Learning', language: 'es', minutes: 20, activityType: 'quiz', createdAt: `${makeDate(1)}T14:30:00.000Z` },
      { id: 'log_s4', ownerId: 'guest', date: today, subject: 'Science', language: 'en', minutes: 20, activityType: 'chat', createdAt: `${today}T09:15:00.000Z` },
    ],
    vocabulary: [
      {
        id: 'vocab_s1',
        ownerId: 'guest',
        term: 'Buenos días',
        translation: 'Good morning',
        transliteration: 'BWEH-nohs DEE-ahs',
        language: 'es',
        sourceLanguage: 'en',
        example: 'Buenos días, ¿cómo estás hoy?',
        exampleTranslation: 'Good morning, how are you today?',
        mastered: false,
        createdAt: `${makeDate(1)}T12:00:00.000Z`,
        updatedAt: `${makeDate(1)}T12:00:00.000Z`,
      },
    ],
  };
}

function readGuestStore(): LocalStore {
  try {
    const raw = window.localStorage.getItem(GUEST_KEY);
    if (!raw) {
      const fresh = defaultGuestStore();
      window.localStorage.setItem(GUEST_KEY, JSON.stringify(fresh));
      return fresh;
    }
    const parsed = JSON.parse(raw) as Partial<LocalStore>;
    const base = defaultGuestStore();
    return {
      profile: { ...base.profile, ...(parsed.profile ?? {}) },
      conversations: Array.isArray(parsed.conversations) ? parsed.conversations : [],
      messages: parsed.messages && typeof parsed.messages === 'object' ? parsed.messages : {},
      savedLessons: Array.isArray(parsed.savedLessons) ? parsed.savedLessons : [],
      quizAttempts: Array.isArray(parsed.quizAttempts) ? parsed.quizAttempts : [],
      learningPlans: Array.isArray(parsed.learningPlans) ? parsed.learningPlans : [],
      studyLogs: Array.isArray(parsed.studyLogs) ? parsed.studyLogs : [],
      vocabulary: Array.isArray(parsed.vocabulary) ? parsed.vocabulary : [],
    };
  } catch {
    return defaultGuestStore();
  }
}

function writeGuestStore(store: LocalStore): void {
  try {
    window.localStorage.setItem(GUEST_KEY, JSON.stringify(store));
  } catch (err) {
    console.warn('Unable to save guest state to localStorage:', err);
  }
}

export function clearGuestStore(): void {
  try {
    window.localStorage.removeItem(GUEST_KEY);
  } catch {
    // ignore storage errors
  }
}

function toIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

export interface PersistenceMode {
  useCloud: boolean;
  uid: string;
}

export async function ensureUserProfile(
  mode: PersistenceMode,
  defaults: { displayName?: string | null; email?: string | null; photoURL?: string | null; selectedPlanTier?: string },
): Promise<UserProfile> {
  if (!mode.useCloud) {
    const store = readGuestStore();
    if (defaults.selectedPlanTier) {
      store.profile.selectedPlanTier = sanitizeText(defaults.selectedPlanTier, 40);
      writeGuestStore(store);
    }
    return store.profile;
  }

  const userPath = `users/${mode.uid}`;
  const ref = doc(db, 'users', mode.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as Record<string, unknown>;
      return {
        ...DEFAULT_PROFILE,
        ownerId: mode.uid,
        displayName: String(data.displayName ?? DEFAULT_PROFILE.displayName),
        photoURL: String(data.photoURL ?? ''),
        bio: String(data.bio ?? ''),
        ageGroup: (data.ageGroup as UserProfile['ageGroup']) ?? '18-24',
        nativeLanguage: (data.nativeLanguage as UserProfile['nativeLanguage']) ?? 'en',
        preferredLanguage: (data.preferredLanguage as UserProfile['preferredLanguage']) ?? 'en',
        learningLevel: (data.learningLevel as UserProfile['learningLevel']) ?? 'Intermediate',
        dailyGoalMinutes: Number(data.dailyGoalMinutes ?? 30),
        theme: data.theme === 'dark' ? 'dark' : 'light',
        voiceName: (data.voiceName as UserProfile['voiceName']) ?? 'Kore',
        voiceSpeed: Number(data.voiceSpeed ?? 1.0),
        customSubjects: Array.isArray(data.customSubjects) ? data.customSubjects.map(String) : [],
        streakDays: Number(data.streakDays ?? 0),
        totalMinutes: Number(data.totalMinutes ?? 0),
        completedLessons: Number(data.completedLessons ?? 0),
        lastActiveDate: String(data.lastActiveDate ?? ''),
        selectedPlanTier: String(data.selectedPlanTier ?? 'Starter'),
      };
    }

    const cleanName = sanitizeText(defaults.displayName || 'Student', SCHEMA_LIMITS.displayName) || 'Student';
    const cleanPhoto = defaults.photoURL && isSafeHttpUrl(defaults.photoURL) ? sanitizeText(defaults.photoURL, SCHEMA_LIMITS.photoURL) : '';
    const profile: UserProfile = {
      ...DEFAULT_PROFILE,
      ownerId: mode.uid,
      displayName: cleanName,
      photoURL: cleanPhoto,
      selectedPlanTier: sanitizeText(defaults.selectedPlanTier || 'Starter', 40),
    };

    const batch = writeBatch(db);
    batch.set(ref, {
      ...profile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    if (defaults.email) {
      batch.set(doc(db, 'users', mode.uid, 'private', 'info'), {
        ownerId: mode.uid,
        email: sanitizeText(defaults.email, 254),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return profile;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, userPath);
  }
}

export async function updateUserProfile(
  mode: PersistenceMode,
  patch: Partial<Omit<UserProfile, 'ownerId'>>,
): Promise<void> {
  const sanitized: Record<string, unknown> = {};
  if (patch.displayName !== undefined) sanitized.displayName = sanitizeText(patch.displayName, SCHEMA_LIMITS.displayName) || 'Student';
  if (patch.photoURL !== undefined) sanitized.photoURL = isSafeHttpUrl(patch.photoURL) ? sanitizeText(patch.photoURL, SCHEMA_LIMITS.photoURL) : '';
  if (patch.bio !== undefined) sanitized.bio = sanitizeText(patch.bio, SCHEMA_LIMITS.bio);
  if (patch.ageGroup !== undefined) sanitized.ageGroup = patch.ageGroup;
  if (patch.nativeLanguage !== undefined) sanitized.nativeLanguage = patch.nativeLanguage;
  if (patch.preferredLanguage !== undefined) sanitized.preferredLanguage = patch.preferredLanguage;
  if (patch.learningLevel !== undefined) sanitized.learningLevel = patch.learningLevel;
  if (patch.dailyGoalMinutes !== undefined) sanitized.dailyGoalMinutes = Math.min(360, Math.max(5, Math.round(patch.dailyGoalMinutes)));
  if (patch.theme !== undefined) sanitized.theme = patch.theme;
  if (patch.voiceName !== undefined) sanitized.voiceName = patch.voiceName;
  if (patch.voiceSpeed !== undefined) sanitized.voiceSpeed = Math.min(2.0, Math.max(0.5, Number(patch.voiceSpeed)));
  if (patch.customSubjects !== undefined) {
    sanitized.customSubjects = patch.customSubjects
      .map((s) => sanitizeText(s, SCHEMA_LIMITS.subject))
      .filter(Boolean)
      .slice(0, SCHEMA_LIMITS.maxCustomSubjects);
  }
  if (patch.streakDays !== undefined) sanitized.streakDays = Math.max(0, Math.round(patch.streakDays));
  if (patch.totalMinutes !== undefined) sanitized.totalMinutes = Math.max(0, Math.round(patch.totalMinutes));
  if (patch.completedLessons !== undefined) sanitized.completedLessons = Math.max(0, Math.round(patch.completedLessons));
  if (patch.lastActiveDate !== undefined) sanitized.lastActiveDate = sanitizeText(patch.lastActiveDate, 16);
  if (patch.selectedPlanTier !== undefined) sanitized.selectedPlanTier = sanitizeText(patch.selectedPlanTier, 40);

  if (!mode.useCloud) {
    const store = readGuestStore();
    store.profile = { ...store.profile, ...(sanitized as Partial<UserProfile>) };
    writeGuestStore(store);
    return;
  }

  const userPath = `users/${mode.uid}`;
  try {
    await updateDoc(doc(db, 'users', mode.uid), {
      ...sanitized,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, userPath);
  }
}

export async function loadAllUserData(mode: PersistenceMode): Promise<{
  conversations: Conversation[];
  savedLessons: SavedLesson[];
  quizAttempts: QuizAttempt[];
  learningPlans: LearningPlan[];
  studyLogs: StudyLog[];
  vocabulary: VocabItem[];
}> {
  if (!mode.useCloud) {
    const store = readGuestStore();
    return {
      conversations: store.conversations,
      savedLessons: store.savedLessons,
      quizAttempts: store.quizAttempts,
      learningPlans: store.learningPlans,
      studyLogs: store.studyLogs,
      vocabulary: store.vocabulary,
    };
  }

  const uid = mode.uid;
  const fetchCol = async (
    sub: string,
    maxItems: number,
    orderField: string,
  ): Promise<Array<{ id: string } & Record<string, unknown>>> => {
    const colPath = `users/${uid}/${sub}`;
    try {
      const q = query(
        collection(db, 'users', uid, sub),
        where('ownerId', '==', uid),
        orderBy(orderField, 'desc'),
        limit(maxItems),
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, colPath);
    }
  };

  const [convsRaw, lessonsRaw, quizzesRaw, plansRaw, logsRaw, vocabRaw] = await Promise.all([
    fetchCol('conversations', 40, 'updatedAt'),
    fetchCol('savedLessons', 100, 'updatedAt'),
    fetchCol('quizAttempts', 60, 'createdAt'),
    fetchCol('learningPlans', 20, 'updatedAt'),
    fetchCol('studyLogs', 120, 'createdAt'),
    fetchCol('vocabulary', 120, 'updatedAt'),
  ]);

  return {
    conversations: convsRaw.map((d) => ({
      id: String(d.id),
      ownerId: String(d.ownerId),
      title: String(d.title ?? 'Untitled session'),
      subject: String(d.subject ?? 'General Knowledge'),
      inputLanguage: (d.inputLanguage as Conversation['inputLanguage']) ?? 'en',
      responseLanguage: (d.responseLanguage as Conversation['responseLanguage']) ?? 'en',
      mode: (d.mode as Conversation['mode']) ?? 'Intermediate',
      messageCount: Number(d.messageCount ?? 0),
      lastMessagePreview: String(d.lastMessagePreview ?? ''),
      createdAt: toIso(d.createdAt),
      updatedAt: toIso(d.updatedAt),
    })),
    savedLessons: lessonsRaw.map((d) => ({
      id: String(d.id),
      ownerId: String(d.ownerId),
      title: String(d.title ?? ''),
      subject: String(d.subject ?? ''),
      language: (d.language as SavedLesson['language']) ?? 'en',
      mode: (d.mode as SavedLesson['mode']) ?? 'Intermediate',
      content: String(d.content ?? ''),
      sourceType: (d.sourceType as SavedLesson['sourceType']) ?? 'chat',
      notes: String(d.notes ?? ''),
      createdAt: toIso(d.createdAt),
      updatedAt: toIso(d.updatedAt),
    })),
    quizAttempts: quizzesRaw.map((d) => ({
      id: String(d.id),
      ownerId: String(d.ownerId),
      title: String(d.title ?? ''),
      topic: String(d.topic ?? ''),
      subject: String(d.subject ?? ''),
      language: (d.language as QuizAttempt['language']) ?? 'en',
      difficulty: (d.difficulty as QuizAttempt['difficulty']) ?? 'Intermediate',
      questionType: (d.questionType as QuizAttempt['questionType']) ?? 'mixed',
      score: Number(d.score ?? 0),
      totalQuestions: Number(d.totalQuestions ?? 0),
      percentage: Number(d.percentage ?? 0),
      summaryFeedback: String(d.summaryFeedback ?? ''),
      status: 'completed',
      createdAt: toIso(d.createdAt),
    })),
    learningPlans: plansRaw.map((d) => ({
      id: String(d.id),
      ownerId: String(d.ownerId),
      title: String(d.title ?? ''),
      goal: String(d.goal ?? ''),
      currentLevel: (d.currentLevel as LearningPlan['currentLevel']) ?? 'Intermediate',
      language: (d.language as LearningPlan['language']) ?? 'en',
      dailyMinutes: Number(d.dailyMinutes ?? 30),
      weeks: Number(d.weeks ?? 4),
      summary: String(d.summary ?? ''),
      subjects: Array.isArray(d.subjects) ? d.subjects.map(String) : [],
      dailyRoutine: Array.isArray(d.dailyRoutine) ? (d.dailyRoutine as LearningPlan['dailyRoutine']) : [],
      weeklySchedule: Array.isArray(d.weeklySchedule) ? (d.weeklySchedule as LearningPlan['weeklySchedule']) : [],
      milestones: Array.isArray(d.milestones) ? (d.milestones as LearningPlan['milestones']) : [],
      completedTaskIds: Array.isArray(d.completedTaskIds) ? d.completedTaskIds.map(String) : [],
      totalTasks: Number(d.totalTasks ?? 0),
      createdAt: toIso(d.createdAt),
      updatedAt: toIso(d.updatedAt),
    })),
    studyLogs: logsRaw.map((d) => ({
      id: String(d.id),
      ownerId: String(d.ownerId),
      date: String(d.date ?? getTodayIso()),
      subject: String(d.subject ?? ''),
      language: (d.language as StudyLog['language']) ?? 'en',
      minutes: Number(d.minutes ?? 0),
      activityType: (d.activityType as StudyLog['activityType']) ?? 'chat',
      createdAt: toIso(d.createdAt),
    })),
    vocabulary: vocabRaw.map((d) => ({
      id: String(d.id),
      ownerId: String(d.ownerId),
      term: String(d.term ?? ''),
      translation: String(d.translation ?? ''),
      transliteration: String(d.transliteration ?? ''),
      language: (d.language as VocabItem['language']) ?? 'en',
      sourceLanguage: (d.sourceLanguage as VocabItem['sourceLanguage']) ?? 'en',
      example: String(d.example ?? ''),
      exampleTranslation: String(d.exampleTranslation ?? ''),
      mastered: Boolean(d.mastered),
      createdAt: toIso(d.createdAt),
      updatedAt: toIso(d.updatedAt),
    })),
  };
}

export async function createConversation(
  mode: PersistenceMode,
  input: Omit<Conversation, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
): Promise<Conversation> {
  const id = generateSafeId('conv');
  const nowIso = new Date().toISOString();
  const payload = {
    ownerId: mode.uid,
    title: sanitizeText(input.title, SCHEMA_LIMITS.title) || 'New tutoring session',
    subject: sanitizeText(input.subject, SCHEMA_LIMITS.subject) || 'General Knowledge',
    inputLanguage: input.inputLanguage,
    responseLanguage: input.responseLanguage,
    mode: input.mode,
    messageCount: Math.max(0, Math.round(input.messageCount)),
    lastMessagePreview: sanitizeText(input.lastMessagePreview, SCHEMA_LIMITS.preview),
  };

  if (!mode.useCloud) {
    const store = readGuestStore();
    const record: Conversation = { id, ...payload, createdAt: nowIso, updatedAt: nowIso };
    store.conversations = [record, ...store.conversations].slice(0, 40);
    store.messages[id] = [];
    writeGuestStore(store);
    return record;
  }

  const colPath = `users/${mode.uid}/conversations/${id}`;
  try {
    await setDoc(doc(db, 'users', mode.uid, 'conversations', id), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id, ...payload, createdAt: nowIso, updatedAt: nowIso };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, colPath);
  }
}

export async function updateConversationMeta(
  mode: PersistenceMode,
  conversationId: string,
  patch: Partial<Pick<Conversation, 'title' | 'subject' | 'inputLanguage' | 'responseLanguage' | 'mode' | 'messageCount' | 'lastMessagePreview'>>,
): Promise<void> {
  const clean: Record<string, unknown> = {};
  if (patch.title !== undefined) clean.title = sanitizeText(patch.title, SCHEMA_LIMITS.title) || 'Session';
  if (patch.subject !== undefined) clean.subject = sanitizeText(patch.subject, SCHEMA_LIMITS.subject);
  if (patch.inputLanguage !== undefined) clean.inputLanguage = patch.inputLanguage;
  if (patch.responseLanguage !== undefined) clean.responseLanguage = patch.responseLanguage;
  if (patch.mode !== undefined) clean.mode = patch.mode;
  if (patch.messageCount !== undefined) clean.messageCount = Math.max(0, Math.round(patch.messageCount));
  if (patch.lastMessagePreview !== undefined) clean.lastMessagePreview = sanitizeText(patch.lastMessagePreview, SCHEMA_LIMITS.preview);

  if (!mode.useCloud) {
    const store = readGuestStore();
    store.conversations = store.conversations.map((c) =>
      c.id === conversationId ? { ...c, ...(clean as Partial<Conversation>), updatedAt: new Date().toISOString() } : c,
    );
    writeGuestStore(store);
    return;
  }

  const p = `users/${mode.uid}/conversations/${conversationId}`;
  try {
    await updateDoc(doc(db, 'users', mode.uid, 'conversations', conversationId), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, p);
  }
}

export async function deleteConversation(mode: PersistenceMode, conversationId: string): Promise<void> {
  if (!mode.useCloud) {
    const store = readGuestStore();
    store.conversations = store.conversations.filter((c) => c.id !== conversationId);
    delete store.messages[conversationId];
    writeGuestStore(store);
    return;
  }
  const p = `users/${mode.uid}/conversations/${conversationId}`;
  try {
    await deleteDoc(doc(db, 'users', mode.uid, 'conversations', conversationId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, p);
  }
}

export async function loadMessages(mode: PersistenceMode, conversationId: string): Promise<ChatMessage[]> {
  if (!mode.useCloud) {
    const store = readGuestStore();
    return store.messages[conversationId] ?? [];
  }
  const p = `users/${mode.uid}/conversations/${conversationId}/messages`;
  try {
    const q = query(
      collection(db, 'users', mode.uid, 'conversations', conversationId, 'messages'),
      where('ownerId', '==', mode.uid),
      orderBy('createdAt', 'asc'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        ownerId: String(data.ownerId),
        conversationId,
        role: data.role === 'assistant' ? 'assistant' : 'user',
        text: String(data.text ?? ''),
        language: (data.language as ChatMessage['language']) ?? 'en',
        hasImage: Boolean(data.hasImage),
        createdAt: toIso(data.createdAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, p);
  }
}

export async function saveMessage(
  mode: PersistenceMode,
  conversationId: string,
  msg: Omit<ChatMessage, 'id' | 'ownerId' | 'conversationId' | 'createdAt' | 'imagePreviewUrl' | 'isError'>,
  idOverride?: string,
): Promise<ChatMessage> {
  const id = idOverride || generateSafeId('msg');
  const nowIso = new Date().toISOString();
  const payload = {
    ownerId: mode.uid,
    conversationId,
    role: msg.role,
    text: sanitizeText(msg.text, SCHEMA_LIMITS.messageText) || '(empty)',
    language: msg.language,
    hasImage: Boolean(msg.hasImage),
  };

  if (!mode.useCloud) {
    const store = readGuestStore();
    const record: ChatMessage = { id, ...payload, createdAt: nowIso };
    store.messages[conversationId] = [...(store.messages[conversationId] ?? []), record].slice(-100);
    writeGuestStore(store);
    return record;
  }

  const p = `users/${mode.uid}/conversations/${conversationId}/messages/${id}`;
  try {
    await setDoc(doc(db, 'users', mode.uid, 'conversations', conversationId, 'messages', id), {
      ...payload,
      createdAt: serverTimestamp(),
    });
    return { id, ...payload, createdAt: nowIso };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, p);
  }
}

export async function saveLessonRecord(
  mode: PersistenceMode,
  input: Omit<SavedLesson, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
): Promise<SavedLesson> {
  const id = generateSafeId('lesson');
  const nowIso = new Date().toISOString();
  const payload = {
    ownerId: mode.uid,
    title: sanitizeText(input.title, SCHEMA_LIMITS.title) || 'Saved Lesson',
    subject: sanitizeText(input.subject, SCHEMA_LIMITS.subject) || 'General Knowledge',
    language: input.language,
    mode: input.mode,
    content: sanitizeText(input.content, SCHEMA_LIMITS.lessonContent) || '-',
    sourceType: input.sourceType,
    notes: sanitizeText(input.notes, SCHEMA_LIMITS.notes),
  };

  if (!mode.useCloud) {
    const store = readGuestStore();
    const rec: SavedLesson = { id, ...payload, createdAt: nowIso, updatedAt: nowIso };
    store.savedLessons = [rec, ...store.savedLessons];
    writeGuestStore(store);
    return rec;
  }

  const p = `users/${mode.uid}/savedLessons/${id}`;
  try {
    await setDoc(doc(db, 'users', mode.uid, 'savedLessons', id), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id, ...payload, createdAt: nowIso, updatedAt: nowIso };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, p);
  }
}

export async function updateSavedLesson(
  mode: PersistenceMode,
  lessonId: string,
  patch: Partial<Pick<SavedLesson, 'notes' | 'content' | 'language' | 'title'>>,
): Promise<void> {
  const clean: Record<string, unknown> = {};
  if (patch.notes !== undefined) clean.notes = sanitizeText(patch.notes, SCHEMA_LIMITS.notes);
  if (patch.content !== undefined) clean.content = sanitizeText(patch.content, SCHEMA_LIMITS.lessonContent) || '-';
  if (patch.language !== undefined) clean.language = patch.language;
  if (patch.title !== undefined) clean.title = sanitizeText(patch.title, SCHEMA_LIMITS.title) || 'Saved Lesson';

  if (!mode.useCloud) {
    const store = readGuestStore();
    store.savedLessons = store.savedLessons.map((l) =>
      l.id === lessonId ? { ...l, ...(clean as Partial<SavedLesson>), updatedAt: new Date().toISOString() } : l,
    );
    writeGuestStore(store);
    return;
  }

  const p = `users/${mode.uid}/savedLessons/${lessonId}`;
  try {
    await updateDoc(doc(db, 'users', mode.uid, 'savedLessons', lessonId), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, p);
  }
}

export async function deleteSavedLesson(mode: PersistenceMode, lessonId: string): Promise<void> {
  if (!mode.useCloud) {
    const store = readGuestStore();
    store.savedLessons = store.savedLessons.filter((l) => l.id !== lessonId);
    writeGuestStore(store);
    return;
  }
  const p = `users/${mode.uid}/savedLessons/${lessonId}`;
  try {
    await deleteDoc(doc(db, 'users', mode.uid, 'savedLessons', lessonId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, p);
  }
}

export async function saveQuizAttempt(
  mode: PersistenceMode,
  input: Omit<QuizAttempt, 'id' | 'ownerId' | 'status' | 'createdAt'>,
): Promise<QuizAttempt> {
  const id = generateSafeId('quiz');
  const nowIso = new Date().toISOString();
  const payload = {
    ownerId: mode.uid,
    title: sanitizeText(input.title, SCHEMA_LIMITS.title) || 'Quiz',
    topic: sanitizeText(input.topic, SCHEMA_LIMITS.topic) || 'General',
    subject: sanitizeText(input.subject, SCHEMA_LIMITS.subject) || 'General Knowledge',
    language: input.language,
    difficulty: input.difficulty,
    questionType: input.questionType,
    score: Math.max(0, Math.round(input.score)),
    totalQuestions: Math.max(1, Math.round(input.totalQuestions)),
    percentage: Math.min(100, Math.max(0, Math.round(input.percentage))),
    summaryFeedback: sanitizeText(input.summaryFeedback, SCHEMA_LIMITS.feedback),
    status: 'completed' as const,
  };

  if (!mode.useCloud) {
    const store = readGuestStore();
    const rec: QuizAttempt = { id, ...payload, createdAt: nowIso };
    store.quizAttempts = [rec, ...store.quizAttempts];
    writeGuestStore(store);
    return rec;
  }

  const p = `users/${mode.uid}/quizAttempts/${id}`;
  try {
    await setDoc(doc(db, 'users', mode.uid, 'quizAttempts', id), {
      ...payload,
      createdAt: serverTimestamp(),
    });
    return { id, ...payload, createdAt: nowIso };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, p);
  }
}

export async function saveLearningPlan(
  mode: PersistenceMode,
  input: Omit<LearningPlan, 'id' | 'ownerId' | 'completedTaskIds' | 'totalTasks' | 'createdAt' | 'updatedAt'>,
): Promise<LearningPlan> {
  const id = generateSafeId('plan');
  const nowIso = new Date().toISOString();
  const weekly = (input.weeklySchedule ?? []).slice(0, SCHEMA_LIMITS.maxWeeklySchedule);
  const totalTasks = weekly.reduce((sum, day) => sum + (day.tasks?.length ?? 0), 0);
  const payload = {
    ownerId: mode.uid,
    title: sanitizeText(input.title, SCHEMA_LIMITS.title) || 'Study Plan',
    goal: sanitizeText(input.goal, SCHEMA_LIMITS.goal) || 'Learn steadily',
    currentLevel: input.currentLevel,
    language: input.language,
    dailyMinutes: Math.min(240, Math.max(15, Math.round(input.dailyMinutes))),
    weeks: Math.min(16, Math.max(1, Math.round(input.weeks))),
    summary: sanitizeText(input.summary, SCHEMA_LIMITS.summary),
    subjects: (input.subjects ?? []).map((s) => sanitizeText(s, SCHEMA_LIMITS.subject)).filter(Boolean).slice(0, SCHEMA_LIMITS.maxPlanSubjects),
    dailyRoutine: (input.dailyRoutine ?? []).slice(0, SCHEMA_LIMITS.maxDailyRoutine),
    weeklySchedule: weekly,
    milestones: (input.milestones ?? []).slice(0, SCHEMA_LIMITS.maxMilestones),
    completedTaskIds: [] as string[],
    totalTasks,
  };

  if (!mode.useCloud) {
    const store = readGuestStore();
    const rec: LearningPlan = { id, ...payload, createdAt: nowIso, updatedAt: nowIso };
    store.learningPlans = [rec, ...store.learningPlans];
    writeGuestStore(store);
    return rec;
  }

  const p = `users/${mode.uid}/learningPlans/${id}`;
  try {
    await setDoc(doc(db, 'users', mode.uid, 'learningPlans', id), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id, ...payload, createdAt: nowIso, updatedAt: nowIso };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, p);
  }
}

export async function updatePlanTasks(
  mode: PersistenceMode,
  planId: string,
  completedTaskIds: string[],
): Promise<void> {
  const cleanIds = Array.from(new Set(completedTaskIds.map((id) => sanitizeText(id, 64)).filter(Boolean))).slice(
    0,
    SCHEMA_LIMITS.maxCompletedTaskIds,
  );
  if (!mode.useCloud) {
    const store = readGuestStore();
    store.learningPlans = store.learningPlans.map((p) =>
      p.id === planId ? { ...p, completedTaskIds: cleanIds, updatedAt: new Date().toISOString() } : p,
    );
    writeGuestStore(store);
    return;
  }
  const p = `users/${mode.uid}/learningPlans/${planId}`;
  try {
    await updateDoc(doc(db, 'users', mode.uid, 'learningPlans', planId), {
      completedTaskIds: cleanIds,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, p);
  }
}

export async function deleteLearningPlan(mode: PersistenceMode, planId: string): Promise<void> {
  if (!mode.useCloud) {
    const store = readGuestStore();
    store.learningPlans = store.learningPlans.filter((p) => p.id !== planId);
    writeGuestStore(store);
    return;
  }
  const p = `users/${mode.uid}/learningPlans/${planId}`;
  try {
    await deleteDoc(doc(db, 'users', mode.uid, 'learningPlans', planId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, p);
  }
}

export async function logStudyActivity(
  mode: PersistenceMode,
  input: Omit<StudyLog, 'id' | 'ownerId' | 'createdAt'>,
): Promise<StudyLog> {
  const id = generateSafeId('log');
  const nowIso = new Date().toISOString();
  const payload = {
    ownerId: mode.uid,
    date: /^\d{4}-\d{2}-\d{2}$/.test(input.date) ? input.date : getTodayIso(),
    subject: sanitizeText(input.subject, SCHEMA_LIMITS.subject) || 'General Knowledge',
    language: input.language,
    minutes: Math.min(360, Math.max(1, Math.round(input.minutes))),
    activityType: input.activityType,
  };

  if (!mode.useCloud) {
    const store = readGuestStore();
    const rec: StudyLog = { id, ...payload, createdAt: nowIso };
    store.studyLogs = [rec, ...store.studyLogs];
    writeGuestStore(store);
    return rec;
  }

  const p = `users/${mode.uid}/studyLogs/${id}`;
  try {
    await setDoc(doc(db, 'users', mode.uid, 'studyLogs', id), {
      ...payload,
      createdAt: serverTimestamp(),
    });
    return { id, ...payload, createdAt: nowIso };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, p);
  }
}

export async function saveVocabItem(
  mode: PersistenceMode,
  input: Omit<VocabItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
): Promise<VocabItem> {
  const id = generateSafeId('voc');
  const nowIso = new Date().toISOString();
  const payload = {
    ownerId: mode.uid,
    term: sanitizeText(input.term, SCHEMA_LIMITS.vocabTerm) || '-',
    translation: sanitizeText(input.translation, SCHEMA_LIMITS.vocabTerm) || '-',
    transliteration: sanitizeText(input.transliteration, SCHEMA_LIMITS.vocabTerm),
    language: input.language,
    sourceLanguage: input.sourceLanguage,
    example: sanitizeText(input.example, SCHEMA_LIMITS.vocabExample),
    exampleTranslation: sanitizeText(input.exampleTranslation || '', SCHEMA_LIMITS.vocabExample),
    mastered: Boolean(input.mastered),
  };

  if (!mode.useCloud) {
    const store = readGuestStore();
    const rec: VocabItem = { id, ...payload, createdAt: nowIso, updatedAt: nowIso };
    store.vocabulary = [rec, ...store.vocabulary];
    writeGuestStore(store);
    return rec;
  }

  const p = `users/${mode.uid}/vocabulary/${id}`;
  try {
    await setDoc(doc(db, 'users', mode.uid, 'vocabulary', id), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id, ...payload, createdAt: nowIso, updatedAt: nowIso };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, p);
  }
}

export async function toggleVocabMastered(mode: PersistenceMode, wordId: string, mastered: boolean): Promise<void> {
  if (!mode.useCloud) {
    const store = readGuestStore();
    store.vocabulary = store.vocabulary.map((v) =>
      v.id === wordId ? { ...v, mastered, updatedAt: new Date().toISOString() } : v,
    );
    writeGuestStore(store);
    return;
  }
  const p = `users/${mode.uid}/vocabulary/${wordId}`;
  try {
    await updateDoc(doc(db, 'users', mode.uid, 'vocabulary', wordId), {
      mastered,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, p);
  }
}

export async function deleteVocabItem(mode: PersistenceMode, wordId: string): Promise<void> {
  if (!mode.useCloud) {
    const store = readGuestStore();
    store.vocabulary = store.vocabulary.filter((v) => v.id !== wordId);
    writeGuestStore(store);
    return;
  }
  const p = `users/${mode.uid}/vocabulary/${wordId}`;
  try {
    await deleteDoc(doc(db, 'users', mode.uid, 'vocabulary', wordId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, p);
  }
}
