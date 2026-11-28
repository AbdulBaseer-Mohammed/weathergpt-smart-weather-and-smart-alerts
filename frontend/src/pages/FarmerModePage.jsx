import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarPlus,
  CheckCircle2,
  CloudRain,
  Droplets,
  Flame,
  RefreshCw,
  Sprout,
  Thermometer,
  Trash2,
  Wind,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { useWeather } from '../context/WeatherContext';
import { useSpeech } from '../hooks/useSpeech';
import { plansApi } from '../services/api';
import { LocalLanguageSelector } from '../components/LocalLanguageSelector';
import { ReadAloudButton } from '../components/ReadAloudButton';
import { WeatherIcon } from '../components/WeatherIcon';

function computeSteadmanHeatIndexC(tempC, rh) {
  if (typeof tempC !== 'number' || typeof rh !== 'number') return null;
  if (tempC < 27 || rh < 40) return null;
  const tf = (tempC * 9) / 5 + 32;
  const hiF =
    -42.379 +
    2.04901523 * tf +
    10.14333127 * rh -
    0.22475541 * tf * rh -
    0.00683783 * tf * tf -
    0.05481717 * rh * rh +
    0.00122874 * tf * tf * rh +
    0.00085282 * tf * rh * rh -
    0.00000199 * tf * tf * rh * rh;
  return Number((((hiF - 32) * 5) / 9).toFixed(1));
}

const CROP_OPTIONS = ['Paddy / Rice', 'Cotton', 'Maize', 'Wheat', 'Vegetables', 'Chili', 'Groundnut', 'Orchard'];
const SOIL_OPTIONS = ['Loam', 'Clay', 'Sandy'];
const STAGE_OPTIONS = ['Seedling', 'Vegetative', 'Flowering', 'Grain Filling', 'Harvest'];
const METHOD_OPTIONS = ['Drip', 'Sprinkler', 'Flood / Furrow'];

export function FarmerModePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const {
    activeLocation,
    weatherBundle,
    alerts,
    language,
    dir,
    speechPrefs,
    loadingWeather,
    loadWeatherData,
    pushToast,
  } = useWeather();

  const speechHook = useSpeech(language, speechPrefs);
  const [activeTool, setActiveTool] = useState('plan'); // 'plan' | 'rain' | 'heat' | 'irrigation' | 'alerts'
  const [rainTab, setRainTab] = useState('hourly');

  const cur = weatherBundle?.current;
  const hourly = weatherBundle?.hourly || [];
  const daily = weatherBundle?.daily || [];
  const today = daily[0];

  // Farm Plan Form State
  const defaultDate = new Date().toISOString().slice(0, 10);
  const [planForm, setPlanForm] = useState({
    title: 'Morning Crop Spraying',
    crop: 'Paddy / Rice',
    location_name: activeLocation || 'Hyderabad',
    planned_date: defaultDate,
    start_time: '06:30',
    end_time: '09:30',
    notes: '',
  });
  const [savingPlan, setSavingPlan] = useState(false);
  const [planFeedback, setPlanFeedback] = useState('');
  const [savedPlans, setSavedPlans] = useState([]);

  useEffect(() => {
    setPlanForm((prev) => ({ ...prev, location_name: activeLocation || prev.location_name }));
  }, [activeLocation]);

  const loadFarmPlans = useCallback(async () => {
    if (isAuthenticated) {
      try {
        const list = await plansApi.list();
        setSavedPlans((list || []).filter((p) => p.category === 'Farming'));
      } catch {
        setSavedPlans([]);
      }
    } else {
      try {
        const local = JSON.parse(localStorage.getItem('wg_farmer_local_plans') || '[]');
        setSavedPlans(Array.isArray(local) ? local : []);
      } catch {
        setSavedPlans([]);
      }
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadFarmPlans();
  }, [loadFarmPlans]);

  const handleSavePlan = async (e) => {
    e.preventDefault();
    if (!planForm.title.trim() || !planForm.planned_date) return;
    setSavingPlan(true);
    setPlanFeedback('');
    try {
      const description = `${planForm.crop}${planForm.notes ? ` — ${planForm.notes}` : ''}`;
      if (isAuthenticated) {
        await plansApi.create({
          title: planForm.title.trim(),
          category: 'Farming',
          description,
          location_name: planForm.location_name.trim() || activeLocation,
          planned_date: planForm.planned_date,
          start_time: planForm.start_time,
          end_time: planForm.end_time,
        });
        await loadFarmPlans();
        setPlanFeedback(t('farmer.planFormTitle') + ' ✓');
        pushToast?.({
          title: t('farmer.planFormTitle'),
          message: `${planForm.title} (${planForm.planned_date})`,
          severity: 'LOW',
        });
      } else {
        const item = {
          id: `local-${Date.now()}`,
          title: planForm.title.trim(),
          category: 'Farming',
          description,
          location_name: planForm.location_name.trim() || activeLocation,
          planned_date: planForm.planned_date,
          start_time: planForm.start_time,
          end_time: planForm.end_time,
          monitoring_status: 'Device-local draft',
        };
        const next = [item, ...savedPlans].slice(0, 12);
        localStorage.setItem('wg_farmer_local_plans', JSON.stringify(next));
        setSavedPlans(next);
        setPlanFeedback('Saved on this device. Sign in to enable automated cloud monitoring.');
      }
      setPlanForm((prev) => ({ ...prev, notes: '' }));
    } catch (err) {
      setPlanFeedback(err?.response?.data?.detail || 'Could not save farm activity plan.');
    } finally {
      setSavingPlan(false);
    }
  };

  const handleDeletePlan = async (id) => {
    if (String(id).startsWith('local-')) {
      const next = savedPlans.filter((p) => p.id !== id);
      localStorage.setItem('wg_farmer_local_plans', JSON.stringify(next));
      setSavedPlans(next);
      return;
    }
    await plansApi.remove(id);
    await loadFarmPlans();
  };

  // Heat Conditions Analysis
  const heatInfo = useMemo(() => {
    const temp = cur?.temperature_c;
    const feels = cur?.feels_like_c;
    const rh = cur?.humidity;
    const maxToday = today?.temp_max_c;
    const peakHour = hourly
      .slice(0, 24)
      .reduce((best, h) => (!best || (h.temperature_c ?? -99) > (best.temperature_c ?? -99) ? h : best), null);
    const heatIndex = computeSteadmanHeatIndexC(temp, rh);
    const effectiveMax = Math.max(Number(temp ?? 0), Number(maxToday ?? 0));

    let tier = 'normal';
    if (effectiveMax >= 41) tier = 'severe';
    else if (effectiveMax >= 36 || (heatIndex !== null && heatIndex >= 38)) tier = 'caution';

    return { temp, feels, rh, maxToday, peakHour, heatIndex, tier };
  }, [cur, today, hourly]);

  // Smart Irrigation Form & Calculation
  const [irrForm, setIrrForm] = useState({
    crop: 'Paddy / Rice',
    soilType: 'Loam',
    stage: 'Vegetative',
    method: 'Drip',
  });

  const irrigationResult = useMemo(() => {
    const soilM3 = typeof cur?.soil_moisture_m3_m3 === 'number' ? cur.soil_moisture_m3_m3 : null;
    const next24hRainMm = hourly
      .slice(0, 24)
      .reduce((sum, h) => sum + Number(h.precipitation_mm || 0), 0);
    const next48hRainMm = daily
      .slice(0, 2)
      .reduce((sum, d) => sum + Number(d.precipitation_sum_mm || 0), 0);
    const maxRainProb = Math.max(
      Number(cur?.rain_probability || 0),
      ...daily.slice(0, 2).map((d) => Number(d.rain_probability_max || 0))
    );
    const wind = Number(cur?.wind_speed_kmh || 0);
    const temp = Number(cur?.temperature_c ?? 28);
    const rh = Number(cur?.humidity ?? 55);

    let decision = 'irrigate';
    if (next24hRainMm >= 8 || maxRainProb >= 70) {
      decision = 'skip_rain';
    } else if (soilM3 !== null && soilM3 >= 0.34) {
      decision = 'hold_moist';
    } else if (next24hRainMm >= 2.5 || maxRainProb >= 45) {
      decision = 'light_delay';
    }

    const baseIntervalDays =
      irrForm.soilType === 'Sandy' ? 2 : irrForm.soilType === 'Clay' ? 4 : 3;
    const adjustedDays =
      temp >= 36 ? Math.max(1, baseIntervalDays - 1) : rh >= 75 ? baseIntervalDays + 1 : baseIntervalDays;

    const methodWindow =
      irrForm.method === 'Sprinkler' && wind >= 18
        ? '05:15–07:15 AM (avoid windy afternoon drift)'
        : '05:30–08:30 AM or after 05:30 PM (low evaporation)';

    return {
      soilM3,
      soilPct: soilM3 !== null ? Math.round(soilM3 * 100) : null,
      next24hRainMm: Number(next24hRainMm.toFixed(1)),
      next48hRainMm: Number(next48hRainMm.toFixed(1)),
      maxRainProb,
      wind,
      temp,
      rh,
      decision,
      adjustedDays,
      methodWindow,
    };
  }, [cur, hourly, daily, irrForm]);

  const farmVoiceSummary = cur
    ? `${t('farmer.title')}. ${cur.location_name}: ${cur.temperature_c}°C (${cur.condition_text}). ${t('farmer.rainChance')} ${cur.rain_probability ?? 0}%. ${t('farmer.windSpeed')} ${cur.wind_speed_kmh ?? 0} km/h. ${t('farmer.humidity')} ${cur.humidity ?? '--'}%.`
    : t('common.loading');

  return (
    <div className="max-w-5xl mx-auto space-y-5" dir={dir}>
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EAF2ED] border border-[#DCE7E0] text-[#238B62] text-xs font-extrabold tracking-wide uppercase">
            <Sprout className="w-3.5 h-3.5" />
            {t('farmer.badge')}
          </span>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#193D31] dark:text-white mt-1.5">
            {t('farmer.title')} — <span className="text-[#238B62]">{cur?.location_name || activeLocation}</span>
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ReadAloudButton id="farmer-guide-summary" text={farmVoiceSummary} speechHook={speechHook} />
          <LocalLanguageSelector />
        </div>
      </div>

      {/* Aligned Current Conditions Card */}
      <div className="wg-card rounded-3xl p-5 sm:p-6 bg-white dark:bg-[#132622] border border-[#DCE7E0] space-y-5">
        {cur ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
            {/* Primary Aligned Temperature + Condition */}
            <div className="lg:col-span-5 flex items-center gap-4 border-b lg:border-b-0 lg:border-e border-[#DCE7E0] pb-4 lg:pb-0 lg:pe-5">
              <div className="p-3.5 rounded-2xl bg-[#DCEFFA] shrink-0">
                <WeatherIcon code={cur.weather_code} isDay={cur.is_day} className="w-12 h-12" />
              </div>
              <div className="min-w-0 space-y-1">
                <div className="flex items-baseline gap-1.5 ltr-keep">
                  <span className="font-display text-4xl sm:text-5xl font-black text-[#193D31] dark:text-white leading-none tabular-nums">
                    {cur.temperature_c ?? '--'}
                  </span>
                  <span className="text-xl font-extrabold text-[#238B62]">°C</span>
                </div>
                <p className="text-sm font-bold text-[#193D31] dark:text-slate-100 truncate">
                  {cur.condition_text}
                </p>
                <p className="text-xs text-[#64766C] dark:text-slate-400">
                  {t('farmer.feelsLike')}:{' '}
                  <span className="font-bold text-[#193D31] dark:text-white ltr-keep">
                    {cur.feels_like_c ?? '--'}°C
                  </span>
                </p>
              </div>
            </div>

            {/* Uniform 4-Metric Grid */}
            <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                {
                  icon: CloudRain,
                  color: 'text-[#3799D0]',
                  label: t('farmer.rainChance'),
                  value: `${cur.rain_probability ?? 0}%`,
                },
                {
                  icon: Wind,
                  color: 'text-[#238B62]',
                  label: t('farmer.windSpeed'),
                  value: `${cur.wind_speed_kmh ?? '--'} km/h`,
                },
                {
                  icon: Droplets,
                  color: 'text-[#3799D0]',
                  label: t('farmer.humidity'),
                  value: `${cur.humidity ?? '--'}%`,
                },
                {
                  icon: Sprout,
                  color: 'text-[#238B62]',
                  label: t('farmer.soilMoisture'),
                  value:
                    typeof cur.soil_moisture_m3_m3 === 'number'
                      ? `${cur.soil_moisture_m3_m3.toFixed(2)} m³/m³`
                      : t('common.unavailable'),
                },
              ].map((m) => {
                const Icon = m.icon;
                return (
                  <div
                    key={m.label}
                    className="rounded-2xl bg-[#F2F6F3] dark:bg-slate-900 border border-[#DCE7E0] dark:border-slate-700 p-3 flex flex-col justify-between min-h-[82px]"
                  >
                    <p className="text-[11px] font-bold text-[#64766C] dark:text-slate-400 flex items-center gap-1.5">
                      <Icon className={`w-3.5 h-3.5 shrink-0 ${m.color}`} />
                      <span className="truncate">{m.label}</span>
                    </p>
                    <p className="text-sm sm:text-base font-extrabold text-[#193D31] dark:text-white mt-2 ltr-keep tabular-nums">
                      {m.value}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <p className="text-sm text-[#64766C]">{t('common.loading')}</p>
        )}

        {/* Action Tab Navigation */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-2 border-t border-[#DCE7E0]">
          {[
            ['plan', t('farmer.planFarmWork'), CalendarPlus],
            ['rain', t('farmer.checkRainfall'), CloudRain],
            ['heat', t('farmer.checkHeat'), Thermometer],
            ['irrigation', t('farmer.planIrrigation'), Droplets],
          ].map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTool(id)}
              className={`px-3.5 py-3 rounded-2xl border font-bold text-xs flex items-center justify-center gap-2 min-h-[48px] transition-colors ${
                activeTool === id
                  ? 'bg-[#238B62] text-white border-[#238B62] shadow-sm'
                  : 'bg-[#F2F6F3] hover:bg-[#EAF2ED] text-[#193D31] border-[#DCE7E0]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => navigate('/alerts')}
            className="px-3.5 py-3 rounded-2xl border font-bold text-xs flex items-center justify-center gap-2 min-h-[48px] bg-[#FEF4E0] hover:bg-[#F3B44A]/30 border-[#F3B44A]/60 text-[#7A4A06]"
          >
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span className="truncate">{t('farmer.viewAlerts')}</span>
          </button>
        </div>
      </div>

      {/* PANEL 1: Functional Farm Work Planner Form */}
      {activeTool === 'plan' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleSavePlan} className="lg:col-span-7 wg-card rounded-3xl p-5 sm:p-6 space-y-4">
            <h3 className="font-display text-lg font-extrabold text-[#193D31] dark:text-white flex items-center gap-2">
              <CalendarPlus className="w-5 h-5 text-[#238B62]" />
              {t('farmer.planFormTitle')}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <label className="block text-xs font-bold text-[#64766C] mb-1">Activity Title</label>
                <input
                  type="text"
                  required
                  value={planForm.title}
                  onChange={(e) => setPlanForm({ ...planForm, title: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F2F6F3] border border-[#DCE7E0] text-[#193D31]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#64766C] mb-1">Crop / Field</label>
                <select
                  value={planForm.crop}
                  onChange={(e) => setPlanForm({ ...planForm, crop: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F2F6F3] border border-[#DCE7E0] text-[#193D31]"
                >
                  {CROP_OPTIONS.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#64766C] mb-1">Location</label>
                <input
                  type="text"
                  required
                  value={planForm.location_name}
                  onChange={(e) => setPlanForm({ ...planForm, location_name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F2F6F3] border border-[#DCE7E0] text-[#193D31]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#64766C] mb-1">Date</label>
                <input
                  type="date"
                  required
                  value={planForm.planned_date}
                  onChange={(e) => setPlanForm({ ...planForm, planned_date: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F2F6F3] border border-[#DCE7E0] text-[#193D31] ltr-keep"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#64766C] mb-1">Start Time</label>
                <input
                  type="time"
                  value={planForm.start_time}
                  onChange={(e) => setPlanForm({ ...planForm, start_time: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F2F6F3] border border-[#DCE7E0] text-[#193D31] ltr-keep"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#64766C] mb-1">End Time</label>
                <input
                  type="time"
                  value={planForm.end_time}
                  onChange={(e) => setPlanForm({ ...planForm, end_time: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F2F6F3] border border-[#DCE7E0] text-[#193D31] ltr-keep"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#64766C] mb-1">Field Notes</label>
              <input
                type="text"
                value={planForm.notes}
                onChange={(e) => setPlanForm({ ...planForm, notes: e.target.value })}
                placeholder="Sprayer mix, fertilizer, harvest crew..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F2F6F3] border border-[#DCE7E0] text-sm text-[#193D31]"
              />
            </div>

            {planFeedback && (
              <p className="text-xs font-semibold px-3 py-2 rounded-xl bg-[#EAF2ED] border border-[#DCE7E0] text-[#193D31]">
                {planFeedback}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={savingPlan}
                className="px-5 py-2.5 rounded-xl bg-[#238B62] hover:bg-[#193D31] text-white font-bold text-sm inline-flex items-center gap-2 disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                {savingPlan ? t('common.loading') : t('farmer.submitPlan')}
              </button>
              <button
                type="button"
                onClick={() => navigate('/calendar')}
                className="px-4 py-2.5 rounded-xl bg-[#EAF2ED] hover:bg-[#DCE7E0] text-[#193D31] font-bold text-xs"
              >
                {t('nav.calendar')}
              </button>
            </div>
          </form>

          <div className="lg:col-span-5 wg-card rounded-3xl p-5 sm:p-6 space-y-3">
            <h4 className="font-display text-base font-extrabold text-[#193D31] dark:text-white">
              Saved Farming Schedule ({savedPlans.length})
            </h4>
            {savedPlans.length === 0 ? (
              <p className="text-xs text-[#64766C]">
                No farming activities scheduled yet. Submit the form to monitor field weather automatically.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-[340px] overflow-y-auto">
                {savedPlans.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-2xl bg-[#F2F6F3] border border-[#DCE7E0] p-3 flex items-start justify-between gap-2 text-xs"
                  >
                    <div className="space-y-0.5">
                      <p className="font-extrabold text-[#193D31]">{p.title}</p>
                      <p className="text-[#64766C]">
                        {p.location_name} • <span className="ltr-keep">{p.planned_date} ({p.start_time}–{p.end_time})</span>
                      </p>
                      {p.description && <p className="text-[#64766C]">{p.description}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeletePlan(p.id)}
                      className="p-1.5 rounded-lg text-[#64766C] hover:text-[#E76F51]"
                      aria-label="Delete farm plan"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* PANEL 2: Hourly & Daily Rainfall Forecast Table */}
      {activeTool === 'rain' && (
        <div className="wg-card rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-extrabold text-[#193D31] dark:text-white flex items-center gap-2">
                <CloudRain className="w-5 h-5 text-[#3799D0]" />
                {t('farmer.rainfallTableTitle')}
              </h3>
              <p className="text-xs text-[#64766C]">
                {cur?.location_name || activeLocation} • Open-Meteo Telemetry
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setRainTab('hourly')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border ${
                  rainTab === 'hourly' ? 'bg-[#238B62] text-white border-[#238B62]' : 'bg-[#F2F6F3] text-[#193D31] border-[#DCE7E0]'
                }`}
              >
                {t('farmer.hourlyTab')}
              </button>
              <button
                type="button"
                onClick={() => setRainTab('daily')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border ${
                  rainTab === 'daily' ? 'bg-[#238B62] text-white border-[#238B62]' : 'bg-[#F2F6F3] text-[#193D31] border-[#DCE7E0]'
                }`}
              >
                {t('farmer.dailyTab')}
              </button>
              <button
                type="button"
                onClick={() => loadWeatherData({ location: activeLocation })}
                disabled={loadingWeather}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#DCEFFA] text-[#193D31] text-xs font-bold"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingWeather ? 'animate-spin' : ''}`} />
                {t('common.refresh')}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            {rainTab === 'hourly' ? (
              hourly.length > 0 ? (
                <table className="w-full text-start border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-[#DCE7E0] text-[#64766C] text-xs">
                      <th className="py-2.5 px-3 text-start">Time</th>
                      <th className="py-2.5 px-3 text-start">Condition</th>
                      <th className="py-2.5 px-3 text-start">Rain (mm)</th>
                      <th className="py-2.5 px-3 text-start">{t('farmer.rainChance')}</th>
                      <th className="py-2.5 px-3 text-start">Field Spray / Work Advisory</th>
                    </tr>
                  </thead>
                  <tbody>
                    {hourly.slice(0, 16).map((h) => {
                      const rainMm = Number(h.precipitation_mm || 0);
                      const prob = Number(h.rain_probability || 0);
                      const heavy = rainMm >= 2 || prob >= 65;
                      return (
                        <tr key={h.time} className="border-b border-[#DCE7E0]/60 text-[#193D31]">
                          <td className="py-2.5 px-3 font-bold ltr-keep">
                            {new Date(h.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </td>
                          <td className="py-2.5 px-3">{h.condition_text}</td>
                          <td className="py-2.5 px-3 font-extrabold text-[#3799D0] ltr-keep">{rainMm.toFixed(1)} mm</td>
                          <td className="py-2.5 px-3 font-bold ltr-keep">{prob}%</td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                heavy ? 'bg-[#FEEAE5] text-[#9F2E1A]' : 'bg-[#EAF2ED] text-[#238B62]'
                              }`}
                            >
                              {heavy ? 'Delay spraying (wash-off risk)' : 'Dry / Low rain impact'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : (
                <p className="text-sm text-[#64766C] py-4">{t('common.unavailable')}</p>
              )
            ) : daily.length > 0 ? (
              <table className="w-full text-start border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-[#DCE7E0] text-[#64766C] text-xs">
                    <th className="py-2.5 px-3 text-start">Date</th>
                    <th className="py-2.5 px-3 text-start">Condition</th>
                    <th className="py-2.5 px-3 text-start">Total Rain (mm)</th>
                    <th className="py-2.5 px-3 text-start">{t('farmer.rainChance')}</th>
                    <th className="py-2.5 px-3 text-start">Advisory</th>
                  </tr>
                </thead>
                <tbody>
                  {daily.map((d) => {
                    const rainMm = Number(d.precipitation_sum_mm || 0);
                    const prob = Number(d.rain_probability_max || 0);
                    const heavy = rainMm >= 10 || prob >= 65;
                    return (
                      <tr key={d.date} className="border-b border-[#DCE7E0]/60 text-[#193D31]">
                        <td className="py-2.5 px-3 font-bold ltr-keep">{d.date}</td>
                        <td className="py-2.5 px-3">{d.condition_text}</td>
                        <td className="py-2.5 px-3 font-extrabold text-[#3799D0] ltr-keep">{rainMm.toFixed(1)} mm</td>
                        <td className="py-2.5 px-3 font-bold ltr-keep">{prob}%</td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                              heavy ? 'bg-[#FEF4E0] text-[#7A4A06]' : 'bg-[#EAF2ED] text-[#238B62]'
                            }`}
                          >
                            {heavy ? 'Significant rain — pause irrigation & spraying' : 'Favorable field window'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <p className="text-sm text-[#64766C] py-4">{t('common.unavailable')}</p>
            )}
          </div>
        </div>
      )}

      {/* PANEL 3: Check Heat Conditions & Safety */}
      {activeTool === 'heat' && (
        <div className="wg-card rounded-3xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display text-lg font-extrabold text-[#193D31] dark:text-white flex items-center gap-2">
              <Flame className="w-5 h-5 text-[#F3B44A]" />
              {t('farmer.heatTitle')}
            </h3>
            <span
              className={`px-3.5 py-1 rounded-full text-xs font-extrabold border ${
                heatInfo.tier === 'severe'
                  ? 'bg-[#FEEAE5] text-[#9F2E1A] border-[#E76F51]/40'
                  : heatInfo.tier === 'caution'
                  ? 'bg-[#FEF4E0] text-[#7A4A06] border-[#F3B44A]/50'
                  : 'bg-[#EAF2ED] text-[#238B62] border-[#DCE7E0]'
              }`}
            >
              {heatInfo.tier === 'severe'
                ? 'Severe Heat Caution'
                : heatInfo.tier === 'caution'
                ? 'Warm Afternoon Caution'
                : 'Normal / Manageable Thermal Range'}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-2xl bg-[#F2F6F3] border border-[#DCE7E0] p-3.5">
              <p className="text-xs text-[#64766C] font-semibold">Current / Max Today</p>
              <p className="font-display text-xl font-black text-[#193D31] mt-1 ltr-keep">
                {heatInfo.temp ?? '--'}°C / {heatInfo.maxToday ?? '--'}°C
              </p>
            </div>
            <div className="rounded-2xl bg-[#F2F6F3] border border-[#DCE7E0] p-3.5">
              <p className="text-xs text-[#64766C] font-semibold">{t('farmer.feelsLike')}</p>
              <p className="font-display text-xl font-black text-[#193D31] mt-1 ltr-keep">
                {heatInfo.feels ?? '--'}°C
              </p>
            </div>
            <div className="rounded-2xl bg-[#F2F6F3] border border-[#DCE7E0] p-3.5">
              <p className="text-xs text-[#64766C] font-semibold">Heat Index (Steadman)</p>
              <p className="font-display text-xl font-black text-[#193D31] mt-1 ltr-keep">
                {heatInfo.heatIndex !== null ? `${heatInfo.heatIndex}°C` : t('common.unavailable')}
              </p>
              {heatInfo.heatIndex === null && (
                <p className="text-[10px] text-[#64766C] mt-0.5">Formula applies only at ≥27°C &amp; ≥40% RH</p>
              )}
            </div>
            <div className="rounded-2xl bg-[#F2F6F3] border border-[#DCE7E0] p-3.5">
              <p className="text-xs text-[#64766C] font-semibold">Peak Expected Time</p>
              <p className="font-display text-base font-extrabold text-[#193D31] mt-1 ltr-keep">
                {heatInfo.peakHour
                  ? `${new Date(heatInfo.peakHour.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} (${heatInfo.peakHour.temperature_c}°C)`
                  : t('common.unavailable')}
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#EAF2ED] border border-[#DCE7E0] p-4 space-y-1.5 text-xs sm:text-sm text-[#193D31]">
            <p className="font-extrabold">Field Worker &amp; Livestock Heat Precautions:</p>
            <p>• Schedule physically demanding transplanting, weeding, or spraying between 05:30–10:30 AM.</p>
            <p>• Provide shaded water troughs for livestock and 15-minute hydration breaks during peak midday sun.</p>
            <p>• Sunny weather alone is not classified as a heatwave unless temperatures and heat stress exceed thresholds.</p>
          </div>
        </div>
      )}

      {/* PANEL 4: Functional Smart Irrigation Planner */}
      {activeTool === 'irrigation' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 wg-card rounded-3xl p-5 sm:p-6 space-y-4">
            <h3 className="font-display text-lg font-extrabold text-[#193D31] dark:text-white flex items-center gap-2">
              <Droplets className="w-5 h-5 text-[#3799D0]" />
              {t('farmer.irrigationTitle')}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <label className="block text-xs font-bold text-[#64766C] mb-1">Crop</label>
                <select
                  value={irrForm.crop}
                  onChange={(e) => setIrrForm({ ...irrForm, crop: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F2F6F3] border border-[#DCE7E0] text-[#193D31]"
                >
                  {CROP_OPTIONS.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#64766C] mb-1">Soil Type</label>
                <select
                  value={irrForm.soilType}
                  onChange={(e) => setIrrForm({ ...irrForm, soilType: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F2F6F3] border border-[#DCE7E0] text-[#193D31]"
                >
                  {SOIL_OPTIONS.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#64766C] mb-1">Growth Stage</label>
                <select
                  value={irrForm.stage}
                  onChange={(e) => setIrrForm({ ...irrForm, stage: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F2F6F3] border border-[#DCE7E0] text-[#193D31]"
                >
                  {STAGE_OPTIONS.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#64766C] mb-1">Irrigation Method</label>
                <select
                  value={irrForm.method}
                  onChange={(e) => setIrrForm({ ...irrForm, method: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F2F6F3] border border-[#DCE7E0] text-[#193D31]"
                >
                  {METHOD_OPTIONS.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5 pt-2 text-xs">
              <div className="rounded-xl bg-[#F2F6F3] border border-[#DCE7E0] p-3">
                <p className="text-[#64766C] font-semibold">Soil Moisture</p>
                <p className="font-extrabold text-[#193D31] mt-0.5 ltr-keep">
                  {irrigationResult.soilM3 !== null
                    ? `${irrigationResult.soilM3.toFixed(2)} m³/m³ (${irrigationResult.soilPct}%)`
                    : t('common.unavailable')}
                </p>
              </div>
              <div className="rounded-xl bg-[#F2F6F3] border border-[#DCE7E0] p-3">
                <p className="text-[#64766C] font-semibold">Next 24h Rain</p>
                <p className="font-extrabold text-[#3799D0] mt-0.5 ltr-keep">
                  {irrigationResult.next24hRainMm} mm ({irrigationResult.maxRainProb}%)
                </p>
              </div>
              <div className="rounded-xl bg-[#F2F6F3] border border-[#DCE7E0] p-3">
                <p className="text-[#64766C] font-semibold">Temp / RH</p>
                <p className="font-extrabold text-[#193D31] mt-0.5 ltr-keep">
                  {irrigationResult.temp}°C / {irrigationResult.rh}%
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 wg-card rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-display text-base font-extrabold text-[#193D31] dark:text-white">
                Recommended Irrigation Guidance
              </h4>
              <span
                className={`px-3 py-1 rounded-full text-xs font-extrabold ${
                  irrigationResult.decision === 'skip_rain' || irrigationResult.decision === 'hold_moist'
                    ? 'bg-[#DCEFFA] text-[#193D31]'
                    : irrigationResult.decision === 'light_delay'
                    ? 'bg-[#FEF4E0] text-[#7A4A06]'
                    : 'bg-[#EAF2ED] text-[#238B62]'
                }`}
              >
                {irrigationResult.decision === 'skip_rain'
                  ? 'Delay — Rain Expected'
                  : irrigationResult.decision === 'hold_moist'
                  ? 'Hold — Soil Already Moist'
                  : irrigationResult.decision === 'light_delay'
                  ? 'Light / Delay 12h'
                  : 'Irrigate Recommended'}
              </span>
            </div>

            <div className="space-y-2 text-xs sm:text-sm text-[#193D31]">
              <p>
                <strong>Recommended Window:</strong>{' '}
                <span className="text-[#238B62] font-bold">{irrigationResult.methodWindow}</span>
              </p>
              <p>
                <strong>Suggested Cycle ({irrForm.soilType} / {irrForm.stage}):</strong>{' '}
                Every <span className="ltr-keep font-bold">{irrigationResult.adjustedDays} day(s)</span> adjusted for{' '}
                <span className="ltr-keep">{irrigationResult.next48hRainMm} mm</span> 48-hour forecast rainfall.
              </p>
              <p>
                <strong>Method Adjustment ({irrForm.method}):</strong>{' '}
                {irrForm.method === 'Drip'
                  ? 'Run targeted root-zone drip pulse; lower evaporative loss in warm weather.'
                  : irrForm.method === 'Sprinkler'
                  ? `Current wind is ${irrigationResult.wind} km/h — sprinkle only below 18 km/h for even coverage.`
                  : 'Ensure field bund drainage channels are clear if forecast rain exceeds 10 mm.'}
              </p>
            </div>

            <div className="rounded-2xl bg-[#F2F6F3] border border-[#DCE7E0] p-3.5 text-[11px] text-[#64766C] space-y-1">
              <p className="font-bold text-[#193D31]">Data Sources &amp; Assumptions:</p>
              <p>• Forecast rainfall, temperature, wind, and top-layer soil moisture (`0–7 cm`) come from live Open-Meteo telemetry for {cur?.location_name || activeLocation}.</p>
              {irrigationResult.soilM3 === null && (
                <p>• Live volumetric soil moisture telemetry is currently unavailable for this coordinate; recommendation relies on Open-Meteo precipitation, temperature, humidity, soil drainage ({irrForm.soilType}), and crop stage ({irrForm.stage}).</p>
              )}
            </div>
          </div>
        </div>
      )}

      {alerts.length > 0 && (
        <div className="wg-card rounded-3xl p-4 bg-[#FEF4E0] border-[#F3B44A]/50 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm font-bold text-[#7A4A06]">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <span>{alerts[0].title}</span>
          </div>
          <button
            type="button"
            onClick={() => navigate('/alerts')}
            className="px-3.5 py-1.5 rounded-xl bg-white border border-[#F3B44A] text-xs font-extrabold text-[#7A4A06]"
          >
            {t('farmer.viewAlerts')}
          </button>
        </div>
      )}
    </div>
  );
}
