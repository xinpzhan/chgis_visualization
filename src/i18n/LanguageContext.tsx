import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { Language } from '../types';
import { TRANSLATIONS, type TranslationBundle } from './translations';
import { ensurePresLocTranslator, isPresLocTranslatorReady } from './placeFormat';

const STORAGE_KEY = 'chgis-lang';

function resolveInitialLanguage(): Language {
  if (typeof window !== 'undefined') {
    try {
      const param = new URLSearchParams(window.location.search).get('lang');
      if (param === 'en' || param === 'zh') {
        return param;
      }
    } catch {
      // Ignore URL parsing errors
    }
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'en' || saved === 'zh') {
        return saved;
      }
    } catch {
      // Ignore storage access errors (e.g., private browsing restrictions)
    }
  }
  return 'zh';
}

interface LanguageContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  t: TranslationBundle;
  pinyinReady: boolean;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Language>(resolveInitialLanguage);
  const [pinyinReady, setPinyinReady] = useState<boolean>(isPresLocTranslatorReady);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Ignore storage write errors
    }

    document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
    document.title = TRANSLATIONS[lang].app.pageTitle;

    if (lang === 'en' && !isPresLocTranslatorReady()) {
      let cancelled = false;
      ensurePresLocTranslator()
        .then(() => {
          if (!cancelled) setPinyinReady(true);
        })
        .catch((err) => {
          console.error('Failed to load English location translator:', err);
        });
      return () => {
        cancelled = true;
      };
    }
  }, [lang]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      lang,
      setLang,
      t: TRANSLATIONS[lang],
      pinyinReady,
    }),
    [lang, setLang, pinyinReady]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
