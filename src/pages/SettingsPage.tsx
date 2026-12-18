import React, { useState } from 'react';
import { Download, Loader2, LogOut, Square, Trash2, Volume2 } from 'lucide-react';
import type { LanguageCode, ThemeMode, UserProfile, VoiceName } from '../types/app';
import { formatLanguageLabel, getLanguageOption, LANGUAGES, VOICE_OPTIONS, VOICE_SPEEDS } from '../lib/constants';
import { useSpeechPlayback } from '../hooks/useVoice';

interface SettingsPageProps {
  profile: UserProfile;
  theme: ThemeMode;
  uiLanguage: LanguageCode;
  isGuest: boolean;
  onChangeTheme: (theme: ThemeMode) => void;
  onChangeUiLanguage: (lang: LanguageCode) => void;
  onUpdatePrefs: (patch: Partial<Omit<UserProfile, 'ownerId'>>) => Promise<void>;
  onExportData: () => void;
  onResetGuestData: () => void;
  onSignOut: () => void;
}

export function SettingsPage({
  profile,
  theme,
  uiLanguage,
  isGuest,
  onChangeTheme,
  onChangeUiLanguage,
  onUpdatePrefs,
  onExportData,
  onResetGuestData,
  onSignOut,
}: SettingsPageProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const speech = useSpeechPlayback();

  const currentLang = getLanguageOption(uiLanguage);

  const handleVoiceChange = async (voiceName: VoiceName) => {
    await onUpdatePrefs({ voiceName });
    setStatusMessage(`Default voice set to ${voiceName}.`);
  };

  const handleSpeedChange = async (voiceSpeed: number) => {
    await onUpdatePrefs({ voiceSpeed });
    setStatusMessage(`Speaking speed set to ${voiceSpeed.toFixed(2)}x.`);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
          Settings
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
          Customize appearance, interface language, right-to-left layout behavior, AI teacher voice defaults, and your saved data.
        </p>
      </div>

      {statusMessage && (
        <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200">
          {statusMessage}
        </div>
      )}

      {/* Appearance */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">Appearance</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Choose between the crisp daylight theme and the low-glare dark slate theme.
        </p>
        <div className="mt-4 inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800" role="group" aria-label="Theme preference">
          {(['light', 'dark'] as ThemeMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => onChangeTheme(mode)}
              aria-pressed={theme === mode}
              className={`rounded-md px-4 py-2 text-sm font-medium capitalize transition-colors ${
                theme === mode
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              {mode} mode
            </button>
          ))}
        </div>
      </section>

      {/* Language & RTL */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          Language & layout direction
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Selecting Urdu or Arabic automatically activates a right-to-left (RTL) interface. You can still mix ask and answer languages inside AI Teacher Chat.
        </p>
        <div className="mt-4 max-w-sm">
          <label htmlFor="settings-ui-lang" className="block text-xs font-medium text-slate-500 dark:text-slate-400">
            Interface & default language
          </label>
          <select
            id="settings-ui-lang"
            value={uiLanguage}
            onChange={(e) => onChangeUiLanguage(e.target.value as LanguageCode)}
            className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {formatLanguageLabel(l)} {l.dir === 'rtl' ? '— RTL' : ''}
              </option>
            ))}
          </select>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Active layout direction: {currentLang.dir === 'rtl' ? 'Right-to-left (RTL)' : 'Left-to-right (LTR)'}
          </p>
        </div>
      </section>

      {/* Voice Teaching Defaults */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          Voice teaching defaults
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Choose the default AI teacher voice and playback speed for read-aloud responses and pronunciation practice.
        </p>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="settings-voice" className="block text-xs font-medium text-slate-500 dark:text-slate-400">
              AI Teacher voice
            </label>
            <select
              id="settings-voice"
              value={profile.voiceName}
              onChange={(e) => void handleVoiceChange(e.target.value as VoiceName)}
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              {VOICE_OPTIONS.map((v) => (
                <option key={v.id} value={v.id}>{v.label} — {v.tone}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="settings-speed" className="block text-xs font-medium text-slate-500 dark:text-slate-400">
              Speaking speed
            </label>
            <select
              id="settings-speed"
              value={String(profile.voiceSpeed)}
              onChange={(e) => void handleSpeedChange(Number(e.target.value))}
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-950"
            >
              {VOICE_SPEEDS.map((sp) => (
                <option key={sp} value={String(sp)}>{sp.toFixed(2)}x</option>
              ))}
            </select>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() =>
              void speech.speak(
                'settings-test',
                currentLang.greeting,
                uiLanguage,
                profile.voiceName,
                profile.voiceSpeed,
              )
            }
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            {speech.loadingId === 'settings-test' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : speech.speakingId === 'settings-test' ? (
              <Square className="h-3.5 w-3.5" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" />
            )}
            <span>{speech.speakingId === 'settings-test' ? 'Stop sample' : 'Test selected voice'}</span>
          </button>
          {speech.voiceError && (
            <span className="text-xs text-red-700 dark:text-red-400">{speech.voiceError}</span>
          )}
        </div>
      </section>

      {/* Account & Data */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          Account & learning data
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {isGuest
            ? 'Your data is stored locally in this browser. Export a backup anytime or reset the guest workspace.'
            : `Plan preference: ${profile.selectedPlanTier || 'Starter'}. Your records sync securely to your private Firebase workspace.`}
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onExportData}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <Download className="h-4 w-4" />
            <span>Export progress (JSON)</span>
          </button>

          {isGuest ? (
            confirmReset ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetGuestData();
                    setConfirmReset(false);
                    setStatusMessage('Guest workspace data has been reset.');
                  }}
                  className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
                >
                  Confirm reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 dark:border-slate-700 dark:text-slate-200"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-2 rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50 dark:border-red-900/60 dark:text-red-300 dark:hover:bg-red-950/40"
              >
                <Trash2 className="h-4 w-4" />
                <span>Reset guest data</span>
              </button>
            )
          ) : (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign out</span>
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
