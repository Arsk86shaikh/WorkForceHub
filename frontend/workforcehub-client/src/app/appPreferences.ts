import { createContext, useContext } from 'react';

// ── Theme ──────────────────────────────────────────────────────────────────
export type ThemeMode = 'light' | 'dark';

export interface ThemeContextValue {
  theme: ThemeMode;
  isDark: boolean;
  toggleTheme: () => void;
  setTheme: (mode: ThemeMode) => void;
}

export const ThemeContext = createContext<ThemeContextValue | null>(null);

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return ctx;
}

// ── Language / Translator ──────────────────────────────────────────────────
export type LanguageCode = 'en' | 'hi' | 'mr' | 'ar';

export interface LanguageOption {
  code: LanguageCode;
  shortLabel: string;
  label: string;
  nativeLabel: string;
  dir: 'ltr' | 'rtl';
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: 'en', shortLabel: 'EN', label: 'English', nativeLabel: 'English', dir: 'ltr' },
  { code: 'hi', shortLabel: 'HI', label: 'Hindi', nativeLabel: 'हिन्दी', dir: 'ltr' },
  { code: 'mr', shortLabel: 'MR', label: 'Marathi', nativeLabel: 'मराठी', dir: 'ltr' },
  { code: 'ar', shortLabel: 'AR', label: 'Arabic', nativeLabel: 'العربية', dir: 'rtl' },
];

export type TranslationKey =
  | 'nav.dashboard'
  | 'nav.projects'
  | 'nav.tasks'
  | 'nav.workforce'
  | 'nav.users'
  | 'nav.teams'
  | 'nav.attendance'
  | 'nav.leaves'
  | 'nav.expenses'
  | 'nav.reports'
  | 'nav.documents'
  | 'nav.subscription'
  | 'nav.settings'
  | 'header.toggleSidebar'
  | 'header.registerUser'
  | 'header.themeLight'
  | 'header.themeDark'
  | 'header.language'
  | 'header.notifications'
  | 'header.markAllRead'
  | 'header.noNotifications'
  | 'header.signOut'
  | 'header.settingsSecurity'
  | 'header.manageSubscription'
  | 'header.workspaceOnline'
  | 'header.workspaceActive'
  | 'sidebar.lightMode'
  | 'sidebar.darkMode'
  | 'sidebar.registerStaff'
  | 'users.title'
  | 'users.subtitle'
  | 'users.registerButton'
  | 'users.quickRegister'
  | 'subscription.title'
  | 'subscription.subtitle'
  | 'subscription.currentPlan'
  | 'subscription.monthly'
  | 'subscription.annual'
  | 'subscription.saveBadge';

export const TRANSLATIONS: Record<LanguageCode, Record<TranslationKey, string>> = {
  en: {
    'nav.dashboard': 'Dashboard',
    'nav.projects': 'Projects',
    'nav.tasks': 'Tasks',
    'nav.workforce': 'Workforce',
    'nav.users': 'Register & Users',
    'nav.teams': 'Teams',
    'nav.attendance': 'Attendance',
    'nav.leaves': 'Leave Management',
    'nav.expenses': 'Expenses',
    'nav.reports': 'Reports',
    'nav.documents': 'Documents',
    'nav.subscription': 'Subscription',
    'nav.settings': 'Settings',
    'header.toggleSidebar': 'Toggle sidebar',
    'header.registerUser': 'Register',
    'header.themeLight': 'Switch to Light Mode',
    'header.themeDark': 'Switch to Dark Mode',
    'header.language': 'Language',
    'header.notifications': 'Notifications',
    'header.markAllRead': 'Mark all read',
    'header.noNotifications':
      'No notifications yet. Activity alerts will appear as project tasks and approvals run.',
    'header.signOut': 'Sign Out',
    'header.settingsSecurity': 'Settings & Security',
    'header.manageSubscription': 'Subscription & Billing',
    'header.workspaceOnline': 'Online',
    'header.workspaceActive': 'Active',
    'sidebar.lightMode': 'Light Mode',
    'sidebar.darkMode': 'Dark Mode',
    'sidebar.registerStaff': 'Register Staff',
    'users.title': 'Company User Accounts & Registration',
    'users.subtitle':
      'Register and manage Project Managers, Supervisors, Employees, Clients, and Admins from one place.',
    'users.registerButton': 'Register New Account',
    'users.quickRegister': 'Quick Register by Role',
    'subscription.title': 'Subscription & Billing',
    'subscription.subtitle':
      'Manage your WorkAxis plan, review live workspace usage, and compare enterprise tiers.',
    'subscription.currentPlan': 'Current Active Plan',
    'subscription.monthly': 'Monthly',
    'subscription.annual': 'Annual',
    'subscription.saveBadge': 'Save 20%',
  },
  hi: {
    'nav.dashboard': 'डैशबोर्ड',
    'nav.projects': 'प्रोजेक्ट्स',
    'nav.tasks': 'कार्य (Tasks)',
    'nav.workforce': 'कर्मचारी वर्ग',
    'nav.users': 'रजिस्टर व यूज़र्स',
    'nav.teams': 'टीमें',
    'nav.attendance': 'उपस्थिति',
    'nav.leaves': 'छुट्टी प्रबंधन',
    'nav.expenses': 'खर्चे',
    'nav.reports': 'रिपोर्ट्स',
    'nav.documents': 'दस्तावेज़',
    'nav.subscription': 'सब्सक्रिप्शन',
    'nav.settings': 'सेटिंग्स',
    'header.toggleSidebar': 'साइडबार टॉगल करें',
    'header.registerUser': 'रजिस्टर करें',
    'header.themeLight': 'लाइट मोड चालू करें',
    'header.themeDark': 'डार्क मोड चालू करें',
    'header.language': 'भाषा',
    'header.notifications': 'सूचनाएं',
    'header.markAllRead': 'सभी पढ़ी गई चिह्नित करें',
    'header.noNotifications': 'अभी कोई सूचना नहीं है। कार्य और स्वीकृति अलर्ट यहाँ दिखेंगे।',
    'header.signOut': 'साइन आउट',
    'header.settingsSecurity': 'सेटिंग्स व सुरक्षा',
    'header.manageSubscription': 'सब्सक्रिप्शन व बिलिंग',
    'header.workspaceOnline': 'ऑनलाइन',
    'header.workspaceActive': 'सक्रिय',
    'sidebar.lightMode': 'लाइट मोड',
    'sidebar.darkMode': 'डार्क मोड',
    'sidebar.registerStaff': 'स्टाफ रजिस्टर करें',
    'users.title': 'कंपनी यूज़र खाते व रजिस्ट्रेशन',
    'users.subtitle':
      'प्रोजेक्ट मैनेजर, सुपरवाइज़र, कर्मचारी, क्लाइंट और एडमिन को यहीं से रजिस्टर व प्रबंधित करें।',
    'users.registerButton': 'नया खाता रजिस्टर करें',
    'users.quickRegister': 'भूमिका अनुसार त्वरित रजिस्ट्रेशन',
    'subscription.title': 'सब्सक्रिप्शन और बिलिंग',
    'subscription.subtitle':
      'अपना WorkAxis प्लान प्रबंधित करें, लाइव उपयोग देखें और प्लान की तुलना करें।',
    'subscription.currentPlan': 'वर्तमान सक्रिय प्लान',
    'subscription.monthly': 'मासिक',
    'subscription.annual': 'वार्षिक',
    'subscription.saveBadge': '20% बचत',
  },
  mr: {
    'nav.dashboard': 'डॅशबोर्ड',
    'nav.projects': 'प्रकल्प',
    'nav.tasks': 'कामे (Tasks)',
    'nav.workforce': 'मनुष्यबळ',
    'nav.users': 'नोंदणी व वापरकर्ते',
    'nav.teams': 'टीम्स',
    'nav.attendance': 'हजेरी',
    'nav.leaves': 'रजा व्यवस्थापन',
    'nav.expenses': 'खर्च',
    'nav.reports': 'अहवाल',
    'nav.documents': 'कागदपत्रे',
    'nav.subscription': 'सबस्क्रिप्शन',
    'nav.settings': 'सेटिंग्ज',
    'header.toggleSidebar': 'साइडबार टॉगल करा',
    'header.registerUser': 'नोंदणी करा',
    'header.themeLight': 'लाइट मोड सुरू करा',
    'header.themeDark': 'डार्क मोड सुरू करा',
    'header.language': 'भाषा',
    'header.notifications': 'सूचना',
    'header.markAllRead': 'सर्व वाचलेले चिन्हांकित करा',
    'header.noNotifications': 'अद्याप कोणतीही सूचना नाही. कामांचे अलर्ट येथे दिसतील.',
    'header.signOut': 'साइन आउट',
    'header.settingsSecurity': 'सेटिंग्ज व सुरक्षा',
    'header.manageSubscription': 'सबस्क्रिप्शन व बिलिंग',
    'header.workspaceOnline': 'ऑनलाइन',
    'header.workspaceActive': 'सक्रिय',
    'sidebar.lightMode': 'लाइट मोड',
    'sidebar.darkMode': 'डार्क मोड',
    'sidebar.registerStaff': 'कर्मचारी नोंदणी',
    'users.title': 'कंपनी वापरकर्ता खाती व नोंदणी',
    'users.subtitle':
      'प्रकल्प व्यवस्थापक, पर्यवेक्षक, कर्मचारी, क्लायंट आणि अ‍ॅडमिनची एकाच ठिकाणाहून नोंदणी करा.',
    'users.registerButton': 'नवीन खाते नोंदवा',
    'users.quickRegister': 'भूमिकेनुसार त्वरित नोंदणी',
    'subscription.title': 'सबस्क्रिप्शन आणि बिलिंग',
    'subscription.subtitle':
      'तुमचा WorkAxis प्लॅन व्यवस्थापित करा, थेट वापर पहा आणि प्लॅनची तुलना करा.',
    'subscription.currentPlan': 'सध्याचा सक्रिय प्लॅन',
    'subscription.monthly': 'मासिक',
    'subscription.annual': 'वार्षिक',
    'subscription.saveBadge': '20% बचत',
  },
  ar: {
    'nav.dashboard': 'لوحة التحكم',
    'nav.projects': 'المشاريع',
    'nav.tasks': 'المهام',
    'nav.workforce': 'القوى العاملة',
    'nav.users': 'التسجيل والمستخدمون',
    'nav.teams': 'الفرق',
    'nav.attendance': 'الحضور',
    'nav.leaves': 'إدارة الإجازات',
    'nav.expenses': 'المصروفات',
    'nav.reports': 'التقارير',
    'nav.documents': 'المستندات',
    'nav.subscription': 'الاشتراك',
    'nav.settings': 'الإعدادات',
    'header.toggleSidebar': 'إظهار/إخفاء القائمة',
    'header.registerUser': 'تسجيل مستخدم',
    'header.themeLight': 'التبديل إلى الوضع الفاتح',
    'header.themeDark': 'التبديل إلى الوضع الداكن',
    'header.language': 'اللغة',
    'header.notifications': 'الإشعارات',
    'header.markAllRead': 'تحديد الكل كمقروء',
    'header.noNotifications': 'لا توجد إشعارات بعد. ستظهر التنبيهات عند تحديث المهام والموافقات.',
    'header.signOut': 'تسجيل الخروج',
    'header.settingsSecurity': 'الإعدادات والأمان',
    'header.manageSubscription': 'الاشتراك والفوترة',
    'header.workspaceOnline': 'متصل',
    'header.workspaceActive': 'نشط',
    'sidebar.lightMode': 'الوضع الفاتح',
    'sidebar.darkMode': 'الوضع الداكن',
    'sidebar.registerStaff': 'تسجيل موظف',
    'users.title': 'حسابات مستخدمي الشركة والتسجيل',
    'users.subtitle':
      'قم بتسجيل وإدارة مديري المشاريع والمشرفين والموظفين والعملاء والمديرين من مكان واحد.',
    'users.registerButton': 'تسجيل حساب جديد',
    'users.quickRegister': 'تسجيل سريع حسب الدور',
    'subscription.title': 'الاشتراك والفوترة',
    'subscription.subtitle': 'إدارة خطة WorkAxis الخاصة بك ومراجعة الاستخدام المباشر.',
    'subscription.currentPlan': 'الخطة النشطة الحالية',
    'subscription.monthly': 'شهري',
    'subscription.annual': 'سنوي',
    'subscription.saveBadge': 'وفر 20%',
  },
};

export interface LanguageContextValue {
  language: LanguageCode;
  option: LanguageOption;
  setLanguage: (code: LanguageCode) => void;
  t: (key: TranslationKey) => string;
}

export const LanguageContext = createContext<LanguageContextValue | null>(null);

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within LanguageProvider');
  }
  return ctx;
}

// ── Subscription ───────────────────────────────────────────────────────────
export type PlanId = 'starter' | 'professional' | 'enterprise';
export type BillingCycle = 'monthly' | 'annual';

export interface SubscriptionPlanSpec {
  id: PlanId;
  name: string;
  badgeLabel: string;
  tagline: string;
  monthlyPrice: number | null;
  annualPricePerMonth: number | null;
  maxMembers: number | null;
  maxProjects: number | null;
  maxTeams: number | null;
  features: string[];
}

export const SUBSCRIPTION_PLANS: SubscriptionPlanSpec[] = [
  {
    id: 'starter',
    name: 'Starter',
    badgeLabel: 'Starter',
    tagline: 'For growing contractors & single-site teams',
    monthlyPrice: 29,
    annualPricePerMonth: 23,
    maxMembers: 25,
    maxProjects: 10,
    maxTeams: 8,
    features: [
      'Up to 25 active workforce accounts',
      'Up to 10 active projects & milestones',
      'Departments, teams & worker directory',
      'Company Admin & Worker role access',
      'Standard email support',
    ],
  },
  {
    id: 'professional',
    name: 'Professional',
    badgeLabel: 'Pro Plan',
    tagline: 'Complete cloud suite for multi-site operations',
    monthlyPrice: 79,
    annualPricePerMonth: 63,
    maxMembers: 250,
    maxProjects: null,
    maxTeams: null,
    features: [
      'Up to 250 active workforce accounts',
      'Unlimited projects, teams & departments',
      'All 5 role dashboards & Client Portal',
      '4-level hierarchy (Admin → PM → Supervisor → Crew)',
      'Kanban tasks, attendance & priority support',
    ],
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    badgeLabel: 'Enterprise',
    tagline: 'Unlimited governance for large organizations',
    monthlyPrice: null,
    annualPricePerMonth: null,
    maxMembers: null,
    maxProjects: null,
    maxTeams: null,
    features: [
      'Unlimited workforce seats & multi-entity control',
      'Dedicated workspace governance & audit logs',
      'Custom onboarding & priority migration support',
      'Advanced role policies & compliance exports',
      '99.9% uptime SLA & dedicated success manager',
    ],
  },
];

export interface SubscriptionContextValue {
  planId: PlanId;
  plan: SubscriptionPlanSpec;
  billingCycle: BillingCycle;
  updatedAtIso: string;
  setPlan: (nextPlanId: PlanId) => void;
  setBillingCycle: (cycle: BillingCycle) => void;
}

export const SubscriptionContext = createContext<SubscriptionContextValue | null>(null);

export function useSubscription() {
  const ctx = useContext(SubscriptionContext);
  if (!ctx) {
    throw new Error('useSubscription must be used within SubscriptionProvider');
  }
  return ctx;
}
