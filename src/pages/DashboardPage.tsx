import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Plus } from 'lucide-react';
import type {
  ChatLaunchIntent,
  LanguageCode,
  LearningPlan,
  PageId,
  QuizAttempt,
  QuizLaunchIntent,
  SavedLesson,
  StudyLog,
  UserProfile,
} from '../types/app';
import { BUILT_IN_SUBJECTS, getLanguageName, getTodayIso } from '../lib/constants';
import { getUiCopy } from '../lib/i18n';
import {
  computeDashboardStats,
  computePlanCompletion,
  formatDuration,
  formatHoursDecimal,
} from '../lib/learningLogic';

interface DashboardPageProps {
  profile: UserProfile;
  uiLanguage: LanguageCode;
  studyLogs: StudyLog[];
  quizAttempts: QuizAttempt[];
  savedLessons: SavedLesson[];
  learningPlans: LearningPlan[];
  onNavigate: (page: PageId) => void;
  onOpenChat: (intent?: ChatLaunchIntent) => void;
  onOpenQuiz: (intent?: QuizLaunchIntent) => void;
  onLogQuickStudy: (minutes: number, subject: string) => Promise<void>;
}

export function DashboardPage({
  profile,
  uiLanguage,
  studyLogs,
  quizAttempts,
  savedLessons,
  learningPlans,
  onNavigate,
  onOpenChat,
  onOpenQuiz,
  onLogQuickStudy,
}: DashboardPageProps) {
  const copy = getUiCopy(uiLanguage);
  const todayIso = getTodayIso();
  const [logging, setLogging] = useState(false);

  const stats = useMemo(
    () =>
      computeDashboardStats(studyLogs, quizAttempts, profile.dailyGoalMinutes, todayIso, {
        totalMinutes: profile.totalMinutes,
        completedLessons: profile.completedLessons,
      }),
    [studyLogs, quizAttempts, profile.dailyGoalMinutes, profile.totalMinutes, profile.completedLessons, todayIso],
  );

  const recommendedLessons = useMemo(() => {
    const studiedNames = new Set(stats.recentSubjects.map((s) => s.subject));
    const picks = BUILT_IN_SUBJECTS.filter((s) => !studiedNames.has(s.name)).slice(0, 3);
    const pool = picks.length >= 3 ? picks : [...picks, ...BUILT_IN_SUBJECTS.slice(0, 3 - picks.length)];
    return pool.map((sub, idx) => ({
      subject: sub.name,
      topic: sub.starterTopics[idx % sub.starterTopics.length] ?? sub.starterTopics[0],
      mode: profile.learningLevel,
    }));
  }, [stats.recentSubjects, profile.learningLevel]);

  const activePlan = learningPlans[0] ?? null;
  const activePlanProgress = activePlan ? computePlanCompletion(activePlan) : null;

  const handleQuickLog = async () => {
    setLogging(true);
    try {
      const targetSubject = stats.recentSubjects[0]?.subject ?? 'General Knowledge';
      await onLogQuickStudy(15, targetSubject);
    } finally {
      setLogging(false);
    }
  };

  const firstName = profile.displayName.split(' ')[0] || 'Learner';

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header row */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {getLanguageName(profile.preferredLanguage)} · {profile.learningLevel} level
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
            {copy.common.welcomeBack}, {firstName}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onOpenChat({ subject: stats.recentSubjects[0]?.subject ?? 'General Knowledge' })}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
          >
            <span>Ask AI Teacher</span>
            <ArrowRight className="h-4 w-4 rtl:rotate-180" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('quizzes')}
            className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            Take a Quiz
          </button>
        </div>
      </div>

      {/* Daily learning goal */}
      <section
        aria-label="Daily learning goal"
        className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Daily learning goal
            </h2>
            <p className="mt-1 text-sm text-slate-600 tabular-nums dark:text-slate-400">
              {stats.todayMinutes} of {profile.dailyGoalMinutes} minutes completed today ({stats.goalPercent}%)
            </p>
          </div>
          <button
            type="button"
            onClick={handleQuickLog}
            disabled={logging}
            className="inline-flex items-center gap-1.5 self-start rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100 disabled:opacity-60 sm:self-auto dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{logging ? 'Logging...' : 'Log 15 min study'}</span>
          </button>
        </div>
        <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800" role="progressbar" aria-valuenow={stats.goalPercent} aria-valuemin={0} aria-valuemax={100} aria-label="Daily study goal progress">
          <div
            className="h-full rounded-full bg-blue-700 transition-all duration-300 dark:bg-blue-500"
            style={{ width: `${stats.goalPercent}%` }}
          />
        </div>
      </section>

      {/* 4 KPI Strip */}
      <section aria-label="Learning metrics" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Learning streak</p>
          <p className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-white">
            {stats.streakDays} {stats.streakDays === 1 ? 'day' : 'days'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Consecutive active days</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total study hours</p>
          <p className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-white">
            {formatHoursDecimal(stats.totalMinutes)} hrs
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {formatDuration(stats.totalMinutes)} recorded
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Completed lessons</p>
          <p className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-white">
            {stats.completedLessons}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {savedLessons.length} saved in library
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Average quiz score</p>
          <p className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-white">
            {stats.averageQuizScore !== null ? `${stats.averageQuizScore}%` : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {quizAttempts.length} {quizAttempts.length === 1 ? 'quiz' : 'quizzes'} finished
          </p>
        </div>
      </section>

      {/* Chart + Recent Quizzes */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Study time (last 7 days)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Minutes logged across chats, lessons, quizzes, and voice sessions
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap dark:text-blue-400"
            >
              View analytics
            </button>
          </div>
          <div className="mt-6 h-60 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats.weeklySeries} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="studyMinutesFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1d4ed8" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#1d4ed8" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip
                  formatter={(value) => [`${String(value ?? 0)} min`, 'Study time']}
                  contentStyle={{
                    borderRadius: '0.5rem',
                    border: '1px solid #cbd5e1',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="minutes"
                  stroke="#1d4ed8"
                  strokeWidth={2}
                  fill="url(#studyMinutesFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Recent quiz scores
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('quizzes')}
                className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap dark:text-blue-400"
              >
                Open quiz center
              </button>
            </div>

            {quizAttempts.length === 0 ? (
              <div className="mt-8 border-t border-slate-100 pt-6 dark:border-slate-800">
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  No quizzes completed yet. Generate a short 5-question check on any subject to start tracking accuracy.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('quizzes')}
                  className="mt-4 inline-flex items-center rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  Create first quiz
                </button>
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
                {quizAttempts.slice(0, 4).map((q) => (
                  <li key={q.id} className="flex items-center justify-between gap-4 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">{q.title}</p>
                      <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                        {q.subject} · {q.difficulty}
                      </p>
                    </div>
                    <div className="text-end shrink-0">
                      <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums dark:text-white">
                        {q.percentage}%
                      </p>
                      <p className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                        {q.score}/{q.totalQuestions}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {activePlan && activePlanProgress && (
            <div className="mt-6 border-t border-slate-200 pt-4 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                  Active plan: {activePlan.title}
                </span>
                <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                  {activePlanProgress.percentage}%
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-emerald-600 dark:bg-emerald-500"
                  style={{ width: `${activePlanProgress.percentage}%` }}
                />
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Recently Studied & Recommended Next */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Recently studied subjects
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('subjects')}
              className="text-xs font-medium text-blue-700 hover:text-blue-800 dark:text-blue-400"
            >
              All subjects
            </button>
          </div>
          {stats.recentSubjects.length === 0 ? (
            <p className="mt-4 text-sm text-slate-600 dark:text-slate-400">
              Subjects appear here once you chat with your AI teacher or complete a guided lesson.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {stats.recentSubjects.map((item) => (
                <li key={item.subject} className="flex items-center justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">{item.subject}</p>
                    <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                      {formatDuration(item.minutes)} total · Last active {item.lastDate}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenChat({ subject: item.subject })}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    Continue
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Recommended next lessons
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('plans')}
              className="text-xs font-medium text-blue-700 hover:text-blue-800 dark:text-blue-400"
            >
              Learning plans
            </button>
          </div>
          <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {recommendedLessons.map((rec) => (
              <li key={rec.topic} className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">{rec.topic}</p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {rec.subject} · {rec.mode}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      onOpenChat({
                        subject: rec.subject,
                        mode: rec.mode,
                        prompt: `Teach me about "${rec.topic}" in ${rec.subject} step by step with a real-life example.`,
                        autoSend: true,
                      })
                    }
                    className="rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap"
                  >
                    Start
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenQuiz({
                        subject: rec.subject,
                        topic: rec.topic,
                        difficulty: rec.mode,
                      })
                    }
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    Quiz
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
