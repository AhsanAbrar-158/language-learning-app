import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { AgeGroup, LanguageCode, TeachingMode, UserProfile } from '../types/app';
import { APP_IMAGES } from '../lib/assets';
import { AGE_GROUPS, formatLanguageLabel, LANGUAGES, TEACHING_MODES } from '../lib/constants';
import { formatHoursDecimal, validateProfileInput } from '../lib/learningLogic';
import { SafeImage } from '../components/SafeImage';

interface StudentProfilePageProps {
  profile: UserProfile;
  userEmail: string | null;
  isGuest: boolean;
  emailVerified: boolean;
  savedLessonsCount: number;
  quizCount: number;
  vocabCount: number;
  onSaveProfile: (patch: Partial<Omit<UserProfile, 'ownerId'>>) => Promise<void>;
  onGoToAuth: () => void;
}

export function StudentProfilePage({
  profile,
  userEmail,
  isGuest,
  emailVerified,
  savedLessonsCount,
  quizCount,
  vocabCount,
  onSaveProfile,
  onGoToAuth,
}: StudentProfilePageProps) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [photoURL, setPhotoURL] = useState(profile.photoURL);
  const [bio, setBio] = useState(profile.bio);
  const [ageGroup, setAgeGroup] = useState<AgeGroup>(profile.ageGroup);
  const [nativeLanguage, setNativeLanguage] = useState<LanguageCode>(profile.nativeLanguage);
  const [preferredLanguage, setPreferredLanguage] = useState<LanguageCode>(profile.preferredLanguage);
  const [learningLevel, setLearningLevel] = useState<TeachingMode>(profile.learningLevel);
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState<number>(profile.dailyGoalMinutes);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setDisplayName(profile.displayName);
    setPhotoURL(profile.photoURL);
    setBio(profile.bio);
    setAgeGroup(profile.ageGroup);
    setNativeLanguage(profile.nativeLanguage);
    setPreferredLanguage(profile.preferredLanguage);
    setLearningLevel(profile.learningLevel);
    setDailyGoalMinutes(profile.dailyGoalMinutes);
  }, [profile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedNotice(false);
    const err = validateProfileInput(displayName, photoURL, dailyGoalMinutes);
    if (err) {
      setError(err);
      return;
    }
    setSaving(true);
    try {
      await onSaveProfile({
        displayName: displayName.trim(),
        photoURL: photoURL.trim(),
        bio: bio.trim(),
        ageGroup,
        nativeLanguage,
        preferredLanguage,
        learningLevel,
        dailyGoalMinutes,
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } catch (saveErr) {
      setError(saveErr instanceof Error ? saveErr.message : 'Unable to save profile changes.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
          Student Profile
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
          Your AI teacher uses your age group, preferred languages, and learning level to tailor explanations and pacing.
        </p>
      </div>

      {/* Summary card */}
      <section className="flex flex-col gap-6 rounded-xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
        <SafeImage
          src={photoURL || APP_IMAGES.defaultAvatar}
          alt={displayName || 'Student portrait'}
          className="h-20 w-20 shrink-0 rounded-full object-cover"
          fallbackLabel={(displayName || 'ST').slice(0, 2).toUpperCase()}
        />
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-display text-lg font-semibold text-slate-900 dark:text-white">
            {profile.displayName}
          </h2>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
            {isGuest
              ? 'Local guest profile · Not synced to cloud'
              : `${userEmail || 'Signed-in account'} · ${emailVerified ? 'Verified' : 'Verification pending'}`}
          </p>
          <p className="mt-2 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {formatHoursDecimal(profile.totalMinutes)} hrs studied · {profile.completedLessons} lessons completed · {quizCount} quizzes · {savedLessonsCount} saved · {vocabCount} words
          </p>
        </div>
        {isGuest && (
          <button
            type="button"
            onClick={onGoToAuth}
            className="self-start rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 sm:self-auto whitespace-nowrap"
          >
            Sign in to save account
          </button>
        )}
      </section>

      {/* Edit form */}
      <form onSubmit={handleSubmit} noValidate className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          Personal details & learning preferences
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="profile-name" className="block text-sm font-medium text-slate-800 dark:text-slate-200">
              Display name
            </label>
            <input
              id="profile-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={80}
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm focus:border-blue-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label htmlFor="profile-age" className="block text-sm font-medium text-slate-800 dark:text-slate-200">
              Age group
            </label>
            <select
              id="profile-age"
              value={ageGroup}
              onChange={(e) => setAgeGroup(e.target.value as AgeGroup)}
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              {AGE_GROUPS.map((ag) => (
                <option key={ag} value={ag}>{ag}</option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="profile-photo" className="block text-sm font-medium text-slate-800 dark:text-slate-200">
              Profile picture URL (optional)
            </label>
            <div className="mt-1.5 flex gap-2">
              <input
                id="profile-photo"
                type="url"
                value={photoURL}
                onChange={(e) => setPhotoURL(e.target.value)}
                placeholder="https://example.com/photo.jpg (leave blank for default portrait)"
                maxLength={500}
                className="h-10 flex-1 rounded-lg border border-slate-300 bg-white px-3.5 text-sm focus:border-blue-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
              />
              {photoURL && (
                <button
                  type="button"
                  onClick={() => setPhotoURL('')}
                  className="rounded-lg border border-slate-300 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="profile-bio" className="block text-sm font-medium text-slate-800 dark:text-slate-200">
              Short bio & study goals
            </label>
            <textarea
              id="profile-bio"
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              maxLength={400}
              placeholder="What are you currently preparing for or excited to learn?"
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white p-3 text-sm focus:border-blue-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label htmlFor="profile-native-lang" className="block text-sm font-medium text-slate-800 dark:text-slate-200">
              Native / question language
            </label>
            <select
              id="profile-native-lang"
              value={nativeLanguage}
              onChange={(e) => setNativeLanguage(e.target.value as LanguageCode)}
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>{formatLanguageLabel(l)}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="profile-pref-lang" className="block text-sm font-medium text-slate-800 dark:text-slate-200">
              Preferred explanation language
            </label>
            <select
              id="profile-pref-lang"
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value as LanguageCode)}
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>{formatLanguageLabel(l)}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="profile-level" className="block text-sm font-medium text-slate-800 dark:text-slate-200">
              Default teaching level
            </label>
            <select
              id="profile-level"
              value={learningLevel}
              onChange={(e) => setLearningLevel(e.target.value as TeachingMode)}
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              {TEACHING_MODES.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="profile-goal-min" className="block text-sm font-medium text-slate-800 dark:text-slate-200">
              Daily study goal (minutes)
            </label>
            <input
              id="profile-goal-min"
              type="number"
              min={5}
              max={360}
              step={5}
              value={dailyGoalMinutes}
              onChange={(e) => setDailyGoalMinutes(Number(e.target.value))}
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm tabular-nums focus:border-blue-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
        </div>

        {error && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200">
            {error}
          </div>
        )}

        <div className="flex items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Save profile</span>
          </button>
          {savedNotice && (
            <span role="status" className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
              Profile updated.
            </span>
          )}
        </div>
      </form>
    </div>
  );
}
