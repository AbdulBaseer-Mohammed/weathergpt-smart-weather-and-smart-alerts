export type Lang = 'en' | 'hi' | 'te';

export const MOBILE_STRINGS: Record<Lang, Record<string, string>> = {
  en: {
    tagline: 'Weather Smarter. Plan Better. Live Better.',
    dashboard: 'Home',
    live: 'Live',
    assistant: 'AI Chat',
    calendar: 'Calendar',
    alarms: 'Alarms',
  },
  hi: {
    tagline: 'मौसम समझें। बेहतर योजना बनाएं। बेहतर जिएं।',
    dashboard: 'होम',
    live: 'लाइव',
    assistant: 'AI चैट',
    calendar: 'कैलेंडर',
    alarms: 'अलार्म',
  },
  te: {
    tagline: 'వాతావరణాన్ని తెలుసుకోండి. మెరుగ్గా ప్లాన్ చేయండి. సురక్షితంగా జీవించండి.',
    dashboard: 'హోమ్',
    live: 'లైవ్',
    assistant: 'AI చాట్',
    calendar: 'క్యాలెండర్',
    alarms: 'అలారాలు',
  },
};
