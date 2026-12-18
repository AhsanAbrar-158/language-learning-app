import type { LanguageCode } from '../types/app';

export interface UiCopy {
  brand: string;
  nav: {
    dashboard: string;
    chat: string;
    languages: string;
    subjects: string;
    quizzes: string;
    plans: string;
    analytics: string;
    saved: string;
    profile: string;
    settings: string;
  };
  landing: {
    features: string;
    howItWorks: string;
    languages: string;
    pricing: string;
    getStarted: string;
    exploreFeatures: string;
    signIn: string;
    headline: string;
    subtitle: string;
  };
  common: {
    welcomeBack: string;
    startSession: string;
    save: string;
    cancel: string;
    delete: string;
    copy: string;
    copied: string;
    listen: string;
    stop: string;
    loading: string;
    signOut: string;
    darkMode: string;
    lightMode: string;
    search: string;
    beginner: string;
    intermediate: string;
    advanced: string;
  };
}

const EN: UiCopy = {
  brand: 'Polyglot AI',
  nav: {
    dashboard: 'Dashboard',
    chat: 'AI Teacher',
    languages: 'Languages',
    subjects: 'Subjects',
    quizzes: 'Quiz Center',
    plans: 'Learning Plans',
    analytics: 'Analytics',
    saved: 'Saved Lessons',
    profile: 'Profile',
    settings: 'Settings',
  },
  landing: {
    features: 'Features',
    howItWorks: 'How It Works',
    languages: 'Languages',
    pricing: 'Pricing',
    getStarted: 'Get Started',
    exploreFeatures: 'Explore Features',
    signIn: 'Sign In',
    headline: 'Learn Anything. In Any Language. With Your AI Teacher.',
    subtitle:
      'A personal multilingual tutor that explains tough concepts step by step, checks homework photos, practices pronunciation by voice, generates adaptive quizzes, and tracks your steady progress across 14 languages.',
  },
  common: {
    welcomeBack: 'Welcome back',
    startSession: 'Start Lesson',
    save: 'Save',
    cancel: 'Cancel',
    delete: 'Delete',
    copy: 'Copy',
    copied: 'Copied',
    listen: 'Listen',
    stop: 'Stop',
    loading: 'Loading...',
    signOut: 'Sign Out',
    darkMode: 'Dark Mode',
    lightMode: 'Light Mode',
    search: 'Search',
    beginner: 'Beginner',
    intermediate: 'Intermediate',
    advanced: 'Advanced',
  },
};

const OVERRIDES: Partial<Record<LanguageCode, Partial<{
  nav: Partial<UiCopy['nav']>;
  landing: Partial<UiCopy['landing']>;
  common: Partial<UiCopy['common']>;
}>>> = {
  ur: {
    nav: {
      dashboard: 'ڈیش بورڈ',
      chat: 'اے آئی استاد',
      languages: 'زبانیں',
      subjects: 'مضامین',
      quizzes: 'کوئز سینٹر',
      plans: 'تعلیمی منصوبے',
      analytics: 'پیش رفت',
      saved: 'محفوظ اسباق',
      profile: 'پروفائل',
      settings: 'ترتیبات',
    },
    landing: {
      features: 'خصوصیات',
      howItWorks: 'طریقہ کار',
      languages: 'زبانیں',
      pricing: 'قیمتیں',
      getStarted: 'شروع کریں',
      exploreFeatures: 'خصوصیات دیکھیں',
      signIn: 'سائن ان',
      headline: 'کچھ بھی سیکھیں۔ کسی بھی زبان میں۔ اپنے اے آئی استاد کے ساتھ۔',
      subtitle:
        'آپ کا ذاتی کثیر اللسانی استاد جو مشکل تصورات کو قدم بہ قدم سمجھاتا ہے، ہوم ورک کی تصاویر چیک کرتا ہے، آواز کے ذریعے تلفظ کی مشق کرواتا ہے اور 14 زبانوں میں آپ کی پیش رفت محفوظ رکھتا ہے۔',
    },
    common: {
      welcomeBack: 'خوش آمدید',
      startSession: 'سبق شروع کریں',
      save: 'محفوظ کریں',
      cancel: 'منسوخ',
      delete: 'حذف کریں',
      copy: 'کاپی',
      copied: 'کاپی ہو گیا',
      listen: 'سنیں',
      stop: 'روکیں',
      signOut: 'سائن آؤٹ',
      darkMode: 'ڈارک موڈ',
      lightMode: 'لائٹ موڈ',
      search: 'تلاش کریں',
      beginner: 'ابتدائی',
      intermediate: 'درمیانہ',
      advanced: 'اعلیٰ',
    },
  },
  ar: {
    nav: {
      dashboard: 'لوحة التحكم',
      chat: 'المعلم الذكي',
      languages: 'اللغات',
      subjects: 'المواد',
      quizzes: 'الاختبارات',
      plans: 'خطط التعلم',
      analytics: 'التقدم',
      saved: 'الدروس المحفوظة',
      profile: 'الملف الشخصي',
      settings: 'الإعدادات',
    },
    landing: {
      features: 'الميزات',
      howItWorks: 'كيف يعمل',
      languages: 'اللغات',
      pricing: 'الأسعار',
      getStarted: 'ابدأ الآن',
      exploreFeatures: 'استكشف الميزات',
      signIn: 'تسجيل الدخول',
      headline: 'تعلّم أي شيء. بأي لغة. مع معلمك الذكي.',
      subtitle:
        'معلم شخصي متعدد اللغات يشرح المفاهيم الصعبة خطوة بخطوة، يراجع صور الواجبات، يدربك على النطق بالصوت، ينشئ اختبارات تفاعلية، ويتابع تقدمك عبر 14 لغة.',
    },
    common: {
      welcomeBack: 'مرحباً بعودتك',
      startSession: 'ابدأ الدرس',
      save: 'حفظ',
      cancel: 'إلغاء',
      delete: 'حذف',
      copy: 'نسخ',
      copied: 'تم النسخ',
      listen: 'استمع',
      stop: 'إيقاف',
      signOut: 'تسجيل الخروج',
      darkMode: 'الوضع الداكن',
      lightMode: 'الوضع الفاتح',
      search: 'بحث',
      beginner: 'مبتدئ',
      intermediate: 'متوسط',
      advanced: 'متقدم',
    },
  },
  hi: {
    nav: { dashboard: 'डैशबोर्ड', chat: 'एआई शिक्षक', languages: 'भाषाएँ', subjects: 'विषय', quizzes: 'क्विज़ केंद्र', plans: 'अध्ययन योजना', analytics: 'प्रगति', saved: 'सहेजे गए पाठ', profile: 'प्रोफ़ाइल', settings: 'सेटिंग्स' },
    landing: { features: 'विशेषताएँ', howItWorks: 'यह कैसे काम करता है', languages: 'भाषाएँ', pricing: 'मूल्य निर्धारण', getStarted: 'शुरू करें', exploreFeatures: 'विशेषताएँ देखें', signIn: 'साइन इन' },
    common: { welcomeBack: 'वापसी पर स्वागत है', save: 'सहेजें', listen: 'सुनें', stop: 'रोकें', beginner: 'शुरुआती', intermediate: 'मध्यम', advanced: 'उन्नत' },
  },
  es: {
    nav: { dashboard: 'Panel', chat: 'Profesor IA', languages: 'Idiomas', subjects: 'Materias', quizzes: 'Cuestionarios', plans: 'Planes de Estudio', analytics: 'Progreso', saved: 'Lecciones Guardadas', profile: 'Perfil', settings: 'Configuración' },
    landing: { features: 'Funciones', howItWorks: 'Cómo Funciona', languages: 'Idiomas', pricing: 'Precios', getStarted: 'Comenzar', exploreFeatures: 'Explorar Funciones', signIn: 'Iniciar Sesión' },
    common: { welcomeBack: 'Bienvenido de nuevo', save: 'Guardar', listen: 'Escuchar', stop: 'Detener', beginner: 'Principiante', intermediate: 'Intermedio', advanced: 'Avanzado' },
  },
  fr: {
    nav: { dashboard: 'Tableau de bord', chat: 'Professeur IA', languages: 'Langues', subjects: 'Matières', quizzes: 'Quiz', plans: 'Plans d’étude', analytics: 'Progrès', saved: 'Leçons enregistrées', profile: 'Profil', settings: 'Paramètres' },
    landing: { features: 'Fonctionnalités', howItWorks: 'Comment ça marche', languages: 'Langues', pricing: 'Tarifs', getStarted: 'Commencer', exploreFeatures: 'Voir les fonctions', signIn: 'Connexion' },
    common: { welcomeBack: 'Bon retour', save: 'Enregistrer', listen: 'Écouter', stop: 'Arrêter', beginner: 'Débutant', intermediate: 'Intermédiaire', advanced: 'Avancé' },
  },
  de: {
    nav: { dashboard: 'Übersicht', chat: 'KI-Lehrer', languages: 'Sprachen', subjects: 'Fächer', quizzes: 'Quiz-Center', plans: 'Lernpläne', analytics: 'Fortschritt', saved: 'Gespeichert', profile: 'Profil', settings: 'Einstellungen' },
    landing: { features: 'Funktionen', howItWorks: 'So funktioniert’s', languages: 'Sprachen', pricing: 'Preise', getStarted: 'Jetzt starten', exploreFeatures: 'Funktionen ansehen', signIn: 'Anmelden' },
    common: { welcomeBack: 'Willkommen zurück', save: 'Speichern', listen: 'Anhören', stop: 'Stopp', beginner: 'Anfänger', intermediate: 'Mittelstufe', advanced: 'Fortgeschritten' },
  },
  zh: {
    nav: { dashboard: '仪表盘', chat: 'AI 导师', languages: '语言学习', subjects: '学科课程', quizzes: '测验中心', plans: '学习计划', analytics: '学习分析', saved: '已保存课程', profile: '个人资料', settings: '设置' },
    landing: { features: '功能', howItWorks: '使用方式', languages: '支持语言', pricing: '价格', getStarted: '立即开始', exploreFeatures: '探索功能', signIn: '登录' },
    common: { welcomeBack: '欢迎回来', save: '保存', listen: '朗读', stop: '停止', beginner: '初级', intermediate: '中级', advanced: '高级' },
  },
  ja: {
    nav: { dashboard: 'ダッシュボード', chat: 'AI教師', languages: '言語学習', subjects: '科目学習', quizzes: 'クイズ', plans: '学習プラン', analytics: '分析', saved: '保存済み', profile: 'プロフィール', settings: '設定' },
    landing: { features: '機能', howItWorks: '使い方', languages: '対応言語', pricing: '料金', getStarted: '始める', exploreFeatures: '機能を見る', signIn: 'ログイン' },
    common: { welcomeBack: 'おかえりなさい', save: '保存', listen: '聞く', stop: '停止', beginner: '初級', intermediate: '中級', advanced: '上級' },
  },
  tr: {
    nav: { dashboard: 'Panel', chat: 'YZ Öğretmen', languages: 'Diller', subjects: 'Dersler', quizzes: 'Sınav Merkezi', plans: 'Çalışma Planları', analytics: 'İlerleme', saved: 'Kayıtlı Dersler', profile: 'Profil', settings: 'Ayarlar' },
    landing: { features: 'Özellikler', howItWorks: 'Nasıl Çalışır', languages: 'Diller', pricing: 'Fiyatlar', getStarted: 'Başla', exploreFeatures: 'Özellikleri Keşfet', signIn: 'Giriş Yap' },
    common: { welcomeBack: 'Tekrar hoş geldiniz', save: 'Kaydet', listen: 'Dinle', stop: 'Durdur', beginner: 'Başlangıç', intermediate: 'Orta', advanced: 'İleri' },
  },
  pt: {
    nav: { dashboard: 'Painel', chat: 'Professor IA', languages: 'Idiomas', subjects: 'Matérias', quizzes: 'Quizzes', plans: 'Planos de Estudo', analytics: 'Progresso', saved: 'Aulas Salvas', profile: 'Perfil', settings: 'Configurações' },
    landing: { features: 'Recursos', howItWorks: 'Como Funciona', languages: 'Idiomas', pricing: 'Preços', getStarted: 'Começar', exploreFeatures: 'Ver Recursos', signIn: 'Entrar' },
    common: { welcomeBack: 'Bem-vindo de volta', save: 'Salvar', listen: 'Ouvir', stop: 'Parar', beginner: 'Iniciante', intermediate: 'Intermediário', advanced: 'Avançado' },
  },
  it: {
    nav: { dashboard: 'Dashboard', chat: 'Docente IA', languages: 'Lingue', subjects: 'Materie', quizzes: 'Quiz', plans: 'Piani di Studio', analytics: 'Progressi', saved: 'Lezioni Salvate', profile: 'Profilo', settings: 'Impostazioni' },
    landing: { features: 'Funzioni', howItWorks: 'Come Funziona', languages: 'Lingue', pricing: 'Prezzi', getStarted: 'Inizia Ora', exploreFeatures: 'Esplora', signIn: 'Accedi' },
    common: { welcomeBack: 'Bentornato', save: 'Salva', listen: 'Ascolta', stop: 'Ferma', beginner: 'Principiante', intermediate: 'Intermedio', advanced: 'Avanzato' },
  },
  bn: {
    nav: { dashboard: 'ড্যাশবোর্ড', chat: 'এআই শিক্ষক', languages: 'ভাষা', subjects: 'বিষয়সমূহ', quizzes: 'কুইজ', plans: 'শেখার পরিকল্পনা', analytics: 'অগ্রগতি', saved: 'সংরক্ষিত পাঠ', profile: 'প্রোফাইল', settings: 'সেটিংস' },
    landing: { features: 'বৈশিষ্ট্য', howItWorks: 'কীভাবে কাজ করে', languages: 'ভাষাসমূহ', pricing: 'মূল্য', getStarted: 'শুরু করুন', exploreFeatures: 'বৈশিষ্ট্য দেখুন', signIn: 'সাইন ইন' },
    common: { welcomeBack: 'ফিরে আসায় স্বাগতম', save: 'সংরক্ষণ', listen: 'শুনুন', stop: 'থামুন', beginner: 'প্রাথমিক', intermediate: 'মধ্যম', advanced: 'উন্নত' },
  },
  pa: {
    nav: { dashboard: 'ਡੈਸ਼ਬੋਰਡ', chat: 'ਏਆਈ ਅਧਿਆਪਕ', languages: 'ਭਾਸ਼ਾਵਾਂ', subjects: 'ਵਿਸ਼ੇ', quizzes: 'ਕੁਇਜ਼', plans: 'ਪੜ੍ਹਾਈ ਯੋਜਨਾ', analytics: 'ਤਰੱਕੀ', saved: 'ਸੰਭਾਲੇ ਪਾਠ', profile: 'ਪ੍ਰੋਫਾਈਲ', settings: 'ਸੈਟਿੰਗਾਂ' },
    landing: { features: 'ਵਿਸ਼ੇਸ਼ਤਾਵਾਂ', howItWorks: 'ਕਿਵੇਂ ਕੰਮ ਕਰਦਾ ਹੈ', languages: 'ਭਾਸ਼ਾਵਾਂ', pricing: 'ਕੀਮਤਾਂ', getStarted: 'ਸ਼ੁਰੂ ਕਰੋ', exploreFeatures: 'ਵਿਸ਼ੇਸ਼ਤਾਵਾਂ ਦੇਖੋ', signIn: 'ਸਾਈਨ ਇਨ' },
    common: { welcomeBack: 'ਵਾਪਸੀ ਤੇ ਜੀ ਆਇਆਂ ਨੂੰ', save: 'ਸੰਭਾਲੋ', listen: 'ਸੁਣੋ', stop: 'ਰੋਕੋ', beginner: 'ਸ਼ੁਰੂਆਤੀ', intermediate: 'ਦਰਮਿਆਨਾ', advanced: 'ਉੱਨਤ' },
  },
};

export function getUiCopy(code: LanguageCode): UiCopy {
  const override = OVERRIDES[code];
  if (!override) return EN;
  return {
    brand: EN.brand,
    nav: { ...EN.nav, ...override.nav },
    landing: { ...EN.landing, ...override.landing },
    common: { ...EN.common, ...override.common },
  };
}
