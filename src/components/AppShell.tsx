import React, { useState } from 'react';
import {
  BarChart3,
  BookMarked,
  BookOpen,
  CalendarRange,
  ClipboardCheck,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  Moon,
  Settings,
  Sun,
  User,
  X,
} from 'lucide-react';
import type { LanguageCode, PageId, ThemeMode, UserProfile } from '../types/app';
import { APP_IMAGES } from '../lib/assets';
import { formatLanguageLabel, LANGUAGES } from '../lib/constants';
import { getUiCopy } from '../lib/i18n';
import { BrandMark } from './BrandMark';
import { SafeImage } from './SafeImage';

interface AppShellProps {
  currentPage: PageId;
  onNavigate: (page: PageId) => void;
  profile: UserProfile;
  theme: ThemeMode;
  onToggleTheme: () => void;
  uiLanguage: LanguageCode;
  onChangeUiLanguage: (lang: LanguageCode) => void;
  isGuest: boolean;
  isEmailUnverified: boolean;
  onResendVerification?: () => void;
  onSignOut: () => void;
  onGoToAuth: () => void;
  children: React.ReactNode;
}

export function AppShell({
  currentPage,
  onNavigate,
  profile,
  theme,
  onToggleTheme,
  uiLanguage,
  onChangeUiLanguage,
  isGuest,
  isEmailUnverified,
  onResendVerification,
  onSignOut,
  onGoToAuth,
  children,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const copy = getUiCopy(uiLanguage);

  const primaryNav: Array<{ id: PageId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'dashboard', label: copy.nav.dashboard, icon: LayoutDashboard },
    { id: 'chat', label: copy.nav.chat, icon: MessageSquareText },
    { id: 'languages', label: copy.nav.languages, icon: Globe },
    { id: 'subjects', label: copy.nav.subjects, icon: BookOpen },
    { id: 'quizzes', label: copy.nav.quizzes, icon: ClipboardCheck },
    { id: 'plans', label: copy.nav.plans, icon: CalendarRange },
    { id: 'analytics', label: copy.nav.analytics, icon: BarChart3 },
    { id: 'saved', label: copy.nav.saved, icon: BookMarked },
  ];

  const accountNav: Array<{ id: PageId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'profile', label: copy.nav.profile, icon: User },
    { id: 'settings', label: copy.nav.settings, icon: Settings },
  ];

  const currentLabel =
    [...primaryNav, ...accountNav].find((item) => item.id === currentPage)?.label ?? copy.nav.dashboard;

  const handleSelect = (page: PageId) => {
    onNavigate(page);
    setMobileOpen(false);
  };

  const avatarSrc = profile.photoURL || APP_IMAGES.defaultAvatar;

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white dark:bg-slate-900">
      <div className="flex h-14 items-center justify-between border-b border-slate-200 px-5 dark:border-slate-800">
        <button
          type="button"
          onClick={() => handleSelect('landing')}
          className="text-start focus-visible:outline-2 focus-visible:outline-offset-4 rounded"
          aria-label="Polyglot AI home"
        >
          <BrandMark className="text-base" />
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Primary workspace navigation">
        <ul className="space-y-1">
          {primaryNav.map((item) => {
            const Icon = item.icon;
            const active = currentPage === item.id;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-blue-50 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-white'
                  }`}
                >
                  <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-blue-700 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'}`} />
                  <span className="truncate">{item.label}</span>
                </button>
              </li>
            );
          })}
        </ul>

        <div className="my-4 border-t border-slate-200 dark:border-slate-800" />

        <ul className="space-y-1">
          {accountNav.map((item) => {
            const Icon = item.icon;
            const active = currentPage === item.id;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-blue-50 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-white'
                  }`}
                >
                  <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-blue-700 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'}`} />
                  <span className="truncate">{item.label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-slate-200 p-4 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => handleSelect('profile')}
            className="flex min-w-0 flex-1 items-center gap-3 rounded-lg p-1 text-start hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <SafeImage
              src={avatarSrc}
              alt={profile.displayName}
              className="h-9 w-9 shrink-0 rounded-full object-cover"
              fallbackLabel={profile.displayName.slice(0, 2).toUpperCase()}
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                {profile.displayName}
              </p>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                {isGuest ? 'Guest session' : profile.learningLevel}
              </p>
            </div>
          </button>
          {isGuest ? (
            <button
              type="button"
              onClick={onGoToAuth}
              className="rounded-lg bg-blue-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              {copy.landing.signIn}
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
              aria-label={copy.common.signOut}
              title={copy.common.signOut}
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:start-0 lg:z-30 lg:flex lg:w-64 lg:flex-col border-e border-slate-200 dark:border-slate-800">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label="Dismiss menu backdrop"
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 bg-slate-950/50"
          />
          <aside className="relative z-10 flex w-72 max-w-[82vw] flex-col border-e border-slate-200 dark:border-slate-800">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col lg:ps-64">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6 dark:border-slate-800 dark:bg-slate-900/95">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 lg:hidden dark:text-slate-200 dark:hover:bg-slate-800"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden text-slate-500 sm:inline dark:text-slate-400">Workspace</span>
              <span className="hidden text-slate-300 sm:inline dark:text-slate-700" aria-hidden="true">/</span>
              <span className="truncate font-display font-semibold text-slate-900 dark:text-slate-100">
                {currentLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="workspace-language-select" className="sr-only">
              Interface and default language
            </label>
            <select
              id="workspace-language-select"
              value={uiLanguage}
              onChange={(e) => onChangeUiLanguage(e.target.value as LanguageCode)}
              className="h-9 max-w-[116px] truncate rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 hover:border-slate-300 sm:max-w-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {formatLanguageLabel(lang)}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? copy.common.lightMode : copy.common.darkMode}
              title={theme === 'dark' ? copy.common.lightMode : copy.common.darkMode}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        {isGuest && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-100/90 px-4 py-2 text-xs text-slate-700 sm:px-6 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
            <span>You are exploring in a local guest session. Progress stays on this device until you sign in.</span>
            <button
              type="button"
              onClick={onGoToAuth}
              className="font-medium text-blue-700 underline underline-offset-2 hover:text-blue-800 dark:text-blue-400"
            >
              Sign in to sync across devices
            </button>
          </div>
        )}

        {isEmailUnverified && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900 sm:px-6 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-200">
            <span>Verify your email address to enable cloud sync in Firestore. Changes are stored locally until verified.</span>
            {onResendVerification && (
              <button
                type="button"
                onClick={onResendVerification}
                className="font-medium underline underline-offset-2 hover:opacity-80"
              >
                Resend verification email
              </button>
            )}
          </div>
        )}

        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
