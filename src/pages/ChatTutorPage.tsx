import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Bookmark,
  BookmarkCheck,
  Check,
  Copy,
  ImagePlus,
  Loader2,
  Mic,
  PanelLeft,
  Plus,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import type {
  ChatLaunchIntent,
  ChatMessage,
  Conversation,
  LanguageCode,
  TeachingMode,
  UserProfile,
  VoiceName,
} from '../types/app';
import { streamTutorChat } from '../lib/apiClient';
import {
  BUILT_IN_SUBJECTS,
  getLanguageName,
  LANGUAGES,
  TEACHING_MODES,
  VOICE_OPTIONS,
  VOICE_SPEEDS,
} from '../lib/constants';
import type { PersistenceMode } from '../lib/dataService';
import { loadMessages } from '../lib/dataService';
import { extractImageDataUrl, generateSafeId, isRtlLanguage } from '../lib/learningLogic';
import { useSpeechPlayback, useVoiceRecorder } from '../hooks/useVoice';
import { MarkdownContent } from '../components/MarkdownContent';

interface ChatTutorPageProps {
  profile: UserProfile;
  persistence: PersistenceMode;
  conversations: Conversation[];
  launchIntent: ChatLaunchIntent | null;
  onConsumeIntent: () => void;
  onCreateConversation: (input: Omit<Conversation, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<Conversation>;
  onUpdateConversation: (
    id: string,
    patch: Partial<Pick<Conversation, 'title' | 'subject' | 'inputLanguage' | 'responseLanguage' | 'mode' | 'messageCount' | 'lastMessagePreview'>>,
  ) => Promise<void>;
  onDeleteConversation: (id: string) => Promise<void>;
  onSaveMessage: (
    conversationId: string,
    msg: Omit<ChatMessage, 'id' | 'ownerId' | 'conversationId' | 'createdAt' | 'imagePreviewUrl' | 'isError'>,
  ) => Promise<ChatMessage>;
  onBookmarkExplanation: (payload: {
    title: string;
    subject: string;
    language: LanguageCode;
    mode: TeachingMode;
    content: string;
  }) => Promise<void>;
  onLogStudy: (minutes: number, subject: string, language: LanguageCode, activityType: 'chat' | 'voice') => Promise<void>;
  onUpdateVoicePrefs: (voiceName: VoiceName, voiceSpeed: number) => void;
}

export function ChatTutorPage({
  profile,
  persistence,
  conversations,
  launchIntent,
  onConsumeIntent,
  onCreateConversation,
  onUpdateConversation,
  onDeleteConversation,
  onSaveMessage,
  onBookmarkExplanation,
  onLogStudy,
  onUpdateVoicePrefs,
}: ChatTutorPageProps) {
  const [historyOpen, setHistoryOpen] = useState(true);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const [inputLanguage, setInputLanguage] = useState<LanguageCode>(profile.nativeLanguage || 'en');
  const [responseLanguage, setResponseLanguage] = useState<LanguageCode>(profile.preferredLanguage || 'en');
  const [mode, setMode] = useState<TeachingMode>(profile.learningLevel || 'Intermediate');
  const [subject, setSubject] = useState<string>('General Knowledge');
  const [contextHint, setContextHint] = useState<string>('');

  const [draft, setDraft] = useState('');
  const [attachedImage, setAttachedImage] = useState<{ dataUrl: string; data: string; mimeType: string; name: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [chatError, setChatError] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<{ prompt: string; usedVoice: boolean } | null>(null);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});
  const [voiceSettingsOpen, setVoiceSettingsOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const speech = useSpeechPlayback();
  const recorder = useVoiceRecorder();

  const allSubjects = useMemo(() => {
    const names = BUILT_IN_SUBJECTS.map((s) => s.name);
    for (const custom of profile.customSubjects) {
      if (!names.includes(custom)) names.push(custom);
    }
    return names;
  }, [profile.customSubjects]);

  const starterPrompts = useMemo(() => {
    const match = BUILT_IN_SUBJECTS.find((s) => s.name === subject);
    if (match) {
      return match.starterTopics.slice(0, 4).map((topic) => ({
        label: topic,
        text: `Explain "${topic}" in ${subject} at a ${mode.toLowerCase()} level with a clear step-by-step example.`,
      }));
    }
    return [
      { label: `Core ideas in ${subject}`, text: `Introduce the 3 most important foundational concepts in ${subject}.` },
      { label: 'Real-world example', text: `Give me an everyday real-world example that makes ${subject} easy to remember.` },
      { label: 'Common mistakes', text: `What are the most common mistakes students make in ${subject}, and how do I avoid them?` },
      { label: 'Practice exercise', text: `Give me a short ${mode.toLowerCase()} practice exercise on ${subject} and wait for my answer.` },
    ];
  }, [subject, mode]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, streamingText]);

  const handleSelectConversation = async (conv: Conversation) => {
    speech.stop();
    setChatError(null);
    setActiveConvId(conv.id);
    setSubject(conv.subject);
    setInputLanguage(conv.inputLanguage);
    setResponseLanguage(conv.responseLanguage);
    setMode(conv.mode);
    setContextHint('');
    setLoadingMessages(true);
    try {
      const loaded = await loadMessages(persistence, conv.id);
      setMessages(loaded);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Unable to load past messages.');
    } finally {
      setLoadingMessages(false);
    }
  };

  const handleNewChat = () => {
    speech.stop();
    abortRef.current?.abort();
    setActiveConvId(null);
    setMessages([]);
    setStreamingText('');
    setChatError(null);
    setAttachedImage(null);
    setContextHint('');
  };

  const sendMessage = async (
    textOverride?: string,
    opts?: {
      usedVoice?: boolean;
      subjectOverride?: string;
      inputLangOverride?: LanguageCode;
      responseLangOverride?: LanguageCode;
      modeOverride?: TeachingMode;
      contextHintOverride?: string;
      startFresh?: boolean;
    },
  ) => {
    const promptText = (textOverride ?? draft).trim();
    const img = opts?.startFresh ? null : attachedImage;
    if (!promptText && !img) return;
    if (sending) return;

    const effSubject = opts?.subjectOverride ?? subject;
    const effInputLang = opts?.inputLangOverride ?? inputLanguage;
    const effResponseLang = opts?.responseLangOverride ?? responseLanguage;
    const effMode = opts?.modeOverride ?? mode;
    const effHint = opts?.contextHintOverride ?? contextHint;
    const priorMessages = opts?.startFresh ? [] : messages.filter((m) => !m.isError);

    setChatError(null);
    setLastFailedPrompt(null);
    setSending(true);
    setStreamingText('');
    if (!textOverride) setDraft('');
    setAttachedImage(null);

    let convId = opts?.startFresh ? null : activeConvId;
    try {
      if (!convId) {
        const titleSource = promptText || `${effSubject} homework review`;
        const created = await onCreateConversation({
          title: titleSource.slice(0, 72),
          subject: effSubject,
          inputLanguage: effInputLang,
          responseLanguage: effResponseLang,
          mode: effMode,
          messageCount: 0,
          lastMessagePreview: titleSource.slice(0, 120),
        });
        convId = created.id;
        setActiveConvId(convId);
      }

      const displayUserText = promptText || 'Uploaded a homework image for step-by-step review.';
      const optimisticUser: ChatMessage = {
        id: generateSafeId('u'),
        ownerId: profile.ownerId,
        conversationId: convId,
        role: 'user',
        text: displayUserText,
        language: effInputLang,
        hasImage: Boolean(img),
        imagePreviewUrl: img?.dataUrl,
        createdAt: new Date().toISOString(),
      };
      setMessages([...priorMessages, optimisticUser]);

      await onSaveMessage(convId, {
        role: 'user',
        text: displayUserText,
        language: effInputLang,
        hasImage: Boolean(img),
      });

      const controller = new AbortController();
      abortRef.current = controller;

      const replyText = await streamTutorChat({
        messages: priorMessages.map((m) => ({ role: m.role, text: m.text })),
        prompt: promptText,
        image: img ? { data: img.data, mimeType: img.mimeType } : null,
        inputLanguage: effInputLang,
        responseLanguage: effResponseLang,
        mode: effMode,
        subject: effSubject,
        studentAge: profile.ageGroup,
        studentName: profile.displayName,
        contextHint: effHint,
        signal: controller.signal,
        onDelta: (chunk) => {
          setStreamingText((prev) => prev + chunk);
        },
      });

      const savedReply = await onSaveMessage(convId, {
        role: 'assistant',
        text: replyText,
        language: effResponseLang,
        hasImage: false,
      });

      setStreamingText('');
      setMessages((prev) => [...prev, savedReply]);

      await onUpdateConversation(convId, {
        subject: effSubject,
        inputLanguage: effInputLang,
        responseLanguage: effResponseLang,
        mode: effMode,
        messageCount: priorMessages.length + 2,
        lastMessagePreview: replyText.replace(/[#*_`]/g, '').slice(0, 140),
      });

      await onLogStudy(3, effSubject, effResponseLang, opts?.usedVoice ? 'voice' : 'chat');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setStreamingText('');
      } else {
        const message = err instanceof Error ? err.message : 'Unable to get a response from your AI teacher.';
        setChatError(message);
        setLastFailedPrompt({ prompt: promptText, usedVoice: Boolean(opts?.usedVoice) });
        setStreamingText('');
      }
    } finally {
      abortRef.current = null;
      setSending(false);
    }
  };

  // Handle deep-link launch intents from Dashboard / Subjects / Plans / Quizzes / Saved
  useEffect(() => {
    if (!launchIntent) return;
    const nextSubject = launchIntent.subject ?? subject;
    const nextInput = launchIntent.inputLanguage ?? inputLanguage;
    const nextResponse = launchIntent.responseLanguage ?? responseLanguage;
    const nextMode = launchIntent.mode ?? mode;
    const nextHint = launchIntent.contextHint ?? '';

    if (launchIntent.subject) setSubject(launchIntent.subject);
    if (launchIntent.inputLanguage) setInputLanguage(launchIntent.inputLanguage);
    if (launchIntent.responseLanguage) setResponseLanguage(launchIntent.responseLanguage);
    if (launchIntent.mode) setMode(launchIntent.mode);
    setContextHint(nextHint);

    if (launchIntent.prompt) {
      if (launchIntent.autoSend) {
        handleNewChat();
        void sendMessage(launchIntent.prompt, {
          subjectOverride: nextSubject,
          inputLangOverride: nextInput,
          responseLangOverride: nextResponse,
          modeOverride: nextMode,
          contextHintOverride: nextHint,
          startFresh: true,
        });
      } else {
        setDraft(launchIntent.prompt);
      }
    }
    onConsumeIntent();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [launchIntent]);

  const handleImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setChatError('Please choose a PNG, JPEG, or WebP image.');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setChatError('Please choose an image smaller than 6 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const extracted = extractImageDataUrl(dataUrl);
      if (!extracted) {
        setChatError('Could not read the selected image.');
        return;
      }
      setChatError(null);
      setAttachedImage({ dataUrl, data: extracted.data, mimeType: extracted.mimeType, name: file.name });
    };
    reader.readAsDataURL(file);
  };

  const handleVoiceToggle = async () => {
    if (recorder.isRecording) {
      const transcript = await recorder.stopAndTranscribe(inputLanguage);
      if (transcript) {
        setDraft((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    } else {
      await recorder.startRecording();
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 2000);
    } catch {
      setChatError('Clipboard copy is unavailable in this browser.');
    }
  };

  const handleBookmark = async (msg: ChatMessage, idx: number) => {
    const prevUser = [...messages.slice(0, idx)].reverse().find((m) => m.role === 'user');
    const title = prevUser?.text.slice(0, 80) || `${subject} explanation`;
    await onBookmarkExplanation({
      title,
      subject,
      language: msg.language,
      mode,
      content: msg.text,
    });
    setSavedIds((prev) => ({ ...prev, [msg.id]: true }));
  };

  const handleDeleteConv = async (id: string) => {
    await onDeleteConversation(id);
    if (activeConvId === id) {
      handleNewChat();
    }
  };

  return (
    <div className="flex h-[calc(100vh-3.5rem)] min-h-[540px] overflow-hidden bg-slate-50 dark:bg-slate-950">
      {/* Conversation History Sidebar */}
      {historyOpen && (
        <aside className="hidden w-64 shrink-0 flex-col border-e border-slate-200 bg-white md:flex dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 p-3 dark:border-slate-800">
            <button
              type="button"
              onClick={handleNewChat}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-blue-700 px-3 py-2 text-xs font-medium text-white hover:bg-blue-800"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Session</span>
            </button>
            <button
              type="button"
              onClick={() => setHistoryOpen(false)}
              aria-label="Hide session history"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <PanelLeft className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-2">
            {conversations.length === 0 ? (
              <p className="px-2 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                Your tutoring sessions will be saved here automatically.
              </p>
            ) : (
              <ul className="space-y-1">
                {conversations.map((conv) => {
                  const active = conv.id === activeConvId;
                  return (
                    <li key={conv.id} className="group flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleSelectConversation(conv)}
                        className={`min-w-0 flex-1 rounded-lg px-2.5 py-2 text-start transition-colors ${
                          active
                            ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white'
                            : 'text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <p className="truncate text-xs font-medium">{conv.title}</p>
                        <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {conv.subject} · {getLanguageName(conv.responseLanguage)}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteConv(conv.id)}
                        aria-label={`Delete session ${conv.title}`}
                        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded text-slate-400 opacity-0 transition-opacity hover:bg-slate-100 hover:text-red-600 group-hover:opacity-100 focus:opacity-100 dark:hover:bg-slate-800"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>
      )}

      {/* Main Chat Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Tutor Config Bar */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-4 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-900">
          {!historyOpen && (
            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              aria-label="Show session history"
              className="hidden h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 md:inline-flex dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <PanelLeft className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={handleNewChat}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50 md:hidden dark:border-slate-700 dark:text-slate-200"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New</span>
          </button>

          <div className="flex items-center gap-1.5">
            <label htmlFor="chat-subject" className="text-slate-500 dark:text-slate-400">Subject</label>
            <select
              id="chat-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="h-8 max-w-[160px] rounded-md border border-slate-200 bg-white px-2 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              {allSubjects.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1">
            <label htmlFor="chat-input-lang" className="text-slate-500 dark:text-slate-400">Ask</label>
            <select
              id="chat-input-lang"
              value={inputLanguage}
              onChange={(e) => setInputLanguage(e.target.value as LanguageCode)}
              className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>{l.name}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                setInputLanguage(responseLanguage);
                setResponseLanguage(inputLanguage);
              }}
              aria-label="Swap ask and answer languages"
              title="Swap languages"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
            </button>
            <label htmlFor="chat-response-lang" className="text-slate-500 dark:text-slate-400">Answer</label>
            <select
              id="chat-response-lang"
              value={responseLanguage}
              onChange={(e) => setResponseLanguage(e.target.value as LanguageCode)}
              className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>{l.name}</option>
              ))}
            </select>
          </div>

          <div className="ms-auto flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800" role="group" aria-label="Teaching depth">
            {TEACHING_MODES.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                aria-pressed={mode === m}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  mode === m
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        {/* Messages Stream */}
        <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
          <div className="mx-auto max-w-3xl space-y-6">
            {loadingMessages ? (
              <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Loading conversation...</span>
              </div>
            ) : messages.length === 0 && !streamingText ? (
              <div className="py-10">
                <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  What would you like to learn today?
                </h1>
                <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  Ask in {getLanguageName(inputLanguage)} and receive structured {mode.toLowerCase()} explanations in {getLanguageName(responseLanguage)}. You can also upload a homework photo or record your voice.
                </p>

                <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {starterPrompts.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => void sendMessage(item.text)}
                      className="rounded-xl border border-slate-200 bg-white p-4 text-start transition-colors hover:border-blue-600 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-500"
                    >
                      <p className="font-display text-sm font-semibold text-slate-900 dark:text-white">{item.label}</p>
                      <p className="mt-1 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">{item.text}</p>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {messages.map((msg, idx) => {
                  const isUser = msg.role === 'user';
                  const dir = isRtlLanguage(msg.language) ? 'rtl' : 'ltr';
                  return (
                    <div key={msg.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className={`max-w-[92%] sm:max-w-[85%] rounded-2xl px-5 py-4 ${
                          isUser
                            ? 'bg-blue-700 text-white'
                            : 'border border-slate-200 bg-white text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100'
                        }`}
                      >
                        <p className={`mb-1.5 text-[11px] font-medium ${isUser ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'}`}>
                          {isUser ? 'You' : 'Polyglot AI Teacher'} · {getLanguageName(msg.language)}
                        </p>

                        {msg.imagePreviewUrl && (
                          <img
                            src={msg.imagePreviewUrl}
                            alt="Uploaded homework"
                            className="mb-3 max-h-60 rounded-lg object-contain bg-white/10"
                          />
                        )}
                        {!msg.imagePreviewUrl && msg.hasImage && (
                          <p className="mb-2 text-xs italic text-blue-100">
                            Homework image attached in original turn
                          </p>
                        )}

                        {isUser ? (
                          <p dir={dir} className="whitespace-pre-wrap text-[15px] leading-relaxed">
                            {msg.text}
                          </p>
                        ) : (
                          <>
                            <MarkdownContent content={msg.text} dir={dir} />
                            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                              <button
                                type="button"
                                onClick={() =>
                                  void speech.speak(msg.id, msg.text, msg.language, profile.voiceName, profile.voiceSpeed)
                                }
                                className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                              >
                                {speech.loadingId === msg.id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : speech.speakingId === msg.id ? (
                                  <Square className="h-3.5 w-3.5" />
                                ) : (
                                  <Volume2 className="h-3.5 w-3.5" />
                                )}
                                <span>
                                  {speech.loadingId === msg.id
                                    ? 'Preparing audio...'
                                    : speech.speakingId === msg.id
                                      ? 'Stop'
                                      : 'Listen'}
                                </span>
                              </button>

                              <button
                                type="button"
                                onClick={() => void handleCopy(msg.id, msg.text)}
                                className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                              >
                                {copiedId === msg.id ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                                <span>{copiedId === msg.id ? 'Copied' : 'Copy'}</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => void handleBookmark(msg, idx)}
                                disabled={Boolean(savedIds[msg.id])}
                                className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:text-emerald-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white dark:disabled:text-emerald-400"
                              >
                                {savedIds[msg.id] ? <BookmarkCheck className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
                                <span>{savedIds[msg.id] ? 'Saved' : 'Save explanation'}</span>
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}

                {sending && (
                  <div className="flex justify-start">
                    <div className="max-w-[92%] sm:max-w-[85%] rounded-2xl border border-slate-200 bg-white px-5 py-4 dark:border-slate-800 dark:bg-slate-900">
                      <p className="mb-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Polyglot AI Teacher · {getLanguageName(responseLanguage)}
                      </p>
                      {streamingText ? (
                        <MarkdownContent content={streamingText} dir={isRtlLanguage(responseLanguage) ? 'rtl' : 'ltr'} />
                      ) : (
                        <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Preparing your explanation...</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}

            {(chatError || speech.voiceError || recorder.recordError) && (
              <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200">
                <span>{chatError || speech.voiceError || recorder.recordError}</span>
                <div className="flex items-center gap-2">
                  {lastFailedPrompt && (
                    <button
                      type="button"
                      onClick={() => void sendMessage(lastFailedPrompt.prompt, { usedVoice: lastFailedPrompt.usedVoice })}
                      className="inline-flex items-center gap-1 rounded-md border border-red-300 bg-white px-2.5 py-1 text-xs font-medium text-red-800 hover:bg-red-50 dark:border-red-800 dark:bg-red-950 dark:text-red-200"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Retry</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setChatError(null);
                      speech.clearVoiceError();
                      recorder.clearRecordError();
                    }}
                    aria-label="Dismiss error"
                    className="p-1 hover:opacity-80"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        </div>

        {/* Composer */}
        <div className="border-t border-slate-200 bg-white px-4 py-3 sm:px-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto max-w-3xl">
            {voiceSettingsOpen && (
              <div className="mb-3 flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs dark:border-slate-800 dark:bg-slate-950">
                <div className="flex items-center gap-2">
                  <label htmlFor="chat-voice-select" className="font-medium text-slate-700 dark:text-slate-300">
                    Teacher voice
                  </label>
                  <select
                    id="chat-voice-select"
                    value={profile.voiceName}
                    onChange={(e) => onUpdateVoicePrefs(e.target.value as VoiceName, profile.voiceSpeed)}
                    className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    {VOICE_OPTIONS.map((v) => (
                      <option key={v.id} value={v.id}>{v.label} — {v.tone}</option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center gap-2">
                  <label htmlFor="chat-speed-select" className="font-medium text-slate-700 dark:text-slate-300">
                    Speaking speed
                  </label>
                  <select
                    id="chat-speed-select"
                    value={String(profile.voiceSpeed)}
                    onChange={(e) => onUpdateVoicePrefs(profile.voiceName, Number(e.target.value))}
                    className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-900"
                  >
                    {VOICE_SPEEDS.map((sp) => (
                      <option key={sp} value={String(sp)}>{sp.toFixed(2)}x</option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {attachedImage && (
              <div className="mb-3 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-950">
                <img src={attachedImage.dataUrl} alt="Homework preview" className="h-14 w-14 rounded-lg object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-slate-900 dark:text-slate-100">{attachedImage.name}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Ready for step-by-step homework review</p>
                </div>
                <button
                  type="button"
                  onClick={() => setAttachedImage(null)}
                  aria-label="Remove attached image"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            <div className="flex items-end gap-2 rounded-xl border border-slate-300 bg-white p-2 focus-within:border-blue-700 dark:border-slate-700 dark:bg-slate-950">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleImagePick}
                className="hidden"
                aria-label="Upload homework image"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={sending}
                aria-label="Attach homework image"
                title="Upload homework photo"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <ImagePlus className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => void handleVoiceToggle()}
                disabled={sending || recorder.isTranscribing}
                aria-label={recorder.isRecording ? 'Stop recording and transcribe' : 'Record voice question'}
                title={recorder.isRecording ? 'Stop recording' : 'Speak your question'}
                className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition-colors disabled:opacity-50 ${
                  recorder.isRecording
                    ? 'bg-red-600 text-white hover:bg-red-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {recorder.isTranscribing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : recorder.isRecording ? (
                  <Square className="h-4 w-4" />
                ) : (
                  <Mic className="h-4 w-4" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setVoiceSettingsOpen((v) => !v)}
                aria-label="Voice and speed settings"
                aria-expanded={voiceSettingsOpen}
                title="Voice & speed"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <SlidersHorizontal className="h-4 w-4" />
              </button>

              <label htmlFor="chat-composer-input" className="sr-only">
                Ask your AI teacher a question
              </label>
              <textarea
                id="chat-composer-input"
                rows={1}
                dir={isRtlLanguage(inputLanguage) ? 'rtl' : 'ltr'}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void sendMessage();
                  }
                }}
                placeholder={
                  recorder.isRecording
                    ? 'Listening... press stop to transcribe.'
                    : recorder.isTranscribing
                      ? 'Transcribing your voice...'
                      : `Ask a question in ${getLanguageName(inputLanguage)}...`
                }
                maxLength={6000}
                className="max-h-36 min-h-[40px] flex-1 resize-none bg-transparent px-2 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
              />

              {sending ? (
                <button
                  type="button"
                  onClick={() => abortRef.current?.abort()}
                  aria-label="Stop generating response"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
                >
                  <Square className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void sendMessage()}
                  disabled={!draft.trim() && !attachedImage}
                  aria-label="Send message"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-700 text-white transition-colors hover:bg-blue-800 disabled:opacity-40"
                >
                  <Send className="h-4 w-4" />
                </button>
              )}
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              Press Enter to send, Shift+Enter for a new line. Homework photos are analyzed for the reply and not uploaded to permanent storage.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
