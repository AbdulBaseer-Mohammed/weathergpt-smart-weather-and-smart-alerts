export const API_ENDPOINTS = {
  AUTH: {
    REGISTER: '/api/auth/register',
    LOGIN: '/api/auth/login',
    ME: '/api/auth/me',
  },
  WEATHER: {
    SEARCH: '/api/weather/search',
    CURRENT: '/api/weather/current',
    HOURLY: '/api/weather/hourly',
    FORECAST: '/api/weather/forecast',
  },
  ASSISTANT: {
    CHAT: '/api/assistant/chat',
    HISTORY: '/api/assistant/history',
  },
  PLANS: {
    BASE: '/api/plans',
    BY_ID: (id: number | string) => `/api/plans/${id}`,
  },
  CALENDAR: {
    BASE: '/api/calendar',
    UPCOMING: '/api/calendar/upcoming',
    BY_DATE: (date: string) => `/api/calendar/${date}`,
  },
  MONITORING: {
    START: '/api/monitoring/start',
    STOP: '/api/monitoring/stop',
    STATUS: (planId: number | string) => `/api/monitoring/status/${planId}`,
  },
  ALARMS: {
    BASE: '/api/alarms',
    BY_ID: (id: number | string) => `/api/alarms/${id}`,
    SNOOZE: (id: number | string) => `/api/alarms/${id}/snooze`,
    HISTORY: '/api/alarms/history',
  },
  NOTIFICATIONS: {
    REGISTER_DEVICE: '/api/notifications/register-device',
    LIST: '/api/notifications',
    PREFERENCES: '/api/notifications/preferences',
    TEST: '/api/notifications/test',
    MARK_READ: (id: number | string) => `/api/notifications/${id}/read`,
  },
  PLANNER: {
    ALTERNATIVE_TIMES: '/api/planner/alternative-times',
    MY_DAY: '/api/planner/my-day',
    EMERGENCY: '/api/planner/emergency',
  },
} as const;
