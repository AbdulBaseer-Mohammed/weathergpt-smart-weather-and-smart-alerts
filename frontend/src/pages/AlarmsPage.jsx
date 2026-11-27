import { useEffect, useState } from 'react';
import { AlarmClock, BellRing, Clock, History, PauseCircle, PlayCircle, Plus, Trash2 } from 'lucide-react';
import { alarmsApi, notificationsV2Api, plansApi } from '../services/api';
import { useWeather } from '../context/WeatherContext';
import { RiskBadge } from '../components/RiskBadge';

const CONDITIONS = ['rain', 'thunderstorm', 'heat', 'wind', 'visibility'];
const INTERVALS = ['7d', '3d', '24h', '3h'];

export function AlarmsPage() {
  const { activeLocation, pushToast } = useWeather();
  const [alarms, setAlarms] = useState([]);
  const [plans, setPlans] = useState([]);
  const [history, setHistory] = useState([]);
  const [showCreate, setShowCreate] = useState(false);

  const [form, setForm] = useState({
    activity_id: '',
    title: '',
    location_name: activeLocation || 'Hyderabad',
    monitored_conditions: ['rain', 'thunderstorm', 'wind'],
    priority: 'HIGH',
    reminder_intervals: ['7d', '3d', '24h', '3h'],
    custom_reminder_minutes: '',
    rain_threshold_pct: 60,
    temp_threshold_c: 39,
    wind_threshold_kmh: 40,
  });

  const loadAll = async () => {
    const [a, p, h] = await Promise.all([alarmsApi.list(), plansApi.list(), alarmsApi.history()]);
    setAlarms(a);
    setPlans(p);
    setHistory(h);
  };

  useEffect(() => {
    loadAll().catch(() => {});
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    await alarmsApi.create({
      activity_id: form.activity_id ? Number(form.activity_id) : null,
      title: form.title,
      location_name: form.location_name,
      monitored_conditions: form.monitored_conditions,
      priority: form.priority,
      reminder_intervals: form.reminder_intervals,
      custom_reminder_minutes: form.custom_reminder_minutes ? Number(form.custom_reminder_minutes) : null,
      rain_threshold_pct: Number(form.rain_threshold_pct),
      temp_threshold_c: Number(form.temp_threshold_c),
      wind_threshold_kmh: Number(form.wind_threshold_kmh),
      enabled: true,
    });
    setShowCreate(false);
    setForm((f) => ({ ...f, title: '' }));
    await loadAll();
    pushToast({ title: 'Weather Alarm Created', message: 'Predictive weather monitoring enabled.', severity: 'LOW' });
  };

  const toggleEnabled = async (alarm) => {
    await alarmsApi.update(alarm.id, { enabled: !alarm.enabled });
    await loadAll();
  };

  const handleSnooze = async (alarm, minutes) => {
    await alarmsApi.snooze(alarm.id, minutes);
    await loadAll();
    pushToast({
      title: 'Alarm Snoozed',
      message: `Routine reminders for ${alarm.title} snoozed for ${minutes} min (official severe warnings still override).`,
      severity: 'LOW',
    });
  };

  const handleDelete = async (id) => {
    await alarmsApi.remove(id);
    await loadAll();
  };

  const handleTestDispatch = async () => {
    await notificationsV2Api.test({
      title: `Smart Weather Alarm Test — ${activeLocation}`,
      message: 'Verification notification via WeatherGPT central Web/Mobile/In-App dispatcher.',
      priority: 'HIGH',
    });
    await loadAll();
    pushToast({ title: 'Test Notification Sent', message: 'Check Notification Centre & Alarm History.', severity: 'MODERATE' });
  };

  const toggleArr = (key, val) => {
    setForm((prev) => ({
      ...prev,
      [key]: prev[key].includes(val) ? prev[key].filter((x) => x !== val) : [...prev[key], val],
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2">
            <AlarmClock className="w-6 h-6 text-cyan-300" />
            Smart Weather Alarms
          </h2>
          <p className="text-xs text-slate-400">
            Configure predictive weather alarms, reminder intervals, snooze controls, and trigger diagnostics
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleTestDispatch}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900/80 border border-cyan-400/35 text-xs font-semibold text-cyan-200"
          >
            <BellRing className="w-4 h-4" /> Test Alarm Notification
          </button>
          <button
            onClick={() => setShowCreate((s) => !s)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-600 text-slate-950 font-semibold text-xs shadow-glow"
          >
            <Plus className="w-4 h-4" /> New Weather Alarm
          </button>
        </div>
      </div>

      {showCreate && (
        <form onSubmit={handleCreate} className="glass-card rounded-3xl p-6 space-y-4 text-xs">
          <h3 className="text-sm font-bold text-white">Configure Predictive Weather Alarm</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-slate-300 mb-1">Alarm Title</label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g., Wedding Rain & Wind Alarm"
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Linked Planned Activity (Optional)</label>
              <select
                value={form.activity_id}
                onChange={(e) => {
                  const act = plans.find((p) => String(p.id) === e.target.value);
                  setForm({
                    ...form,
                    activity_id: e.target.value,
                    title: act ? `${act.title} Alarm` : form.title,
                    location_name: act ? act.location_name : form.location_name,
                  });
                }}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white"
              >
                <option value="">Standalone Location Alarm</option>
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title} ({p.planned_date})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Location</label>
              <input
                type="text"
                required
                value={form.location_name}
                onChange={(e) => setForm({ ...form, location_name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Priority</label>
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white"
              >
                <option value="INFORMATIONAL">INFORMATIONAL</option>
                <option value="MODERATE">MODERATE</option>
                <option value="HIGH">HIGH</option>
                <option value="URGENT">URGENT</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-slate-300 mb-1">Weather Conditions to Monitor</label>
              <div className="flex flex-wrap gap-2">
                {CONDITIONS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => toggleArr('monitored_conditions', c)}
                    className={`px-2.5 py-1 rounded-lg border capitalize ${
                      form.monitored_conditions.includes(c)
                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                        : 'bg-slate-900 border-slate-700 text-slate-400'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-slate-300 mb-1">Reminder Intervals</label>
              <div className="flex flex-wrap gap-2">
                {INTERVALS.map((iv) => (
                  <button
                    key={iv}
                    type="button"
                    onClick={() => toggleArr('reminder_intervals', iv)}
                    className={`px-2.5 py-1 rounded-lg border ${
                      form.reminder_intervals.includes(iv)
                        ? 'bg-blue-500/20 border-blue-400 text-blue-200'
                        : 'bg-slate-900 border-slate-700 text-slate-400'
                    }`}
                  >
                    {iv}
                  </button>
                ))}
                <input
                  type="number"
                  placeholder="Custom min"
                  value={form.custom_reminder_minutes}
                  onChange={(e) => setForm({ ...form, custom_reminder_minutes: e.target.value })}
                  className="w-24 px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-white"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-slate-300 mb-1">Rain Threshold (%)</label>
              <input
                type="number"
                value={form.rain_threshold_pct}
                onChange={(e) => setForm({ ...form, rain_threshold_pct: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Heat Threshold (°C)</label>
              <input
                type="number"
                value={form.temp_threshold_c}
                onChange={(e) => setForm({ ...form, temp_threshold_c: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Wind Threshold (km/h)</label>
              <input
                type="number"
                value={form.wind_threshold_kmh}
                onChange={(e) => setForm({ ...form, wind_threshold_kmh: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 rounded-xl bg-slate-800 text-slate-200">
              Cancel
            </button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-600 text-slate-950 font-semibold">
              Save Alarm
            </button>
          </div>
        </form>
      )}

      {/* My Upcoming Weather Alarms */}
      <div className="glass-card rounded-3xl p-5 space-y-3">
        <h3 className="text-sm font-semibold text-white">My Upcoming Weather Alarms ({alarms.length})</h3>
        {alarms.length === 0 ? (
          <p className="text-xs text-slate-400 py-4">
            No weather alarms configured yet. Create an activity in Weather Calendar or click &ldquo;New Weather Alarm&rdquo;.
          </p>
        ) : (
          <div className="space-y-3">
            {alarms.map((alarm) => (
              <div key={alarm.id} className="rounded-2xl bg-slate-900/75 border border-slate-800 p-4 space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-bold text-white">{alarm.title}</h4>
                      <RiskBadge level={alarm.priority === 'URGENT' ? 'SEVERE' : alarm.priority === 'INFORMATIONAL' ? 'LOW' : alarm.priority} />
                      <span className="px-2 py-0.5 rounded-full text-[11px] bg-blue-500/15 text-blue-200 border border-blue-400/30">
                        {alarm.monitoring_status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 mt-1">
                      Location: {alarm.location_name} • Monitoring: {(alarm.monitored_conditions || []).join(', ')}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Intervals: {(alarm.reminder_intervals || []).join(', ')} • Rain ≥ {alarm.rain_threshold_pct}%, Heat ≥ {alarm.temp_threshold_c}°C, Wind ≥ {alarm.wind_threshold_kmh} km/h
                    </p>
                    {alarm.trigger_reason && (
                      <p className="text-xs text-amber-200 mt-1.5">Trigger Note: {alarm.trigger_reason}</p>
                    )}
                    {alarm.snoozed_until_utc && (
                      <p className="text-[11px] text-cyan-300 mt-1 inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" /> Snoozed until {new Date(alarm.snoozed_until_utc).toLocaleString()}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <button
                      onClick={() => toggleEnabled(alarm)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-200 hover:text-white"
                    >
                      {alarm.enabled ? <PauseCircle className="w-3.5 h-3.5 text-amber-300" /> : <PlayCircle className="w-3.5 h-3.5 text-emerald-300" />}
                      {alarm.enabled ? 'Pause' : 'Enable'}
                    </button>
                    <button
                      onClick={() => handleSnooze(alarm, 60)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-cyan-200 hover:bg-slate-700"
                    >
                      Snooze 1h
                    </button>
                    <button
                      onClick={() => handleDelete(alarm.id)}
                      className="p-1.5 rounded-lg bg-slate-800 text-rose-300 hover:bg-rose-500/20"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Alarm Notification History */}
      <div className="glass-card rounded-3xl p-5 space-y-3">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <History className="w-4 h-4 text-cyan-300" />
          Triggered Alarm & Activity Notifications
        </h3>
        {history.length === 0 ? (
          <p className="text-xs text-slate-400">No alarm notifications dispatched yet.</p>
        ) : (
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {history.map((n) => (
              <div key={n.id} className="rounded-xl bg-slate-900/75 border border-slate-800 p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-white">{n.title}</span>
                  <span className="text-[11px] text-cyan-300">{n.priority} • {n.channel}</span>
                </div>
                <p className="text-slate-300 mt-1 whitespace-pre-wrap">{n.message}</p>
                <p className="text-[10px] text-slate-500 mt-1">{new Date(n.sent_at).toLocaleString()}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
