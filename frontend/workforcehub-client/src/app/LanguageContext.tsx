import { useEffect, useState, type ReactNode } from 'react';
import {
  LANGUAGE_OPTIONS,
  LanguageContext,
  TRANSLATIONS,
  type LanguageCode,
  type TranslationKey,
} from './appPreferences';

const STORAGE_KEY = 'workaxis_lang';

function readInitialLanguage(): LanguageCode {
  try {
    const saved = localStorage.getItem(STORAGE_KEY) as LanguageCode | null;
    if (saved && saved in TRANSLATIONS) {
      return saved;
    }
  } catch {
    // Ignore storage access failures.
  }
  return 'en';
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<LanguageCode>(readInitialLanguage);
  const option = LANGUAGE_OPTIONS.find((item) => item.code === language) ?? LANGUAGE_OPTIONS[0];

  useEffect(() => {
    document.documentElement.lang = option.code;
    document.documentElement.dir = option.dir;
    try {
      localStorage.setItem(STORAGE_KEY, option.code);
    } catch {
      // Ignore storage access failures.
    }
  }, [option]);

  const setLanguage = (code: LanguageCode) => setLanguageState(code);
  const t = (key: TranslationKey) => TRANSLATIONS[language][key] ?? TRANSLATIONS.en[key];

  return (
    <LanguageContext.Provider value={{ language, option, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}
