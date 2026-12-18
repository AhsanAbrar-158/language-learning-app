import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { PageId, QuizAttempt, StudyLog, UserProfile } from '../types/app';
import { getLanguageName, getTodayIso } from '../lib/constants';
import { calculateStreak, formatDuration, formatHoursDecimal } from '../lib/learningLogic';

interface AnalyticsPageProps {
  profile: UserProfile;
  studyLogs: StudyLog[];
  quizAttempts: QuizAttempt[];
  onNavigate: (page: PageId) => void;
}

type RangeKey = '7' | '30' | 'all';

export function AnalyticsPage({ profile, studyLogs, quizAttempts, onNavigate }: AnalyticsPageProps) {
  const [range, setRange] = useState<RangeKey>('30');
  const todayIso = getTodayIso();

  const cutoffIso = useMemo(() => {
    if (range === 'all') return '';
    const days = Number(range);
    const dt = new Date(`${todayIso}T12:00:00Z`);
    dt.setUTCDate(dt.getUTCDate() - (days - 1));
    return dt.toISOString().slice(0, 10);
  }, [range, todayIso]);

  const filteredLogs = useMemo(
    () => (cutoffIso ? studyLogs.filter((l) => l.date >= cutoffIso) : studyLogs),
    [studyLogs, cutoffIso],
  );

  const filteredQuizzes = useMemo(
    () => (cutoffIso ? quizAttempts.filter((q) => q.createdAt.slice(0, 10) >= cutoffIso) : quizAttempts),
    [quizAttempts, cutoffIso],
  );

  const totalMinutes = filteredLogs.reduce((sum, l) => sum + Math.max(0, l.minutes), 0);
  const avgScore =
    filteredQuizzes.length > 0
      ? Math.round(filteredQuizzes.reduce((sum, q) => sum + q.percentage, 0) / filteredQuizzes.length)
      : null;
  const streak = calculateStreak(studyLogs.map((l) => l.date), todayIso);

  const dailySeries = useMemo(() => {
    const map = new Map<string, number>();
    if (range === '7' || range === '30') {
      const days = Number(range);
      for (let i = days - 1; i >= 0; i -= 1) {
        const dt = new Date(`${todayIso}T12:00:00Z`);
        dt.setUTCDate(dt.getUTCDate() - i);
        map.set(dt.toISOString().slice(0, 10), 0);
      }
    }
    for (const log of filteredLogs) {
      map.set(log.date, (map.get(log.date) ?? 0) + log.minutes);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([date, minutes]) => ({ date: date.slice(5), fullDate: date, minutes }));
  }, [filteredLogs, range, todayIso]);

  const quizTrend = useMemo(
    () =>
      [...filteredQuizzes]
        .reverse()
        .map((q, idx) => ({
          index: `#${idx + 1}`,
          title: q.title,
          percentage: q.percentage,
        })),
    [filteredQuizzes],
  );

  const subjectBars = useMemo(() => {
    const map = new Map<string, number>();
    for (const log of filteredLogs) {
      map.set(log.subject, (map.get(log.subject) ?? 0) + log.minutes);
    }
    return Array.from(map.entries())
      .map(([subject, minutes]) => ({ subject, minutes }))
      .sort((a, b) => b.minutes - a.minutes)
      .slice(0, 8);
  }, [filteredLogs]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
            Progress & Analytics
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Track study consistency, quiz score trends, and subject balance over time.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 self-start rounded-lg bg-slate-200/80 p-1 sm:self-auto dark:bg-slate-800" role="group" aria-label="Time range">
          {(
            [
              ['7', '7 days'],
              ['30', '30 days'],
              ['all', 'All time'],
            ] as Array<[RangeKey, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setRange(key)}
              aria-pressed={range === key}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                range === key
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Study time (selected)</p>
          <p className="mt-2 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {formatDuration(totalMinutes)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {formatHoursDecimal(totalMinutes)} hours · {filteredLogs.length} sessions
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Average quiz score</p>
          <p className="mt-2 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {avgScore !== null ? `${avgScore}%` : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {filteredQuizzes.length} quizzes graded
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Current streak</p>
          <p className="mt-2 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {streak} {streak === 1 ? 'day' : 'days'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Daily target: {profile.dailyGoalMinutes} min
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Subjects explored</p>
          <p className="mt-2 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {subjectBars.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {profile.completedLessons} guided lessons completed
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Daily study minutes
          </h2>
          <div className="mt-5 h-64 w-full min-w-0">
            {dailySeries.length === 0 ? (
              <p className="py-20 text-center text-sm text-slate-500">No study sessions logged yet.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailySeries} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} minTickGap={16} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip formatter={(val) => [`${String(val ?? 0)} min`, 'Study time']} />
                  <Bar dataKey="minutes" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Quiz accuracy trend
          </h2>
          <div className="mt-5 h-64 w-full min-w-0">
            {quizTrend.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Complete a quiz to visualize accuracy progress.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('quizzes')}
                  className="rounded-lg border border-slate-300 px-3.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-100"
                >
                  Open Quiz Center
                </button>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={quizTrend} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="index" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip formatter={(val) => [`${String(val ?? 0)}%`, 'Score']} />
                  <Line type="monotone" dataKey="percentage" stroke="#059669" strokeWidth={2.2} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>
      </div>

      {/* Subject Distribution */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          Time by subject
        </h2>
        {subjectBars.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
            Subject breakdowns will appear here once you log a lesson, chat, or quiz.
          </p>
        ) : (
          <div className="mt-5 h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={subjectBars} layout="vertical" margin={{ top: 4, right: 20, left: 24, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="subject" width={140} tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(val) => [`${String(val ?? 0)} min`, 'Minutes']} />
                <Bar dataKey="minutes" fill="#0284c7" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Activity Log */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          Recent study activity
        </h2>
        {filteredLogs.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
            No study activity recorded in this period.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-start text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2.5 pe-4 text-start">Date</th>
                  <th className="py-2.5 pe-4 text-start">Activity</th>
                  <th className="py-2.5 pe-4 text-start">Subject</th>
                  <th className="py-2.5 pe-4 text-start">Language</th>
                  <th className="py-2.5 text-end">Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredLogs.slice(0, 25).map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 pe-4 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">{log.date}</td>
                    <td className="py-2.5 pe-4 capitalize text-slate-900 dark:text-slate-100">{log.activityType}</td>
                    <td className="py-2.5 pe-4 text-slate-700 dark:text-slate-300">{log.subject}</td>
                    <td className="py-2.5 pe-4 text-slate-600 dark:text-slate-400">{getLanguageName(log.language)}</td>
                    <td className="py-2.5 text-end font-mono text-xs tabular-nums text-slate-900 dark:text-white">{log.minutes} min</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
