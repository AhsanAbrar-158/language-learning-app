import type {
  GradedQuestionResult,
  LanguageCode,
  LearningPlan,
  QuizAttempt,
  QuizQuestion,
  SavedLesson,
  StudyLog,
} from '../types/app';
import { ID_PATTERN, SCHEMA_LIMITS } from './constants';

export function isRtlLanguage(code: LanguageCode): boolean {
  return code === 'ur' || code === 'ar';
}

export function isValidFirestoreId(id: string): boolean {
  return typeof id === 'string' && id.length > 0 && id.length <= SCHEMA_LIMITS.maxIdLength && ID_PATTERN.test(id);
}

export function generateSafeId(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 'item';
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${cleanPrefix}_${ts}_${rand}`.slice(0, SCHEMA_LIMITS.maxIdLength);
}

export function sanitizeText(value: string, maxLength: number): string {
  return value.replace(/\u0000/g, '').trim().slice(0, maxLength);
}

export function isSafeHttpUrl(url: string): boolean {
  if (!url) return true;
  if (url.length > SCHEMA_LIMITS.photoURL) return false;
  if (url.startsWith('/src/assets/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function formatDuration(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  if (safe < 60) return `${safe}m`;
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  return mins === 0 ? `${hours}h` : `${hours}h ${mins}m`;
}

export function formatHoursDecimal(totalMinutes: number): string {
  const safe = Math.max(0, totalMinutes);
  return (safe / 60).toFixed(1);
}

function shiftIsoDate(iso: string, deltaDays: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  const ny = dt.getUTCFullYear();
  const nm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const nd = String(dt.getUTCDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

export function calculateStreak(activityDates: string[], todayIso: string): number {
  if (!activityDates.length || !/^\d{4}-\d{2}-\d{2}$/.test(todayIso)) return 0;
  const unique = new Set(activityDates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)));
  if (unique.size === 0) return 0;

  let cursor = todayIso;
  if (!unique.has(cursor)) {
    const yesterday = shiftIsoDate(todayIso, -1);
    if (!unique.has(yesterday)) return 0;
    cursor = yesterday;
  }

  let streak = 0;
  while (unique.has(cursor)) {
    streak += 1;
    cursor = shiftIsoDate(cursor, -1);
  }
  return streak;
}

export function normalizeAnswer(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[.,!?;:'"()[\]{}]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function scoreObjectiveQuiz(
  questions: QuizQuestion[],
  answers: Record<string, string>,
): {
  results: GradedQuestionResult[];
  objectiveCorrect: number;
  needsAiReview: QuizQuestion[];
} {
  const results: GradedQuestionResult[] = [];
  const needsAiReview: QuizQuestion[] = [];
  let objectiveCorrect = 0;

  for (const q of questions) {
    const userRaw = answers[q.id] ?? '';
    const userNorm = normalizeAnswer(userRaw);
    const candidates = [q.correctAnswer, ...(q.acceptableAnswers ?? [])]
      .map(normalizeAnswer)
      .filter(Boolean);

    const exactMatch = userNorm.length > 0 && candidates.includes(userNorm);

    if (q.type === 'mcq' || q.type === 'true_false') {
      if (exactMatch) objectiveCorrect += 1;
      results.push({
        questionId: q.id,
        userAnswer: userRaw,
        isCorrect: exactMatch,
        correctAnswer: q.correctAnswer,
        explanation: q.explanation,
      });
    } else {
      if (exactMatch) {
        objectiveCorrect += 1;
        results.push({
          questionId: q.id,
          userAnswer: userRaw,
          isCorrect: true,
          correctAnswer: q.correctAnswer,
          explanation: q.explanation,
        });
      } else {
        if (userNorm.length > 0) {
          needsAiReview.push(q);
        }
        results.push({
          questionId: q.id,
          userAnswer: userRaw,
          isCorrect: false,
          correctAnswer: q.correctAnswer,
          explanation: q.explanation,
        });
      }
    }
  }

  return { results, objectiveCorrect, needsAiReview };
}

export function computeDashboardStats(
  logs: StudyLog[],
  quizzes: QuizAttempt[],
  dailyGoalMinutes: number,
  todayIso: string,
  profileTotals?: { totalMinutes: number; completedLessons: number },
) {
  const logTotalMinutes = logs.reduce((sum, l) => sum + Math.max(0, l.minutes), 0);
  const totalMinutes = Math.max(logTotalMinutes, profileTotals?.totalMinutes ?? 0);
  const todayMinutes = logs
    .filter((l) => l.date === todayIso)
    .reduce((sum, l) => sum + Math.max(0, l.minutes), 0);

  const safeGoal = Math.max(5, dailyGoalMinutes || 30);
  const goalPercent = Math.min(100, Math.round((todayMinutes / safeGoal) * 100));

  const streakDays = calculateStreak(
    logs.filter((l) => l.minutes > 0).map((l) => l.date),
    todayIso,
  );

  const completedLessons = Math.max(
    logs.filter((l) => l.activityType === 'lesson').length,
    profileTotals?.completedLessons ?? 0,
  );

  const averageQuizScore =
    quizzes.length > 0
      ? Math.round(quizzes.reduce((sum, q) => sum + q.percentage, 0) / quizzes.length)
      : null;

  const weekdayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const weeklySeries: Array<{ date: string; label: string; minutes: number }> = [];
  for (let i = 6; i >= 0; i -= 1) {
    const iso = shiftIsoDate(todayIso, -i);
    const [y, m, d] = iso.split('-').map(Number);
    const dayIdx = new Date(Date.UTC(y, (m || 1) - 1, d || 1)).getUTCDay();
    const mins = logs
      .filter((l) => l.date === iso)
      .reduce((sum, l) => sum + Math.max(0, l.minutes), 0);
    weeklySeries.push({ date: iso, label: weekdayLabels[dayIdx] ?? iso.slice(5), minutes: mins });
  }

  const subjectMap = new Map<string, { subject: string; minutes: number; lastDate: string; count: number }>();
  for (const log of logs) {
    const existing = subjectMap.get(log.subject);
    if (!existing) {
      subjectMap.set(log.subject, { subject: log.subject, minutes: log.minutes, lastDate: log.date, count: 1 });
    } else {
      existing.minutes += log.minutes;
      existing.count += 1;
      if (log.date > existing.lastDate) existing.lastDate = log.date;
    }
  }

  const subjectDistribution = Array.from(subjectMap.values()).sort((a, b) => b.minutes - a.minutes);
  const recentSubjects = Array.from(subjectMap.values())
    .sort((a, b) => (a.lastDate < b.lastDate ? 1 : -1))
    .slice(0, 5);

  return {
    totalMinutes,
    todayMinutes,
    goalPercent,
    streakDays,
    completedLessons,
    averageQuizScore,
    weeklySeries,
    subjectDistribution,
    recentSubjects,
  };
}

export function computePlanCompletion(plan: Pick<LearningPlan, 'weeklySchedule' | 'completedTaskIds'>): {
  completed: number;
  total: number;
  percentage: number;
} {
  const allIds = new Set<string>();
  for (const day of plan.weeklySchedule ?? []) {
    for (const task of day.tasks ?? []) {
      allIds.add(task.id);
    }
  }
  const total = allIds.size;
  if (total === 0) return { completed: 0, total: 0, percentage: 0 };
  const completed = (plan.completedTaskIds ?? []).filter((id) => allIds.has(id)).length;
  return {
    completed,
    total,
    percentage: Math.round((completed / total) * 100),
  };
}

export function filterSavedLessons(
  lessons: SavedLesson[],
  query: string,
  subject: string,
  language: string,
  sourceType = 'all',
): SavedLesson[] {
  const q = query.trim().toLowerCase();
  return lessons.filter((lesson) => {
    if (subject && subject !== 'all' && lesson.subject !== subject) return false;
    if (language && language !== 'all' && lesson.language !== language) return false;
    if (sourceType && sourceType !== 'all' && lesson.sourceType !== sourceType) return false;
    if (!q) return true;
    return (
      lesson.title.toLowerCase().includes(q) ||
      lesson.subject.toLowerCase().includes(q) ||
      lesson.content.toLowerCase().includes(q) ||
      lesson.notes.toLowerCase().includes(q)
    );
  });
}

export function validateCustomSubject(name: string, existingSubjects: string[]): string | null {
  const trimmed = name.trim();
  if (!trimmed) return 'Please enter a subject name.';
  if (trimmed.length < 2) return 'Subject name must be at least 2 characters.';
  if (trimmed.length > SCHEMA_LIMITS.subject) return `Subject name must be ${SCHEMA_LIMITS.subject} characters or fewer.`;
  if (existingSubjects.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
    return 'This subject is already in your list.';
  }
  return null;
}

export function validateQuizInput(topic: string, count: number): string | null {
  const trimmed = topic.trim();
  if (!trimmed) return 'Please enter a topic to generate your quiz.';
  if (trimmed.length < 2) return 'Please provide a slightly more specific topic.';
  if (trimmed.length > SCHEMA_LIMITS.topic) return `Topic must be ${SCHEMA_LIMITS.topic} characters or fewer.`;
  if (!Number.isFinite(count) || count < 3 || count > 10) return 'Choose between 3 and 10 questions.';
  return null;
}

export function validatePlanInput(goal: string, subjects: string[], dailyMinutes: number): string | null {
  if (!goal.trim()) return 'Please describe your learning goal.';
  if (goal.trim().length < 5) return 'Please write a short sentence describing what you want to achieve.';
  if (subjects.length === 0) return 'Select at least one subject for your study plan.';
  if (!Number.isFinite(dailyMinutes) || dailyMinutes < 15 || dailyMinutes > 240) {
    return 'Daily study time should be between 15 and 240 minutes.';
  }
  return null;
}

export function validateProfileInput(displayName: string, photoURL: string, dailyGoalMinutes: number): string | null {
  if (!displayName.trim()) return 'Display name cannot be empty.';
  if (displayName.trim().length > SCHEMA_LIMITS.displayName) {
    return `Display name must be ${SCHEMA_LIMITS.displayName} characters or fewer.`;
  }
  if (!isSafeHttpUrl(photoURL.trim())) {
    return 'Profile picture URL must start with https:// or http://.';
  }
  if (!Number.isFinite(dailyGoalMinutes) || dailyGoalMinutes < 5 || dailyGoalMinutes > 360) {
    return 'Daily goal must be between 5 and 360 minutes.';
  }
  return null;
}

export function extractImageDataUrl(dataUrl: string): { mimeType: string; data: string } | null {
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl.trim());
  if (!match) return null;
  if (match[2].length > 8_000_000) return null;
  return { mimeType: match[1], data: match[2] };
}
