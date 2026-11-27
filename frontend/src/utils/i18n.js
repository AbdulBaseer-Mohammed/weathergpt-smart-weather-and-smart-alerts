export const LANGUAGES = [
  { code: 'en', label: 'English', speechLang: 'en-IN' },
  { code: 'hi', label: 'हिन्दी', speechLang: 'hi-IN' },
  { code: 'te', label: 'తెలుగు', speechLang: 'te-IN' },
];

export const TRANSLATIONS = {
  en: {
    tagline: 'Know the Weather. Understand the Risk. Decide with Confidence.',
    nav: {
      dashboard: 'Dashboard',
      live: 'Live Weather',
      forecast: 'Forecast',
      assistant: 'AI Weather Assistant',
      alerts: 'Smart Alerts',
      risk: 'Risk Analysis',
      locations: 'Saved Locations',
      settings: 'Settings',
      profile: 'User Profile',
    },
    searchPlaceholder: 'Search city (e.g., Hyderabad, Mumbai, Bengaluru)...',
    askPlaceholder: 'Ask WeatherGPT: Will heavy rainfall affect my travel tomorrow?',
    checkAlerts: 'Run Smart Alert Check',
    previewAlert: 'Preview Alert Notification',
    downloadReport: 'Download Weather Report',
  },
  hi: {
    tagline: 'मौसम जानें। जोखिम समझें। आत्मविश्वास से निर्णय लें।',
    nav: {
      dashboard: 'डैशबोर्ड',
      live: 'लाइव मौसम',
      forecast: 'पूर्वानुमान',
      assistant: 'AI मौसम सहायक',
      alerts: 'स्मार्ट अलर्ट',
      risk: 'जोखिम विश्लेषण',
      locations: 'सहेजे गए स्थान',
      settings: 'सेटिंग्स',
      profile: 'प्रोफ़ाइल',
    },
    searchPlaceholder: 'शहर खोजें (जैसे हैदराबाद, मुंबई, दिल्ली)...',
    askPlaceholder: 'WeatherGPT से पूछें: क्या कल भारी बारिश मेरी यात्रा को प्रभावित करेगी?',
    checkAlerts: 'स्मार्ट अलर्ट जांचें',
    previewAlert: 'अलर्ट पूर्वावलोकन',
    downloadReport: 'मौसम रिपोर्ट डाउनलोड करें',
  },
  te: {
    tagline: 'వాతావరణం తెలుసుకోండి. ప్రమాదాన్ని అర్థం చేసుకోండి. నమ్మకంతో నిర్ణయించండి.',
    nav: {
      dashboard: 'డ్యాష్‌బోర్డ్',
      live: 'లైవ్ వాతావరణం',
      forecast: 'వాతావరణ అంచనా',
      assistant: 'AI వాతావరణ సహాయకుడు',
      alerts: 'స్మార్ట్ అలర్ట్స్',
      risk: 'ప్రమాద విశ్లేషణ',
      locations: 'సేవ్ చేసిన ప్రాంతాలు',
      settings: 'సెట్టింగ్‌లు',
      profile: 'వినియోగదారు ప్రొఫైల్',
    },
    searchPlaceholder: 'నగరం శోధించండి (ఉదా. హైదరాబాద్, విజయవాడ)...',
    askPlaceholder: 'WeatherGPT ని అడగండి: రేపు భారీ వర్షం నా ప్రయాణాన్ని ప్రభావితం చేస్తుందా?',
    checkAlerts: 'స్మార్ట్ అలర్ట్ తనిఖీ',
    previewAlert: 'నోటిఫికేషన్ ప్రివ్యూ',
    downloadReport: 'వాతావరణ నివేదిక డౌన్‌లోడ్',
  },
};

export function t(lang, path) {
  const dict = TRANSLATIONS[lang] || TRANSLATIONS.en;
  return path.split('.').reduce((acc, key) => (acc && acc[key] ? acc[key] : null), dict) || path;
}
