import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Loader2,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  ChatLaunchIntent,
  GuidedLesson,
  LanguageCode,
  QuizLaunchIntent,
  SubjectCategory,
  TeachingMode,
  UserProfile,
} from '../types/app';
import { generateGuidedLesson } from '../lib/apiClient';
import { BUILT_IN_SUBJECTS, formatLanguageLabel, getLanguageName, LANGUAGES, TEACHING_MODES } from '../lib/constants';
import { isRtlLanguage, validateCustomSubject } from '../lib/learningLogic';

interface SubjectLearningPageProps {
  profile: UserProfile;
  onUpdateCustomSubjects: (next: string[]) => Promise<void>;
  onOpenChat: (intent: ChatLaunchIntent) => void;
  onOpenQuiz: (intent: QuizLaunchIntent) => void;
  onSaveLesson: (payload: {
    title: string;
    subject: string;
    language: LanguageCode;
    mode: TeachingMode;
    content: string;
  }) => Promise<void>;
  onCompleteLesson: (subject: string, language: LanguageCode) => Promise<void>;
}

export function SubjectLearningPage({
  profile,
  onUpdateCustomSubjects,
  onOpenChat,
  onOpenQuiz,
  onSaveLesson,
  onCompleteLesson,
}: SubjectLearningPageProps) {
  const [search, setSearch] = useState('');
  const [newSubject, setNewSubject] = useState('');
  const [subjectError, setSubjectError] = useState<string | null>(null);
  const [selectedSubject, setSelectedSubject] = useState<SubjectCategory | null>(null);

  const [lessonLang, setLessonLang] = useState<LanguageCode>(profile.preferredLanguage || 'en');
  const [lessonMode, setLessonMode] = useState<TeachingMode>(profile.learningLevel || 'Intermediate');
  const [topicInput, setTopicInput] = useState('');
  const [loadingLesson, setLoadingLesson] = useState(false);
  const [lessonError, setLessonError] = useState<string | null>(null);
  const [lesson, setLesson] = useState<GuidedLesson | null>(null);
  const [revealedAnswers, setRevealedAnswers] = useState<Record<number, boolean>>({});
  const [saved, setSaved] = useState(false);
  const [completed, setCompleted] = useState(false);

  const allCategories = useMemo<SubjectCategory[]>(() => {
    const custom: SubjectCategory[] = profile.customSubjects.map((name) => ({
      id: `custom-${name.toLowerCase().replace(/\s+/g, '-')}`,
      name,
      description: 'Custom subject added by you. Generate guided lessons, run quizzes, or start an AI tutoring chat on any topic.',
      starterTopics: [
        `Foundations of ${name}`,
        `Key terminology in ${name}`,
        `Practical examples in ${name}`,
        `Common challenges in ${name}`,
      ],
      isCustom: true,
    }));
    return [...BUILT_IN_SUBJECTS, ...custom];
  }, [profile.customSubjects]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return allCategories;
    return allCategories.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.starterTopics.some((t) => t.toLowerCase().includes(q)),
    );
  }, [allCategories, search]);

  const handleAddCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubjectError(null);
    const err = validateCustomSubject(
      newSubject,
      allCategories.map((c) => c.name),
    );
    if (err) {
      setSubjectError(err);
      return;
    }
    const clean = newSubject.trim();
    await onUpdateCustomSubjects([...profile.customSubjects, clean]);
    setNewSubject('');
  };

  const handleRemoveCustom = async (name: string) => {
    await onUpdateCustomSubjects(profile.customSubjects.filter((s) => s !== name));
    if (selectedSubject?.name === name) {
      setSelectedSubject(null);
      setLesson(null);
    }
  };

  const handleGenerateLesson = async (topicOverride?: string, langOverride?: LanguageCode) => {
    if (!selectedSubject) return;
    const topic = (topicOverride ?? topicInput).trim();
    if (!topic) {
      setLessonError('Choose a starter topic or type your own topic.');
      return;
    }
    const targetLang = langOverride ?? lessonLang;
    setLessonError(null);
    setLoadingLesson(true);
    setSaved(false);
    setCompleted(false);
    setRevealedAnswers({});
    try {
      const generated = await generateGuidedLesson({
        subject: selectedSubject.name,
        topic,
        language: targetLang,
        mode: lessonMode,
      });
      setLesson(generated);
      setTopicInput(topic);
    } catch (err) {
      setLessonError(err instanceof Error ? err.message : 'Unable to generate lesson.');
    } finally {
      setLoadingLesson(false);
    }
  };

  const lessonToMarkdown = (l: GuidedLesson): string => {
    const concepts = l.keyConcepts.map((c) => `### ${c.heading}\n${c.explanation}`).join('\n\n');
    const steps = l.stepByStepWalkthrough.map((s, i) => `${i + 1}. ${s}`).join('\n');
    return `## Overview\n${l.overview}\n\n${concepts}\n\n## Real-Life Example\n${l.realLifeExample}\n\n## Step-by-Step Walkthrough\n${steps}\n\n## Summary\n${l.summary}`;
  };

  if (selectedSubject) {
    const dir = isRtlLanguage(lesson?.language ?? lessonLang) ? 'rtl' : 'ltr';
    return (
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => {
            setSelectedSubject(null);
            setLesson(null);
            setLessonError(null);
            setTopicInput('');
          }}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
          <span>Back to all subjects</span>
        </button>

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {selectedSubject.isCustom ? 'Custom subject' : 'Core subject'}
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              {selectedSubject.name}
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
              {selectedSubject.description}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onOpenChat({ subject: selectedSubject.name, mode: lessonMode, responseLanguage: lessonLang })}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              Open in AI Chat
            </button>
            <button
              type="button"
              onClick={() =>
                onOpenQuiz({
                  subject: selectedSubject.name,
                  topic: topicInput.trim() || selectedSubject.starterTopics[0],
                  difficulty: lessonMode,
                  language: lessonLang,
                })
              }
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              Generate Quiz
            </button>
          </div>
        </div>

        {/* Lesson Builder */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label htmlFor="subject-lang" className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Language
              </label>
              <select
                id="subject-lang"
                value={lessonLang}
                onChange={(e) => setLessonLang(e.target.value as LanguageCode)}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-800"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>{formatLanguageLabel(l)}</option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              {TEACHING_MODES.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setLessonMode(m)}
                  className={`rounded-md px-3 py-1 text-xs font-medium ${
                    lessonMode === m
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {selectedSubject.starterTopics.map((topic) => (
              <button
                key={topic}
                type="button"
                onClick={() => void handleGenerateLesson(topic)}
                disabled={loadingLesson}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-blue-600 hover:text-blue-700 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300"
              >
                {topic}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleGenerateLesson();
            }}
            className="mt-4 flex flex-col gap-3 sm:flex-row"
          >
            <label htmlFor="custom-lesson-topic" className="sr-only">Topic to study</label>
            <input
              id="custom-lesson-topic"
              type="text"
              value={topicInput}
              onChange={(e) => setTopicInput(e.target.value)}
              placeholder={`Enter any ${selectedSubject.name} topic...`}
              maxLength={160}
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            <button
              type="submit"
              disabled={loadingLesson}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap"
            >
              {loadingLesson && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Generate guided lesson</span>
            </button>
          </form>

          {lessonError && (
            <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-400">
              {lessonError}
            </p>
          )}
        </section>

        {loadingLesson && (
          <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-16 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Writing your {lessonMode.toLowerCase()} lesson in {getLanguageName(lessonLang)}...</span>
          </div>
        )}

        {lesson && !loadingLesson && (
          <article dir={dir} className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-800">
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {lesson.subject} · {lesson.mode} · {getLanguageName(lesson.language)}
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white">
                  {lesson.title}
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2" dir="ltr">
                <button
                  type="button"
                  disabled={saved}
                  onClick={async () => {
                    await onSaveLesson({
                      title: lesson.title,
                      subject: lesson.subject,
                      language: lesson.language,
                      mode: lesson.mode,
                      content: lessonToMarkdown(lesson),
                    });
                    setSaved(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:text-emerald-700 dark:border-slate-700 dark:text-slate-100"
                >
                  {saved ? <BookmarkCheck className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
                  <span>{saved ? 'Saved' : 'Save lesson'}</span>
                </button>
                <button
                  type="button"
                  disabled={completed}
                  onClick={async () => {
                    await onCompleteLesson(lesson.subject, lesson.language);
                    setCompleted(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-70"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>{completed ? 'Completed (+10 min)' : 'Mark complete'}</span>
                </button>
              </div>
            </div>

            <p className="text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">{lesson.overview}</p>

            <div className="space-y-4">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">Key concepts</h3>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {lesson.keyConcepts.map((concept) => (
                  <div key={concept.heading} className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60">
                    <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-white">{concept.heading}</h4>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">{concept.explanation}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-slate-200 pt-5 dark:border-slate-800">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">Real-life example</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">{lesson.realLifeExample}</p>
            </div>

            <div className="border-t border-slate-200 pt-5 dark:border-slate-800">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">Step-by-step walkthrough</h3>
              <ol className="mt-2 list-decimal ps-5 space-y-2 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
                {lesson.stepByStepWalkthrough.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </div>

            <div className="border-t border-slate-200 pt-5 dark:border-slate-800">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">Summary</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">{lesson.summary}</p>
            </div>

            {lesson.checkQuestions?.length > 0 && (
              <div className="border-t border-slate-200 pt-5 dark:border-slate-800">
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">Quick check</h3>
                <ul className="mt-3 space-y-3">
                  {lesson.checkQuestions.map((cq, idx) => (
                    <li key={idx} className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                      <p className="text-sm font-medium text-slate-900 dark:text-white">{cq.question}</p>
                      {revealedAnswers[idx] ? (
                        <p className="mt-2 text-sm text-emerald-800 dark:text-emerald-300">{cq.answer}</p>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setRevealedAnswers((prev) => ({ ...prev, [idx]: true }))}
                          className="mt-2 text-xs font-medium text-blue-700 underline underline-offset-2 dark:text-blue-400"
                        >
                          Show answer
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </article>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
            Subject Learning
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Explore 11 core categories or add your own custom subjects for guided lessons, quizzes, and live tutoring.
          </p>
        </div>
        <div className="w-full sm:w-64">
          <label htmlFor="subject-search" className="sr-only">Search subjects</label>
          <input
            id="subject-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search subjects or topics..."
            className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm dark:border-slate-700 dark:bg-slate-900"
          />
        </div>
      </div>

      {/* Add Custom Subject */}
      <form onSubmit={handleAddCustom} className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <label htmlFor="new-custom-subject" className="block text-sm font-medium text-slate-900 dark:text-white">
          Add a custom subject
        </label>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row">
          <input
            id="new-custom-subject"
            type="text"
            value={newSubject}
            onChange={(e) => {
              setNewSubject(e.target.value);
              setSubjectError(null);
            }}
            placeholder="e.g. Organic Chemistry, Microeconomics, UX Design, Islamic History..."
            maxLength={80}
            className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Add subject</span>
          </button>
        </div>
        {subjectError && (
          <p role="alert" className="mt-2 text-xs text-red-700 dark:text-red-400">
            {subjectError}
          </p>
        )}
      </form>

      {/* Subject Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          No subjects match "{search}". You can add it above as a custom subject.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((sub) => (
            <article key={sub.id} className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    {sub.name}
                  </h2>
                  {sub.isCustom && (
                    <button
                      type="button"
                      onClick={() => void handleRemoveCustom(sub.name)}
                      aria-label={`Remove custom subject ${sub.name}`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded text-slate-400 hover:bg-slate-100 hover:text-red-600 dark:hover:bg-slate-800"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {sub.description}
                </p>
                <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                  {sub.starterTopics.slice(0, 2).join(' · ')}
                </p>
              </div>
              <div className="mt-5 flex items-center gap-2 border-t border-slate-100 pt-3.5 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setSelectedSubject(sub)}
                  className="rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800"
                >
                  Open lessons
                </button>
                <button
                  type="button"
                  onClick={() => onOpenChat({ subject: sub.name })}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Ask tutor
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
