import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';
import type {
  ChatLaunchIntent,
  GeneratedQuiz,
  GradedQuestionResult,
  LanguageCode,
  QuizAttempt,
  QuizLaunchIntent,
  QuizQuestionType,
  TeachingMode,
  UserProfile,
} from '../types/app';
import { generateQuiz, gradeQuizOpenAnswers } from '../lib/apiClient';
import { BUILT_IN_SUBJECTS, formatLanguageLabel, getLanguageName, LANGUAGES, TEACHING_MODES } from '../lib/constants';
import { isRtlLanguage, scoreObjectiveQuiz, validateQuizInput } from '../lib/learningLogic';

interface QuizCenterPageProps {
  profile: UserProfile;
  quizAttempts: QuizAttempt[];
  launchIntent: QuizLaunchIntent | null;
  onConsumeIntent: () => void;
  onSaveAttempt: (attempt: Omit<QuizAttempt, 'id' | 'ownerId' | 'status' | 'createdAt'>) => Promise<void>;
  onLogStudy: (minutes: number, subject: string, language: LanguageCode, activityType: 'quiz') => Promise<void>;
  onOpenChat: (intent: ChatLaunchIntent) => void;
}

const QUESTION_TYPES: Array<{ id: QuizQuestionType; label: string }> = [
  { id: 'mixed', label: 'Mixed formats' },
  { id: 'mcq', label: 'Multiple choice' },
  { id: 'true_false', label: 'True / False' },
  { id: 'fill_blank', label: 'Fill in the blank' },
  { id: 'short_answer', label: 'Short answer' },
];

export function QuizCenterPage({
  profile,
  quizAttempts,
  launchIntent,
  onConsumeIntent,
  onSaveAttempt,
  onLogStudy,
  onOpenChat,
}: QuizCenterPageProps) {
  const [topic, setTopic] = useState('');
  const [subject, setSubject] = useState('General Knowledge');
  const [quizLang, setQuizLang] = useState<LanguageCode>(profile.preferredLanguage || 'en');
  const [expLang, setExpLang] = useState<LanguageCode>(profile.preferredLanguage || 'en');
  const [difficulty, setDifficulty] = useState<TeachingMode>(profile.learningLevel || 'Intermediate');
  const [questionType, setQuestionType] = useState<QuizQuestionType>('mixed');
  const [count, setCount] = useState(5);

  const [generating, setGenerating] = useState(false);
  const [grading, setGrading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [activeQuiz, setActiveQuiz] = useState<GeneratedQuiz | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [shownHints, setShownHints] = useState<Record<string, boolean>>({});

  const [review, setReview] = useState<{
    results: GradedQuestionResult[];
    score: number;
    total: number;
    percentage: number;
    summaryFeedback: string;
    improvementSuggestions: string[];
  } | null>(null);

  const allSubjects = useMemo(() => {
    const names = BUILT_IN_SUBJECTS.map((s) => s.name);
    for (const c of profile.customSubjects) {
      if (!names.includes(c)) names.push(c);
    }
    return names;
  }, [profile.customSubjects]);

  useEffect(() => {
    if (!launchIntent) return;
    if (launchIntent.topic) setTopic(launchIntent.topic);
    if (launchIntent.subject) setSubject(launchIntent.subject);
    if (launchIntent.language) {
      setQuizLang(launchIntent.language);
      setExpLang(launchIntent.language);
    }
    if (launchIntent.difficulty) setDifficulty(launchIntent.difficulty);
    setActiveQuiz(null);
    setReview(null);
    onConsumeIntent();
  }, [launchIntent, onConsumeIntent]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const validationErr = validateQuizInput(topic, count);
    if (validationErr) {
      setError(validationErr);
      return;
    }
    setGenerating(true);
    setReview(null);
    try {
      const generated = await generateQuiz({
        topic: topic.trim(),
        subject,
        language: quizLang,
        explanationLanguage: expLang,
        difficulty,
        questionType,
        count,
      });
      if (!generated.questions || generated.questions.length === 0) {
        throw new Error('No questions were generated. Try rephrasing your topic.');
      }
      setActiveQuiz(generated);
      setCurrentIdx(0);
      setAnswers({});
      setShownHints({});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate quiz.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSubmitQuiz = async () => {
    if (!activeQuiz || grading) return;
    setError(null);
    setGrading(true);
    try {
      const base = scoreObjectiveQuiz(activeQuiz.questions, answers);
      const finalResults = base.results.map((r) => ({ ...r }));
      let totalCorrect = base.objectiveCorrect;
      let summaryFeedback = `You answered ${totalCorrect} out of ${activeQuiz.questions.length} questions accurately.`;
      let improvementSuggestions: string[] = [];

      try {
        const aiGrade = await gradeQuizOpenAnswers({
          topic: activeQuiz.topic,
          explanationLanguage: activeQuiz.explanationLanguage,
          objectiveSummary: `${totalCorrect}/${activeQuiz.questions.length} matched directly before reviewing ${base.needsAiReview.length} open-ended responses.`,
          items: base.needsAiReview.map((q) => ({
            questionId: q.id,
            prompt: q.prompt,
            expected: q.correctAnswer,
            studentAnswer: answers[q.id] ?? '',
          })),
        });
        for (const g of aiGrade.grades ?? []) {
          const match = finalResults.find((r) => r.questionId === g.questionId);
          if (match) {
            if (!match.isCorrect && g.isCorrect) totalCorrect += 1;
            match.isCorrect = g.isCorrect;
            match.feedback = g.feedback;
          }
        }
        if (aiGrade.summaryFeedback) summaryFeedback = aiGrade.summaryFeedback;
        if (Array.isArray(aiGrade.improvementSuggestions)) {
          improvementSuggestions = aiGrade.improvementSuggestions;
        }
      } catch {
        // Keep deterministic grading if secondary feedback call fails
        improvementSuggestions = [
          'Review the explanations for any missed items below.',
          'Ask your AI teacher for a step-by-step walkthrough of the toughest question.',
        ];
      }

      const total = activeQuiz.questions.length;
      const percentage = Math.round((totalCorrect / Math.max(1, total)) * 100);

      setReview({
        results: finalResults,
        score: totalCorrect,
        total,
        percentage,
        summaryFeedback,
        improvementSuggestions,
      });

      await onSaveAttempt({
        title: activeQuiz.title,
        topic: activeQuiz.topic,
        subject: activeQuiz.subject,
        language: activeQuiz.language,
        difficulty: activeQuiz.difficulty,
        questionType: activeQuiz.questionType,
        score: totalCorrect,
        totalQuestions: total,
        percentage,
        summaryFeedback,
      });

      await onLogStudy(Math.max(3, total * 2), activeQuiz.subject, activeQuiz.language, 'quiz');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to grade quiz.');
    } finally {
      setGrading(false);
    }
  };

  const resetToBuilder = () => {
    setActiveQuiz(null);
    setReview(null);
    setAnswers({});
    setShownHints({});
    setError(null);
  };

  // Review screen
  if (activeQuiz && review) {
    const qDir = isRtlLanguage(activeQuiz.language) ? 'rtl' : 'ltr';
    const eDir = isRtlLanguage(activeQuiz.explanationLanguage) ? 'rtl' : 'ltr';
    return (
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Quiz completed · {activeQuiz.subject} · {activeQuiz.difficulty}
          </p>
          <h1 dir={qDir} className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white">
            {activeQuiz.title}
          </h1>

          <div className="mt-6 flex flex-wrap items-baseline gap-6 border-y border-slate-200 py-5 dark:border-slate-800">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Score</p>
              <p className="mt-1 font-display text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
                {review.score} / {review.total}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Accuracy</p>
              <p className="mt-1 font-display text-3xl font-bold tabular-nums text-blue-700 dark:text-blue-400">
                {review.percentage}%
              </p>
            </div>
          </div>

          <p dir={eDir} className="mt-5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            {review.summaryFeedback}
          </p>

          {review.improvementSuggestions.length > 0 && (
            <div className="mt-5">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Improvement suggestions
              </h2>
              <ul dir={eDir} className="mt-2 list-disc ps-5 space-y-1 text-sm text-slate-700 dark:text-slate-300">
                {review.improvementSuggestions.map((tip) => (
                  <li key={tip}>{tip}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={resetToBuilder}
              className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800"
            >
              Generate another quiz
            </button>
            <button
              type="button"
              onClick={() =>
                onOpenChat({
                  subject: activeQuiz.subject,
                  mode: activeQuiz.difficulty,
                  responseLanguage: activeQuiz.explanationLanguage,
                  prompt: `I just scored ${review.score}/${review.total} on a ${activeQuiz.difficulty.toLowerCase()} quiz about "${activeQuiz.topic}". Please help me review the trickiest concepts clearly.`,
                  autoSend: true,
                })
              }
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              Review with AI Teacher
            </button>
          </div>
        </div>

        <div className="space-y-4">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Answer breakdown
          </h2>
          {activeQuiz.questions.map((q, idx) => {
            const res = review.results.find((r) => r.questionId === q.id);
            const ok = Boolean(res?.isCorrect);
            return (
              <article key={q.id} className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-start justify-between gap-4">
                  <p dir={qDir} className="text-sm font-semibold text-slate-900 dark:text-white">
                    {idx + 1}. {q.prompt}
                  </p>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 text-xs font-medium ${
                      ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'
                    }`}
                  >
                    {ok ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                    <span>{ok ? 'Correct' : 'Needs review'}</span>
                  </span>
                </div>

                <dl className="mt-3 space-y-1.5 text-sm">
                  <div className="flex flex-wrap gap-2">
                    <dt className="text-slate-500 dark:text-slate-400">Your answer:</dt>
                    <dd dir={qDir} className="font-medium text-slate-900 dark:text-slate-100">
                      {res?.userAnswer?.trim() || 'Not answered'}
                    </dd>
                  </div>
                  {!ok && (
                    <div className="flex flex-wrap gap-2">
                      <dt className="text-slate-500 dark:text-slate-400">Expected answer:</dt>
                      <dd dir={qDir} className="font-medium text-emerald-700 dark:text-emerald-400">
                        {q.correctAnswer}
                      </dd>
                    </div>
                  )}
                </dl>

                <p dir={eDir} className="mt-3 border-t border-slate-100 pt-3 text-sm leading-relaxed text-slate-700 dark:border-slate-800 dark:text-slate-300">
                  {res?.feedback ? `${res.feedback} ` : ''}
                  {q.explanation}
                </p>
              </article>
            );
          })}
        </div>
      </div>
    );
  }

  // Active quiz runner
  if (activeQuiz) {
    const q = activeQuiz.questions[currentIdx];
    const total = activeQuiz.questions.length;
    const answeredCount = activeQuiz.questions.filter((item) => (answers[item.id] ?? '').trim().length > 0).length;
    const qDir = isRtlLanguage(activeQuiz.language) ? 'rtl' : 'ltr';
    const currentAnswer = answers[q.id] ?? '';

    const typeLabel =
      q.type === 'mcq'
        ? 'Multiple choice'
        : q.type === 'true_false'
          ? 'True / False'
          : q.type === 'fill_blank'
            ? 'Fill in the blank'
            : 'Short answer';

    return (
      <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {activeQuiz.subject} · {activeQuiz.difficulty} · {getLanguageName(activeQuiz.language)}
            </p>
            <h1 dir={qDir} className="mt-0.5 font-display text-xl font-bold text-slate-900 dark:text-white">
              {activeQuiz.title}
            </h1>
          </div>
          <button
            type="button"
            onClick={resetToBuilder}
            className="text-xs font-medium text-slate-600 underline underline-offset-2 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
          >
            Exit quiz
          </button>
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-xs text-slate-600 tabular-nums dark:text-slate-400">
            <span>Question {currentIdx + 1} of {total} · {typeLabel}</span>
            <span>{answeredCount} of {total} answered</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-blue-700 transition-all duration-200 dark:bg-blue-500"
              style={{ width: `${Math.round(((currentIdx + 1) / total) * 100)}%` }}
            />
          </div>
        </div>

        <section className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
          <h2 dir={qDir} className="font-display text-lg font-semibold leading-snug text-slate-900 dark:text-white">
            {q.prompt}
          </h2>

          <div className="mt-6">
            {q.type === 'mcq' || q.type === 'true_false' ? (
              <div className="space-y-2.5" role="radiogroup" aria-label="Answer options">
                {q.options.map((option) => {
                  const selected = currentAnswer === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      dir={qDir}
                      onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: option }))}
                      className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-start text-sm font-medium transition-colors ${
                        selected
                          ? 'border-blue-700 bg-blue-50 text-blue-900 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-100'
                          : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200'
                      }`}
                    >
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                          selected ? 'border-blue-700 bg-blue-700 dark:border-blue-400 dark:bg-blue-400' : 'border-slate-400'
                        }`}
                      >
                        {selected && <span className="h-1.5 w-1.5 rounded-full bg-white dark:bg-slate-950" />}
                      </span>
                      <span>{option}</span>
                    </button>
                  );
                })}
              </div>
            ) : q.type === 'fill_blank' ? (
              <div>
                <label htmlFor={`answer-${q.id}`} className="sr-only">Fill in the blank</label>
                <input
                  id={`answer-${q.id}`}
                  type="text"
                  dir={qDir}
                  value={currentAnswer}
                  onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                  placeholder="Type the missing word or phrase..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm focus:border-blue-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            ) : (
              <div>
                <label htmlFor={`answer-${q.id}`} className="sr-only">Short answer</label>
                <textarea
                  id={`answer-${q.id}`}
                  rows={4}
                  dir={qDir}
                  value={currentAnswer}
                  onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                  placeholder="Write your short answer in your own words..."
                  className="w-full rounded-lg border border-slate-300 bg-white p-4 text-sm focus:border-blue-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            )}
          </div>

          {q.hint && (
            <div className="mt-5">
              {shownHints[q.id] ? (
                <p dir={qDir} className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                  Hint: {q.hint}
                </p>
              ) : (
                <button
                  type="button"
                  onClick={() => setShownHints((prev) => ({ ...prev, [q.id]: true }))}
                  className="text-xs font-medium text-blue-700 underline underline-offset-2 dark:text-blue-400"
                >
                  Show hint
                </button>
              )}
            </div>
          )}

          {error && (
            <p role="alert" className="mt-4 text-sm text-red-700 dark:text-red-400">{error}</p>
          )}

          <div className="mt-8 flex items-center justify-between gap-3 border-t border-slate-100 pt-5 dark:border-slate-800">
            <button
              type="button"
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-100"
            >
              Previous
            </button>

            {currentIdx < total - 1 ? (
              <button
                type="button"
                onClick={() => setCurrentIdx((i) => Math.min(total - 1, i + 1))}
                className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800"
              >
                Next question
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleSubmitQuiz()}
                disabled={grading}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                {grading && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{grading ? 'Grading answers...' : 'Submit quiz'}</span>
              </button>
            )}
          </div>
        </section>
      </div>
    );
  }

  // Configurator + History
  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
          Quiz Center
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
          Generate tailored quizzes across multiple-choice, true/false, fill-in-the-blank, and short-answer formats with instant explanations and improvement suggestions.
        </p>
      </div>

      <form onSubmit={handleGenerate} noValidate className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          Create a new quiz
        </h2>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          <div className="md:col-span-2 lg:col-span-2">
            <label htmlFor="quiz-topic" className="block text-sm font-medium text-slate-800 dark:text-slate-200">
              Topic
            </label>
            <input
              id="quiz-topic"
              type="text"
              value={topic}
              onChange={(e) => {
                setTopic(e.target.value);
                setError(null);
              }}
              placeholder="e.g. Photosynthesis, Python dictionaries, Spanish past tense, World War I..."
              maxLength={160}
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm focus:border-blue-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label htmlFor="quiz-subject" className="block text-sm font-medium text-slate-800 dark:text-slate-200">
              Subject
            </label>
            <select
              id="quiz-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              {allSubjects.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="quiz-type" className="block text-sm font-medium text-slate-800 dark:text-slate-200">
              Question format
            </label>
            <select
              id="quiz-type"
              value={questionType}
              onChange={(e) => setQuestionType(e.target.value as QuizQuestionType)}
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              {QUESTION_TYPES.map((qt) => (
                <option key={qt.id} value={qt.id}>{qt.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="quiz-difficulty" className="block text-sm font-medium text-slate-800 dark:text-slate-200">
              Difficulty
            </label>
            <select
              id="quiz-difficulty"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as TeachingMode)}
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              {TEACHING_MODES.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="quiz-count" className="block text-sm font-medium text-slate-800 dark:text-slate-200">
              Number of questions
            </label>
            <select
              id="quiz-count"
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-950"
            >
              {[3, 5, 8, 10].map((n) => (
                <option key={n} value={n}>{n} questions</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="quiz-lang" className="block text-sm font-medium text-slate-800 dark:text-slate-200">
              Quiz language
            </label>
            <select
              id="quiz-lang"
              value={quizLang}
              onChange={(e) => setQuizLang(e.target.value as LanguageCode)}
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>{formatLanguageLabel(l)}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="quiz-exp-lang" className="block text-sm font-medium text-slate-800 dark:text-slate-200">
              Explanation language
            </label>
            <select
              id="quiz-exp-lang"
              value={expLang}
              onChange={(e) => setExpLang(e.target.value as LanguageCode)}
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>{formatLanguageLabel(l)}</option>
              ))}
            </select>
          </div>
        </div>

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
            <span>{generating ? 'Generating quiz...' : 'Generate quiz'}</span>
          </button>
        </div>
      </form>

      {/* Quiz History */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          Quiz history
        </h2>
        {quizAttempts.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
            Completed quizzes and scores appear here once you submit your first quiz above.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-start text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2.5 pe-4 text-start">Quiz</th>
                  <th className="py-2.5 pe-4 text-start">Subject</th>
                  <th className="py-2.5 pe-4 text-start">Language</th>
                  <th className="py-2.5 pe-4 text-start">Level</th>
                  <th className="py-2.5 pe-4 text-end">Score</th>
                  <th className="py-2.5 text-end">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {quizAttempts.map((attempt) => (
                  <tr key={attempt.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 pe-4 font-medium text-slate-900 dark:text-slate-100">{attempt.title}</td>
                    <td className="py-3 pe-4 text-slate-600 dark:text-slate-400">{attempt.subject}</td>
                    <td className="py-3 pe-4 text-slate-600 dark:text-slate-400">{getLanguageName(attempt.language)}</td>
                    <td className="py-3 pe-4 text-slate-600 dark:text-slate-400">{attempt.difficulty}</td>
                    <td className="py-3 pe-4 text-end font-mono tabular-nums text-slate-900 dark:text-white">
                      {attempt.score}/{attempt.totalQuestions} ({attempt.percentage}%)
                    </td>
                    <td className="py-3 text-end font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      {attempt.createdAt.slice(0, 10)}
                    </td>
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
