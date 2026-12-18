import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { onAuthStateChanged, sendEmailVerification, signOut } from 'firebase/auth';
import { Loader2 } from 'lucide-react';
import type {
  ChatLaunchIntent,
  ChatMessage,
  Conversation,
  LanguageCode,
  LearningPlan,
  PageId,
  QuizAttempt,
  QuizLaunchIntent,
  SavedLesson,
  StudyLog,
  TeachingMode,
  ThemeMode,
  UserProfile,
  VocabItem,
} from './types/app';
import { DEFAULT_PROFILE, getTodayIso } from './lib/constants';
import {
  clearGuestStore,
  createConversation,
  deleteConversation,
  deleteLearningPlan,
  deleteSavedLesson,
  deleteVocabItem,
  ensureUserProfile,
  loadAllUserData,
  logStudyActivity,
  saveLearningPlan,
  saveLessonRecord,
  saveMessage,
  saveQuizAttempt,
  saveVocabItem,
  toggleVocabMastered,
  updateConversationMeta,
  updatePlanTasks,
  updateSavedLesson,
  updateUserProfile,
} from './lib/dataService';
import type { PersistenceMode } from './lib/dataService';
import { auth } from './lib/firebase';
import { calculateStreak, isRtlLanguage } from './lib/learningLogic';
import { AppShell } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { AuthPage } from './pages/AuthPage';
import { ChatTutorPage } from './pages/ChatTutorPage';
import { DashboardPage } from './pages/DashboardPage';
import { LandingPage } from './pages/LandingPage';
import { LanguageLearningPage } from './pages/LanguageLearningPage';
import { LearningPlansPage } from './pages/LearningPlansPage';
import { QuizCenterPage } from './pages/QuizCenterPage';
import { SavedLessonsPage } from './pages/SavedLessonsPage';
import { SettingsPage } from './pages/SettingsPage';
import { StudentProfilePage } from './pages/StudentProfilePage';
import { SubjectLearningPage } from './pages/SubjectLearningPage';

const THEME_STORAGE_KEY = 'polyglot_ai_theme_v1';
const LANG_STORAGE_KEY = 'polyglot_ai_ui_lang_v1';
const GUEST_FLAG_KEY = 'polyglot_ai_guest_active_v1';

const WORKSPACE_PAGES = new Set<PageId>([
  'dashboard',
  'chat',
  'languages',
  'subjects',
  'quizzes',
  'plans',
  'analytics',
  'saved',
  'profile',
  'settings',
]);

function readInitialTheme(): ThemeMode {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'dark' || stored === 'light') return stored;
    if (window.matchMedia?.('(prefers-color-scheme: dark)').matches) return 'dark';
  } catch {
    // ignore storage errors
  }
  return 'light';
}

function readInitialLanguage(): LanguageCode {
  try {
    const stored = window.localStorage.getItem(LANG_STORAGE_KEY) as LanguageCode | null;
    if (stored && ['en', 'ur', 'ar', 'hi', 'es', 'fr', 'de', 'zh', 'ja', 'tr', 'pt', 'it', 'bn', 'pa'].includes(stored)) {
      return stored;
    }
  } catch {
    // ignore
  }
  return 'en';
}

function readHashPage(): PageId | null {
  const hash = window.location.hash.replace(/^#\/?/, '').trim() as PageId;
  if (hash === 'landing' || hash === 'auth' || WORKSPACE_PAGES.has(hash)) {
    return hash;
  }
  return null;
}

function PolyglotApp() {
  const autostart = useMemo(() => {
    try {
      return new URLSearchParams(window.location.search).get('autostart') === '1';
    } catch {
      return false;
    }
  }, []);

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [guestMode, setGuestMode] = useState<boolean>(() => {
    if (autostart) return true;
    try {
      return window.localStorage.getItem(GUEST_FLAG_KEY) === '1';
    } catch {
      return false;
    }
  });

  const [currentPage, setCurrentPage] = useState<PageId>(() => {
    if (autostart) return 'dashboard';
    return readHashPage() ?? 'landing';
  });
  const [selectedPlanTier, setSelectedPlanTier] = useState<string | undefined>(undefined);

  const [theme, setTheme] = useState<ThemeMode>(readInitialTheme);
  const [uiLanguage, setUiLanguage] = useState<LanguageCode>(readInitialLanguage);

  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [savedLessons, setSavedLessons] = useState<SavedLesson[]>([]);
  const [quizAttempts, setQuizAttempts] = useState<QuizAttempt[]>([]);
  const [learningPlans, setLearningPlans] = useState<LearningPlan[]>([]);
  const [studyLogs, setStudyLogs] = useState<StudyLog[]>([]);
  const [vocabulary, setVocabulary] = useState<VocabItem[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [chatIntent, setChatIntent] = useState<ChatLaunchIntent | null>(null);
  const [quizIntent, setQuizIntent] = useState<QuizLaunchIntent | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  // Apply Tailwind v4 dark class
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  // Apply RTL/LTR and lang attribute
  useEffect(() => {
    document.documentElement.dir = isRtlLanguage(uiLanguage) ? 'rtl' : 'ltr';
    document.documentElement.lang = uiLanguage;
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, uiLanguage);
    } catch {
      // ignore
    }
  }, [uiLanguage]);

  // Sync URL hash
  useEffect(() => {
    const targetHash = currentPage === 'landing' ? '' : `#${currentPage}`;
    if (window.location.hash !== targetHash) {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}${targetHash}`);
    }
  }, [currentPage]);

  // Listen for Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      if (user) {
        setGuestMode(false);
        try {
          window.localStorage.removeItem(GUEST_FLAG_KEY);
        } catch {
          // ignore
        }
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const isSignedIn = Boolean(firebaseUser);
  const isEmailUnverified = Boolean(firebaseUser && !firebaseUser.emailVerified);
  const isGuest = !isSignedIn && guestMode;
  const hasWorkspaceAccess = isSignedIn || isGuest;

  const persistence: PersistenceMode = useMemo(() => {
    if (firebaseUser && firebaseUser.emailVerified) {
      return { useCloud: true, uid: firebaseUser.uid };
    }
    return { useCloud: false, uid: firebaseUser?.uid || 'guest' };
  }, [firebaseUser]);

  // Load profile and user data when workspace access is active
  const refreshWorkspaceData = useCallback(async () => {
    if (!authReady || !hasWorkspaceAccess) return;
    setDataLoading(true);
    setDataError(null);
    try {
      const loadedProfile = await ensureUserProfile(persistence, {
        displayName: firebaseUser?.displayName,
        email: firebaseUser?.email,
        photoURL: firebaseUser?.photoURL,
        selectedPlanTier,
      });
      setProfile(loadedProfile);
      if (loadedProfile.theme) setTheme(loadedProfile.theme);
      if (loadedProfile.preferredLanguage) setUiLanguage(loadedProfile.preferredLanguage);

      const all = await loadAllUserData(persistence);
      setConversations(all.conversations);
      setSavedLessons(all.savedLessons);
      setQuizAttempts(all.quizAttempts);
      setLearningPlans(all.learningPlans);
      setStudyLogs(all.studyLogs);
      setVocabulary(all.vocabulary);
    } catch (err) {
      console.error('Failed to load workspace data:', err);
      setDataError(
        err instanceof Error
          ? 'Could not sync your workspace data right now. Please refresh or check your connection.'
          : 'Could not sync your workspace data.',
      );
    } finally {
      setDataLoading(false);
    }
  }, [authReady, hasWorkspaceAccess, persistence, firebaseUser, selectedPlanTier]);

  useEffect(() => {
    void refreshWorkspaceData();
  }, [refreshWorkspaceData]);

  // Redirect away from protected pages if signed out and not guest
  useEffect(() => {
    if (authReady && !hasWorkspaceAccess && WORKSPACE_PAGES.has(currentPage)) {
      setCurrentPage('auth');
    }
  }, [authReady, hasWorkspaceAccess, currentPage]);

  const navigate = useCallback((page: PageId) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const handleEnterGuest = () => {
    setGuestMode(true);
    try {
      window.localStorage.setItem(GUEST_FLAG_KEY, '1');
    } catch {
      // ignore
    }
    navigate('dashboard');
  };

  const handleSignOut = async () => {
    if (firebaseUser) {
      await signOut(auth);
    }
    setGuestMode(false);
    try {
      window.localStorage.removeItem(GUEST_FLAG_KEY);
    } catch {
      // ignore
    }
    setConversations([]);
    setSavedLessons([]);
    setQuizAttempts([]);
    setLearningPlans([]);
    setStudyLogs([]);
    setVocabulary([]);
    setProfile(DEFAULT_PROFILE);
    navigate('landing');
    showToast('Signed out.');
  };

  const handleUpdateProfile = async (patch: Partial<Omit<UserProfile, 'ownerId'>>) => {
    setProfile((prev) => ({ ...prev, ...patch }));
    if (patch.theme) setTheme(patch.theme);
    if (patch.preferredLanguage) setUiLanguage(patch.preferredLanguage);
    if (hasWorkspaceAccess) {
      await updateUserProfile(persistence, patch);
    }
  };

  const handleChangeTheme = (next: ThemeMode) => {
    setTheme(next);
    if (hasWorkspaceAccess) {
      void updateUserProfile(persistence, { theme: next });
      setProfile((prev) => ({ ...prev, theme: next }));
    }
  };

  const handleChangeUiLanguage = (next: LanguageCode) => {
    setUiLanguage(next);
    if (hasWorkspaceAccess) {
      void updateUserProfile(persistence, { preferredLanguage: next });
      setProfile((prev) => ({ ...prev, preferredLanguage: next }));
    }
  };

  const handleLogStudy = async (
    minutes: number,
    subject: string,
    language: LanguageCode,
    activityType: StudyLog['activityType'],
    incrementLessons = false,
  ) => {
    const today = getTodayIso();
    const record = await logStudyActivity(persistence, {
      date: today,
      subject,
      language,
      minutes,
      activityType,
    });
    const nextLogs = [record, ...studyLogs];
    setStudyLogs(nextLogs);
    const nextStreak = calculateStreak(nextLogs.map((l) => l.date), today);
    const nextTotal = profile.totalMinutes + minutes;
    const nextLessons = profile.completedLessons + (incrementLessons ? 1 : 0);
    await handleUpdateProfile({
      totalMinutes: nextTotal,
      streakDays: nextStreak,
      completedLessons: nextLessons,
      lastActiveDate: today,
    });
  };

  const handleCreateConversation = async (
    input: Omit<Conversation, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => {
    const created = await createConversation(persistence, input);
    setConversations((prev) => [created, ...prev]);
    return created;
  };

  const handleUpdateConversation = async (
    id: string,
    patch: Partial<Pick<Conversation, 'title' | 'subject' | 'inputLanguage' | 'responseLanguage' | 'mode' | 'messageCount' | 'lastMessagePreview'>>,
  ) => {
    await updateConversationMeta(persistence, id, patch);
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, ...patch, updatedAt: new Date().toISOString() } : c)),
    );
  };

  const handleDeleteConversation = async (id: string) => {
    await deleteConversation(persistence, id);
    setConversations((prev) => prev.filter((c) => c.id !== id));
    showToast('Session deleted.');
  };

  const handleSaveMessage = async (
    conversationId: string,
    msg: Omit<ChatMessage, 'id' | 'ownerId' | 'conversationId' | 'createdAt' | 'imagePreviewUrl' | 'isError'>,
  ) => saveMessage(persistence, conversationId, msg);

  const handleSaveLesson = async (payload: {
    title: string;
    subject: string;
    language: LanguageCode;
    mode: TeachingMode;
    content: string;
    sourceType: SavedLesson['sourceType'];
  }) => {
    const rec = await saveLessonRecord(persistence, { ...payload, notes: '' });
    setSavedLessons((prev) => [rec, ...prev]);
    showToast('Saved to your lesson library.');
  };

  const handleUpdateLesson = async (
    id: string,
    patch: Partial<Pick<SavedLesson, 'notes' | 'content' | 'language' | 'title'>>,
  ) => {
    await updateSavedLesson(persistence, id, patch);
    setSavedLessons((prev) =>
      prev.map((l) => (l.id === id ? { ...l, ...patch, updatedAt: new Date().toISOString() } : l)),
    );
  };

  const handleDeleteLesson = async (id: string) => {
    await deleteSavedLesson(persistence, id);
    setSavedLessons((prev) => prev.filter((l) => l.id !== id));
    showToast('Lesson removed.');
  };

  const handleSaveQuizAttempt = async (
    attempt: Omit<QuizAttempt, 'id' | 'ownerId' | 'status' | 'createdAt'>,
  ) => {
    const rec = await saveQuizAttempt(persistence, attempt);
    setQuizAttempts((prev) => [rec, ...prev]);
  };

  const handleSavePlan = async (
    plan: Omit<LearningPlan, 'id' | 'ownerId' | 'completedTaskIds' | 'totalTasks' | 'createdAt' | 'updatedAt'>,
  ) => {
    const rec = await saveLearningPlan(persistence, plan);
    setLearningPlans((prev) => [rec, ...prev]);
    showToast('Learning plan saved.');
    return rec;
  };

  const handleTogglePlanTask = async (planId: string, taskId: string) => {
    const target = learningPlans.find((p) => p.id === planId);
    if (!target) return;
    const exists = target.completedTaskIds.includes(taskId);
    const nextIds = exists
      ? target.completedTaskIds.filter((id) => id !== taskId)
      : [...target.completedTaskIds, taskId];
    setLearningPlans((prev) =>
      prev.map((p) => (p.id === planId ? { ...p, completedTaskIds: nextIds } : p)),
    );
    await updatePlanTasks(persistence, planId, nextIds);
  };

  const handleDeletePlan = async (planId: string) => {
    await deleteLearningPlan(persistence, planId);
    setLearningPlans((prev) => prev.filter((p) => p.id !== planId));
    showToast('Learning plan deleted.');
  };

  const handleSaveVocab = async (item: Omit<VocabItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
    const rec = await saveVocabItem(persistence, item);
    setVocabulary((prev) => [rec, ...prev]);
    showToast('Word saved to vocabulary.');
  };

  const handleToggleVocab = async (id: string, mastered: boolean) => {
    setVocabulary((prev) => prev.map((v) => (v.id === id ? { ...v, mastered } : v)));
    await toggleVocabMastered(persistence, id, mastered);
  };

  const handleDeleteVocab = async (id: string) => {
    await deleteVocabItem(persistence, id);
    setVocabulary((prev) => prev.filter((v) => v.id !== id));
  };

  const handleExportData = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      profile,
      savedLessons,
      quizAttempts,
      learningPlans,
      studyLogs,
      vocabulary,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `polyglot-ai-progress-${getTodayIso()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Progress exported as JSON.');
  };

  const handleResetGuestData = () => {
    clearGuestStore();
    void refreshWorkspaceData();
  };

  const handleResendVerification = async () => {
    if (!firebaseUser) return;
    try {
      await sendEmailVerification(firebaseUser);
      showToast('Verification email sent. Check your inbox and reload once verified.');
    } catch {
      showToast('Unable to resend verification email right now. Please try again later.');
    }
  };

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-700 dark:bg-slate-950 dark:text-slate-300">
        <div className="flex items-center gap-2.5 text-sm font-medium">
          <Loader2 className="h-4 w-4 animate-spin text-blue-700 dark:text-blue-400" />
          <span>Loading Polyglot AI...</span>
        </div>
      </div>
    );
  }

  if (currentPage === 'landing') {
    return (
      <LandingPage
        uiLanguage={uiLanguage}
        onChangeUiLanguage={handleChangeUiLanguage}
        theme={theme}
        onToggleTheme={() => handleChangeTheme(theme === 'dark' ? 'light' : 'dark')}
        isAuthenticated={hasWorkspaceAccess}
        onGetStarted={(tier) => {
          if (tier) setSelectedPlanTier(tier);
          navigate(hasWorkspaceAccess ? 'dashboard' : 'auth');
        }}
        onTryGuest={handleEnterGuest}
      />
    );
  }

  if (currentPage === 'auth') {
    return (
      <AuthPage
        theme={theme}
        onToggleTheme={() => handleChangeTheme(theme === 'dark' ? 'light' : 'dark')}
        selectedPlanTier={selectedPlanTier}
        onBackToLanding={() => navigate('landing')}
        onContinueAsGuest={handleEnterGuest}
        onAuthSuccess={() => navigate('dashboard')}
      />
    );
  }

  return (
    <AppShell
      currentPage={currentPage}
      onNavigate={navigate}
      profile={profile}
      theme={theme}
      onToggleTheme={() => handleChangeTheme(theme === 'dark' ? 'light' : 'dark')}
      uiLanguage={uiLanguage}
      onChangeUiLanguage={handleChangeUiLanguage}
      isGuest={isGuest}
      isEmailUnverified={isEmailUnverified}
      onResendVerification={handleResendVerification}
      onSignOut={() => void handleSignOut()}
      onGoToAuth={() => navigate('auth')}
    >
      {dataError && (
        <div role="alert" className="mx-4 mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 sm:mx-6 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200">
          {dataError}
        </div>
      )}

      {dataLoading && conversations.length === 0 && studyLogs.length === 0 ? (
        <div className="flex items-center justify-center gap-2 py-24 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Loading your workspace...</span>
        </div>
      ) : (
        <>
          {currentPage === 'dashboard' && (
            <DashboardPage
              profile={profile}
              uiLanguage={uiLanguage}
              studyLogs={studyLogs}
              quizAttempts={quizAttempts}
              savedLessons={savedLessons}
              learningPlans={learningPlans}
              onNavigate={navigate}
              onOpenChat={(intent) => {
                if (intent) setChatIntent(intent);
                navigate('chat');
              }}
              onOpenQuiz={(intent) => {
                if (intent) setQuizIntent(intent);
                navigate('quizzes');
              }}
              onLogQuickStudy={async (mins, subject) => {
                await handleLogStudy(mins, subject, uiLanguage, 'lesson', false);
                showToast(`Logged ${mins} minutes of ${subject}.`);
              }}
            />
          )}

          {currentPage === 'chat' && (
            <ChatTutorPage
              profile={profile}
              persistence={persistence}
              conversations={conversations}
              launchIntent={chatIntent}
              onConsumeIntent={() => setChatIntent(null)}
              onCreateConversation={handleCreateConversation}
              onUpdateConversation={handleUpdateConversation}
              onDeleteConversation={handleDeleteConversation}
              onSaveMessage={handleSaveMessage}
              onBookmarkExplanation={(payload) => handleSaveLesson({ ...payload, sourceType: 'chat' })}
              onLogStudy={(mins, subject, lang, type) => handleLogStudy(mins, subject, lang, type, false)}
              onUpdateVoicePrefs={(voiceName, voiceSpeed) => void handleUpdateProfile({ voiceName, voiceSpeed })}
            />
          )}

          {currentPage === 'languages' && (
            <LanguageLearningPage
              profile={profile}
              vocabulary={vocabulary}
              onSaveVocab={handleSaveVocab}
              onToggleVocabMastered={handleToggleVocab}
              onDeleteVocab={handleDeleteVocab}
              onLogStudy={(mins, subject, lang, type) => handleLogStudy(mins, subject, lang, type, false)}
            />
          )}

          {currentPage === 'subjects' && (
            <SubjectLearningPage
              profile={profile}
              onUpdateCustomSubjects={async (next) => {
                await handleUpdateProfile({ customSubjects: next });
                showToast('Subjects list updated.');
              }}
              onOpenChat={(intent) => {
                setChatIntent(intent);
                navigate('chat');
              }}
              onOpenQuiz={(intent) => {
                setQuizIntent(intent);
                navigate('quizzes');
              }}
              onSaveLesson={(payload) => handleSaveLesson({ ...payload, sourceType: 'subject' })}
              onCompleteLesson={async (subject, lang) => {
                await handleLogStudy(10, subject, lang, 'lesson', true);
                showToast('Lesson marked complete (+10 min logged).');
              }}
            />
          )}

          {currentPage === 'quizzes' && (
            <QuizCenterPage
              profile={profile}
              quizAttempts={quizAttempts}
              launchIntent={quizIntent}
              onConsumeIntent={() => setQuizIntent(null)}
              onSaveAttempt={handleSaveQuizAttempt}
              onLogStudy={(mins, subject, lang, type) => handleLogStudy(mins, subject, lang, type, false)}
              onOpenChat={(intent) => {
                setChatIntent(intent);
                navigate('chat');
              }}
            />
          )}

          {currentPage === 'plans' && (
            <LearningPlansPage
              profile={profile}
              plans={learningPlans}
              onSavePlan={handleSavePlan}
              onToggleTask={handleTogglePlanTask}
              onDeletePlan={handleDeletePlan}
              onOpenChat={(intent) => {
                setChatIntent(intent);
                navigate('chat');
              }}
            />
          )}

          {currentPage === 'analytics' && (
            <AnalyticsPage
              profile={profile}
              studyLogs={studyLogs}
              quizAttempts={quizAttempts}
              onNavigate={navigate}
            />
          )}

          {currentPage === 'saved' && (
            <SavedLessonsPage
              profile={profile}
              lessons={savedLessons}
              onUpdateLesson={handleUpdateLesson}
              onDeleteLesson={handleDeleteLesson}
              onOpenChat={(intent) => {
                setChatIntent(intent);
                navigate('chat');
              }}
            />
          )}

          {currentPage === 'profile' && (
            <StudentProfilePage
              profile={profile}
              userEmail={firebaseUser?.email ?? null}
              isGuest={isGuest}
              emailVerified={Boolean(firebaseUser?.emailVerified)}
              savedLessonsCount={savedLessons.length}
              quizCount={quizAttempts.length}
              vocabCount={vocabulary.length}
              onSaveProfile={handleUpdateProfile}
              onGoToAuth={() => navigate('auth')}
            />
          )}

          {currentPage === 'settings' && (
            <SettingsPage
              profile={profile}
              theme={theme}
              uiLanguage={uiLanguage}
              isGuest={isGuest}
              onChangeTheme={handleChangeTheme}
              onChangeUiLanguage={handleChangeUiLanguage}
              onUpdatePrefs={handleUpdateProfile}
              onExportData={handleExportData}
              onResetGuestData={handleResetGuestData}
              onSignOut={() => void handleSignOut()}
            />
          )}
        </>
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 end-5 z-50 rounded-lg border border-slate-200 bg-slate-900 px-4 py-2.5 text-sm font-medium text-white shadow-lg dark:border-slate-700 dark:bg-slate-100 dark:text-slate-900"
        >
          {toast}
        </div>
      )}
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PolyglotApp />
    </ErrorBoundary>
  );
}
