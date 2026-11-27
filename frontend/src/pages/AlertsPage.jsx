import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Clock,
  History,
  Radio,
  ShieldCheck,
  Sliders,
  Trash2,
} from 'lucide-react';
import { alertsApi, settingsApi } from '../services/api';
import { useWeather } from '../context/WeatherContext';
import { RiskBadge } from '../components/RiskBadge';

const SEVERITY_CARD = {
  LOW: 'border-emerald-400/30 bg-emerald-500/5',
  MODERATE: 'border-amber-400/35 bg-amber-500/5',
  HIGH: 'border-orange-400/45 bg-orange-500/10',
  SEVERE: 'border-rose-500/55 bg-rose-500/10',
};

export function AlertsPage() {
  const {
    activeLocation,
    alerts,
    runAlertCheck,
    triggerPreviewNotification,
    loadUserCollections,
    pushToast,
  } = useWeather();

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
        message: 'Smart Alert Agent will evaluate future checks with your new thresholds.',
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
          <h2 className="font-display text-2xl font-bold text-white">Smart Alert Dashboard</h2>
          <p className="text-xs text-slate-400">
            Official IMD / NDMA SACHET checks + threshold-based WeatherGPT advisories for {activeLocation}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={handlePreview}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900/80 border border-cyan-400/35 hover:bg-cyan-500/15 text-xs font-semibold text-cyan-200 transition-colors"
          >
            <BellRing className="w-4 h-4" />
            Preview Notification
          </button>
          <button
            onClick={handleCheck}
            disabled={checking}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-600 text-slate-950 font-semibold text-xs shadow-glow disabled:opacity-60"
          >
            <Radio className="w-4 h-4" />
            {checking ? 'Checking Feeds & Thresholds...' : `Check Alerts for ${activeLocation}`}
          </button>
        </div>
      </div>

      {/* Official Feeds Status */}
      {officialSources.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {officialSources.map((src) => (
            <div key={src.source} className="glass-card rounded-2xl p-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-cyan-300" />
                  {src.source}
                </p>
                <p className="text-xs text-slate-400 mt-1">{src.detail}</p>
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                  src.status === 'ok'
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30'
                    : 'bg-slate-800 text-slate-300 border-slate-700'
                }`}
              >
                {src.status.toUpperCase()}
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Active Alerts */}
        <div className="lg:col-span-2 space-y-4">
          <div className="glass-card rounded-3xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-300" />
              Active Alerts ({alerts.length})
            </h3>

            {alerts.length === 0 ? (
              <div className="rounded-2xl bg-slate-900/60 border border-slate-800 p-6 text-center text-xs text-slate-400">
                No active alerts. Click &ldquo;Check Alerts&rdquo; to scan live conditions and official feeds, or &ldquo;Preview Notification&rdquo; to demo delivery.
              </div>
            ) : (
              <div className="space-y-3">
                {alerts.map((a) => (
                  <div
                    key={a.id}
                    className={`rounded-2xl border p-4 space-y-2.5 ${SEVERITY_CARD[a.severity] || SEVERITY_CARD.MODERATE}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-white">{a.title}</span>
                          <RiskBadge level={a.severity} />
                          <span className="px-2 py-0.5 rounded-full text-[11px] bg-slate-900/80 border border-slate-700 text-slate-200">
                            {a.category}
                          </span>
                          {a.is_official && (
                            <span className="px-2 py-0.5 rounded-full text-[11px] bg-emerald-500/20 border border-emerald-400/40 text-emerald-200">
                              Official Warning
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-200 mt-1.5">{a.description}</p>
                      </div>
                      <button
                        onClick={() => handleDismiss(a.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-slate-900/60"
                        title="Dismiss alert"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {a.precautions?.length > 0 && (
                      <ul className="text-xs text-slate-300 space-y-1 pl-4 list-disc">
                        {a.precautions.map((p, idx) => (
                          <li key={idx}>{p}</li>
                        ))}
                      </ul>
                    )}

                    <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-400 pt-1">
                      <span>Location: {a.location_name}</span>
                      <span>Source: {a.issuing_source}</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" /> Issued: {new Date(a.issued_at).toLocaleString()}
                      </span>
                      {a.expires_at && (
                        <span>Expires: {new Date(a.expires_at).toLocaleString()}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Alert History */}
          <div className="glass-card rounded-3xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <History className="w-4 h-4 text-cyan-300" />
              Alert History
            </h3>
            {history.length === 0 ? (
              <p className="text-xs text-slate-400">No historical alerts recorded yet.</p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {history.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl bg-slate-900/70 border border-slate-800 px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-white truncate">{item.title}</p>
                      <p className="text-[11px] text-slate-400">
                        {item.location_name} • {item.category} • {new Date(item.issued_at).toLocaleString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <RiskBadge level={item.severity} />
                      {item.is_active ? (
                        <span className="text-[11px] text-emerald-300">Active</span>
                      ) : (
                        <span className="text-[11px] text-slate-500">Dismissed</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Threshold Configuration */}
        <div className="glass-card rounded-3xl p-5 h-fit">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2 mb-4">
            <Sliders className="w-4 h-4 text-cyan-300" />
            Alert Thresholds & Channels
          </h3>
          {prefs ? (
            <form onSubmit={handleSavePrefs} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-300 mb-1">
                  Rain Probability Threshold ({prefs.rain_prob_threshold}%)
                </label>
                <input
                  type="range"
                  min="20"
                  max="100"
                  value={prefs.rain_prob_threshold}
                  onChange={(e) => setPrefs({ ...prefs, rain_prob_threshold: e.target.value })}
                  className="w-full accent-cyan-400"
                />
              </div>

              <div>
                <label className="block text-slate-300 mb-1">
                  High Temperature Threshold ({prefs.temperature_threshold_c}°C)
                </label>
                <input
                  type="range"
                  min="30"
                  max="50"
                  value={prefs.temperature_threshold_c}
                  onChange={(e) => setPrefs({ ...prefs, temperature_threshold_c: e.target.value })}
                  className="w-full accent-cyan-400"
                />
              </div>

              <div>
                <label className="block text-slate-300 mb-1">
                  Wind Speed Threshold ({prefs.wind_speed_threshold_kmh} km/h)
                </label>
                <input
                  type="range"
                  min="20"
                  max="120"
                  value={prefs.wind_speed_threshold_kmh}
                  onChange={(e) => setPrefs({ ...prefs, wind_speed_threshold_kmh: e.target.value })}
                  className="w-full accent-cyan-400"
                />
              </div>

              <div className="space-y-2 border-t border-slate-800 pt-3">
                <label className="flex items-center justify-between text-slate-200 cursor-pointer">
                  <span>In-App Notifications</span>
                  <input
                    type="checkbox"
                    checked={prefs.in_app_notifications}
                    onChange={(e) => setPrefs({ ...prefs, in_app_notifications: e.target.checked })}
                    className="accent-cyan-400"
                  />
                </label>
                <label className="flex items-center justify-between text-slate-200 cursor-pointer">
                  <span>Browser Push Alerts</span>
                  <input
                    type="checkbox"
                    checked={prefs.browser_notifications}
                    onChange={(e) => setPrefs({ ...prefs, browser_notifications: e.target.checked })}
                    className="accent-cyan-400"
                  />
                </label>
                <label className="flex items-center justify-between text-slate-200 cursor-pointer">
                  <span>Email Notifications (SMTP)</span>
                  <input
                    type="checkbox"
                    checked={prefs.email_notifications}
                    onChange={(e) => setPrefs({ ...prefs, email_notifications: e.target.checked })}
                    className="accent-cyan-400"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={savingPrefs}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-600 text-slate-950 font-semibold flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                {savingPrefs ? 'Saving...' : 'Save Thresholds'}
              </button>
            </form>
          ) : (
            <p className="text-xs text-slate-400">Loading preferences...</p>
          )}
        </div>
      </div>
    </div>
  );
}
