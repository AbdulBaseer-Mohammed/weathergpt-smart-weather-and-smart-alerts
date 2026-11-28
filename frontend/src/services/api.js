import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('weathergpt_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const url = error.config?.url || '';
      if (!url.includes('/api/auth/login') && !url.includes('/api/auth/register')) {
        localStorage.removeItem('weathergpt_token');
        localStorage.removeItem('weathergpt_user');
        window.dispatchEvent(new Event('weathergpt:unauthorized'));
      }
    }
    return Promise.reject(error);
  }
);

export const authApi = {
  register: (data) => api.post('/api/auth/register', data).then((r) => r.data),
  login: (data) => api.post('/api/auth/login', data).then((r) => r.data),
  me: () => api.get('/api/auth/me').then((r) => r.data),
  forgotPassword: (data) => api.post('/api/auth/forgot-password', data).then((r) => r.data),
  resendResetEmail: (data) => api.post('/api/auth/resend-reset-email', data).then((r) => r.data),
  verifyResetToken: (token) =>
    api.get('/api/auth/verify-reset-token', { params: { token } }).then((r) => r.data),
  resetPassword: (data) => api.post('/api/auth/reset-password', data).then((r) => r.data),
  getSecurityNotifications: () =>
    api.get('/api/auth/security-notifications').then((r) => r.data),
  updateSecurityNotifications: (data) =>
    api.post('/api/auth/security-notifications', data).then((r) => r.data),
};

export const weatherApi = {
  search: (q) => api.get('/api/weather/search', { params: { q } }).then((r) => r.data),
  current: (params) => api.get('/api/weather/current', { params }).then((r) => r.data),
  hourly: (params) => api.get('/api/weather/hourly', { params }).then((r) => r.data),
  forecast: (params) => api.get('/api/weather/forecast', { params }).then((r) => r.data),
  cityIdentity: (params) => api.get('/api/weather/city-identity', { params }).then((r) => r.data),
  aqi: (params) => api.get('/api/weather/aqi', { params }).then((r) => r.data),
};

export const assistantApi = {
  chat: (data) => api.post('/api/assistant/chat', data).then((r) => r.data),
  history: (sessionId = 'default') =>
    api.get('/api/assistant/history', { params: { session_id: sessionId } }).then((r) => r.data),
  clearHistory: (sessionId = 'default') =>
    api.delete('/api/assistant/history', { params: { session_id: sessionId } }),
};

export const alertsApi = {
  list: (location) => api.get('/api/alerts', { params: location ? { location } : {} }).then((r) => r.data),
  check: (data) => api.post('/api/alerts/check', data).then((r) => r.data),
  history: () => api.get('/api/alerts/history').then((r) => r.data),
  preview: (location) => api.post('/api/alerts/preview', null, { params: location ? { location } : {} }).then((r) => r.data),
  dismiss: (id) => api.delete(`/api/alerts/${id}`),
  notifications: () => api.get('/api/alerts/notifications').then((r) => r.data),
  markNotificationRead: (id) => api.post(`/api/alerts/notifications/${id}/read`),
};

export const riskApi = {
  analyze: (params) => api.get('/api/risk/analysis', { params }).then((r) => r.data),
};

export const locationsApi = {
  list: () => api.get('/api/locations').then((r) => r.data),
  add: (data) => api.post('/api/locations', data).then((r) => r.data),
  remove: (id) => api.delete(`/api/locations/${id}`),
};

export const settingsApi = {
  get: () => api.get('/api/settings').then((r) => r.data),
  update: (data) => api.put('/api/settings', data).then((r) => r.data),
};

export const systemApi = {
  health: () => api.get('/api/health').then((r) => r.data),
};

export const plansApi = {
  list: (status) => api.get('/api/plans', { params: status ? { status } : {} }).then((r) => r.data),
  get: (id) => api.get(`/api/plans/${id}`).then((r) => r.data),
  create: (data) => api.post('/api/plans', data).then((r) => r.data),
  update: (id, data) => api.put(`/api/plans/${id}`, data).then((r) => r.data),
  remove: (id) => api.delete(`/api/plans/${id}`),
};

export const calendarApi = {
  month: (month) => api.get('/api/calendar', { params: month ? { month } : {} }).then((r) => r.data),
  upcoming: () => api.get('/api/calendar/upcoming').then((r) => r.data),
  byDate: (date) => api.get(`/api/calendar/${date}`).then((r) => r.data),
};

export const monitoringApi = {
  start: (planId, runImmediateCheck = true) =>
    api.post('/api/monitoring/start', { plan_id: planId, run_immediate_check: runImmediateCheck }).then((r) => r.data),
  stop: (planId) =>
    api.post('/api/monitoring/stop', { plan_id: planId, run_immediate_check: false }).then((r) => r.data),
  status: (planId) => api.get(`/api/monitoring/status/${planId}`).then((r) => r.data),
};

export const alarmsApi = {
  list: () => api.get('/api/alarms').then((r) => r.data),
  create: (data) => api.post('/api/alarms', data).then((r) => r.data),
  update: (id, data) => api.put(`/api/alarms/${id}`, data).then((r) => r.data),
  snooze: (id, minutes = 60) => api.post(`/api/alarms/${id}/snooze`, { minutes }).then((r) => r.data),
  remove: (id) => api.delete(`/api/alarms/${id}`),
  history: () => api.get('/api/alarms/history').then((r) => r.data),
};

export const notificationsV2Api = {
  registerDevice: (data) => api.post('/api/notifications/register-device', data).then((r) => r.data),
  list: () => api.get('/api/notifications').then((r) => r.data),
  updatePreferences: (data) => api.put('/api/notifications/preferences', data).then((r) => r.data),
  test: (data) => api.post('/api/notifications/test', data).then((r) => r.data),
  markRead: (id) => api.post(`/api/notifications/${id}/read`),
};

export const channelsNotificationsApi = {
  getSettings: () => api.get('/api/notifications/channel-settings').then((r) => r.data),
  verifyPhone: (data) => api.post('/api/notifications/verify-phone', data).then((r) => r.data),
  connectWhatsApp: (data) => api.post('/api/notifications/connect-whatsapp', data).then((r) => r.data),
  disconnectPhone: () => api.post('/api/notifications/disconnect-phone').then((r) => r.data),
  updatePreferences: (data) =>
    api.put('/api/notifications/channel-preferences', data).then((r) => r.data),
  history: (limit = 50) =>
    api.get('/api/notifications/history', { params: { limit } }).then((r) => r.data),
  testChannels: (data) => api.post('/api/notifications/test-channels', data).then((r) => r.data),
  evaluateAlerts: (location, mode) =>
    api
      .post('/api/notifications/evaluate-alerts', null, {
        params: { ...(location ? { location } : {}), ...(mode ? { mode } : {}) },
      })
      .then((r) => r.data),
};

export const plannerApi = {
  alternativeTimes: (data) => api.post('/api/planner/alternative-times', data).then((r) => r.data),
  myDay: (location) => api.get('/api/planner/my-day', { params: location ? { location } : {} }).then((r) => r.data),
  emergency: (location) => api.get('/api/planner/emergency', { params: location ? { location } : {} }).then((r) => r.data),
};

export const travelApi = {
  autocomplete: (q, limit = 7) => api.get('/api/travel/autocomplete', { params: { q, limit } }).then((r) => r.data),
  planJourney: (data) => api.post('/api/travel/plan-journey', data).then((r) => r.data),
  getPreferences: () => api.get('/api/travel/preferences').then((r) => r.data),
  updatePreferences: (preferred_transport_mode) =>
    api.put('/api/travel/preferences', { preferred_transport_mode }).then((r) => r.data),
  recent: (limit = 10) => api.get('/api/travel/recent', { params: { limit } }).then((r) => r.data),
  clearRecent: () => api.delete('/api/travel/recent'),
};

export const subscriptionsApi = {
  plans: () => api.get('/api/subscriptions/plans').then((r) => r.data),
  current: () => api.get('/api/subscriptions/current').then((r) => r.data),
};

export const paymentsApi = {
  createOrder: (planCode) =>
    api.post('/api/payments/create-order', { plan_code: planCode }).then((r) => r.data),
  verify: (payload) =>
    api.post('/api/payments/verify', payload).then((r) => r.data),
  recordOutcome: (payload) =>
    api.post('/api/payments/checkout-outcome', payload).then((r) => r.data),
  history: () => api.get('/api/payments/history').then((r) => r.data),
};

export default api;
