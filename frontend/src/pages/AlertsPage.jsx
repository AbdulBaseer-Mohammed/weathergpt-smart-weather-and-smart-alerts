import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Clock,
  CloudLightning,
  CloudRain,
  Flame,
  History,
  Radio,
  ShieldCheck,
  Sliders,
  Trash2,
  Volume2,
  Waves,
  Wind,
} from 'lucide-react';
import { alertsApi, settingsApi } from '../services/api';
import { useWeather } from '../context/WeatherContext';
import { useSpeech } from '../hooks/useSpeech';
import { RiskBadge } from '../components/RiskBadge';
import { NotificationCenterPanel } from '../components/NotificationCenterPanel';

function CategoryIllustration({ category = '' }) {
  const c = category.toLowerCase();
  if (c.includes('flood')) {
    return (
      <div className="p-3 rounded-2xl bg-[#EAF5FC] text-[#183A30] border border-[#75C8EA]/50">
        <Waves className="w-7 h-7 text-[#21865B]" />
      </div>
    );
  }
  if (c.includes('thunder') || c.includes('lightning')) {
    return (
      <div className="p-3 rounded-2xl bg-amber-50 text-amber-700 border border-amber-300">
        <CloudLightning className="w-7 h-7" />
      </div>
    );
  }
  if (c.includes('heat')) {
    return (
      <div className="p-3 rounded-2xl bg-orange-50 text-orange-700 border border-orange-300">
        <Flame className="w-7 h-7" />
      </div>
    );
  }
  if (c.includes('wind') || c.includes('cyclone')) {
    return (
      <div className="p-3 rounded-2xl bg-[#EAF5FC] text-[#183A30] border border-[#75C8EA]/50">
        <Wind className="w-7 h-7 text-[#21865B]" />
      </div>
    );
  }
  return (
    <div className="p-3 rounded-2xl bg-[#EAF5FC] text-[#21865B] border border-[#75C8EA]/50">
      <CloudRain className="w-7 h-7" />
    </div>
  );
}

export function AlertsPage() {
  const {
    activeLocation,
    alerts,
    language,
    runAlertCheck,
    triggerPreviewNotification,
    loadUserCollections,
    pushToast,
  } = useWeather();

  const { speak, speechSynthesisSupported } = useSpeech(language);

  const [history, setHistory] = useState([]);
  const [officialSources, setOfficialSources] = useState([]);
  const [checking, setChecking] = useState(false);
  const [prefs, setPrefs] = useState(null);
  const [savingPrefs, setSavingPrefs] = useState(false);

  useEffect(() => {
    alertsApi.history().then(setHistory).catch(() => {});
    settingsApi.get().then(setPrefs).catch(() => {});
  }, []);

  const handleCheck = async () => {
    setChecking(true);
    try {
      const res = await runAlertCheck(activeLocation);
      setOfficialSources(res.official_sources_checked || []);
      const hist = await alertsApi.history();
      setHistory(hist);
    } finally {
      setChecking(false);
    }
  };

  const handlePreview = async () => {
    await triggerPreviewNotification();
    const hist = await alertsApi.history();
    setHistory(hist);
  };

  const handleDismiss = async (id) => {
    await alertsApi.dismiss(id);
    await loadUserCollections();
    const hist = await alertsApi.history();
    setHistory(hist);
  };

  const handleSavePrefs = async (e) => {
    e.preventDefault();
    if (!prefs) return;
    setSavingPrefs(true);
    try {
      const updated = await settingsApi.update({
        rain_prob_threshold: Number(prefs.rain_prob_threshold),
        temperature_threshold_c: Number(prefs.temperature_threshold_c),
        wind_speed_threshold_kmh: Number(prefs.wind_speed_threshold_kmh),
        uv_threshold: Number(prefs.uv_threshold),
        browser_notifications: prefs.browser_notifications,
        in_app_notifications: prefs.in_app_notifications,
        email_notifications: prefs.email_notifications,
      });
      setPrefs(updated);
      pushToast({
        title: 'Alert Thresholds Updated',
        message: 'Smart Alert Agent will use your new thresholds.',
        severity: 'LOW',
      });
    } finally {
      setSavingPrefs(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-[#183A30] dark:text-white">
            Visual Weather Alerts
          </h2>
          <p className="text-sm text-[#53675D] dark:text-slate-400">
            Clear plain-language safety alerts with spoken explanations for {activeLocation}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={handlePreview}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-[#DCE9DF] text-xs font-bold text-[#183A30] min-h-[44px]"
          >
            <BellRing className="w-4 h-4 text-[#21865B]" />
            Preview Alert
          </button>
          <button
            onClick={handleCheck}
            disabled={checking}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#21865B] hover:bg-[#176645] text-white font-bold text-xs min-h-[44px]"
          >
            <Radio className="w-4 h-4" />
            {checking ? 'Checking...' : `Check Alerts for ${activeLocation}`}
          </button>
        </div>
      </div>

      {/* Official Feeds Status */}
      {officialSources.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {officialSources.map((src) => (
            <div key={src.source} className="wg-card rounded-2xl p-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-[#183A30] dark:text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#21865B]" />
                  {src.source}
                </p>
                <p className="text-xs text-[#53675D] dark:text-slate-400 mt-1">{src.detail}</p>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#E9F7EF] text-[#21865B]">
                {src.status.toUpperCase()}
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-4">
          <div className="wg-card rounded-3xl p-5 space-y-4">
            <h3 className="text-base font-display font-bold text-[#183A30] dark:text-white flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-600" />
              Active Alerts ({alerts.length})
            </h3>

            {alerts.length === 0 ? (
              <div className="rounded-2xl bg-[#F5FAF6] border border-[#DCE9DF] p-6 text-center text-sm text-[#53675D]">
                No active alerts right now. Tap &ldquo;Check Alerts&rdquo; to scan live weather and official feeds.
              </div>
            ) : (
              <div className="space-y-4">
                {alerts.map((a) => {
                  const spoken = `${a.title}. Where: ${a.location_name}. ${a.description}. Recommended actions: ${(a.precautions || []).join('. ')}`;
                  return (
                    <div
                      key={a.id}
                      className="rounded-3xl bg-[#F5FAF6] dark:bg-slate-900/75 border border-[#DCE9DF] dark:border-slate-700 p-5 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3.5">
                          <CategoryIllustration category={a.category} />
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-base font-display font-extrabold text-[#183A30] dark:text-white">
                                {a.title}
                              </span>
                              <RiskBadge level={a.severity} />
                              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-white border border-[#DCE9DF] text-[#183A30]">
                                {a.category}
                              </span>
                            </div>
                            <p className="text-xs font-bold mt-1 text-[#21865B]">
                              {a.is_official
                                ? `OFFICIAL GOVERNMENT WARNING — ${a.issuing_source}`
                                : `WeatherGPT Advisory Estimate — ${a.issuing_source}`}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {speechSynthesisSupported && (
                            <button
                              type="button"
                              onClick={() => speak(spoken, `alert-${a.id}`)}
                              aria-label="Listen to alert"
                              className="p-2.5 rounded-xl bg-white border border-[#DCE9DF] text-[#21865B] min-h-[44px]"
                            >
                              <Volume2 className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            onClick={() => handleDismiss(a.id)}
                            aria-label="Dismiss alert"
                            className="p-2.5 rounded-xl bg-white border border-[#DCE9DF] text-[#53675D] hover:text-rose-600 min-h-[44px]"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Structured 4-question clarity block */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm bg-white dark:bg-slate-900 rounded-2xl p-4 border border-[#DCE9DF] dark:border-slate-700">
                        <div>
                          <p className="text-xs font-bold uppercase text-[#53675D]">What is happening?</p>
                          <p className="text-[#183A30] dark:text-slate-200 mt-0.5">{a.description}</p>
                        </div>
                        <div>
                          <p className="text-xs font-bold uppercase text-[#53675D]">Where is it happening?</p>
                          <p className="text-[#183A30] dark:text-slate-200 mt-0.5 font-semibold">{a.location_name}</p>
                        </div>
                        <div>
                          <p className="text-xs font-bold uppercase text-[#53675D]">When is it valid?</p>
                          <p className="text-[#183A30] dark:text-slate-200 mt-0.5 flex items-center gap-1 text-xs">
                            <Clock className="w-3.5 h-3.5 text-[#21865B]" />
                            From {new Date(a.issued_at).toLocaleString()}
                            {a.expires_at ? ` until ${new Date(a.expires_at).toLocaleString()}` : ''}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs font-bold uppercase text-[#53675D]">What should I do?</p>
                          <ul className="list-disc pl-4 text-xs text-[#183A30] dark:text-slate-200 mt-0.5 space-y-0.5">
                            {(a.precautions || []).map((p, idx) => (
                              <li key={idx}>{p}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="wg-card rounded-3xl p-5 space-y-3">
            <h3 className="text-sm font-display font-bold text-[#183A30] dark:text-white flex items-center gap-2">
              <History className="w-4 h-4 text-[#21865B]" />
              Alert History
            </h3>
            {history.length === 0 ? (
              <p className="text-xs text-[#53675D]">No historical alerts recorded yet.</p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {history.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl bg-[#F5FAF6] border border-[#DCE9DF] px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-[#183A30] truncate">{item.title}</p>
                      <p className="text-[#53675D]">
                        {item.location_name} • {item.category} • {new Date(item.issued_at).toLocaleString()}
                      </p>
                    </div>
                    <RiskBadge level={item.severity} />
                  </div>
                ))}
              </div>
            )}
          </div>

          <NotificationCenterPanel />
        </div>

        {/* Thresholds */}
        <div className="wg-card rounded-3xl p-5 h-fit">
          <h3 className="text-sm font-display font-bold text-[#183A30] dark:text-white flex items-center gap-2 mb-4">
            <Sliders className="w-4 h-4 text-[#21865B]" />
            Alert Thresholds & Channels
          </h3>
          {prefs ? (
            <form onSubmit={handleSavePrefs} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-[#183A30] dark:text-slate-200 mb-1">
                  Rain Probability Threshold ({prefs.rain_prob_threshold}%)
                </label>
                <input
                  type="range"
                  min="20"
                  max="100"
                  value={prefs.rain_prob_threshold}
                  onChange={(e) => setPrefs({ ...prefs, rain_prob_threshold: e.target.value })}
                  className="w-full accent-[#21865B]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#183A30] dark:text-slate-200 mb-1">
                  High Temperature Threshold ({prefs.temperature_threshold_c}°C)
                </label>
                <input
                  type="range"
                  min="30"
                  max="50"
                  value={prefs.temperature_threshold_c}
                  onChange={(e) => setPrefs({ ...prefs, temperature_threshold_c: e.target.value })}
                  className="w-full accent-[#21865B]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#183A30] dark:text-slate-200 mb-1">
                  Wind Speed Threshold ({prefs.wind_speed_threshold_kmh} km/h)
                </label>
                <input
                  type="range"
                  min="20"
                  max="120"
                  value={prefs.wind_speed_threshold_kmh}
                  onChange={(e) => setPrefs({ ...prefs, wind_speed_threshold_kmh: e.target.value })}
                  className="w-full accent-[#21865B]"
                />
              </div>

              <div className="space-y-2 border-t border-[#DCE9DF] pt-3">
                <label className="flex items-center justify-between text-[#183A30] dark:text-slate-200 cursor-pointer min-h-[36px]">
                  <span>In-App Notifications</span>
                  <input
                    type="checkbox"
                    checked={prefs.in_app_notifications}
                    onChange={(e) => setPrefs({ ...prefs, in_app_notifications: e.target.checked })}
                    className="accent-[#21865B] w-4 h-4"
                  />
                </label>
                <label className="flex items-center justify-between text-[#183A30] dark:text-slate-200 cursor-pointer min-h-[36px]">
                  <span>Browser Push Alerts</span>
                  <input
                    type="checkbox"
                    checked={prefs.browser_notifications}
                    onChange={(e) => setPrefs({ ...prefs, browser_notifications: e.target.checked })}
                    className="accent-[#21865B] w-4 h-4"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={savingPrefs}
                className="w-full py-3 rounded-xl bg-[#21865B] hover:bg-[#176645] text-white font-bold flex items-center justify-center gap-2 min-h-[48px]"
              >
                <CheckCircle2 className="w-4 h-4" />
                {savingPrefs ? 'Saving...' : 'Save Thresholds'}
              </button>
            </form>
          ) : (
            <p className="text-xs text-[#53675D]">Loading preferences...</p>
          )}
        </div>
      </div>
    </div>
  );
}
