import React, { useState } from 'react';
import { ArrowRight, Menu, Moon, Sun, X } from 'lucide-react';
import type { LanguageCode, ThemeMode } from '../types/app';
import { APP_IMAGES } from '../lib/assets';
import { formatLanguageLabel, LANGUAGES } from '../lib/constants';
import { getUiCopy } from '../lib/i18n';
import { BrandMark } from '../components/BrandMark';
import { SafeImage } from '../components/SafeImage';

interface LandingPageProps {
  uiLanguage: LanguageCode;
  onChangeUiLanguage: (lang: LanguageCode) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  isAuthenticated: boolean;
  onGetStarted: (planTier?: string) => void;
  onTryGuest: () => void;
}

const SAMPLE_STORIES = [
  {
    name: 'Nadia Hussain',
    role: 'Illustrative sample · Undergraduate Biology Student',
    before: 'Struggled to follow dense English cellular biology chapters before midterms.',
    outcome: 'Asked questions in Urdu and read structured English definitions side by side, cutting review time and retaining key pathways more clearly.',
  },
  {
    name: 'Tomasz Kowalski',
    role: 'Illustrative sample · Self-Taught Software Developer',
    before: 'Got stuck reading unfamiliar algorithm explanations with no one to check reasoning.',
    outcome: 'Used Intermediate and Advanced modes with step-by-step code walkthroughs and short-answer quizzes to solidify recursion and Big-O basics.',
  },
  {
    name: 'Sofia Mendoza',
    role: 'Illustrative sample · High School Exchange Applicant',
    before: 'Felt hesitant speaking Japanese aloud without gentle feedback on phrasing.',
    outcome: 'Practiced short cafe and classroom dialogues at 0.9x playback speed, using pronunciation tips and saved vocabulary cards each morning.',
  },
];

export function LandingPage({
  uiLanguage,
  onChangeUiLanguage,
  theme,
  onToggleTheme,
  isAuthenticated,
  onGetStarted,
  onTryGuest,
}: LandingPageProps) {
  const copy = getUiCopy(uiLanguage);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [previewLang, setPreviewLang] = useState<LanguageCode>(uiLanguage);
  const [billing, setBilling] = useState<'monthly' | 'annual'>('monthly');

  const activePreview = LANGUAGES.find((l) => l.code === previewLang) ?? LANGUAGES[0];

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const plans = [
    {
      name: 'Starter',
      audience: 'For curious independent learners',
      price: '$0',
      cadence: 'Free forever',
      rows: [
        ['Languages supported', 'All 14 (including RTL)'],
        ['AI tutoring modes', 'Beginner, Intermediate, Advanced'],
        ['Quiz generator', '4 question formats included'],
        ['Saved lessons & notes', 'Up to 25 saved items'],
        ['Voice playback & input', 'Standard access'],
      ],
      cta: 'Start with Starter',
      featured: false,
    },
    {
      name: 'Scholar',
      audience: 'For daily study and exam prep',
      price: billing === 'annual' ? '$9' : '$12',
      cadence: billing === 'annual' ? 'per month, billed annually' : 'per month',
      rows: [
        ['Languages supported', 'All 14 + instant lesson translation'],
        ['Homework photo review', 'Unlimited step-by-step uploads'],
        ['Personalized study plans', 'Multiple active multi-week plans'],
        ['Saved lessons & vocabulary', 'Unlimited synced library'],
        ['Voice & pronunciation', 'All 5 teacher voices, 0.75x–1.5x'],
      ],
      cta: 'Choose Scholar',
      featured: true,
    },
    {
      name: 'Classroom',
      audience: 'For families, tutors, and study groups',
      price: billing === 'annual' ? '$31' : '$39',
      cadence: billing === 'annual' ? 'per month, billed annually' : 'per month',
      rows: [
        ['Learner seats', 'Up to 10 individual profiles'],
        ['Custom subject tracks', 'Up to 25 custom subjects per learner'],
        ['Progress analytics', 'Weekly charts & quiz history'],
        ['Study export', 'Structured JSON progress summaries'],
        ['Cloud sync', 'Private per-student Firebase storage'],
      ],
      cta: 'Choose Classroom',
      featured: false,
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Strict 3-zone Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur dark:border-slate-800/80 dark:bg-slate-950/90">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          <a href="#top" className="whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 rounded">
            <BrandMark />
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300" aria-label="Landing navigation">
            <button type="button" onClick={() => scrollToSection('features')} className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              {copy.landing.features}
            </button>
            <button type="button" onClick={() => scrollToSection('how-it-works')} className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              {copy.landing.howItWorks}
            </button>
            <button type="button" onClick={() => scrollToSection('languages')} className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              {copy.landing.languages}
            </button>
            <button type="button" onClick={() => scrollToSection('pricing')} className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              {copy.landing.pricing}
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onGetStarted()}
              className="hidden sm:inline-flex items-center justify-center rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              {isAuthenticated ? copy.nav.dashboard : copy.landing.getStarted}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 md:hidden dark:text-slate-200 dark:hover:bg-slate-800"
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden dark:border-slate-800 dark:bg-slate-950">
            <div className="flex flex-col gap-3 text-sm font-medium text-slate-700 dark:text-slate-200">
              <button type="button" onClick={() => scrollToSection('features')} className="py-1.5 text-start">{copy.landing.features}</button>
              <button type="button" onClick={() => scrollToSection('how-it-works')} className="py-1.5 text-start">{copy.landing.howItWorks}</button>
              <button type="button" onClick={() => scrollToSection('languages')} className="py-1.5 text-start">{copy.landing.languages}</button>
              <button type="button" onClick={() => scrollToSection('pricing')} className="py-1.5 text-start">{copy.landing.pricing}</button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onGetStarted();
                }}
                className="mt-2 inline-flex items-center justify-center rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-medium text-white"
              >
                {isAuthenticated ? copy.nav.dashboard : copy.landing.getStarted}
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section id="top" className="hero-surface border-b border-slate-200 dark:border-slate-800">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="flex flex-col justify-center lg:col-span-6">
              <p className="text-sm font-medium text-blue-700 dark:text-blue-400">
                Polyglot AI — Personal Multilingual Tutor
              </p>
              <h1 className="mt-4 max-w-2xl font-display text-[clamp(2.25rem,4.1vw,3.6rem)] font-bold leading-[1.08] tracking-tight text-slate-900 text-balance dark:text-white">
                {copy.landing.headline}
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-[17px] dark:text-slate-300">
                {copy.landing.subtitle}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onGetStarted()}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
                >
                  <span>{isAuthenticated ? copy.nav.dashboard : copy.landing.getStarted}</span>
                  <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection('features')}
                  className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  {copy.landing.exploreFeatures}
                </button>
                {!isAuthenticated && (
                  <button
                    type="button"
                    onClick={onTryGuest}
                    className="px-2 py-2 text-sm font-medium text-slate-600 underline underline-offset-4 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white whitespace-nowrap"
                  >
                    Try as Guest
                  </button>
                )}
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-4 border-t border-slate-200/80 pt-5 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
                <div className="flex items-center gap-2">
                  <label htmlFor="landing-lang-select" className="font-medium">
                    Preview language
                  </label>
                  <select
                    id="landing-lang-select"
                    value={uiLanguage}
                    onChange={(e) => {
                      const next = e.target.value as LanguageCode;
                      onChangeUiLanguage(next);
                      setPreviewLang(next);
                    }}
                    className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {LANGUAGES.map((l) => (
                      <option key={l.code} value={l.code}>
                        {formatLanguageLabel(l)}
                      </option>
                    ))}
                  </select>
                </div>
                <span aria-hidden="true" className="hidden text-slate-300 sm:inline dark:text-slate-700">|</span>
                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="inline-flex items-center gap-1.5 font-medium text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                >
                  {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                  <span>{theme === 'dark' ? copy.common.lightMode : copy.common.darkMode}</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                <SafeImage
                  src={APP_IMAGES.heroStudy}
                  alt="Student studying with notebook and laptop in a sunlit modern library"
                  className="aspect-[16/10] w-full object-cover lg:h-full"
                  fallbackLabel="Polyglot AI study workspace"
                />
              </div>
            </div>
          </div>

          {/* Full-width 4-column fact strip */}
          <div className="mt-14 grid grid-cols-2 gap-6 border-t border-slate-200 pt-8 md:grid-cols-4 dark:border-slate-800">
            <div>
              <p className="font-display text-2xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-white">14</p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Languages with Urdu & Arabic RTL</p>
            </div>
            <div>
              <p className="font-display text-2xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-white">11+</p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Core subjects plus custom topics</p>
            </div>
            <div>
              <p className="font-display text-2xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-white">3</p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Adaptive teaching depth modes</p>
            </div>
            <div>
              <p className="font-display text-2xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-white">4</p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Interactive quiz question formats</p>
            </div>
          </div>
        </div>
      </section>

      {/* Asymmetric Bento Features */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 text-balance dark:text-white">
            Built for how real studying actually works
          </h2>
          <p className="mt-3 text-base text-slate-600 dark:text-slate-400">
            Ask a question in one language, read the step-by-step explanation in another, test recall right away, and keep every insight saved.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Wide feature 1: Homework photo review */}
          <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
            <div className="grid h-full grid-cols-1 sm:grid-cols-12">
              <div className="flex flex-col justify-between p-6 sm:col-span-6 sm:p-8">
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">01 · Multimodal Tutor</p>
                  <h3 className="mt-2 font-display text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
                    Upload homework photos for guided walkthroughs
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    Share a photo of a physics diagram, math equation, or worksheet. Polyglot AI inspects each step, explains why a method applies, and ends with a check-for-understanding question.
                  </p>
                </div>
                <p className="mt-6 text-xs text-slate-500 dark:text-slate-400">
                  PNG, JPEG, WebP · Beginner, Intermediate & Advanced
                </p>
              </div>
              <div className="sm:col-span-6">
                <SafeImage
                  src={APP_IMAGES.homeworkVision}
                  alt="Notebook with hand-drawn physics wave diagrams and trigonometry triangles"
                  className="h-56 w-full object-cover sm:h-full"
                  fallbackLabel="Homework diagram review"
                />
              </div>
            </div>
          </article>

          {/* Feature 2: Cross-language & RTL */}
          <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">02 · Cross-Language Tutoring</p>
              <h3 className="mt-2 font-display text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
                Ask in one language, learn in another
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Type or speak in English and receive clear explanations in Urdu, Arabic, Spanish, Japanese, or any of the 14 supported languages. Urdu and Arabic automatically switch to clean right-to-left typography.
              </p>
            </div>
            <div className="mt-6 space-y-2 border-t border-slate-100 pt-4 text-sm dark:border-slate-800">
              <p className="text-slate-500 dark:text-slate-400">Input (English): Explain inertia simply.</p>
              <p dir="rtl" className="font-medium text-slate-900 dark:text-slate-100">
                جمود کا مطلب ہے کہ کوئی جسم اپنی حالت تب تک نہیں بدلتا جب تک بیرونی قوت نہ لگے۔
              </p>
            </div>
          </article>

          {/* Feature 3: Quiz & Plans */}
          <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">03 · Active Recall & Planning</p>
              <h3 className="mt-2 font-display text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
                Adaptive quizzes and structured weekly plans
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Generate multiple-choice, true/false, fill-in-the-blank, and short-answer quizzes on any topic with fair grading and improvement suggestions. Turn goals and daily minutes into checkable daily and weekly schedules.
              </p>
            </div>
            <p className="mt-6 text-xs text-slate-500 dark:text-slate-400">
              Instant explanations · Saved quiz history · Streak tracking
            </p>
          </article>

          {/* Wide feature 4: Voice teaching */}
          <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
            <div className="grid h-full grid-cols-1 sm:grid-cols-12">
              <div className="sm:col-span-6">
                <SafeImage
                  src={APP_IMAGES.voiceTutoring}
                  alt="Matte charcoal studio headphones beside a hardcover study notebook"
                  className="h-56 w-full object-cover sm:h-full"
                  fallbackLabel="Voice tutoring studio"
                />
              </div>
              <div className="flex flex-col justify-between p-6 sm:col-span-6 sm:p-8">
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">04 · Voice Teaching</p>
                  <h3 className="mt-2 font-display text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
                    Speak, listen, and refine pronunciation
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    Record spoken questions or practice sentences, hear natural AI teacher audio across 5 distinct voices, adjust playback speed from 0.75x to 1.5x, and rehearse real-world dialogues.
                  </p>
                </div>
                <p className="mt-6 text-xs text-slate-500 dark:text-slate-400">
                  Speech-to-text · Gemini TTS audio · Roleplay feedback
                </p>
              </div>
            </div>
          </article>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="border-y border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              How it works
            </h2>
            <p className="mt-3 text-base text-slate-600 dark:text-slate-400">
              Start a focused session in under a minute without setting up complex courses.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-8 md:grid-cols-3">
            {[
              {
                num: '01.',
                title: 'Set your language and level',
                body: 'Pick your preferred interface language, input and response language pair, and Beginner, Intermediate, or Advanced depth. Switch any setting mid-conversation.',
              },
              {
                num: '02.',
                title: 'Ask, speak, or attach homework',
                body: 'Chat conversationally, record your voice, or upload a homework image. Your teacher explains patiently with concrete examples, grammar guidance, and practice prompts.',
              },
              {
                num: '03.',
                title: 'Quiz, save, and stay consistent',
                body: 'Bookmark key explanations into Saved Lessons, translate them anytime, run adaptive quizzes, and watch streaks and study hours build on your dashboard.',
              },
            ].map((step) => (
              <div key={step.num} className="border-t border-slate-200 pt-6 dark:border-slate-800">
                <p className="font-mono text-sm font-medium text-blue-700 tabular-nums dark:text-blue-400">{step.num}</p>
                <h3 className="mt-3 font-display text-lg font-semibold text-slate-900 dark:text-white">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Supported Languages */}
      <section id="languages" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              14 supported languages
            </h2>
            <p className="mt-3 text-base text-slate-600 dark:text-slate-400">
              Select any language to preview its greeting and sample tutor prompt, or switch the interface directly.
            </p>

            <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {activePreview.name} · {activePreview.region} · {activePreview.dir === 'rtl' ? 'Right-to-left' : 'Left-to-right'}
              </p>
              <p
                dir={activePreview.dir}
                className="mt-3 font-display text-lg font-semibold text-slate-900 dark:text-white"
              >
                {activePreview.greeting}
              </p>
              <p
                dir={activePreview.dir}
                className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400"
              >
                {activePreview.samplePrompt}
              </p>
              <button
                type="button"
                onClick={() => onChangeUiLanguage(activePreview.code)}
                className="mt-5 inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                Use {activePreview.name} interface
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:col-span-8">
            {LANGUAGES.map((lang) => {
              const selected = lang.code === previewLang;
              return (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => setPreviewLang(lang.code)}
                  aria-pressed={selected}
                  className={`flex flex-col items-start rounded-xl border p-4 text-start transition-colors ${
                    selected
                      ? 'border-blue-700 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/40'
                      : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
                  }`}
                >
                  <span dir={lang.dir} className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    {lang.nativeName}
                  </span>
                  <span className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    {lang.name}{lang.dir === 'rtl' ? ' · RTL' : ''}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Clearly Identified Sample Testimonials */}
      <section className="border-y border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Sample content · Illustrative learner scenarios
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              How learners put Polyglot AI to work
            </h2>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
              The stories below are clearly labeled sample examples illustrating typical study workflows, not verified third-party customer endorsements.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
            {SAMPLE_STORIES.map((story) => (
              <figure key={story.name} className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-6 dark:border-slate-800 dark:bg-slate-950/60">
                <blockquote className="space-y-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  <p>{story.before}</p>
                  <p className="text-slate-900 dark:text-slate-100">{story.outcome}</p>
                </blockquote>
                <figcaption className="mt-6 border-t border-slate-200 pt-4 dark:border-slate-800">
                  <p className="font-display text-sm font-semibold text-slate-900 dark:text-white">{story.name}</p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{story.role}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div className="max-w-xl">
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Transparent plans for every learner
            </h2>
            <p className="mt-3 text-base text-slate-600 dark:text-slate-400">
              Start free with all 14 languages and upgrade whenever you need unlimited saved lessons or shared study seats.
            </p>
          </div>

          <div className="inline-flex items-center gap-1 self-start rounded-lg bg-slate-200/80 p-1 dark:bg-slate-800" role="group" aria-label="Billing interval">
            <button
              type="button"
              onClick={() => setBilling('monthly')}
              aria-pressed={billing === 'monthly'}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                billing === 'monthly'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setBilling('annual')}
              aria-pressed={billing === 'annual'}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                billing === 'annual'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              Annual (save 20%)
            </button>
          </div>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {plans.map((plan) => (
            <div
              key={plan.name}
              className={`flex flex-col justify-between rounded-2xl border p-6 sm:p-8 ${
                plan.featured
                  ? 'border-blue-700 bg-white dark:border-blue-500 dark:bg-slate-900'
                  : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
              }`}
            >
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-display text-xl font-semibold text-slate-900 dark:text-white">{plan.name}</h3>
                  {plan.featured && (
                    <span className="text-xs font-medium text-blue-700 dark:text-blue-400">Most chosen</span>
                  )}
                </div>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{plan.audience}</p>
                <div className="mt-6 flex items-baseline gap-2">
                  <span className="font-display text-4xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-white">
                    {plan.price}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">{plan.cadence}</span>
                </div>

                <dl className="mt-8 divide-y divide-slate-100 border-t border-slate-100 text-sm dark:divide-slate-800 dark:border-slate-800">
                  {plan.rows.map(([label, value]) => (
                    <div key={label} className="flex items-center justify-between gap-4 py-3">
                      <dt className="text-slate-600 dark:text-slate-400">{label}</dt>
                      <dd className="text-end font-medium text-slate-900 dark:text-slate-100">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              <button
                type="button"
                onClick={() => onGetStarted(plan.name)}
                className={`mt-8 inline-flex w-full items-center justify-center rounded-lg px-4 py-2.5 text-sm font-medium transition-colors ${
                  plan.featured
                    ? 'bg-blue-700 text-white hover:bg-blue-800'
                    : 'border border-slate-300 bg-white text-slate-900 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                {plan.cta}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 px-4 py-10 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>
            <BrandMark className="text-base" />
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Your Personal AI Teacher · 14 languages · © {new Date().getFullYear()} Polyglot AI
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-sm text-slate-600 dark:text-slate-400">
            <button type="button" onClick={() => scrollToSection('features')} className="hover:text-slate-900 dark:hover:text-white">
              {copy.landing.features}
            </button>
            <button type="button" onClick={() => scrollToSection('how-it-works')} className="hover:text-slate-900 dark:hover:text-white">
              {copy.landing.howItWorks}
            </button>
            <button type="button" onClick={() => scrollToSection('languages')} className="hover:text-slate-900 dark:hover:text-white">
              {copy.landing.languages}
            </button>
            <button type="button" onClick={() => scrollToSection('pricing')} className="hover:text-slate-900 dark:hover:text-white">
              {copy.landing.pricing}
            </button>
            <button type="button" onClick={() => onGetStarted()} className="font-medium text-blue-700 hover:text-blue-800 dark:text-blue-400">
              {isAuthenticated ? copy.nav.dashboard : copy.landing.signIn}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
