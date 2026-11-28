import i18n from '../i18n';

export const LANGUAGES = [
  {
    code: 'en',
    locale: 'en-IN',
    speechLang: 'en-IN',
    label: 'English',
    nativeLabel: 'English',
    english: 'English',
    direction: 'ltr',
    dir: 'ltr',
  },
  {
    code: 'hi',
    locale: 'hi-IN',
    speechLang: 'hi-IN',
    label: 'Hindi',
    nativeLabel: 'हिंदी',
    english: 'Hindi',
    direction: 'ltr',
    dir: 'ltr',
  },
  {
    code: 'te',
    locale: 'te-IN',
    speechLang: 'te-IN',
    label: 'Telugu',
    nativeLabel: 'తెలుగు',
    english: 'Telugu',
    direction: 'ltr',
    dir: 'ltr',
  },
  {
    code: 'ur',
    locale: 'ur-IN',
    speechLang: 'ur-IN',
    label: 'Urdu',
    nativeLabel: 'اردو',
    english: 'Urdu',
    direction: 'rtl',
    dir: 'rtl',
  },
];

const LANGUAGE_ALIAS_MAP = {
  en: 'en',
  'en-in': 'en',
  'en-us': 'en',
  'en-gb': 'en',
  english: 'en',
  hi: 'hi',
  'hi-in': 'hi',
  hindi: 'hi',
  'हिंदी': 'hi',
  'हिन्दी': 'hi',
  te: 'te',
  'te-in': 'te',
  telugu: 'te',
  'తెలుగు': 'te',
  ur: 'ur',
  'ur-in': 'ur',
  'ur-pk': 'ur',
  urdu: 'ur',
  'اردو': 'ur',
};

export function isSupportedLanguageInput(rawValue) {
  if (!rawValue || typeof rawValue !== 'string') return false;
  const cleaned = rawValue.trim().toLowerCase().replace(/_/g, '-');
  if (!cleaned) return false;
  if (LANGUAGE_ALIAS_MAP[cleaned]) return true;
  const base = cleaned.split('-')[0];
  return Boolean(LANGUAGE_ALIAS_MAP[base]);
}

export function normalizeLanguageCode(rawValue) {
  if (!rawValue || typeof rawValue !== 'string') return 'en';
  const cleaned = rawValue.trim().toLowerCase().replace(/_/g, '-');
  if (LANGUAGE_ALIAS_MAP[cleaned]) {
    return LANGUAGE_ALIAS_MAP[cleaned];
  }
  const base = cleaned.split('-')[0];
  return LANGUAGE_ALIAS_MAP[base] || 'en';
}

export function getLanguageOption(rawValue) {
  const code = normalizeLanguageCode(rawValue);
  return LANGUAGES.find((item) => item.code === code) || LANGUAGES[0];
}

export function formatLanguageOptionLabel(lang) {
  if (!lang) return 'English';
  const primary = lang.nativeLabel || lang.label || 'English';
  const secondary = lang.label || lang.english || '';
  if (!secondary || primary.toLowerCase() === secondary.toLowerCase()) {
    return primary;
  }
  return `${primary} (${secondary})`;
}

export function t(lang, path) {
  const safeCode = normalizeLanguageCode(lang);
  if (i18n.isInitialized) {
    return i18n.t(path, { lng: safeCode });
  }
  return path;
}
