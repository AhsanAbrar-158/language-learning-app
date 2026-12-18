import React, { useMemo, useState } from 'react';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import type {
  ChatLaunchIntent,
  LanguageCode,
  LearningPlan,
  TeachingMode,
  UserProfile,
} from '../types/app';
import { generateLearningPlan } from '../lib/apiClient';
import { BUILT_IN_SUBJECTS, formatLanguageLabel, getLanguageName, LANGUAGES, TEACHING_MODES } from '../lib/constants';
import { computePlanCompletion, isRtlLanguage, validatePlanInput } from '../lib/learningLogic';

interface LearningPlansPageProps {
  profile: UserProfile;
  plans: LearningPlan[];
  onSavePlan: (
    plan: Omit<LearningPlan, 'id' | 'ownerId' | 'completedTaskIds' | 'totalTasks' | 'createdAt' | 'updatedAt'>,
  ) => Promise<LearningPlan>;
  onToggleTask: (planId: string, taskId: string) => Promise<void>;
  onDeletePlan: (planId: string) => Promise<void>;
  onOpenChat: (intent: ChatLaunchIntent) => void;
}

export function LearningPlansPage({
  profile,
  plans,
  onSavePlan,
  onToggleTask,
  onDeletePlan,
  onOpenChat,
}: LearningPlansPageProps) {
  const [showBuilder, setShowBuilder] = useState(plans.length === 0);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(plans[0]?.id ?? null);

  const [goal, setGoal] = useState('');
  const [currentLevel, setCurrentLevel] = useState<TeachingMode>(profile.learningLevel || 'Intermediate');
  const [language, setLanguage] = useState<LanguageCode>(profile.preferredLanguage || 'en');
  const [dailyMinutes, setDailyMinutes] = useState<number>(profile.dailyGoalMinutes || 45);
  const [weeks, setWeeks] = useState<number>(4);
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>(['Language Learning', 'Mathematics']);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const allSubjects = useMemo(() => {
    const names = BUILT_IN_SUBJECTS.map((s) => s.name);
    for (const c of profile.customSubjects) {
      if (!names.includes(c)) names.push(c);
    }
    return names;
  }, [profile.customSubjects]);

  const activePlan = plans.find((p) => p.id === selectedPlanId) ?? plans[0] ?? null;

  const toggleSubject = (name: string) => {
    setSelectedSubjects((prev) =>
      prev.includes(name) ? prev.filter((s) => s !== name) : prev.length < 10 ? [...prev, name] : prev,
    );
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const validationErr = validatePlanInput(goal, selectedSubjects, dailyMinutes);
    if (validationErr) {
      setError(validationErr);
      return;
    }
    setGenerating(true);
    try {
      const generated = await generateLearningPlan({
        goal: goal.trim(),
        currentLevel,
        language,
        dailyMinutes,
        weeks,
        subjects: selectedSubjects,
      });
      const saved = await onSavePlan(generated);
      setSelectedPlanId(saved.id);
      setShowBuilder(false);
      setGoal('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate learning plan.');
    } finally {
      setGenerating(false);
    }
  };

  const completion = activePlan ? computePlanCompletion(activePlan) : null;
  const planDir = activePlan && isRtlLanguage(activePlan.language) ? 'rtl' : 'ltr';

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
            Personalized Learning Plans
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Share your goal, level, language, daily study time, and subjects to generate a realistic daily and weekly schedule.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowBuilder((v) => !v)}
          className="inline-flex items-center gap-1.5 self-start rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 sm:self-auto whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>{showBuilder ? 'Close builder' : 'New learning plan'}</span>
        </button>
      </div>

      {showBuilder && (
        <form onSubmit={handleGenerate} noValidate className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Tell your AI teacher about your goal
          </h2>

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div className="md:col-span-2 lg:col-span-4">
              <label htmlFor="plan-goal" className="block text-sm font-medium text-slate-800 dark:text-slate-200">
                Learning goal
              </label>
              <textarea
                id="plan-goal"
                rows={2}
                value={goal}
                onChange={(e) => {
                  setGoal(e.target.value);
                  setError(null);
                }}
                placeholder="e.g. Build conversational Arabic for travel and strengthen algebra before my semester exams."
                maxLength={500}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white p-3 text-sm focus:border-blue-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div>
              <label htmlFor="plan-level" className="block text-sm font-medium text-slate-800 dark:text-slate-200">
                Current level
              </label>
              <select
                id="plan-level"
                value={currentLevel}
                onChange={(e) => setCurrentLevel(e.target.value as TeachingMode)}
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                {TEACHING_MODES.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="plan-lang" className="block text-sm font-medium text-slate-800 dark:text-slate-200">
                Preferred language
              </label>
              <select
                id="plan-lang"
                value={language}
                onChange={(e) => setLanguage(e.target.value as LanguageCode)}
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>{formatLanguageLabel(l)}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="plan-minutes" className="block text-sm font-medium text-slate-800 dark:text-slate-200">
                Daily study time ({dailyMinutes} min)
              </label>
              <input
                id="plan-minutes"
                type="range"
                min={15}
                max={180}
                step={15}
                value={dailyMinutes}
                onChange={(e) => setDailyMinutes(Number(e.target.value))}
                className="mt-3 w-full accent-blue-700"
              />
            </div>

            <div>
              <label htmlFor="plan-weeks" className="block text-sm font-medium text-slate-800 dark:text-slate-200">
                Duration
              </label>
              <select
                id="plan-weeks"
                value={weeks}
                onChange={(e) => setWeeks(Number(e.target.value))}
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-950"
              >
                {[2, 4, 6, 8].map((w) => (
                  <option key={w} value={w}>{w} weeks</option>
                ))}
              </select>
            </div>
          </div>

          <fieldset className="mt-5">
            <legend className="text-sm font-medium text-slate-800 dark:text-slate-200">
              Subjects of interest ({selectedSubjects.length} selected)
            </legend>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {allSubjects.map((name) => {
                const checked = selectedSubjects.includes(name);
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => toggleSubject(name)}
                    aria-pressed={checked}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                      checked
                        ? 'border-blue-700 bg-blue-50 text-blue-800 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-200'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {name}
                  </button>
                );
              })}
            </div>
          </fieldset>

          {error && (
            <div role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200">
              {error}
            </div>
          )}

          <div className="mt-6">
            <button
              type="submit"
              disabled={generating}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60"
            >
              {generating && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{generating ? 'Building your schedule...' : 'Generate personalized plan'}</span>
            </button>
          </div>
        </form>
      )}

      {plans.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {plans.map((p) => {
            const active = p.id === activePlan?.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedPlanId(p.id)}
                className={`rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors ${
                  active
                    ? 'border-blue-700 bg-blue-50 text-blue-800 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-200'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                {p.title}
              </button>
            );
          })}
        </div>
      )}

      {activePlan && completion ? (
        <div dir={planDir} className="space-y-6">
          <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {activePlan.currentLevel} · {activePlan.dailyMinutes} min/day · {activePlan.weeks} weeks · {getLanguageName(activePlan.language)}
                </p>
                <h2 className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white">
                  {activePlan.title}
                </h2>
                <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {activePlan.summary}
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await onDeletePlan(activePlan.id);
                  setSelectedPlanId(null);
                }}
                aria-label={`Delete plan ${activePlan.title}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:border-red-300 hover:text-red-700 dark:border-slate-700 dark:text-slate-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete plan</span>
              </button>
            </div>

            <div className="mt-5">
              <div className="flex justify-between text-xs text-slate-600 tabular-nums dark:text-slate-400">
                <span>Weekly task progress</span>
                <span>{completion.completed} of {completion.total} tasks ({completion.percentage}%)</span>
              </div>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-emerald-600 transition-all duration-300 dark:bg-emerald-500"
                  style={{ width: `${completion.percentage}%` }}
                />
              </div>
            </div>
          </section>

          {/* Daily Routine */}
          {activePlan.dailyRoutine.length > 0 && (
            <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Daily routine ({activePlan.dailyMinutes} min)
              </h3>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {activePlan.dailyRoutine.map((slot, i) => (
                  <div key={i} className="border-t border-slate-200 pt-3 dark:border-slate-800">
                    <p className="font-mono text-xs text-blue-700 tabular-nums dark:text-blue-400">
                      {slot.slot} · {slot.durationMinutes}m
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">{slot.activity}</p>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{slot.focus}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Weekly Schedule */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Weekly schedule
            </h3>
            <div className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
              {activePlan.weeklySchedule.map((day) => (
                <div key={day.day} className="py-4 first:pt-2 last:pb-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-white">{day.day}</h4>
                    <span className="text-xs text-slate-500 dark:text-slate-400">{day.focusSubject}</span>
                  </div>
                  <ul className="mt-2.5 space-y-2">
                    {day.tasks.map((task) => {
                      const done = activePlan.completedTaskIds.includes(task.id);
                      return (
                        <li key={task.id} className="flex items-start justify-between gap-3">
                          <label className="flex cursor-pointer items-start gap-3 text-sm">
                            <input
                              type="checkbox"
                              checked={done}
                              onChange={() => void onToggleTask(activePlan.id, task.id)}
                              className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-blue-700"
                            />
                            <span className={done ? 'line-through text-slate-400 dark:text-slate-500' : 'text-slate-800 dark:text-slate-200'}>
                              {task.title}
                              <span className="ms-2 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                                ({task.minutes}m · {task.type})
                              </span>
                            </span>
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              onOpenChat({
                                subject: day.focusSubject,
                                mode: activePlan.currentLevel,
                                responseLanguage: activePlan.language,
                                prompt: `Guide me through this study task from my learning plan: "${task.title}" (${task.minutes} minutes, focus: ${day.focusSubject}).`,
                                autoSend: true,
                              })
                            }
                            className="shrink-0 text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
                          >
                            Start in chat
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          </section>

          {/* Milestones */}
          {activePlan.milestones.length > 0 && (
            <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Weekly milestones
              </h3>
              <ol className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                {activePlan.milestones.map((m) => (
                  <li key={m.week} className="border-t border-slate-200 pt-3 dark:border-slate-800">
                    <p className="font-mono text-xs font-medium text-slate-500 tabular-nums dark:text-slate-400">
                      Week {m.week}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">{m.target}</p>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">Checkpoint: {m.checkpoint}</p>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
      ) : (
        !showBuilder && (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              You have not created a learning plan yet. Click "New learning plan" above to build one tailored to your schedule.
            </p>
          </div>
        )
      )}
    </div>
  );
}
