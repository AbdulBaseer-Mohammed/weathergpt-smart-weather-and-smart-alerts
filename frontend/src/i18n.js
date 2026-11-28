import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import en from './locales/en/translation.json';
import hi from './locales/hi/translation.json';
import te from './locales/te/translation.json';
import ur from './locales/ur/translation.json';

function normalizeInitialLang(raw) {
  if (!raw || typeof raw !== 'string') return 'en';
  const base = raw.trim().toLowerCase().replace(/_/g, '-').split('-')[0];
  return base === 'en' || base === 'hi' || base === 'te' || base === 'ur' ? base : 'en';
}

const initialLang =
  typeof window !== 'undefined'
    ? normalizeInitialLang(localStorage.getItem('wg_lang'))
    : 'en';

if (typeof window !== 'undefined' && localStorage.getItem('wg_lang') && localStorage.getItem('wg_lang') !== initialLang) {
  localStorage.setItem('wg_lang', initialLang);
}

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    hi: { translation: hi },
    te: { translation: te },
    ur: { translation: ur },
  },
  lng: initialLang,
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
});

export default i18n;
