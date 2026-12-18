import React, { useState } from 'react';
import {
  ArrowLeftRight,
  Bookmark,
  Check,
  Loader2,
  Mic,
  Send,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import type {
  ConversationTurnResponse,
  LanguageCode,
  PronunciationFeedback,
  TeachingMode,
  TranslationResult,
  UserProfile,
  VocabItem,
} from '../types/app';
import {
  evaluatePronunciation,
  generatePronunciationPhrases,
  generateVocabulary,
  sendConversationTurn,
  translateText,
} from '../lib/apiClient';
import { formatLanguageLabel, getLanguageName, LANGUAGES, TEACHING_MODES } from '../lib/constants';
import { isRtlLanguage } from '../lib/learningLogic';
import { useSpeechPlayback, useVoiceRecorder } from '../hooks/useVoice';

interface LanguageLearningPageProps {
  profile: UserProfile;
  vocabulary: VocabItem[];
  onSaveVocab: (item: Omit<VocabItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onToggleVocabMastered: (id: string, mastered: boolean) => Promise<void>;
  onDeleteVocab: (id: string) => Promise<void>;
  onLogStudy: (minutes: number, subject: string, language: LanguageCode, activityType: 'lesson' | 'voice') => Promise<void>;
}

type StudioTab = 'translate' | 'vocab' | 'pronunciation' | 'conversation';

const VOCAB_TOPICS = [
  'Everyday Conversation',
  'Travel & Directions',
  'Food & Dining',
  'Classroom & Study',
  'Work & Interviews',
  'Health & Emergencies',
];

const SCENARIOS = [
  'Ordering coffee and a snack at a neighborhood cafe',
  'Introducing yourself on the first day of class',
  'Asking for directions to the nearest train station',
  'Checking in at a hotel reception desk',
  'Preparing for a friendly internship interview',
];

export function LanguageLearningPage({
  profile,
  vocabulary,
  onSaveVocab,
  onToggleVocabMastered,
  onDeleteVocab,
  onLogStudy,
}: LanguageLearningPageProps) {
  const [tab, setTab] = useState<StudioTab>('translate');
  const [sourceLang, setSourceLang] = useState<LanguageCode>(profile.nativeLanguage || 'en');
  const [targetLang, setTargetLang] = useState<LanguageCode>(
    profile.preferredLanguage !== profile.nativeLanguage ? profile.preferredLanguage : 'es',
  );
  const [level, setLevel] = useState<TeachingMode>(profile.learningLevel || 'Beginner');
  const [error, setError] = useState<string | null>(null);

  const speech = useSpeechPlayback();
  const recorder = useVoiceRecorder();

  // Translator state
  const [sourceText, setSourceText] = useState('');
  const [translating, setTranslating] = useState(false);
  const [translation, setTranslation] = useState<TranslationResult | null>(null);

  // Vocab state
  const [vocabTopic, setVocabTopic] = useState('Everyday Conversation');
  const [customVocabTopic, setCustomVocabTopic] = useState('');
  const [generatingVocab, setGeneratingVocab] = useState(false);
  const [generatedVocab, setGeneratedVocab] = useState<
    Array<{ term: string; translation: string; transliteration: string; example: string; exampleTranslation: string }>
  >([]);
  const [savedTerms, setSavedTerms] = useState<Record<string, boolean>>({});
  const [vocabFilter, setVocabFilter] = useState<'all' | 'learning' | 'mastered'>('all');

  // Pronunciation state
  const [pronTopic, setPronTopic] = useState('Everyday Greetings');
  const [loadingPhrases, setLoadingPhrases] = useState(false);
  const [phrases, setPhrases] = useState<
    Array<{ text: string; transliteration: string; translation: string; focusTip: string }>
  >([]);
  const [activePhraseIdx, setActivePhraseIdx] = useState(0);
  const [manualSpoken, setManualSpoken] = useState('');
  const [evaluating, setEvaluating] = useState(false);
  const [pronFeedback, setPronFeedback] = useState<PronunciationFeedback | null>(null);

  // Conversation state
  const [scenario, setScenario] = useState(SCENARIOS[0]);
  const [convTurns, setConvTurns] = useState<
    Array<{ role: 'user' | 'assistant'; text: string; meta?: ConversationTurnResponse }>
  >([]);
  const [convInput, setConvInput] = useState('');
  const [convLoading, setConvLoading] = useState(false);

  const targetDir = isRtlLanguage(targetLang) ? 'rtl' : 'ltr';
  const sourceDir = isRtlLanguage(sourceLang) ? 'rtl' : 'ltr';

  const handleTranslate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!sourceText.trim()) {
      setError('Enter a word, sentence, or short paragraph to translate.');
      return;
    }
    setTranslating(true);
    try {
      const res = await translateText({ text: sourceText.trim(), sourceLanguage: sourceLang, targetLanguage: targetLang });
      setTranslation(res);
      await onLogStudy(2, 'Language Learning', targetLang, 'lesson');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Translation failed.');
    } finally {
      setTranslating(false);
    }
  };

  const handleGenerateVocab = async (topicOverride?: string) => {
    setError(null);
    const chosen = (topicOverride ?? customVocabTopic.trim()) || vocabTopic;
    setGeneratingVocab(true);
    try {
      const res = await generateVocabulary({
        topic: chosen,
        sourceLanguage: sourceLang,
        targetLanguage: targetLang,
        level,
      });
      setGeneratedVocab(res.items ?? []);
      setSavedTerms({});
      await onLogStudy(4, 'Language Learning', targetLang, 'lesson');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate vocabulary list.');
    } finally {
      setGeneratingVocab(false);
    }
  };

  const handleSaveCard = async (item: {
    term: string;
    translation: string;
    transliteration: string;
    example: string;
    exampleTranslation: string;
  }) => {
    await onSaveVocab({
      term: item.term,
      translation: item.translation,
      transliteration: item.transliteration,
      language: targetLang,
      sourceLanguage: sourceLang,
      example: item.example,
      exampleTranslation: item.exampleTranslation,
      mastered: false,
    });
    setSavedTerms((prev) => ({ ...prev, [item.term]: true }));
  };

  const handleLoadPhrases = async () => {
    setError(null);
    setPronFeedback(null);
    setLoadingPhrases(true);
    try {
      const res = await generatePronunciationPhrases({
        topic: pronTopic.trim() || 'Everyday Greetings',
        sourceLanguage: sourceLang,
        targetLanguage: targetLang,
        level,
      });
      setPhrases(res.phrases ?? []);
      setActivePhraseIdx(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load practice phrases.');
    } finally {
      setLoadingPhrases(false);
    }
  };

  const activePhrase = phrases[activePhraseIdx] ?? null;

  const handleRecordPronunciation = async () => {
    setError(null);
    if (!activePhrase) return;
    if (recorder.isRecording) {
      const transcript = await recorder.stopAndTranscribe(targetLang);
      if (transcript) {
        setManualSpoken(transcript);
        await runPronunciationEval(activePhrase.text, transcript);
      }
    } else {
      setPronFeedback(null);
      await recorder.startRecording();
    }
  };

  const runPronunciationEval = async (expectedPhrase: string, spokenTranscript: string) => {
    setError(null);
    if (!spokenTranscript.trim()) {
      setError('Record your voice or type what you spoke before checking.');
      return;
    }
    setEvaluating(true);
    try {
      const feedback = await evaluatePronunciation({
        expectedPhrase,
        spokenTranscript: spokenTranscript.trim(),
        sourceLanguage: sourceLang,
        targetLanguage: targetLang,
      });
      setPronFeedback(feedback);
      await onLogStudy(3, 'Language Learning', targetLang, 'voice');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not evaluate pronunciation.');
    } finally {
      setEvaluating(false);
    }
  };

  const handleStartConversation = async () => {
    setError(null);
    setConvTurns([]);
    setConvLoading(true);
    try {
      const res = await sendConversationTurn({
        scenario,
        sourceLanguage: sourceLang,
        targetLanguage: targetLang,
        level,
        history: [],
      });
      setConvTurns([{ role: 'assistant', text: res.reply, meta: res }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start conversation.');
    } finally {
      setConvLoading(false);
    }
  };

  const handleSendConv = async (override?: string) => {
    const msg = (override ?? convInput).trim();
    if (!msg || convLoading) return;
    setError(null);
    if (!override) setConvInput('');
    const nextHistory = [...convTurns, { role: 'user' as const, text: msg }];
    setConvTurns(nextHistory);
    setConvLoading(true);
    try {
      const res = await sendConversationTurn({
        scenario,
        sourceLanguage: sourceLang,
        targetLanguage: targetLang,
        level,
        history: convTurns.map((t) => ({ role: t.role, text: t.text })),
        userMessage: msg,
      });
      setConvTurns([...nextHistory, { role: 'assistant', text: res.reply, meta: res }]);
      await onLogStudy(3, 'Language Learning', targetLang, 'voice');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Conversation reply failed.');
    } finally {
      setConvLoading(false);
    }
  };

  const handleRecordConv = async () => {
    if (recorder.isRecording) {
      const transcript = await recorder.stopAndTranscribe(targetLang);
      if (transcript) setConvInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
    } else {
      await recorder.startRecording();
    }
  };

  const filteredVocab = vocabulary.filter((v) => {
    if (vocabFilter === 'mastered') return v.mastered;
    if (vocabFilter === 'learning') return !v.mastered;
    return true;
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
          Language Learning Studio
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
          Translate with grammar notes, build vocabulary decks, practice pronunciation by voice, and rehearse real-life conversations across 14 languages.
        </p>
      </div>

      {/* Language Pair & Level Bar */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <label htmlFor="lang-source" className="text-xs font-medium text-slate-500 dark:text-slate-400">
            I know
          </label>
          <select
            id="lang-source"
            value={sourceLang}
            onChange={(e) => setSourceLang(e.target.value as LanguageCode)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>{formatLanguageLabel(l)}</option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => {
            setSourceLang(targetLang);
            setTargetLang(sourceLang);
          }}
          aria-label="Swap known and learning languages"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <ArrowLeftRight className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2">
          <label htmlFor="lang-target" className="text-xs font-medium text-slate-500 dark:text-slate-400">
            I am learning
          </label>
          <select
            id="lang-target"
            value={targetLang}
            onChange={(e) => setTargetLang(e.target.value as LanguageCode)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>{formatLanguageLabel(l)}</option>
            ))}
          </select>
        </div>

        <div className="ms-auto flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800" role="group" aria-label="Proficiency level">
          {TEACHING_MODES.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setLevel(m)}
              aria-pressed={level === m}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                level === m
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Studio Tabs */}
      <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 dark:border-slate-800" role="tablist">
        {(
          [
            ['translate', 'Translator'],
            ['vocab', 'Vocabulary Builder'],
            ['pronunciation', 'Pronunciation'],
            ['conversation', 'Conversation Practice'],
          ] as Array<[StudioTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => {
              setTab(id);
              setError(null);
            }}
            className={`-mb-px border-b-2 px-4 py-3 text-sm font-medium transition-colors whitespace-nowrap ${
              tab === id
                ? 'border-blue-700 text-blue-700 dark:border-blue-400 dark:text-blue-400'
                : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {(error || speech.voiceError || recorder.recordError) && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200">
          {error || speech.voiceError || recorder.recordError}
        </div>
      )}

      {/* TAB 1: Translator */}
      {tab === 'translate' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <form onSubmit={handleTranslate} className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <label htmlFor="translate-input" className="block text-sm font-medium text-slate-900 dark:text-white">
              Source text ({getLanguageName(sourceLang)})
            </label>
            <textarea
              id="translate-input"
              rows={6}
              dir={sourceDir}
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              placeholder={`Enter a phrase or sentence in ${getLanguageName(sourceLang)}...`}
              maxLength={4000}
              className="mt-2 w-full rounded-lg border border-slate-300 bg-white p-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <div className="mt-4 flex items-center justify-between gap-3">
              <span className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                {sourceText.length} / 4000
              </span>
              <button
                type="submit"
                disabled={translating}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60"
              >
                {translating && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Translate to {getLanguageName(targetLang)}</span>
              </button>
            </div>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-medium text-slate-900 dark:text-white">
                Translation ({getLanguageName(targetLang)})
              </h2>
              {translation && (
                <button
                  type="button"
                  onClick={() =>
                    void speech.speak('trans', translation.translatedText, targetLang, profile.voiceName, profile.voiceSpeed)
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {speech.loadingId === 'trans' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : speech.speakingId === 'trans' ? (
                    <Square className="h-3.5 w-3.5" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" />
                  )}
                  <span>{speech.speakingId === 'trans' ? 'Stop' : 'Listen'}</span>
                </button>
              )}
            </div>

            {!translation ? (
              <p className="mt-6 text-sm text-slate-500 dark:text-slate-400">
                Your translation, pronunciation guide, grammar note, and an example sentence will appear here.
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                <p dir={targetDir} className="font-display text-xl font-semibold leading-snug text-slate-900 dark:text-white">
                  {translation.translatedText}
                </p>
                {translation.transliteration && (
                  <p className="font-mono text-xs text-slate-600 dark:text-slate-400">
                    Pronunciation: {translation.transliteration}
                  </p>
                )}
                {translation.grammarNote && (
                  <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Grammar & usage note</p>
                    <p dir={sourceDir} className="mt-1 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                      {translation.grammarNote}
                    </p>
                  </div>
                )}
                {translation.alternatives?.length > 0 && (
                  <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Natural alternatives</p>
                    <ul dir={targetDir} className="mt-1 list-disc ps-5 text-sm text-slate-700 dark:text-slate-300">
                      {translation.alternatives.map((alt) => (
                        <li key={alt}>{alt}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {translation.exampleSentence && (
                  <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Example in context</p>
                    <p dir={targetDir} className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                      {translation.exampleSentence}
                    </p>
                    <p dir={sourceDir} className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                      {translation.exampleTranslation}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Vocabulary Builder */}
      {tab === 'vocab' && (
        <div className="space-y-8">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Generate a vocabulary deck
            </h2>
            <div className="mt-4 flex flex-wrap gap-2">
              {VOCAB_TOPICS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setVocabTopic(t);
                    setCustomVocabTopic('');
                  }}
                  aria-pressed={vocabTopic === t && !customVocabTopic}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    vocabTopic === t && !customVocabTopic
                      ? 'border-blue-700 bg-blue-50 text-blue-800 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-300'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
              <label htmlFor="custom-vocab-topic" className="sr-only">Custom vocabulary topic</label>
              <input
                id="custom-vocab-topic"
                type="text"
                value={customVocabTopic}
                onChange={(e) => setCustomVocabTopic(e.target.value)}
                placeholder="Or type any custom topic (e.g. Biology terms, Airport check-in)..."
                maxLength={120}
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={() => void handleGenerateVocab()}
                disabled={generatingVocab}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap"
              >
                {generatingVocab && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Generate 6 words</span>
              </button>
            </div>
          </div>

          {generatedVocab.length > 0 && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {generatedVocab.map((item) => {
                const isSaved = Boolean(savedTerms[item.term]);
                return (
                  <article key={item.term} className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                    <div>
                      <p dir={targetDir} className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                        {item.term}
                      </p>
                      {item.transliteration && (
                        <p className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400">
                          {item.transliteration}
                        </p>
                      )}
                      <p dir={sourceDir} className="mt-2 text-sm font-medium text-blue-700 dark:text-blue-400">
                        {item.translation}
                      </p>
                      <p dir={targetDir} className="mt-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                        {item.example}
                      </p>
                      <p dir={sourceDir} className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {item.exampleTranslation}
                      </p>
                    </div>
                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => void speech.speak(`v-${item.term}`, item.term, targetLang, profile.voiceName, profile.voiceSpeed)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        <span>{speech.speakingId === `v-${item.term}` ? 'Stop' : 'Listen'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={isSaved}
                        onClick={() => void handleSaveCard(item)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 disabled:text-emerald-700 dark:text-blue-400 dark:disabled:text-emerald-400"
                      >
                        {isSaved ? <Check className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
                        <span>{isSaved ? 'Saved' : 'Save word'}</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Saved Personal Vocabulary */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Saved vocabulary ({vocabulary.length})
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Track words you have saved and mark them mastered as you practice.
                </p>
              </div>
              <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
                {(['all', 'learning', 'mastered'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setVocabFilter(f)}
                    className={`rounded-md px-3 py-1 text-xs font-medium capitalize ${
                      vocabFilter === f
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            {filteredVocab.length === 0 ? (
              <p className="mt-6 text-sm text-slate-500 dark:text-slate-400">
                No vocabulary cards match this filter yet. Generate a deck above and save words you want to remember.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
                {filteredVocab.map((v) => (
                  <li key={v.id} className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center">
                    <div className="min-w-0">
                      <p dir={isRtlLanguage(v.language) ? 'rtl' : 'ltr'} className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                        {v.term}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                        {v.translation}{v.transliteration ? ` · ${v.transliteration}` : ''} · {getLanguageName(v.language)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void speech.speak(`sv-${v.id}`, v.term, v.language, profile.voiceName, profile.voiceSpeed)}
                        aria-label={`Listen to ${v.term}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void onToggleVocabMastered(v.id, !v.mastered)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                          v.mastered
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                            : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {v.mastered ? 'Mastered' : 'Mark mastered'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteVocab(v.id)}
                        aria-label={`Delete ${v.term}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-red-600 dark:hover:bg-slate-800"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: Pronunciation Practice */}
      {tab === 'pronunciation' && (
        <div className="space-y-6">
          <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-end dark:border-slate-800 dark:bg-slate-900">
            <div className="flex-1">
              <label htmlFor="pron-topic" className="block text-sm font-medium text-slate-900 dark:text-white">
                Practice theme ({getLanguageName(targetLang)})
              </label>
              <input
                id="pron-topic"
                type="text"
                value={pronTopic}
                onChange={(e) => setPronTopic(e.target.value)}
                placeholder="e.g. Ordering food, Introducing yourself, Polite questions"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <button
              type="button"
              onClick={() => void handleLoadPhrases()}
              disabled={loadingPhrases}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap"
            >
              {loadingPhrases && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Generate practice sentences</span>
            </button>
          </div>

          {activePhrase && (
            <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="tabular-nums">Sentence {activePhraseIdx + 1} of {phrases.length}</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={activePhraseIdx === 0}
                    onClick={() => {
                      setActivePhraseIdx((i) => Math.max(0, i - 1));
                      setPronFeedback(null);
                      setManualSpoken('');
                    }}
                    className="rounded border border-slate-200 px-2.5 py-1 disabled:opacity-40 dark:border-slate-700"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={activePhraseIdx >= phrases.length - 1}
                    onClick={() => {
                      setActivePhraseIdx((i) => Math.min(phrases.length - 1, i + 1));
                      setPronFeedback(null);
                      setManualSpoken('');
                    }}
                    className="rounded border border-slate-200 px-2.5 py-1 disabled:opacity-40 dark:border-slate-700"
                  >
                    Next
                  </button>
                </div>
              </div>

              <p dir={targetDir} className="mt-5 font-display text-2xl font-bold leading-snug text-slate-900 dark:text-white">
                {activePhrase.text}
              </p>
              {activePhrase.transliteration && (
                <p className="mt-1.5 font-mono text-sm text-slate-600 dark:text-slate-400">
                  {activePhrase.transliteration}
                </p>
              )}
              <p dir={sourceDir} className="mt-2 text-sm text-slate-700 dark:text-slate-300">
                {activePhrase.translation}
              </p>
              <p dir={sourceDir} className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                Tip: {activePhrase.focusTip}
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => void speech.speak('pron-norm', activePhrase.text, targetLang, profile.voiceName, 1.0)}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <Volume2 className="h-4 w-4" />
                  <span>{speech.speakingId === 'pron-norm' ? 'Stop' : 'Hear normal (1.0x)'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void speech.speak('pron-slow', activePhrase.text, targetLang, profile.voiceName, 0.75)}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <Volume2 className="h-4 w-4" />
                  <span>{speech.speakingId === 'pron-slow' ? 'Stop' : 'Hear slowly (0.75x)'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleRecordPronunciation()}
                  disabled={recorder.isTranscribing || evaluating}
                  className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-white disabled:opacity-60 ${
                    recorder.isRecording ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-700 hover:bg-blue-800'
                  }`}
                >
                  {recorder.isRecording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                  <span>
                    {recorder.isRecording
                      ? 'Stop & check'
                      : recorder.isTranscribing
                        ? 'Transcribing...'
                        : 'Record your voice'}
                  </span>
                </button>
              </div>

              <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                <label htmlFor="manual-spoken" className="sr-only">Transcript or typed attempt</label>
                <input
                  id="manual-spoken"
                  type="text"
                  dir={targetDir}
                  value={manualSpoken}
                  onChange={(e) => setManualSpoken(e.target.value)}
                  placeholder="Your recorded transcript appears here (or type your spoken attempt)..."
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <button
                  type="button"
                  disabled={evaluating || !manualSpoken.trim()}
                  onClick={() => void runPronunciationEval(activePhrase.text, manualSpoken)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  {evaluating ? 'Checking...' : 'Check attempt'}
                </button>
              </div>

              {pronFeedback && (
                <div className="mt-6 space-y-3 border-t border-slate-200 pt-5 dark:border-slate-800">
                  <div className="flex items-baseline gap-3">
                    <span className="font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                      {pronFeedback.score}%
                    </span>
                    <span className="text-sm font-medium text-blue-700 dark:text-blue-400">
                      {pronFeedback.clarityLabel}
                    </span>
                  </div>
                  <p dir={sourceDir} className="text-sm text-slate-700 dark:text-slate-300">
                    {pronFeedback.encouragement}
                  </p>
                  {pronFeedback.tipsToImprove?.length > 0 && (
                    <ul dir={sourceDir} className="list-disc ps-5 text-sm text-slate-700 space-y-1 dark:text-slate-300">
                      {pronFeedback.tipsToImprove.map((tip) => (
                        <li key={tip}>{tip}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: Conversation Practice */}
      {tab === 'conversation' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-end dark:border-slate-800 dark:bg-slate-900">
            <div className="flex-1">
              <label htmlFor="conv-scenario" className="block text-sm font-medium text-slate-900 dark:text-white">
                Roleplay scenario
              </label>
              <select
                id="conv-scenario"
                value={scenario}
                onChange={(e) => setScenario(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                {SCENARIOS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => void handleStartConversation()}
              disabled={convLoading}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap"
            >
              {convLoading && convTurns.length === 0 && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{convTurns.length > 0 ? 'Restart dialogue' : 'Start dialogue'}</span>
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            {convTurns.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                Choose a scenario above and start a guided {getLanguageName(targetLang)} roleplay with live translations and gentle grammar tips.
              </p>
            ) : (
              <div className="space-y-4">
                {convTurns.map((turn, i) => (
                  <div key={i} className={`flex ${turn.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm ${
                        turn.role === 'user'
                          ? 'bg-blue-700 text-white'
                          : 'border border-slate-200 bg-slate-50 text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100'
                      }`}
                    >
                      <p dir={targetDir} className="font-medium leading-relaxed">{turn.text}</p>
                      {turn.meta?.transliteration && (
                        <p className="mt-1 font-mono text-xs text-slate-500 dark:text-slate-400">
                          {turn.meta.transliteration}
                        </p>
                      )}
                      {turn.meta?.translation && (
                        <p dir={sourceDir} className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                          {turn.meta.translation}
                        </p>
                      )}
                      {turn.meta?.grammarFeedback && (
                        <p dir={sourceDir} className="mt-2 border-t border-slate-200 pt-2 text-xs text-emerald-800 dark:border-slate-800 dark:text-emerald-300">
                          Coach note: {turn.meta.grammarFeedback}
                        </p>
                      )}
                      {turn.role === 'assistant' && (
                        <button
                          type="button"
                          onClick={() => void speech.speak(`conv-${i}`, turn.text, targetLang, profile.voiceName, profile.voiceSpeed)}
                          className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                          <span>{speech.speakingId === `conv-${i}` ? 'Stop' : 'Listen'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}

                {convTurns[convTurns.length - 1]?.meta?.suggestedResponses?.length ? (
                  <div className="flex flex-wrap gap-2 pt-2">
                    {convTurns[convTurns.length - 1].meta!.suggestedResponses.map((sug) => (
                      <button
                        key={sug}
                        type="button"
                        dir={targetDir}
                        onClick={() => void handleSendConv(sug)}
                        disabled={convLoading}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-700 hover:border-blue-600 hover:text-blue-700 dark:border-slate-700 dark:text-slate-300"
                      >
                        {sug}
                      </button>
                    ))}
                  </div>
                ) : null}

                <div className="mt-4 flex items-center gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => void handleRecordConv()}
                    disabled={convLoading || recorder.isTranscribing}
                    aria-label={recorder.isRecording ? 'Stop recording' : 'Speak reply'}
                    className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                      recorder.isRecording
                        ? 'bg-red-600 text-white'
                        : 'border border-slate-300 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {recorder.isRecording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                  </button>
                  <label htmlFor="conv-reply-input" className="sr-only">Reply in {getLanguageName(targetLang)}</label>
                  <input
                    id="conv-reply-input"
                    type="text"
                    dir={targetDir}
                    value={convInput}
                    onChange={(e) => setConvInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleSendConv();
                      }
                    }}
                    placeholder={`Reply in ${getLanguageName(targetLang)}...`}
                    className="h-10 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                  <button
                    type="button"
                    onClick={() => void handleSendConv()}
                    disabled={convLoading || !convInput.trim()}
                    aria-label="Send reply"
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-50"
                  >
                    {convLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
