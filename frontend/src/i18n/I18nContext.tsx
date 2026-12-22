import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { pl } from '@/i18n/locales/pl';
import { getLanguage, localeFor, setRuntimeLanguage } from '@/i18n/runtime';
import { translate, type TranslationParams } from '@/i18n/translate';
import type { Language, Messages, TranslationKey } from '@/i18n/types';

const STORAGE_KEY = 'strava-analizator.language';

// Polish ships in the entry chunk; other languages are fetched on first use to keep the bundle budget.
const LOADERS: Record<Language, () => Promise<Messages>> = {
  pl: () => Promise.resolve(pl),
  en: () => import('@/i18n/locales/en').then((module) => module.en),
};
const loadedCatalogs: Partial<Record<Language, Messages>> = { pl };

interface I18nContextValue {
  language: Language;
  /** BCP 47 locale for `Intl` / `toLocale*String` formatting. */
  locale: string;
  setLanguage: (language: Language) => void;
  toggleLanguage: () => void;
  t: (key: TranslationKey, params?: TranslationParams) => string;
}

function createValue(
  language: Language,
  messages: Messages,
  setLanguage: (language: Language) => void,
  toggleLanguage: () => void,
): I18nContextValue {
  const locale = localeFor(language);
  return {
    language,
    locale,
    setLanguage,
    toggleLanguage,
    t: (key, params) => translate(messages, locale, key, params),
  };
}

/** Core translator bound to the current runtime language, for class components and non-React code. */
export function createCoreTranslator(): I18nContextValue['t'] {
  const language = getLanguage();
  // Non-Polish catalogs load lazily; until then fall back to Polish.
  const messages = loadedCatalogs[language] ?? pl;
  return (key, params) => translate(messages, localeFor(language), key, params);
}

const I18nContext = createContext<I18nContextValue | null>(null);
const FALLBACK_I18N = createValue('pl', pl, () => undefined, () => undefined);

function getInitialLanguage(): Language {
  if (typeof window === 'undefined') return 'pl';
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return stored === 'en' || stored === 'pl' ? stored : 'pl';
  } catch {
    return 'pl';
  }
}

let selectedLanguage: Language | undefined;

/** The language the user chose, before its catalog has loaded; the API is asked in this one. */
export function getSelectedLanguage(): Language {
  selectedLanguage ??= getInitialLanguage();
  return selectedLanguage;
}

export function I18nProvider({ children, onLanguageChange }: { children: ReactNode; onLanguageChange?: () => void }) {
  const [language, setLanguageState] = useState<Language>(getInitialLanguage);
  // The active catalog follows `language` once its messages are loaded (Polish meanwhile).
  const [catalog, setCatalog] = useState<{ language: Language; messages: Messages }>({ language: 'pl', messages: pl });

  const setLanguage = useCallback((nextLanguage: Language) => {
    setLanguageState(nextLanguage);
    try {
      window.localStorage.setItem(STORAGE_KEY, nextLanguage);
    } catch {
      // The language stays usable for the session in private or restricted browsers.
    }
    selectedLanguage = nextLanguage;
    onLanguageChange?.();
  }, [onLanguageChange]);

  const toggleLanguage = useCallback(() => {
    setLanguage(language === 'pl' ? 'en' : 'pl');
  }, [language, setLanguage]);

  useEffect(() => {
    if (catalog.language === language) return undefined;
    let cancelled = false;
    void LOADERS[language]().then((messages) => {
      loadedCatalogs[language] = messages;
      if (!cancelled) setCatalog({ language, messages });
    });
    return () => {
      cancelled = true;
    };
  }, [catalog.language, language]);

  useEffect(() => {
    document.documentElement.lang = catalog.language;
  }, [catalog.language]);

  // Synchronous so non-React helpers (`defineMessages().t`, formatters) see the language during this render.
  setRuntimeLanguage(catalog.language);

  const value = useMemo(
    () => createValue(catalog.language, catalog.messages, setLanguage, toggleLanguage),
    [catalog, setLanguage, toggleLanguage],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

/** Returns the active language, its locale and the `t()` translator (Polish when no provider is mounted). */
export function useI18n(): I18nContextValue {
  return useContext(I18nContext) ?? FALLBACK_I18N;
}
