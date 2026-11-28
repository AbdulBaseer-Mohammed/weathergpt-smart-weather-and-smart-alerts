import { useEffect, useState } from 'react';
import { CheckCircle2, Settings } from 'lucide-react';
import { settingsApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useWeather } from '../context/WeatherContext';
import { formatLanguageOptionLabel, LANGUAGES, normalizeLanguageCode } from '../utils/i18n';
import { WeatherWallpaperSelector } from '../components/WeatherWallpaperSelector';

export function SettingsPage() {
  const { refreshUser } = useAuth();
  const { setLanguage, updateSpeechPrefs, loadWeatherData, pushToast } = useWeather();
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
        preferred_voice_language:
          form.preferred_language === 'hi'
            ? 'hi-IN'
            : form.preferred_language === 'te'
            ? 'te-IN'
            : form.preferred_language === 'ur'
            ? 'ur-IN'
            : 'en-IN',
        speech_enabled: form.speech_enabled ?? true,
        automatic_critical_alert_speech: form.automatic_critical_alert_speech ?? false,
        speech_speed: Number(form.speech_speed || 1.0),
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
      updateSpeechPrefs({
        speechEnabled: updated.speech_enabled ?? true,
        autoCriticalSpeech: updated.automatic_critical_alert_speech ?? false,
        speechSpeed: Number(updated.speech_speed || 1.0),
        preferredVoice: updated.preferred_voice || '',
      });
      await refreshUser();
      await loadWeatherData({ location: updated.default_location });
      pushToast({
        title: 'Settings Saved',
        message: 'Your preferences, speech speed, and alert thresholds have been updated.',
        severity: 'LOW',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h2 className="font-display text-2xl font-extrabold text-[#183A30] dark:text-white flex items-center gap-2">
          <Settings className="w-6 h-6 text-[#21865B]" />
          Platform, Wallpaper & Alert Settings
        </h2>
        <p className="text-xs text-[#71827B] dark:text-slate-400">
          Customize weather wallpapers, theme mode, language, default monitoring city, and notification channels.
        </p>
      </div>

      {/* Weather Environments & Wallpapers Selector */}
      <WeatherWallpaperSelector />

      {!form ? (
        <div className="wg-card rounded-3xl p-10 text-center text-[#71827B]">Loading account settings...</div>
      ) : (
        <form onSubmit={handleSave} className="wg-card rounded-3xl p-6 space-y-5 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#183A30] dark:text-slate-200 mb-1.5">Full Name</label>
              <input
                type="text"
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7FBF8] dark:bg-slate-900 border border-[#D9EAE0] dark:border-slate-700 text-[#183A30] dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#183A30] dark:text-slate-200 mb-1.5">Default Location</label>
              <input
                type="text"
                value={form.default_location}
                onChange={(e) => setForm({ ...form, default_location: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7FBF8] dark:bg-slate-900 border border-[#D9EAE0] dark:border-slate-700 text-[#183A30] dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#183A30] dark:text-slate-200 mb-1.5">Assistant & UI Language</label>
              <select
                value={normalizeLanguageCode(form.preferred_language)}
                onChange={(e) => setForm({ ...form, preferred_language: normalizeLanguageCode(e.target.value) })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7FBF8] dark:bg-slate-900 border border-[#D9EAE0] dark:border-slate-700 text-[#183A30] dark:text-white"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {formatLanguageOptionLabel(l)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#183A30] dark:text-slate-200 mb-1.5">UV Alert Threshold</label>
              <input
                type="number"
                min="1"
                max="15"
                step="0.5"
                value={form.uv_threshold}
                onChange={(e) => setForm({ ...form, uv_threshold: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7FBF8] dark:bg-slate-900 border border-[#D9EAE0] dark:border-slate-700 text-[#183A30] dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-[#D9EAE0] dark:border-slate-800 pt-4">
            <div>
              <label className="block text-xs font-semibold text-[#183A30] dark:text-slate-200 mb-1.5">Rain Probability (%)</label>
              <input
                type="number"
                min="0"
                max="100"
                value={form.rain_prob_threshold}
                onChange={(e) => setForm({ ...form, rain_prob_threshold: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7FBF8] dark:bg-slate-900 border border-[#D9EAE0] dark:border-slate-700 text-[#183A30] dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#183A30] dark:text-slate-200 mb-1.5">Heat Threshold (°C)</label>
              <input
                type="number"
                min="-20"
                max="60"
                value={form.temperature_threshold_c}
                onChange={(e) => setForm({ ...form, temperature_threshold_c: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7FBF8] dark:bg-slate-900 border border-[#D9EAE0] dark:border-slate-700 text-[#183A30] dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#183A30] dark:text-slate-200 mb-1.5">Wind Threshold (km/h)</label>
              <input
                type="number"
                min="0"
                max="250"
                value={form.wind_speed_threshold_kmh}
                onChange={(e) => setForm({ ...form, wind_speed_threshold_kmh: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7FBF8] dark:bg-slate-900 border border-[#D9EAE0] dark:border-slate-700 text-[#183A30] dark:text-white"
              />
            </div>
          </div>

          <div className="space-y-2.5 border-t border-[#D9EAE0] dark:border-slate-800 pt-4 text-xs">
            <label className="flex items-center justify-between text-[#183A30] dark:text-slate-200 cursor-pointer">
              <span>In-App Smart Notifications</span>
              <input
                type="checkbox"
                checked={form.in_app_notifications}
                onChange={(e) => setForm({ ...form, in_app_notifications: e.target.checked })}
                className="accent-[#21865B]"
              />
            </label>
            <label className="flex items-center justify-between text-[#183A30] dark:text-slate-200 cursor-pointer">
              <span>Browser Desktop / FCM Push Alerts</span>
              <input
                type="checkbox"
                checked={form.browser_notifications}
                onChange={(e) => setForm({ ...form, browser_notifications: e.target.checked })}
                className="accent-[#21865B]"
              />
            </label>
            <label className="flex items-center justify-between text-[#183A30] dark:text-slate-200 cursor-pointer">
              <span>Optional Email Notifications (requires SMTP server configuration)</span>
              <input
                type="checkbox"
                checked={form.email_notifications}
                onChange={(e) => setForm({ ...form, email_notifications: e.target.checked })}
                className="accent-[#21865B]"
              />
            </label>
            <label className="flex items-center justify-between text-[#183A30] dark:text-slate-200 cursor-pointer">
              <span>Enable Voice Read-Aloud</span>
              <input
                type="checkbox"
                checked={form.speech_enabled ?? true}
                onChange={(e) => setForm({ ...form, speech_enabled: e.target.checked })}
                className="accent-[#21865B]"
              />
            </label>
            <label className="flex items-center justify-between text-[#183A30] dark:text-slate-200 cursor-pointer">
              <span>Automatic Speech for Critical Weather Alerts</span>
              <input
                type="checkbox"
                checked={form.automatic_critical_alert_speech ?? false}
                onChange={(e) => setForm({ ...form, automatic_critical_alert_speech: e.target.checked })}
                className="accent-[#21865B]"
              />
            </label>
            <div className="flex items-center justify-between gap-4 pt-1">
              <span className="text-[#183A30] dark:text-slate-200">
                Read-Aloud Speech Speed ({Number(form.speech_speed || 1.0).toFixed(2)}x)
              </span>
              <input
                type="range"
                min="0.7"
                max="1.5"
                step="0.05"
                value={form.speech_speed ?? 1.0}
                onChange={(e) => setForm({ ...form, speech_speed: Number(e.target.value) })}
                className="accent-[#21865B] w-40"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 rounded-xl bg-[#21865B] hover:bg-[#176645] text-white font-semibold text-sm inline-flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </form>
      )}
    </div>
  );
}
