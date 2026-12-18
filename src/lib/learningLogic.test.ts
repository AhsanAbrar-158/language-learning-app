import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateStreak,
  computeDashboardStats,
  computePlanCompletion,
  extractImageDataUrl,
  filterSavedLessons,
  formatDuration,
  isRtlLanguage,
  isSafeHttpUrl,
  isValidFirestoreId,
  scoreObjectiveQuiz,
  validateCustomSubject,
  validatePlanInput,
  validateProfileInput,
  validateQuizInput,
} from './learningLogic';
import type { LearningPlan, QuizAttempt, QuizQuestion, SavedLesson, StudyLog } from '../types/app';

test('isRtlLanguage detects Urdu and Arabic only', () => {
  assert.equal(isRtlLanguage('ur'), true);
  assert.equal(isRtlLanguage('ar'), true);
  assert.equal(isRtlLanguage('en'), false);
  assert.equal(isRtlLanguage('hi'), false);
  assert.equal(isRtlLanguage('ja'), false);
});

test('calculateStreak counts consecutive days ending today or yesterday', () => {
  assert.equal(calculateStreak([], '2026-12-18'), 0);
  assert.equal(calculateStreak(['2026-12-18', '2026-12-17', '2026-12-16'], '2026-12-18'), 3);
  assert.equal(calculateStreak(['2026-12-18', '2026-12-18', '2026-12-17'], '2026-12-18'), 2);
  assert.equal(calculateStreak(['2026-12-17', '2026-12-16'], '2026-12-18'), 2);
  assert.equal(calculateStreak(['2026-12-15', '2026-12-14'], '2026-12-18'), 0);
});

test('scoreObjectiveQuiz grades MCQ, True/False, and exact fill-in-the-blank while flagging open answers', () => {
  const questions: QuizQuestion[] = [
    {
      id: 'q1',
      type: 'mcq',
      prompt: '2 + 2 = ?',
      options: ['3', '4', '5', '6'],
      correctAnswer: '4',
      acceptableAnswers: [],
      explanation: 'Two plus two equals four.',
      hint: 'Count on your fingers.',
    },
    {
      id: 'q2',
      type: 'fill_blank',
      prompt: 'Water formula is _____.',
      options: [],
      correctAnswer: 'H2O',
      acceptableAnswers: ['h2o'],
      explanation: 'Two hydrogen atoms and one oxygen atom.',
      hint: 'H and O.',
    },
    {
      id: 'q3',
      type: 'short_answer',
      prompt: 'Why is the sky blue?',
      options: [],
      correctAnswer: 'Rayleigh scattering of shorter blue wavelengths',
      acceptableAnswers: [],
      explanation: 'Shorter wavelengths scatter more strongly.',
      hint: 'Think about sunlight scattering.',
    },
  ];

  const scored = scoreObjectiveQuiz(questions, {
    q1: '4',
    q2: ' h2o! ',
    q3: 'Blue light scatters more in the atmosphere',
  });

  assert.equal(scored.objectiveCorrect, 2);
  assert.equal(scored.needsAiReview.length, 1);
  assert.equal(scored.needsAiReview[0].id, 'q3');
});

test('computeDashboardStats aggregates totals, averages, and 7-day series', () => {
  const logs: StudyLog[] = [
    { id: '1', ownerId: 'u', date: '2026-12-18', subject: 'Mathematics', language: 'en', minutes: 20, activityType: 'chat', createdAt: '' },
    { id: '2', ownerId: 'u', date: '2026-12-18', subject: 'Science', language: 'ur', minutes: 15, activityType: 'lesson', createdAt: '' },
    { id: '3', ownerId: 'u', date: '2026-12-17', subject: 'Mathematics', language: 'en', minutes: 30, activityType: 'quiz', createdAt: '' },
  ];
  const quizzes: QuizAttempt[] = [
    { id: 'a1', ownerId: 'u', title: 'Q1', topic: 'Algebra', subject: 'Mathematics', language: 'en', difficulty: 'Beginner', questionType: 'mcq', score: 4, totalQuestions: 5, percentage: 80, summaryFeedback: '', status: 'completed', createdAt: '' },
    { id: 'a2', ownerId: 'u', title: 'Q2', topic: 'Motion', subject: 'Science', language: 'en', difficulty: 'Beginner', questionType: 'mcq', score: 5, totalQuestions: 5, percentage: 100, summaryFeedback: '', status: 'completed', createdAt: '' },
  ];

  const stats = computeDashboardStats(logs, quizzes, 30, '2026-12-18');
  assert.equal(stats.totalMinutes, 65);
  assert.equal(stats.todayMinutes, 35);
  assert.equal(stats.goalPercent, 100);
  assert.equal(stats.streakDays, 2);
  assert.equal(stats.completedLessons, 1);
  assert.equal(stats.averageQuizScore, 90);
  assert.equal(stats.weeklySeries.length, 7);
  assert.equal(stats.subjectDistribution[0].subject, 'Mathematics');
  assert.equal(stats.subjectDistribution[0].minutes, 50);
});

test('computePlanCompletion calculates checked task percentage', () => {
  const plan: Pick<LearningPlan, 'weeklySchedule' | 'completedTaskIds'> = {
    weeklySchedule: [
      { day: 'Mon', focusSubject: 'Math', tasks: [{ id: 't1', title: 'A', minutes: 15, type: 'Concept' }, { id: 't2', title: 'B', minutes: 15, type: 'Quiz' }] },
      { day: 'Tue', focusSubject: 'Urdu', tasks: [{ id: 't3', title: 'C', minutes: 15, type: 'Speaking' }] },
    ],
    completedTaskIds: ['t1', 't3', 'unknown-id'],
  };
  const res = computePlanCompletion(plan);
  assert.equal(res.total, 3);
  assert.equal(res.completed, 2);
  assert.equal(res.percentage, 67);
});

test('filterSavedLessons filters by query, subject, language, and sourceType', () => {
  const lessons: SavedLesson[] = [
    { id: '1', ownerId: 'u', title: 'Quadratic Formula', subject: 'Mathematics', language: 'en', mode: 'Intermediate', content: 'ax^2 + bx + c = 0', sourceType: 'chat', notes: 'exam tip', createdAt: '', updatedAt: '' },
    { id: '2', ownerId: 'u', title: 'Urdu Greetings', subject: 'Language Learning', language: 'ur', mode: 'Beginner', content: 'Assalam-o-Alaikum', sourceType: 'language', notes: '', createdAt: '', updatedAt: '' },
  ];
  assert.equal(filterSavedLessons(lessons, 'quadratic', 'all', 'all').length, 1);
  assert.equal(filterSavedLessons(lessons, '', 'all', 'ur').length, 1);
  assert.equal(filterSavedLessons(lessons, 'exam', 'Mathematics', 'en', 'chat').length, 1);
  assert.equal(filterSavedLessons(lessons, 'missing', 'all', 'all').length, 0);
});

test('validators reject invalid inputs and accept valid ones', () => {
  assert.ok(validateCustomSubject('', ['Math']));
  assert.ok(validateCustomSubject('math', ['Math']));
  assert.equal(validateCustomSubject('Astronomy', ['Math']), null);

  assert.ok(validateQuizInput('', 5));
  assert.ok(validateQuizInput('Cells', 15));
  assert.equal(validateQuizInput('Cells', 5), null);

  assert.ok(validatePlanInput('', ['Math'], 30));
  assert.ok(validatePlanInput('Learn Python', [], 30));
  assert.equal(validatePlanInput('Learn Python basics', ['Programming'], 45), null);

  assert.ok(validateProfileInput('', '', 30));
  assert.ok(validateProfileInput('Amina', 'javascript:alert(1)', 30));
  assert.equal(validateProfileInput('Amina', 'https://example.com/a.jpg', 30), null);

  assert.equal(isValidFirestoreId('lesson_123-abc'), true);
  assert.equal(isValidFirestoreId('../bad'), false);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpUrl('https://example.com/p.png'), true);
  assert.equal(formatDuration(95), '1h 35m');
  assert.equal(formatDuration(40), '40m');
  assert.equal(extractImageDataUrl('data:image/svg+xml;base64,PHN2Zz4='), null);
  assert.deepEqual(extractImageDataUrl('data:image/png;base64,QUJDRA=='), { mimeType: 'image/png', data: 'QUJDRA==' });
});
