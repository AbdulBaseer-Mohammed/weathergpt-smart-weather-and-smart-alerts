import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const DEFAULT_BASE = Platform.OS === 'android' ? 'http://10.0.2.2:8002' : 'http://127.0.0.1:8002';
export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || DEFAULT_BASE;

const TOKEN_KEY = 'weathergpt_jwt_token';

export async function getStoredToken(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function setStoredToken(token: string | null): Promise<void> {
  try {
    if (token) {
      await SecureStore.setItemAsync(TOKEN_KEY, token);
    } else {
      await SecureStore.deleteItemAsync(TOKEN_KEY);
    }
  } catch {
    // Ignore storage unavailability
  }
}

export const mobileApi = axios.create({
  baseURL: API_BASE_URL,
  timeout: 25000,
});

mobileApi.interceptors.request.use(async (config) => {
  const token = await getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const authService = {
  login: (email: string, password: string) =>
    mobileApi.post('/api/auth/login', { email, password }).then((r) => r.data),
  register: (payload: {
    email: string;
    full_name: string;
    password: string;
    default_location: string;
    preferred_language: string;
  }) => mobileApi.post('/api/auth/register', payload).then((r) => r.data),
  me: () => mobileApi.get('/api/auth/me').then((r) => r.data),
};

export const weatherService = {
  forecast: (location: string) =>
    mobileApi.get('/api/weather/forecast', { params: { location } }).then((r) => r.data),
  search: (q: string) =>
    mobileApi.get('/api/weather/search', { params: { q } }).then((r) => r.data),
  risk: (location: string) =>
    mobileApi.get('/api/risk/analysis', { params: { location } }).then((r) => r.data),
  myDay: (location: string) =>
    mobileApi.get('/api/planner/my-day', { params: { location } }).then((r) => r.data),
  emergency: (location: string) =>
    mobileApi.get('/api/planner/emergency', { params: { location } }).then((r) => r.data),
};

export const assistantService = {
  chat: (message: string, location: string, language: string) =>
    mobileApi
      .post('/api/assistant/chat', { message, location, language, session_id: 'mobile' })
      .then((r) => r.data),
};

export const plansService = {
  list: () => mobileApi.get('/api/plans').then((r) => r.data),
  create: (data: Record<string, unknown>) => mobileApi.post('/api/plans', data).then((r) => r.data),
  update: (id: number, data: Record<string, unknown>) =>
    mobileApi.put(`/api/plans/${id}`, data).then((r) => r.data),
  remove: (id: number) => mobileApi.delete(`/api/plans/${id}`),
  alternatives: (planId: number) =>
    mobileApi.post('/api/planner/alternative-times', { plan_id: planId }).then((r) => r.data),
};

export const alarmsService = {
  list: () => mobileApi.get('/api/alarms').then((r) => r.data),
  create: (data: Record<string, unknown>) => mobileApi.post('/api/alarms', data).then((r) => r.data),
  update: (id: number, data: Record<string, unknown>) =>
    mobileApi.put(`/api/alarms/${id}`, data).then((r) => r.data),
  snooze: (id: number, minutes = 60) =>
    mobileApi.post(`/api/alarms/${id}/snooze`, { minutes }).then((r) => r.data),
  remove: (id: number) => mobileApi.delete(`/api/alarms/${id}`),
};

export const notificationsService = {
  registerDevice: (platform: 'android' | 'ios', token: string, deviceName: string) =>
    mobileApi
      .post('/api/notifications/register-device', {
        platform,
        token,
        device_name: deviceName,
        app_version: '2.0.0',
      })
      .then((r) => r.data),
  list: () => mobileApi.get('/api/notifications').then((r) => r.data),
  markRead: (id: number) => mobileApi.post(`/api/notifications/${id}/read`),
  test: () =>
    mobileApi
      .post('/api/notifications/test', {
        title: 'WeatherGPT Mobile Test',
        message: 'Mobile push and in-app notification pipeline verified.',
        priority: 'MODERATE',
      })
      .then((r) => r.data),
};

export const locationsService = {
  list: () => mobileApi.get('/api/locations').then((r) => r.data),
  add: (loc: Record<string, unknown>) => mobileApi.post('/api/locations', loc).then((r) => r.data),
  remove: (id: number) => mobileApi.delete(`/api/locations/${id}`),
};

export const settingsService = {
  get: () => mobileApi.get('/api/settings').then((r) => r.data),
  update: (data: Record<string, unknown>) => mobileApi.put('/api/settings', data).then((r) => r.data),
};
