import { useEffect, useState } from 'react';
import { CheckCircle2, Settings } from 'lucide-react';
import { settingsApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useWeather } from '../context/WeatherContext';
import { LANGUAGES } from '../utils/i18n';

export function SettingsPage() {
  const { refreshUser } = useAuth();
  const { setLanguage, loadWeatherData, pushToast } = useWeather();
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    settingsApi.get().then(setForm).catch(() => {});
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    try {
      const updated = await settingsApi.update({
        full_name: form.full_name,
        preferred_language: form.preferred_language,
        default_location: form.default_location,
        rain_prob_threshold: Number(form.rain_prob_threshold),
        temperature_threshold_c: Number(form.temperature_threshold_c),
        wind_speed_threshold_kmh: Number(form.wind_speed_threshold_kmh),
        uv_threshold: Number(form.uv_threshold),
        browser_notifications: form.browser_notifications,
        in_app_notifications: form.in_app_notifications,
        email_notifications: form.email_notifications,
      });
      setForm(updated);
      setLanguage(updated.preferred_language);
      await refreshUser();
      await loadWeatherData({ location: updated.default_location });
      pushToast({
        title: 'Settings Saved',
        message: 'Your preferences and alert thresholds have been updated.',
        severity: 'LOW',
      });
    } finally {
      setSaving(false);
    }
  };

  if (!form) {
    return <div className="glass-card rounded-3xl p-10 text-center text-slate-300">Loading settings...</div>;
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2">
          <Settings className="w-6 h-6 text-cyan-300" />
          Platform & Alert Settings
        </h2>
        <p className="text-xs text-slate-400">
          Customize language, default monitoring city, alert thresholds, and notification channels.
        </p>
      </div>

      <form onSubmit={handleSave} className="glass-card rounded-3xl p-6 space-y-5 text-sm">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-slate-300 mb-1.5">Full Name</label>
            <input
              type="text"
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900/80 border border-slate-700 focus:border-cyan-400 focus:outline-none text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1.5">Default Location</label>
            <input
              type="text"
              value={form.default_location}
              onChange={(e) => setForm({ ...form, default_location: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900/80 border border-slate-700 focus:border-cyan-400 focus:outline-none text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1.5">Assistant & UI Language</label>
            <select
              value={form.preferred_language}
              onChange={(e) => setForm({ ...form, preferred_language: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900/80 border border-slate-700 focus:border-cyan-400 focus:outline-none text-white"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1.5">UV Alert Threshold</label>
            <input
              type="number"
              min="1"
              max="15"
              step="0.5"
              value={form.uv_threshold}
              onChange={(e) => setForm({ ...form, uv_threshold: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900/80 border border-slate-700 focus:border-cyan-400 focus:outline-none text-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-slate-800 pt-4">
          <div>
            <label className="block text-xs text-slate-300 mb-1.5">Rain Probability (%)</label>
            <input
              type="number"
              min="0"
              max="100"
              value={form.rain_prob_threshold}
              onChange={(e) => setForm({ ...form, rain_prob_threshold: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900/80 border border-slate-700 text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1.5">Heat Threshold (°C)</label>
            <input
              type="number"
              min="-20"
              max="60"
              value={form.temperature_threshold_c}
              onChange={(e) => setForm({ ...form, temperature_threshold_c: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900/80 border border-slate-700 text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1.5">Wind Threshold (km/h)</label>
            <input
              type="number"
              min="0"
              max="250"
              value={form.wind_speed_threshold_kmh}
              onChange={(e) => setForm({ ...form, wind_speed_threshold_kmh: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900/80 border border-slate-700 text-white"
            />
          </div>
        </div>

        <div className="space-y-2.5 border-t border-slate-800 pt-4 text-xs">
          <label className="flex items-center justify-between text-slate-200 cursor-pointer">
            <span>In-App Smart Notifications</span>
            <input
              type="checkbox"
              checked={form.in_app_notifications}
              onChange={(e) => setForm({ ...form, in_app_notifications: e.target.checked })}
              className="accent-cyan-400"
            />
          </label>
          <label className="flex items-center justify-between text-slate-200 cursor-pointer">
            <span>Browser Desktop Notifications</span>
            <input
              type="checkbox"
              checked={form.browser_notifications}
              onChange={(e) => setForm({ ...form, browser_notifications: e.target.checked })}
              className="accent-cyan-400"
            />
          </label>
          <label className="flex items-center justify-between text-slate-200 cursor-pointer">
            <span>Optional Email Notifications (requires SMTP server configuration)</span>
            <input
              type="checkbox"
              checked={form.email_notifications}
              onChange={(e) => setForm({ ...form, email_notifications: e.target.checked })}
              className="accent-cyan-400"
            />
          </label>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-600 text-slate-950 font-semibold text-sm inline-flex items-center gap-2 shadow-glow"
        >
          <CheckCircle2 className="w-4 h-4" />
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </form>
    </div>
  );
}
