import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Loader2, Square, Trash2, Volume2 } from 'lucide-react';
import type { ChatLaunchIntent, LanguageCode, SavedLesson, UserProfile } from '../types/app';
import { translateText } from '../lib/apiClient';
import { getLanguageName, LANGUAGES } from '../lib/constants';
import { filterSavedLessons, isRtlLanguage } from '../lib/learningLogic';
import { useSpeechPlayback } from '../hooks/useVoice';
import { MarkdownContent } from '../components/MarkdownContent';

interface SavedLessonsPageProps {
  profile: UserProfile;
  lessons: SavedLesson[];
  onUpdateLesson: (id: string, patch: Partial<Pick<SavedLesson, 'notes' | 'content' | 'language' | 'title'>>) => Promise<void>;
  onDeleteLesson: (id: string) => Promise<void>;
  onOpenChat: (intent: ChatLaunchIntent) => void;
}

export function SavedLessonsPage({
  profile,
  lessons,
  onUpdateLesson,
  onDeleteLesson,
  onOpenChat,
}: SavedLessonsPageProps) {
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [langFilter, setLangFilter] = useState('all');
  const [selectedId, setSelectedId] = useState<string | null>(lessons[0]?.id ?? null);

  const [notesDraft, setNotesDraft] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesSaved, setNotesSaved] = useState(false);

  const [translateTarget, setTranslateTarget] = useState<LanguageCode>(profile.preferredLanguage || 'en');
  const [translating, setTranslating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const speech = useSpeechPlayback();

  const subjects = useMemo(
    () => Array.from(new Set(lessons.map((l) => l.subject))).sort(),
    [lessons],
  );

  const filtered = useMemo(
    () => filterSavedLessons(lessons, search, subjectFilter, langFilter),
    [lessons, search, subjectFilter, langFilter],
  );

  const activeLesson = filtered.find((l) => l.id === selectedId) ?? filtered[0] ?? null;

  useEffect(() => {
    setNotesDraft(activeLesson?.notes ?? '');
    setNotesSaved(false);
    setConfirmDeleteId(null);
    setError(null);
  }, [activeLesson?.id, activeLesson?.notes]);

  const handleSaveNotes = async () => {
    if (!activeLesson) return;
    setSavingNotes(true);
    setError(null);
    try {
      await onUpdateLesson(activeLesson.id, { notes: notesDraft });
      setNotesSaved(true);
      setTimeout(() => setNotesSaved(false), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save notes.');
    } finally {
      setSavingNotes(false);
    }
  };

  const handleTranslateLesson = async () => {
    if (!activeLesson) return;
    if (translateTarget === activeLesson.language) {
      setError('Select a different target language to translate this lesson.');
      return;
    }
    setTranslating(true);
    setError(null);
    try {
      const res = await translateText({
        text: activeLesson.content.slice(0, 7500),
        sourceLanguage: activeLesson.language,
        targetLanguage: translateTarget,
      });
      await onUpdateLesson(activeLesson.id, {
        content: res.translatedText,
        language: translateTarget,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not translate this lesson.');
    } finally {
      setTranslating(false);
    }
  };

  const handleCopy = async () => {
    if (!activeLesson) return;
    try {
      await navigator.clipboard.writeText(`${activeLesson.title}\n\n${activeLesson.content}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Clipboard copy is unavailable.');
    }
  };

  const handleDelete = async (id: string) => {
    await onDeleteLesson(id);
    setConfirmDeleteId(null);
    if (selectedId === id) setSelectedId(null);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
          Saved Lessons
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
          Review bookmarked tutor explanations and guided lessons, add personal notes, translate into any language, or listen aloud.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-[200px] flex-1">
          <label htmlFor="saved-search" className="sr-only">Search saved lessons</label>
          <input
            id="saved-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, subject, content, or notes..."
            className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm dark:border-slate-700 dark:bg-slate-900"
          />
        </div>
        <label htmlFor="saved-subject-filter" className="sr-only">Filter by subject</label>
        <select
          id="saved-subject-filter"
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value)}
          className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
        >
          <option value="all">All subjects</option>
          {subjects.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <label htmlFor="saved-lang-filter" className="sr-only">Filter by language</label>
        <select
          id="saved-lang-filter"
          value={langFilter}
          onChange={(e) => setLangFilter(e.target.value)}
          className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
        >
          <option value="all">All languages</option>
          {LANGUAGES.map((l) => (
            <option key={l.code} value={l.code}>{l.name}</option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {lessons.length === 0
              ? 'No saved lessons yet. Click "Save explanation" in AI Teacher Chat or "Save lesson" inside Subject Learning to build your library.'
              : 'No saved lessons match your current search or filters.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* List */}
          <div className="space-y-2 lg:col-span-4">
            {filtered.map((item) => {
              const active = item.id === activeLesson?.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`w-full rounded-xl border p-4 text-start transition-colors ${
                    active
                      ? 'border-blue-700 bg-blue-50/60 dark:border-blue-500 dark:bg-blue-950/40'
                      : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900'
                  }`}
                >
                  <p className="line-clamp-2 font-display text-sm font-semibold text-slate-900 dark:text-white">
                    {item.title}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {item.subject} · {getLanguageName(item.language)} · {item.mode}
                  </p>
                  <p className="mt-1 font-mono text-[11px] tabular-nums text-slate-400 dark:text-slate-500">
                    {item.updatedAt.slice(0, 10)}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Detail reader */}
          {activeLesson && (
            <article className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 sm:p-8 lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
              <div className="border-b border-slate-200 pb-5 dark:border-slate-800">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {activeLesson.subject} · {getLanguageName(activeLesson.language)} · {activeLesson.mode}
                </p>
                <h2 className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white">
                  {activeLesson.title}
                </h2>

                <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      void speech.speak(
                        activeLesson.id,
                        activeLesson.content,
                        activeLesson.language,
                        profile.voiceName,
                        profile.voiceSpeed,
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                  >
                    {speech.loadingId === activeLesson.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : speech.speakingId === activeLesson.id ? (
                      <Square className="h-3.5 w-3.5" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5" />
                    )}
                    <span>{speech.speakingId === activeLesson.id ? 'Stop' : 'Listen'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleCopy()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onOpenChat({
                        subject: activeLesson.subject,
                        mode: activeLesson.mode,
                        responseLanguage: activeLesson.language,
                        prompt: `Let's continue studying my saved lesson titled "${activeLesson.title}". Ask me one review question to check what I remember.`,
                        contextHint: activeLesson.content.slice(0, 450),
                        autoSend: true,
                      })
                    }
                    className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-blue-700 hover:bg-slate-50 dark:border-slate-700 dark:text-blue-400"
                  >
                    Continue in chat
                  </button>

                  {confirmDeleteId === activeLesson.id ? (
                    <div className="ms-auto flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleDelete(activeLesson.id)}
                        className="rounded-lg bg-red-600 px-3 py-1.5 font-medium text-white hover:bg-red-700"
                      >
                        Confirm delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-600 dark:border-slate-700 dark:text-slate-300"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(activeLesson.id)}
                      className="ms-auto inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-medium text-slate-500 hover:bg-slate-100 hover:text-red-600 dark:hover:bg-slate-800"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete</span>
                    </button>
                  )}
                </div>

                {/* Translate bar */}
                <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                  <label htmlFor="translate-saved-lang" className="text-slate-500 dark:text-slate-400">
                    Translate lesson to
                  </label>
                  <select
                    id="translate-saved-lang"
                    value={translateTarget}
                    onChange={(e) => setTranslateTarget(e.target.value as LanguageCode)}
                    className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                  >
                    {LANGUAGES.map((l) => (
                      <option key={l.code} value={l.code}>{l.name}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={translating}
                    onClick={() => void handleTranslateLesson()}
                    className="inline-flex h-8 items-center gap-1.5 rounded-md bg-slate-900 px-3 font-medium text-white hover:bg-slate-800 disabled:opacity-60 dark:bg-slate-100 dark:text-slate-900"
                  >
                    {translating && <Loader2 className="h-3 w-3 animate-spin" />}
                    <span>Translate</span>
                  </button>
                </div>

                {(error || speech.voiceError) && (
                  <p role="alert" className="mt-3 text-xs text-red-700 dark:text-red-400">
                    {error || speech.voiceError}
                  </p>
                )}
              </div>

              <MarkdownContent
                content={activeLesson.content}
                dir={isRtlLanguage(activeLesson.language) ? 'rtl' : 'ltr'}
              />

              {/* Personal notes */}
              <div className="border-t border-slate-200 pt-5 dark:border-slate-800">
                <label htmlFor="lesson-notes" className="block text-sm font-semibold text-slate-900 dark:text-white">
                  Personal study notes
                </label>
                <textarea
                  id="lesson-notes"
                  rows={3}
                  value={notesDraft}
                  onChange={(e) => {
                    setNotesDraft(e.target.value);
                    setNotesSaved(false);
                  }}
                  placeholder="Write mnemonics, formulas, or follow-up questions to review later..."
                  maxLength={4000}
                  className="mt-2 w-full rounded-lg border border-slate-300 bg-white p-3 text-sm focus:border-blue-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                />
                <div className="mt-2.5 flex items-center gap-3">
                  <button
                    type="button"
                    disabled={savingNotes || notesDraft === activeLesson.notes}
                    onClick={() => void handleSaveNotes()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-50"
                  >
                    {savingNotes && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>Save notes</span>
                  </button>
                  {notesSaved && (
                    <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">Notes saved</span>
                  )}
                </div>
              </div>
            </article>
          )}
        </div>
      )}
    </div>
  );
}
