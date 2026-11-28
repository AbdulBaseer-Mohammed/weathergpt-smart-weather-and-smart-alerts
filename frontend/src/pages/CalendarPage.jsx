import { useEffect, useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  Clock,
  Edit3,
  MapPin,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import { monitoringApi, plannerApi, plansApi } from '../services/api';
import { useTranslation } from 'react-i18next';
import { useWeather } from '../context/WeatherContext';
import { RiskBadge } from '../components/RiskBadge';

const CATEGORIES = [
  'Cricket match',
  'Wedding',
  'Birthday celebration',
  'Outdoor party',
  'Travel',
  'Farming',
  'College event',
  'Office meeting',
  'Outdoor construction work',
  'Family picnic',
  'Sports competition',
];

const INTERVAL_OPTIONS = ['7d', '3d', '24h', '3h'];

export function CalendarPage() {
  const { t } = useTranslation();
  const { activeLocation, dir, pushToast } = useWeather();
  const [plans, setPlans] = useState([]);
  const [viewMode, setViewMode] = useState('upcoming'); // monthly | weekly | daily | upcoming
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(false);

  const [altModal, setAltModal] = useState(null);
  const [altLoading, setAltLoading] = useState(false);

  const [form, setForm] = useState({
    title: '',
    location_name: activeLocation || 'Hyderabad',
    timezone: 'Asia/Kolkata',
    planned_date: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10),
    start_time: '16:00',
    end_time: '19:00',
    duration_minutes: 180,
    category: 'Cricket match',
    description: '',
    priority: 'MODERATE',
    intervals: ['7d', '3d', '24h', '3h'],
    custom_minutes_before: '',
    monitoring_enabled: true,
  });

  const loadPlans = async () => {
    setLoading(true);
    try {
      const rows = await plansApi.list();
      setPlans(rows);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPlans();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setForm({
      title: '',
      location_name: activeLocation || 'Hyderabad',
      timezone: 'Asia/Kolkata',
      planned_date: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10),
      start_time: '16:00',
      end_time: '19:00',
      duration_minutes: 180,
      category: 'Cricket match',
      description: '',
      priority: 'MODERATE',
      intervals: ['7d', '3d', '24h', '3h'],
      custom_minutes_before: '',
      monitoring_enabled: true,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const payload = {
      title: form.title,
      location_name: form.location_name,
      timezone: form.timezone,
      planned_date: form.planned_date,
      start_time: form.start_time,
      end_time: form.end_time || null,
      duration_minutes: Number(form.duration_minutes) || 120,
      category: form.category,
      description: form.description,
      monitoring_enabled: form.monitoring_enabled,
      reminder_preferences: {
        intervals: form.intervals,
        custom_minutes_before: form.custom_minutes_before
          ? Number(form.custom_minutes_before)
          : null,
        priority: form.priority,
        monitored_conditions: ['rain', 'thunderstorm', 'heat', 'wind', 'visibility'],
      },
    };

    if (editingId) {
      await plansApi.update(editingId, payload);
      pushToast({ title: 'Activity Updated', message: `${form.title} saved and re-evaluated.`, severity: 'LOW' });
    } else {
      await plansApi.create(payload);
      pushToast({ title: 'Activity Scheduled', message: `${form.title} added to Weather Calendar.`, severity: 'LOW' });
    }
    setShowForm(false);
    resetForm();
    await loadPlans();
  };

  const handleEdit = (plan) => {
    setEditingId(plan.id);
    setForm({
      title: plan.title,
      location_name: plan.location_name,
      timezone: plan.timezone || 'Asia/Kolkata',
      planned_date: plan.planned_date,
      start_time: plan.start_time,
      end_time: plan.end_time || '18:00',
      duration_minutes: plan.duration_minutes || 120,
      category: plan.category,
      description: plan.description || '',
      priority: plan.reminder_preferences?.priority || 'MODERATE',
      intervals: plan.reminder_preferences?.intervals || ['7d', '3d', '24h', '3h'],
      custom_minutes_before: plan.reminder_preferences?.custom_minutes_before || '',
      monitoring_enabled: plan.monitoring_enabled,
    });
    setShowForm(true);
  };

  const handleCancelEvent = async (plan) => {
    await plansApi.update(plan.id, { status: 'cancelled', monitoring_enabled: false });
    pushToast({ title: 'Activity Cancelled', message: `Monitoring stopped for ${plan.title}.`, severity: 'LOW' });
    await loadPlans();
  };

  const handleDelete = async (id) => {
    await plansApi.remove(id);
    await loadPlans();
  };

  const handleCheckNow = async (planId) => {
    await monitoringApi.start(planId, true);
    await loadPlans();
    pushToast({ title: 'Forecast Checked', message: 'Latest Open-Meteo & official feeds evaluated.', severity: 'LOW' });
  };

  const openAlternatives = async (plan) => {
    setAltLoading(true);
    setAltModal({ plan, data: null });
    try {
      const data = await plannerApi.alternativeTimes({ plan_id: plan.id });
      setAltModal({ plan, data });
    } catch (err) {
      setAltModal({
        plan,
        data: { forecast_available: false, message: err.response?.data?.detail || 'Unavailable' },
      });
    } finally {
      setAltLoading(false);
    }
  };

  const applyManualTimeUpdate = async (plan, alt) => {
    await plansApi.update(plan.id, {
      planned_date: alt.date,
      start_time: alt.start_time,
      end_time: alt.end_time,
    });
    setAltModal(null);
    await loadPlans();
    pushToast({
      title: 'Event Time Updated',
      message: `${plan.title} manually rescheduled to ${alt.date} ${alt.start_time}–${alt.end_time}.`,
      severity: 'LOW',
    });
  };

  // Monthly grid helper
  const monthPrefix = selectedDate.slice(0, 7);
  const monthDays = useMemo(() => {
    const [yr, mo] = monthPrefix.split('-').map(Number);
    const daysCount = new Date(yr, mo, 0).getDate();
    return Array.from({ length: daysCount }, (_, i) => {
      const dayStr = `${monthPrefix}-${String(i + 1).padStart(2, '0')}`;
      return {
        date: dayStr,
        day: i + 1,
        items: plans.filter((p) => p.planned_date === dayStr),
      };
    });
  }, [monthPrefix, plans]);

  // Weekly helper (7 days from selectedDate)
  const weekDays = useMemo(() => {
    const start = new Date(`${selectedDate}T00:00:00`);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start.getTime() + i * 86400000);
      const ds = d.toISOString().slice(0, 10);
      return {
        date: ds,
        items: plans.filter((p) => p.planned_date === ds),
      };
    });
  }, [selectedDate, plans]);

  const dailyItems = useMemo(
    () => plans.filter((p) => p.planned_date === selectedDate),
    [plans, selectedDate]
  );

  const toggleInterval = (val) => {
    setForm((prev) => ({
      ...prev,
      intervals: prev.intervals.includes(val)
        ? prev.intervals.filter((x) => x !== val)
        : [...prev.intervals, val],
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-[#193D31] dark:text-white flex items-center gap-2">
            <CalendarIcon className="w-6 h-6 text-[#238B62]" />
            {t('calendar.title')}
          </h2>
          <p className="text-xs text-[#64766C] dark:text-slate-400">
            {t('calendar.subtitle')}
          </p>
        </div>

        <button
          onClick={() => {
            resetForm();
            setShowForm((s) => !s);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-600 text-slate-950 font-semibold text-xs shadow-glow"
        >
          <Plus className="w-4 h-4" />
          {showForm ? 'Close Planner Form' : 'Plan New Activity'}
        </button>
      </div>

      {/* Create / Edit Activity Form */}
      {showForm && (
        <form onSubmit={handleSubmit} className="glass-card rounded-3xl p-6 space-y-4 text-xs">
          <h3 className="text-sm font-bold text-white">
            {editingId ? 'Edit / Reschedule Planned Activity' : 'Create Future Activity Plan'}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-slate-300 mb-1">Activity Name</label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g., Outdoor Cricket Match"
                className="w-full px-3 py-2 rounded-xl bg-slate-900/80 border border-slate-700 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Location</label>
              <input
                type="text"
                required
                value={form.location_name}
                onChange={(e) => setForm({ ...form, location_name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-900/80 border border-slate-700 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-900/80 border border-slate-700 text-white"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Timezone</label>
              <input
                type="text"
                value={form.timezone}
                onChange={(e) => setForm({ ...form, timezone: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-900/80 border border-slate-700 text-white"
              />
            </div>

            <div>
              <label className="block text-slate-300 mb-1">Planned Date</label>
              <input
                type="date"
                required
                value={form.planned_date}
                onChange={(e) => setForm({ ...form, planned_date: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-900/80 border border-slate-700 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Start Time</label>
              <input
                type="time"
                required
                value={form.start_time}
                onChange={(e) => setForm({ ...form, start_time: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-900/80 border border-slate-700 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">End Time</label>
              <input
                type="time"
                value={form.end_time}
                onChange={(e) => setForm({ ...form, end_time: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-900/80 border border-slate-700 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Alarm Priority</label>
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-900/80 border border-slate-700 text-white"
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
              <label className="block text-slate-300 mb-1">Description</label>
              <input
                type="text"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Notes, venue details, outdoor backup notes..."
                className="w-full px-3 py-2 rounded-xl bg-slate-900/80 border border-slate-700 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Advance Reminders & Custom Minutes</label>
              <div className="flex flex-wrap items-center gap-2">
                {INTERVAL_OPTIONS.map((iv) => (
                  <button
                    key={iv}
                    type="button"
                    onClick={() => toggleInterval(iv)}
                    className={`px-2.5 py-1.5 rounded-lg border ${
                      form.intervals.includes(iv)
                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                        : 'bg-slate-900 border-slate-700 text-slate-400'
                    }`}
                  >
                    {iv}
                  </button>
                ))}
                <input
                  type="number"
                  min="5"
                  placeholder="Custom min"
                  value={form.custom_minutes_before}
                  onChange={(e) => setForm({ ...form, custom_minutes_before: e.target.value })}
                  className="w-24 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-xl bg-slate-800 text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-600 text-slate-950 font-semibold"
            >
              {editingId ? 'Save Changes' : 'Save & Start Monitoring'}
            </button>
          </div>
        </form>
      )}

      {/* View Mode Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3" dir={dir}>
        <div className="flex flex-wrap gap-1.5 bg-white dark:bg-slate-900/80 p-1 rounded-xl border border-[#DCE7E0] dark:border-slate-800">
          {[
            ['upcoming', t('calendar.upcoming')],
            ['monthly', t('calendar.monthly')],
            ['weekly', t('calendar.weekly')],
            ['daily', t('calendar.daily')],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setViewMode(key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                viewMode === key
                  ? 'bg-[#238B62] text-white border border-[#238B62]'
                  : 'text-[#64766C] dark:text-slate-300 hover:bg-[#EAF2ED] hover:text-[#193D31]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <input
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900/80 border border-[#DCE7E0] dark:border-slate-700 text-xs font-semibold text-[#193D31] dark:text-white ltr-keep"
        />
      </div>

      {/* View 1: Monthly Calendar */}
      {viewMode === 'monthly' && (
        <div className="wg-card rounded-3xl p-5 bg-white dark:bg-[#132622] border border-[#DCE7E0]">
          <h3 className="text-sm font-extrabold text-[#193D31] dark:text-white mb-3 ltr-keep">{monthPrefix}</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
            {monthDays.map((cell) => (
              <button
                key={cell.date}
                onClick={() => {
                  setSelectedDate(cell.date);
                  setViewMode('daily');
                }}
                className={`min-h-[84px] text-left rounded-xl p-2 border transition-colors ${
                  cell.date === selectedDate
                    ? 'bg-cyan-500/15 border-cyan-400/50'
                    : 'bg-slate-900/60 border-slate-800 hover:border-cyan-500/30'
                }`}
              >
                <span className="text-xs font-bold text-slate-300">{cell.day}</span>
                <div className="mt-1 space-y-1">
                  {cell.items.slice(0, 2).map((ev) => (
                    <div
                      key={ev.id}
                      className="text-[10px] truncate px-1.5 py-0.5 rounded bg-blue-500/20 text-cyan-200"
                    >
                      {ev.start_time} {ev.title}
                    </div>
                  ))}
                  {cell.items.length > 2 && (
                    <span className="text-[10px] text-slate-400">+{cell.items.length - 2} more</span>
                  )}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* View 2: Weekly Calendar */}
      {viewMode === 'weekly' && (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
          {weekDays.map((wd) => (
            <div key={wd.date} className="glass-card rounded-2xl p-3 space-y-2">
              <p className="text-xs font-semibold text-cyan-300">{wd.date}</p>
              {wd.items.length === 0 ? (
                <p className="text-[11px] text-slate-500">No events</p>
              ) : (
                wd.items.map((ev) => (
                  <div key={ev.id} className="rounded-xl bg-slate-900/80 border border-slate-800 p-2 text-xs">
                    <p className="font-semibold text-white truncate">{ev.title}</p>
                    <p className="text-[11px] text-slate-400">{ev.start_time} • {ev.location_name}</p>
                  </div>
                ))
              )}
            </div>
          ))}
        </div>
      )}

      {/* View 3 & 4: Daily Timeline or Upcoming List */}
      {(viewMode === 'upcoming' || viewMode === 'daily') && (
        <div className="space-y-3">
          {loading ? (
            <div className="glass-card rounded-3xl p-8 text-center text-xs text-slate-300">
              Loading planned activities...
            </div>
          ) : (viewMode === 'daily' ? dailyItems : plans).length === 0 ? (
            <div className="glass-card rounded-3xl p-8 text-center text-xs text-slate-400">
              No activities found {viewMode === 'daily' ? `for ${selectedDate}` : ''}. Click &ldquo;Plan New Activity&rdquo; to schedule one.
            </div>
          ) : (
            (viewMode === 'daily' ? dailyItems : plans).map((plan) => (
              <div key={plan.id} className="wg-card rounded-3xl p-5 space-y-3 bg-white dark:bg-[#132622] border border-[#DCE7E0]">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-extrabold text-[#193D31] dark:text-white">{plan.title}</h3>
                      <span className="px-2 py-0.5 rounded-full text-[11px] bg-[#EAF2ED] text-[#238B62] border border-[#DCE7E0] font-bold">
                        {plan.category}
                      </span>
                      {plan.last_risk_level && <RiskBadge level={plan.last_risk_level} />}
                      <span className="px-2 py-0.5 rounded-full text-[11px] bg-[#DCEFFA] text-[#193D31] border border-[#3799D0]/30 font-semibold">
                        {plan.monitoring_status}
                      </span>
                      {plan.status !== 'active' && (
                        <span className="px-2 py-0.5 rounded-full text-[11px] bg-[#FEEAE5] text-[#9F2E1A] font-bold">
                          {plan.status.toUpperCase()}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#64766C] dark:text-slate-300 mt-1 flex flex-wrap items-center gap-3">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#238B62]" /> {plan.location_name}
                      </span>
                      <span className="inline-flex items-center gap-1 ltr-keep">
                        <Clock className="w-3.5 h-3.5 text-[#238B62]" /> {plan.planned_date} • {plan.start_time}–{plan.end_time} ({plan.timezone})
                      </span>
                    </p>
                    <p className="text-[11px] text-[#64766C] dark:text-slate-400 mt-1">
                      Forecast Status: {plan.forecast_status}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      onClick={() => handleCheckNow(plan.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F2F6F3] border border-[#DCE7E0] hover:border-[#238B62] text-xs font-bold text-[#193D31]"
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-[#238B62]" /> Check Forecast
                    </button>
                    <button
                      onClick={() => openAlternatives(plan)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#EAF2ED] border border-[#DCE7E0] text-xs font-bold text-[#238B62]"
                    >
                      <Sparkles className="w-3.5 h-3.5" /> Alternative Times
                    </button>
                    <button
                      onClick={() => handleEdit(plan)}
                      className="p-1.5 rounded-lg bg-[#F2F6F3] border border-[#DCE7E0] text-[#64766C] hover:text-[#193D31]"
                      title="Edit / Reschedule"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    {plan.status === 'active' && (
                      <button
                        onClick={() => handleCancelEvent(plan)}
                        className="p-1.5 rounded-lg bg-[#FEF4E0] border border-[#F3B44A]/50 text-[#7A4A06]"
                        title="Cancel event & stop monitoring"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      onClick={() => handleDelete(plan.id)}
                      className="p-1.5 rounded-lg bg-[#FEEAE5] border border-[#F6BFB1] text-[#9F2E1A]"
                      title="Delete event"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {plan.latest_assessment && (
                  <div className="rounded-2xl bg-[#F2F6F3] dark:bg-slate-900/75 border border-[#DCE7E0] dark:border-slate-800 p-3.5 text-xs space-y-1.5">
                    <p className="text-[#193D31] dark:text-slate-200">{plan.latest_assessment.risk_summary}</p>
                    {plan.latest_assessment.forecast_available && (
                      <p className="text-[11px] font-bold text-[#238B62] ltr-keep">
                        Rain Prob: {plan.latest_assessment.rain_probability_pct ?? '--'}% • Max Temp: {plan.latest_assessment.temp_max_c ?? '--'}°C • Wind: {plan.latest_assessment.wind_speed_kmh ?? '--'} km/h
                      </p>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Alternative Plan Suggestion Modal */}
      {altModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-card rounded-3xl p-6 max-w-2xl w-full space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-cyan-300" />
                Alternative Plan Suggestions — {altModal.plan.title}
              </h3>
              <button
                onClick={() => setAltModal(null)}
                className="text-xs text-slate-400 hover:text-white"
              >
                Close
              </button>
            </div>

            {altLoading ? (
              <p className="text-xs text-slate-300 py-6 text-center">
                Analyzing Open-Meteo hourly forecast windows...
              </p>
            ) : !altModal.data?.forecast_available ? (
              <p className="text-xs text-amber-200 bg-amber-500/10 border border-amber-400/30 rounded-xl p-4">
                {altModal.data?.message}
              </p>
            ) : (
              <div className="space-y-4 text-xs">
                <p className="text-slate-300">{altModal.data.message}</p>
                <p className="text-cyan-300">Official Status: {altModal.data.official_warning_status}</p>

                {altModal.data.original_window && (
                  <div className="rounded-2xl bg-slate-900/80 border border-slate-700 p-3.5">
                    <p className="text-[11px] uppercase text-slate-400 font-semibold">Original Planned Window</p>
                    <div className="flex items-center justify-between mt-1">
                      <span className="font-bold text-white">
                        {altModal.data.original_window.date} • {altModal.data.original_window.start_time}–{altModal.data.original_window.end_time}
                      </span>
                      <RiskBadge level={altModal.data.original_window.risk_level} />
                    </div>
                    <p className="text-slate-300 mt-1">
                      Rain: {altModal.data.original_window.rain_probability_max}% • Max Temp: {altModal.data.original_window.temp_max_c}°C • Wind: {altModal.data.original_window.wind_speed_max_kmh} km/h
                    </p>
                  </div>
                )}

                <div className="space-y-2">
                  <p className="text-[11px] uppercase text-slate-400 font-semibold">Suggested Alternative Windows</p>
                  {altModal.data.alternatives?.map((alt, idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl bg-slate-900/75 border border-cyan-500/25 p-3.5 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-white">
                            {alt.date} • {alt.start_time}–{alt.end_time}
                          </span>
                          <RiskBadge level={alt.risk_level} />
                        </div>
                        <p className="text-slate-300 mt-1">{alt.comparison_note} ({alt.condition})</p>
                      </div>
                      <button
                        onClick={() => applyManualTimeUpdate(altModal.plan, alt)}
                        className="px-3 py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200 font-semibold"
                      >
                        Update Event to This Time
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
