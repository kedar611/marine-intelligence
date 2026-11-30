import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { LanguageCode } from '../types/marine';
import { SUPPORTED_LANGUAGES, TRANSLATIONS } from '../services/languageService';
import { readLocal, writeLocal } from '../services/localStorage';
import { loadCatalog, messageTranslator, type Translate } from './messages';

interface Locale {
  language: LanguageCode;
  locale: string;
  tr: Translate;
  changeLanguage: (language: LanguageCode) => Promise<void>;
}

const LocaleContext = createContext<Locale | null>(null);

export function savedLanguage() {
  return readLocal('language', 'mr', (value): value is LanguageCode =>
    SUPPORTED_LANGUAGES.some(({ code }) => code === value));
}

export function LocaleProvider({ initial, children }: {
  initial: { language: LanguageCode; catalog: Record<string, string> };
  children: ReactNode;
}) {
  const [current, setCurrent] = useState(initial);
  const request = useRef(0);
  const { language, catalog } = current;
  const value = useMemo<Locale>(() => ({
    language,
    locale: `${language}-IN`,
    tr: messageTranslator(language, catalog),
    async changeLanguage(next) {
      const id = ++request.current;
      const messages = await loadCatalog(next);
      if (id === request.current) setCurrent({ language: next, catalog: messages });
    },
  }), [language, catalog]);

  useEffect(() => {
    const labels = TRANSLATIONS[language];
    document.documentElement.lang = language;
    document.title = `${labels.app_title} | ${labels.app_subtitle}`;
    writeLocal('language', language);
  }, [language]);

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  const context = useContext(LocaleContext);
  if (!context) throw new Error('Missing locale provider.');
  return context;
}
