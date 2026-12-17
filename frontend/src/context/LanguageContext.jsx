import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'nigrani_lang';
const LanguageContext = createContext(null);

export const STATUS_TRANSLATIONS_HI = {
  Draft: 'मस्यौदा (Draft)',
  Submitted: 'प्रस्तुत (Submitted)',
  Approved: 'स्वीकृत (Approved)',
  'Not Started': 'शुरू नहीं (Not Started)',
  'In Progress': 'प्रगति पर (In Progress)',
  Delayed: 'विलंबित (Delayed)',
  'Pending Verification': 'सत्यापन लंबित',
  Completed: 'पूर्ण (Completed)',
  'Flagged for Review': 'समीक्षा हेतु चिह्नित',
  Closed: 'बंद (Closed)',
  active: 'सक्रिय',
  pending: 'लंबित',
  suspended: 'निलंबित',
  rejected: 'अस्वीकृत',
  admin: 'प्रशासक',
  official: 'सरकारी अधिकारी',
  auditor: 'लेखा परीक्षक',
  citizen: 'नागरिक',
  Verified: 'सत्यापित',
  Flagged: 'चिह्नित',
  Unreviewed: 'असमीक्षित',
  'Verified Match': 'एआई सत्यापित मिलान',
  'Duplicate Detected': 'डुप्लीकेट फोटो चिह्नित',
  'Coordinate Drift': 'जीपीएस स्थान विचलन',
  'Blurry / Low Quality': 'धुंधली / कम गुणवत्ता',
  'Progress Mismatch': 'प्रगति असंगति',
  'Pending Review': 'समीक्षा लंबित',
};

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      return saved === 'hi' ? 'hi' : 'en';
    } catch {
      return 'en';
    }
  });

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Ignore storage error
    }
  }, [lang]);

  const setLang = useCallback((next) => {
    setLangState(next === 'hi' ? 'hi' : 'en');
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => (prev === 'hi' ? 'en' : 'hi'));
  }, []);

  const tx = useCallback(
    (enText, hiText) => (lang === 'hi' && hiText ? hiText : enText),
    [lang]
  );

  const translateStatus = useCallback(
    (label) => {
      if (lang !== 'hi' || !label) return label;
      return STATUS_TRANSLATIONS_HI[label] || label;
    },
    [lang]
  );

  const value = useMemo(
    () => ({
      lang,
      isHi: lang === 'hi',
      setLang,
      toggleLang,
      tx,
      translateStatus,
    }),
    [lang, setLang, toggleLang, tx, translateStatus]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    return {
      lang: 'en',
      isHi: false,
      setLang: () => {},
      toggleLang: () => {},
      tx: (en) => en,
      translateStatus: (s) => s,
    };
  }
  return ctx;
}
