import type { AppLanguage } from '../types/models';

export interface LanguageOption {
  id: AppLanguage;
  label: string;
  nativeLabel: string;
  dir: 'ltr' | 'rtl';
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { id: 'en', label: 'English', nativeLabel: 'English', dir: 'ltr' },
  { id: 'ur-Latn', label: 'Roman Urdu', nativeLabel: 'Roman Urdu', dir: 'ltr' },
  { id: 'ur', label: 'Urdu', nativeLabel: 'اردو', dir: 'rtl' },
  { id: 'ar', label: 'Arabic', nativeLabel: 'العربية', dir: 'rtl' },
];

const EN = {
  'nav.dashboard': 'Dashboard',
  'nav.accounts': 'Accounts',
  'nav.expenses': 'Expenses',
  'nav.clients': 'Clients',
  'nav.products': 'Products',
  'nav.sales': 'Sales & Invoices',
  'nav.suppliers': 'Suppliers',
  'nav.reports': 'Reports',
  'nav.settings': 'Settings',

  'topbar.search': 'Search clients, invoices, products, accounts...',
  'topbar.quickExpense': 'Quick Expense',
  'topbar.quickSale': 'Quick Sale',

  'dash.title': 'Dashboard',
  'dash.subtitle': 'Real-time offline snapshot for',
  'dash.todayIn': "Today's Cash In",
  'dash.todayOut': "Today's Cash Out",
  'dash.monthlyProfit': 'Monthly Net Profit',
  'dash.receivables': 'Total Receivables',
  'dash.totalCashBank': 'Total Cash & Bank',
  'dash.cashFlow': 'Cash Flow (Last 14 Days)',
  'dash.accountBalances': 'Account Balances',
  'dash.recentActivity': 'Recent Ledger Activity',

  'settings.title': 'Settings & Data Safety',
  'settings.subtitle': 'Configure your business profile, currency, language, and local SQLite backups.',
  'settings.languageTitle': 'Language & Direction',
  'settings.languageDesc': 'Switch between English, Roman Urdu, Urdu (RTL), and Arabic (RTL).',
  'settings.save': 'Save Settings',
} as const;

export type TranslationKey = keyof typeof EN;

const TRANSLATIONS: Record<AppLanguage, Record<TranslationKey, string>> = {
  en: EN,
  'ur-Latn': {
    'nav.dashboard': 'Dashboard',
    'nav.accounts': 'Khata / Accounts',
    'nav.expenses': 'Akhrajaat',
    'nav.clients': 'Grahak / Clients',
    'nav.products': 'Maal / Products',
    'nav.sales': 'Farokht & Bills',
    'nav.suppliers': 'Suppliers',
    'nav.reports': 'Reports',
    'nav.settings': 'Settings',

    'topbar.search': 'Grahak, bill, maal ya khata talash karein...',
    'topbar.quickExpense': 'Naya Kharch',
    'topbar.quickSale': 'Naya Bill',

    'dash.title': 'Dashboard',
    'dash.subtitle': 'Offline karobari hisab baraye',
    'dash.todayIn': 'Aaj ki Aamad',
    'dash.todayOut': 'Aaj ka Kharch',
    'dash.monthlyProfit': 'Mahana Munafa',
    'dash.receivables': 'Wasooli Baqi',
    'dash.totalCashBank': 'Kul Cash aur Bank',
    'dash.cashFlow': 'Cash Flow (Pichlay 14 Din)',
    'dash.accountBalances': 'Accounts Balance',
    'dash.recentActivity': 'Haalia Khata Entries',

    'settings.title': 'Settings aur Backup',
    'settings.subtitle': 'Karobar ki maloomat, currency, zaban aur database backup set karein.',
    'settings.languageTitle': 'Zaban (Language)',
    'settings.languageDesc': 'English, Roman Urdu, Urdu (RTL) ya Arabic chunein.',
    'settings.save': 'Settings Mehfooz Karein',
  },
  ur: {
    'nav.dashboard': 'ڈیش بورڈ',
    'nav.accounts': 'اکاؤنٹس',
    'nav.expenses': 'اخراجات',
    'nav.clients': 'کلائنٹس',
    'nav.products': 'مصنوعات',
    'nav.sales': 'فروخت اور بل',
    'nav.suppliers': 'سپلائرز',
    'nav.reports': 'رپورٹس',
    'nav.settings': 'ترتیبات',

    'topbar.search': 'کلائنٹ، بل، مصنوعات یا اکاؤنٹ تلاش کریں...',
    'topbar.quickExpense': 'نیا خرچ',
    'topbar.quickSale': 'نیا بل',

    'dash.title': 'ڈیش بورڈ',
    'dash.subtitle': 'آف لائن کاروباری خلاصہ برائے',
    'dash.todayIn': 'آج کی آمدنی',
    'dash.todayOut': 'آج کا خرچ',
    'dash.monthlyProfit': 'ماہانہ خالص منافع',
    'dash.receivables': 'واجب الوصول رقم',
    'dash.totalCashBank': 'کل کیش اور بینک',
    'dash.cashFlow': 'کیش فلو (گزشتہ 14 دن)',
    'dash.accountBalances': 'اکاؤنٹ بیلنس',
    'dash.recentActivity': 'حالیہ کھاتہ اندراجات',

    'settings.title': 'ترتیبات اور بیک اپ',
    'settings.subtitle': 'کاروباری پروفائل، کرنسی، زبان اور ڈیٹا بیس بیک اپ کی ترتیب دیں۔',
    'settings.languageTitle': 'زبان (Language)',
    'settings.languageDesc': 'انگریزی، رومن اردو، اردو یا عربی منتخب کریں۔',
    'settings.save': 'ترتیبات محفوظ کریں',
  },
  ar: {
    'nav.dashboard': 'لوحة التحكم',
    'nav.accounts': 'الحسابات',
    'nav.expenses': 'المصروفات',
    'nav.clients': 'العملاء',
    'nav.products': 'المنتجات',
    'nav.sales': 'المبيعات والفواتير',
    'nav.suppliers': 'الموردون',
    'nav.reports': 'التقارير',
    'nav.settings': 'الإعدادات',

    'topbar.search': 'ابحث عن العملاء، الفواتير، المنتجات، الحسابات...',
    'topbar.quickExpense': 'مصروف سريع',
    'topbar.quickSale': 'فاتورة سريعة',

    'dash.title': 'لوحة التحكم',
    'dash.subtitle': 'ملخص الأعمال المحلي لـ',
    'dash.todayIn': 'الوارد اليوم',
    'dash.todayOut': 'المنصرف اليوم',
    'dash.monthlyProfit': 'صافي الربح الشهري',
    'dash.receivables': 'إجمالي المستحقات',
    'dash.totalCashBank': 'إجمالي النقد والبنك',
    'dash.cashFlow': 'التدفق النقدي (آخر 14 يوماً)',
    'dash.accountBalances': 'أرصدة الحسابات',
    'dash.recentActivity': 'أحدث قيود الدفتر',

    'settings.title': 'الإعدادات والنسخ الاحتياطي',
    'settings.subtitle': 'إعداد ملف العمل والعملة واللغة والنسخ الاحتياطي المحلي.',
    'settings.languageTitle': 'اللغة والاتجاه',
    'settings.languageDesc': 'اختر بين الإنجليزية والأردية اللاتينية والأردية والعربية.',
    'settings.save': 'حفظ الإعدادات',
  },
};

export function translate(lang: AppLanguage | string | undefined, key: TranslationKey): string {
  const validLang = (lang && lang in TRANSLATIONS ? lang : 'en') as AppLanguage;
  return TRANSLATIONS[validLang][key] ?? EN[key];
}

export function applyLanguageToDom(lang: AppLanguage | string | undefined) {
  const option = LANGUAGE_OPTIONS.find((o) => o.id === lang) ?? LANGUAGE_OPTIONS[0];
  document.documentElement.lang = option.id;
  document.documentElement.dir = option.dir;
}
