import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AppLanguage, getUiCopy, UiCopy } from '../utils/i18n';

export const VESPERX_LANG_STORAGE_KEY = 'vesperx_lang';

interface LanguageContextValue {
  language: AppLanguage;
  setLanguage: (next: AppLanguage) => void;
  copy: UiCopy;
}

const LanguageContext = createContext<LanguageContextValue>({
  language: 'ru',
  setLanguage: () => {},
  copy: getUiCopy('ru'),
});

function readStoredLanguage(): AppLanguage {
  if (typeof window === 'undefined') return 'ru';
  try {
    const raw = window.localStorage.getItem(VESPERX_LANG_STORAGE_KEY);
    return raw === 'en' ? 'en' : 'ru';
  } catch {
    return 'ru';
  }
}

export const LanguageProvider: React.FC<{
  cloudLanguage?: AppLanguage;
  children: React.ReactNode;
}> = ({ cloudLanguage, children }) => {
  const [language, setLanguageState] = useState<AppLanguage>(() => readStoredLanguage());

  // Sync from cloud profile language when profile settles from Supabase
  useEffect(() => {
    if (cloudLanguage === 'ru' || cloudLanguage === 'en') {
      setLanguageState(cloudLanguage);
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(VESPERX_LANG_STORAGE_KEY, cloudLanguage);
        } catch {
          // ignore storage errors
        }
      }
    }
  }, [cloudLanguage]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language;
    }
  }, [language]);

  const setLanguage = useCallback((next: AppLanguage) => {
    setLanguageState(next);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(VESPERX_LANG_STORAGE_KEY, next);
      } catch {
        // ignore storage errors
      }
    }
  }, []);

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      setLanguage,
      copy: getUiCopy(language),
    }),
    [language, setLanguage]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}
