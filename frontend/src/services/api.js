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
};

export const weatherApi = {
  search: (q) => api.get('/api/weather/search', { params: { q } }).then((r) => r.data),
  current: (params) => api.get('/api/weather/current', { params }).then((r) => r.data),
  hourly: (params) => api.get('/api/weather/hourly', { params }).then((r) => r.data),
  forecast: (params) => api.get('/api/weather/forecast', { params }).then((r) => r.data),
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

export default api;
