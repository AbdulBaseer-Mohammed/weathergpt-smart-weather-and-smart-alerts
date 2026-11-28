import { useCallback, useEffect, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  MessageCircle,
  Phone,
  ShieldCheck,
  Smartphone,
  Trash2,
  Volume2,
} from 'lucide-react';
import { useWeather } from '../context/WeatherContext';
import { channelsNotificationsApi } from '../services/api';
import { playWeatherAlertSound } from '../utils/soundAlerts';

const ADVANCE_OPTIONS = [
  { hours: 24, label: '24h before' },
  { hours: 12, label: '12h before' },
  { hours: 6, label: '6h before' },
  { hours: 3, label: '3h before' },
  { hours: 0, label: 'Immediate' },
];

const FARMER_CATS = [
  { id: 'heavy_rain', label: 'Heavy Rain' },
  { id: 'strong_wind', label: 'Strong Wind' },
  { id: 'cyclone', label: 'Cyclone' },
  { id: 'thunderstorm', label: 'Thunderstorm' },
  { id: 'lightning', label: 'Lightning' },
  { id: 'extreme_heat', label: 'Extreme Heat' },
  { id: 'flood', label: 'Flood Risk' },
];

const CITY_CATS = [
  { id: 'strong_wind', label: 'Dangerous Wind' },
  { id: 'heavy_rain', label: 'Heavy Rainfall' },
  { id: 'extreme_heat', label: 'Extreme Heat' },
  { id: 'thunderstorm', label: 'Thunderstorms' },
  { id: 'flood', label: 'Urban Flooding' },
  { id: 'official_severe', label: 'Official Severe' },
];

export function MultiChannelNotificationSettings({ onUpdated } = {}) {
  const { activeLocation, language, pushToast, soundPrefs, setSoundPrefs } = useWeather();

  const [settings, setSettings] = useState(null);
  const [countryCode, setCountryCode] = useState('+91');
  const [mobileNumber, setMobileNumber] = useState('');
  const [whatsappSame, setWhatsappSame] = useState(true);
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSentInfo, setOtpSentInfo] = useState(null);
  const [consentChecked, setConsentChecked] = useState(false);
  const [busy, setBusy] = useState('');
  const [feedback, setFeedback] = useState(null);

  const loadSettings = useCallback(async () => {
    try {
      const data = await channelsNotificationsApi.getSettings();
      setSettings(data);
      setCountryCode(data.country_code || '+91');
      setSoundPrefs({
        enabled: data.sound_enabled,
        volume: (data.sound_volume ?? 70) / 100,
        criticalOnly: data.critical_sound_only,
        voiceAnnouncement: data.voice_announcement_enabled,
      });
      onUpdated?.();
    } catch {
      // handled cleanly
    }
  }, [setSoundPrefs, onUpdated]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleRequestOtp = async () => {
    if (!mobileNumber.trim()) return;
    setBusy('otp_req');
    setFeedback(null);
    try {
      const res = await channelsNotificationsApi.verifyPhone({
        action: 'request_otp',
        country_code: countryCode,
        mobile_number: mobileNumber.trim(),
        whatsapp_same: whatsappSame,
        whatsapp_number: whatsappSame ? undefined : whatsappNumber.trim(),
      });
      setOtpSentInfo(res);
      setFeedback({ type: 'info', text: res.message });
    } catch (err) {
      setFeedback({ type: 'error', text: err?.response?.data?.detail || 'OTP request failed.' });
    } finally {
      setBusy('');
    }
  };

  const handleVerifyOtp = async () => {
    if (!mobileNumber.trim() || !otpCode.trim()) return;
    setBusy('otp_verify');
    setFeedback(null);
    try {
      const res = await channelsNotificationsApi.verifyPhone({
        action: 'verify_otp',
        country_code: countryCode,
        mobile_number: mobileNumber.trim(),
        otp_code: otpCode.trim(),
        whatsapp_same: whatsappSame,
        whatsapp_number: whatsappSame ? undefined : whatsappNumber.trim(),
      });
      setOtpCode('');
      setOtpSentInfo(null);
      await loadSettings();
      setFeedback({ type: 'success', text: res.message });
    } catch (err) {
      setFeedback({ type: 'error', text: err?.response?.data?.detail || 'OTP verification failed.' });
    } finally {
      setBusy('');
    }
  };

  const handleConnectWhatsApp = async () => {
    setBusy('wa');
    setFeedback(null);
    try {
      const waNum = whatsappSame ? mobileNumber.trim() || settings?.whatsapp_masked || '' : whatsappNumber.trim();
      const res = await channelsNotificationsApi.connectWhatsApp({
        country_code: countryCode,
        whatsapp_number: waNum,
        consent_given: consentChecked,
        enable_sms_alerts: true,
        enable_whatsapp_alerts: true,
      });
      await loadSettings();
      setFeedback({
        type: 'success',
        text: `WhatsApp connected (${res.whatsapp_masked}) with explicit opt-in consent recorded.`,
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err?.response?.data?.detail || 'Could not connect WhatsApp.' });
    } finally {
      setBusy('');
    }
  };

  const handleDisconnect = async () => {
    setBusy('disconnect');
    setFeedback(null);
    try {
      const res = await channelsNotificationsApi.disconnectPhone();
      setMobileNumber('');
      setWhatsappNumber('');
      setConsentChecked(false);
      await loadSettings();
      setFeedback({ type: 'info', text: res.message });
    } catch (err) {
      setFeedback({ type: 'error', text: err?.response?.data?.detail || 'Failed to disconnect number.' });
    } finally {
      setBusy('');
    }
  };

  const handleSavePreferences = async () => {
    if (!settings) return;
    setBusy('prefs');
    setFeedback(null);
    try {
      const updated = await channelsNotificationsApi.updatePreferences({
        sms_enabled: settings.sms_enabled,
        whatsapp_enabled: settings.whatsapp_enabled,
        push_enabled: settings.push_enabled,
        sound_enabled: settings.sound_enabled,
        sound_volume: Number(settings.sound_volume),
        critical_sound_only: settings.critical_sound_only,
        voice_announcement_enabled: settings.voice_announcement_enabled,
        advance_warning_hours: settings.advance_warning_hours,
        farmer_mode_enabled: settings.farmer_mode_enabled,
        farmer_categories: settings.farmer_categories,
        city_mode_enabled: settings.city_mode_enabled,
        city_categories: settings.city_categories,
      });
      setSettings(updated);
      setSoundPrefs({
        enabled: updated.sound_enabled,
        volume: updated.sound_volume / 100,
        criticalOnly: updated.critical_sound_only,
        voiceAnnouncement: updated.voice_announcement_enabled,
      });
      pushToast({
        title: 'Notification Channels Updated',
        message: 'WhatsApp, SMS, Push, Sound, and Mode preferences saved.',
        severity: 'LOW',
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err?.response?.data?.detail || 'Could not save notification preferences.' });
    } finally {
      setBusy('');
    }
  };

  const handleTestSound = async (level) => {
    const res = await playWeatherAlertSound({
      severity: level,
      enabled: settings?.sound_enabled ?? true,
      volume: (settings?.sound_volume ?? 70) / 100,
      criticalOnly: false,
      bypassCooldown: true,
    });
    if (!res.played) {
      setFeedback({ type: 'error', text: `Alert tone blocked or muted (${res.reason}).` });
    }
  };

  const handleSendTest = async (mode = 'farmer') => {
    setBusy('test');
    setFeedback(null);
    try {
      const res = await channelsNotificationsApi.testChannels({
        category: 'heavy_rain',
        priority_level: 'LEVEL_3',
        language,
        mode,
        location: activeLocation,
        channels: ['whatsapp', 'sms', 'push', 'in_app'],
      });
      const summary = (res.deliveries || []).map((d) => `${d.channel}: ${d.status}`).join(' • ');
      setFeedback({ type: 'info', text: `Test dispatched (${summary})` });
      pushToast({
        title: res.title,
        message: res.message,
        severity: 'HIGH',
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err?.response?.data?.detail || 'Multi-channel test failed.' });
    } finally {
      setBusy('');
    }
  };

  const toggleAdvanceHour = (hr) => {
    setSettings((prev) => {
      const list = prev.advance_warning_hours || [];
      const exists = list.includes(hr);
      return {
        ...prev,
        advance_warning_hours: exists ? list.filter((x) => x !== hr) : [...list, hr],
      };
    });
  };

  const toggleCategory = (field, catId) => {
    setSettings((prev) => {
      const list = prev[field] || [];
      return {
        ...prev,
        [field]: list.includes(catId) ? list.filter((x) => x !== catId) : [...list, catId],
      };
    });
  };

  if (!settings) {
    return (
      <div className="wg-card rounded-3xl p-6 text-sm text-[#53675D]">
        Loading Notification Settings...
      </div>
    );
  }

  return (
    <div className="wg-card rounded-3xl p-6 space-y-6 bg-white/95 dark:bg-[#132622]/95 border border-[#DCE9DF]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE9DF] dark:border-slate-700 pb-4">
        <div>
          <h3 className="font-display text-lg font-extrabold text-[#183A30] dark:text-white flex items-center gap-2">
            <BellRing className="w-5 h-5 text-[#21865B]" />
            Notification Settings — Mobile, WhatsApp, SMS, Push & Sound
          </h3>
          <p className="text-xs text-[#53675D] dark:text-slate-300 mt-0.5">
            Verify your number via OTP and explicitly opt in to receive WeatherGPT weather alerts.
          </p>
        </div>

        {(settings.is_mobile_verified || settings.mobile_masked) && (
          <button
            type="button"
            disabled={busy === 'disconnect'}
            onClick={handleDisconnect}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold hover:bg-rose-100"
          >
            <Trash2 className="w-3.5 h-3.5" /> Disconnect Number
          </button>
        )}
      </div>

      {feedback && (
        <div
          className={`rounded-2xl p-3.5 text-xs font-medium border ${
            feedback.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : feedback.type === 'success'
              ? 'bg-[#E9F7EF] border-[#21865B]/30 text-[#183A30]'
              : 'bg-[#EAF5FC] border-[#75C8EA]/50 text-[#183A30]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* 1. Connect & Verify Mobile Number */}
      <div className="rounded-2xl bg-[#F5FAF6] dark:bg-slate-900/60 border border-[#DCE9DF] dark:border-slate-700 p-4 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h4 className="text-sm font-bold text-[#183A30] dark:text-white flex items-center gap-2">
            <Phone className="w-4 h-4 text-[#21865B]" />
            1. Connect & Verify Mobile Number (OTP)
          </h4>
          {settings.is_mobile_verified ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E9F7EF] text-[#21865B] text-xs font-bold border border-[#21865B]/25">
              <CheckCircle2 className="w-3.5 h-3.5" /> Verified ({settings.mobile_masked})
            </span>
          ) : (
            <span className="text-xs text-amber-700 font-semibold">Not yet verified</span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-3">
            <label className="block text-[11px] font-semibold text-[#53675D] mb-1">Country Code</label>
            <input
              type="text"
              value={countryCode}
              onChange={(e) => setCountryCode(e.target.value)}
              placeholder="+91"
              className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-[#DCE9DF] text-xs text-[#183A30] dark:text-white"
            />
          </div>
          <div className="sm:col-span-6">
            <label className="block text-[11px] font-semibold text-[#53675D] mb-1">Mobile Number</label>
            <input
              type="tel"
              value={mobileNumber}
              onChange={(e) => setMobileNumber(e.target.value)}
              placeholder={settings.mobile_masked || 'Enter 10-digit mobile number'}
              className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-[#DCE9DF] text-xs text-[#183A30] dark:text-white"
            />
          </div>
          <div className="sm:col-span-3 flex items-end">
            <button
              type="button"
              disabled={busy === 'otp_req' || !mobileNumber.trim()}
              onClick={handleRequestOtp}
              className="w-full py-2.5 px-3 rounded-xl bg-[#21865B] hover:bg-[#176645] text-white text-xs font-bold disabled:opacity-50"
            >
              {busy === 'otp_req' ? 'Sending...' : 'Send OTP'}
            </button>
          </div>
        </div>

        {otpSentInfo && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <input
              type="text"
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value)}
              placeholder="Enter 6-digit OTP"
              className="px-3 py-2 rounded-xl bg-white border border-[#21865B] text-xs w-44 text-[#183A30]"
            />
            <button
              type="button"
              disabled={busy === 'otp_verify' || !otpCode.trim()}
              onClick={handleVerifyOtp}
              className="px-4 py-2 rounded-xl bg-[#183A30] text-white text-xs font-bold"
            >
              Verify OTP
            </button>
            {otpSentInfo.dev_preview_otp && (
              <span className="text-[11px] text-[#21865B] font-mono">
                Dev Preview OTP: {otpSentInfo.dev_preview_otp}
              </span>
            )}
          </div>
        )}

        <label className="flex items-center gap-2 text-xs text-[#183A30] dark:text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={whatsappSame}
            onChange={(e) => setWhatsappSame(e.target.checked)}
            className="accent-[#21865B]"
          />
          Use the same number for WhatsApp alerts
        </label>

        {!whatsappSame && (
          <div>
            <label className="block text-[11px] font-semibold text-[#53675D] mb-1">WhatsApp Number</label>
            <input
              type="tel"
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
              placeholder={settings.whatsapp_masked || 'Enter WhatsApp number'}
              className="w-full sm:w-72 px-3 py-2 rounded-xl bg-white border border-[#DCE9DF] text-xs text-[#183A30]"
            />
          </div>
        )}
      </div>

      {/* 2. Explicit Consent & Connect WhatsApp */}
      <div className="rounded-2xl bg-[#EAF5FC]/70 dark:bg-slate-900/60 border border-[#75C8EA]/40 p-4 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h4 className="text-sm font-bold text-[#183A30] dark:text-white flex items-center gap-2">
            <MessageCircle className="w-4 h-4 text-[#21865B]" />
            2. WhatsApp Cloud API Opt-In & Consent
          </h4>
          {settings.is_whatsapp_connected && (
            <span className="px-2.5 py-1 rounded-full bg-[#E9F7EF] text-[#21865B] text-xs font-bold border border-[#21865B]/25">
              Connected ({settings.whatsapp_masked})
            </span>
          )}
        </div>

        <label className="flex items-start gap-2.5 text-xs text-[#30483C] dark:text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={consentChecked || settings.whatsapp_opt_in}
            onChange={(e) => setConsentChecked(e.target.checked)}
            className="accent-[#21865B] mt-0.5"
          />
          <span>
            I explicitly give consent to receive WeatherGPT weather forecasts, farm advisories, and severe alert notifications via WhatsApp and SMS. I understand I can disconnect at any time.
          </span>
        </label>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={!settings.is_mobile_verified || busy === 'wa'}
            onClick={handleConnectWhatsApp}
            className="px-4 py-2.5 rounded-xl bg-[#21865B] hover:bg-[#176645] text-white text-xs font-bold disabled:opacity-50"
          >
            {settings.is_whatsapp_connected ? 'Update WhatsApp Connection' : 'Connect WhatsApp Alerts'}
          </button>
          <span className="text-[11px] text-[#53675D]">
            Cloud API status: {settings.whatsapp_provider_configured ? 'Configured' : 'Awaiting Meta Cloud API credentials'} • SMS: {settings.sms_provider_configured ? 'Configured' : 'Awaiting SMS_API_KEY'}
          </span>
        </div>
      </div>

      {/* 3. Channels & Sound Alert Toggles */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-[#F5FAF6] dark:bg-slate-900/60 border border-[#DCE9DF] p-4 space-y-2.5 text-xs">
          <h4 className="font-bold text-sm text-[#183A30] dark:text-white flex items-center gap-2 mb-2">
            <Smartphone className="w-4 h-4 text-[#21865B]" /> Delivery Channels
          </h4>
          {[
            ['whatsapp_enabled', 'Enable WhatsApp Weather Alerts'],
            ['sms_enabled', 'Enable Instant SMS Alerts (Severe & Thresholds)'],
            ['push_enabled', 'Enable Mobile / Web Push Notifications'],
            ['farmer_mode_enabled', 'Enable Farmer Mode Agricultural Warnings'],
            ['city_mode_enabled', 'Enable City Resident Commute & Wind Warnings'],
          ].map(([key, label]) => (
            <label key={key} className="flex items-center justify-between text-[#183A30] dark:text-slate-200 cursor-pointer">
              <span>{label}</span>
              <input
                type="checkbox"
                checked={Boolean(settings[key])}
                onChange={(e) => setSettings({ ...settings, [key]: e.target.checked })}
                className="accent-[#21865B] w-4 h-4"
              />
            </label>
          ))}
        </div>

        <div className="rounded-2xl bg-[#F5FAF6] dark:bg-slate-900/60 border border-[#DCE9DF] p-4 space-y-3 text-xs">
          <h4 className="font-bold text-sm text-[#183A30] dark:text-white flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-[#21865B]" /> Instant Pop Sound & Voice Alerts
          </h4>
          <label className="flex items-center justify-between text-[#183A30] dark:text-slate-200 cursor-pointer">
            <span>Enable Alert Pop Sound</span>
            <input
              type="checkbox"
              checked={settings.sound_enabled}
              onChange={(e) => setSettings({ ...settings, sound_enabled: e.target.checked })}
              className="accent-[#21865B] w-4 h-4"
            />
          </label>
          <label className="flex items-center justify-between text-[#183A30] dark:text-slate-200 cursor-pointer">
            <span>Silence Non-Critical Sounds (Level 3–4 Only)</span>
            <input
              type="checkbox"
              checked={settings.critical_sound_only}
              onChange={(e) => setSettings({ ...settings, critical_sound_only: e.target.checked })}
              className="accent-[#21865B] w-4 h-4"
            />
          </label>
          <label className="flex items-center justify-between text-[#183A30] dark:text-slate-200 cursor-pointer">
            <span>Optional Voice Announcement</span>
            <input
              type="checkbox"
              checked={settings.voice_announcement_enabled}
              onChange={(e) => setSettings({ ...settings, voice_announcement_enabled: e.target.checked })}
              className="accent-[#21865B] w-4 h-4"
            />
          </label>
          <div>
            <div className="flex justify-between mb-1 font-semibold text-[#53675D]">
              <span>Alert Volume</span>
              <span>{settings.sound_volume}%</span>
            </div>
            <input
              type="range"
              min="10"
              max="100"
              value={settings.sound_volume}
              onChange={(e) => setSettings({ ...settings, sound_volume: Number(e.target.value) })}
              className="w-full accent-[#21865B]"
            />
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1">
            <button type="button" onClick={() => handleTestSound('LOW')} className="px-2.5 py-1 rounded-lg bg-white border border-[#DCE9DF] font-semibold">
              Test Info Tone
            </button>
            <button type="button" onClick={() => handleTestSound('HIGH')} className="px-2.5 py-1 rounded-lg bg-white border border-[#DCE9DF] font-semibold">
              Test Warning Tone
            </button>
            <button type="button" onClick={() => handleTestSound('SEVERE')} className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 font-semibold text-amber-900">
              Test Critical Tone
            </button>
          </div>
        </div>
      </div>

      {/* 4. Early Warning Lead Times & Mode Categories */}
      <div className="space-y-4 text-xs">
        <div>
          <p className="font-bold text-[#183A30] dark:text-white mb-2">Advance Early Warning Windows</p>
          <div className="flex flex-wrap gap-2">
            {ADVANCE_OPTIONS.map((opt) => {
              const active = (settings.advance_warning_hours || []).includes(opt.hours);
              return (
                <button
                  key={opt.hours}
                  type="button"
                  onClick={() => toggleAdvanceHour(opt.hours)}
                  className={`px-3 py-1.5 rounded-full font-bold border ${
                    active ? 'bg-[#21865B] text-white border-[#21865B]' : 'bg-white text-[#30483C] border-[#DCE9DF]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <p className="font-bold text-[#183A30] dark:text-white mb-2">Farmer Alert Categories</p>
            <div className="flex flex-wrap gap-1.5">
              {FARMER_CATS.map((c) => {
                const active = (settings.farmer_categories || []).includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => toggleCategory('farmer_categories', c.id)}
                    className={`px-2.5 py-1 rounded-full font-semibold border ${
                      active ? 'bg-[#E9F7EF] text-[#21865B] border-[#21865B]/40' : 'bg-white text-[#71827B] border-[#DCE9DF]'
                    }`}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="font-bold text-[#183A30] dark:text-white mb-2">City Resident Alert Categories</p>
            <div className="flex flex-wrap gap-1.5">
              {CITY_CATS.map((c) => {
                const active = (settings.city_categories || []).includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => toggleCategory('city_categories', c.id)}
                    className={`px-2.5 py-1 rounded-full font-semibold border ${
                      active ? 'bg-[#EAF5FC] text-[#183A30] border-[#75C8EA]' : 'bg-white text-[#71827B] border-[#DCE9DF]'
                    }`}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Save & Multi-Channel Test Actions */}
      <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#DCE9DF]">
        <button
          type="button"
          disabled={busy === 'prefs'}
          onClick={handleSavePreferences}
          className="px-5 py-2.5 rounded-xl bg-[#21865B] hover:bg-[#176645] text-white text-xs font-bold inline-flex items-center gap-2"
        >
          <ShieldCheck className="w-4 h-4" />
          {busy === 'prefs' ? 'Saving...' : 'Save Notification Settings'}
        </button>

        <button
          type="button"
          disabled={busy === 'test'}
          onClick={() => handleSendTest('farmer')}
          className="px-4 py-2.5 rounded-xl bg-[#E9F7EF] text-[#183A30] border border-[#21865B]/30 text-xs font-bold"
        >
          Send Farmer Test Alert ({language.toUpperCase()})
        </button>

        <button
          type="button"
          disabled={busy === 'test'}
          onClick={() => handleSendTest('city')}
          className="px-4 py-2.5 rounded-xl bg-[#EAF5FC] text-[#183A30] border border-[#75C8EA]/50 text-xs font-bold"
        >
          Send City Test Alert ({language.toUpperCase()})
        </button>
      </div>
    </div>
  );
}
