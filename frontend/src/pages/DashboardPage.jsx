import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bot,
  Calendar,
  Car,
  ChevronRight,
  CloudRain,
  HelpCircle,
  Mic,
  RefreshCw,
  ShieldCheck,
  Tractor,
  Volume2,
} from 'lucide-react';
import { useWeather } from '../context/WeatherContext';
import { useSpeech } from '../hooks/useSpeech';
import { WeatherScene3D } from '../components/WeatherScene3D';
import { WeatherIcon } from '../components/WeatherIcon';
import { CityIdentityHero } from '../components/CityIdentityHero';
import { LocalLanguageSelector } from '../components/LocalLanguageSelector';
import { getGreeting, getSimpleWeatherPhrase } from '../theme/tokens';

export function DashboardPage() {
  const navigate = useNavigate();
  const {
    activeLocation,
    activeEnvironment,
    language,
    experienceMode,
    setExperienceMode,
    weatherBundle,
    riskAnalysis,
    alerts,
    loadingWeather,
    weatherError,
    loadWeatherData,
    replayOnboarding,
  } = useWeather();

  const { isListening, speechRecognitionSupported, speechSynthesisSupported, startListening, speak } =
    useSpeech(language);

  const [helpOpen, setHelpOpen] = useState(false);

  const current = weatherBundle?.current;
  const greeting = getGreeting(language);
  const simpleAdvice = getSimpleWeatherPhrase(current, language);

  const spokenSummary = current
    ? `${greeting} Today's weather in ${current.location_name} is ${current.condition_text}. Temperature is ${current.temperature_c} degrees Celsius. ${simpleAdvice}`
    : '';

  const activityButtons = [
    {
      title: 'Will It Rain?',
      sub: 'Check rain & umbrella advice',
      icon: CloudRain,
      bg: 'bg-[#EAF5FC]',
      action: () => navigate(`/assistant?q=${encodeURIComponent('Will it rain today or tomorrow?')}&auto=1`),
    },
    {
      title: 'Help Me Farm',
      sub: 'Rain, heat, wind & irrigation guide',
      icon: Tractor,
      bg: 'bg-[#E9F7EF]',
      action: () => navigate('/farmer'),
    },
    {
      title: 'Plan My Travel',
      sub: 'Check road & rain safety',
      icon: Car,
      bg: 'bg-[#EAF5FC]',
      action: () => navigate(`/assistant?q=${encodeURIComponent('Is it safe to travel today and tomorrow?')}&auto=1`),
    },
    {
      title: 'Check My Event',
      sub: 'View Smart Weather Calendar',
      icon: Calendar,
      bg: 'bg-[#E9F7EF]',
      action: () => navigate('/calendar'),
    },
    {
      title: 'Ask WeatherGPT',
      sub: 'Speak or type any question',
      icon: Bot,
      bg: 'bg-[#E9F7EF]',
      action: () => navigate('/assistant'),
    },
  ];

  const handleVoiceTap = () => {
    if (!speechRecognitionSupported) {
      navigate('/assistant');
      return;
    }
    startListening((transcript) => {
      navigate(`/assistant?q=${encodeURIComponent(transcript)}&auto=1`);
    });
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Top Personalization & Language Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 bg-white dark:bg-[#132622] p-1 rounded-2xl border border-[#DCE9DF] dark:border-slate-700">
          {[
            ['general', 'City Weather', '/dashboard'],
            ['farmer', 'Farmer Mode', '/farmer'],
            ['customer', 'Simple View', '/customer'],
          ].map(([id, label, path]) => (
            <button
              key={id}
              onClick={() => {
                setExperienceMode(id);
                if (path !== '/dashboard') navigate(path);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold min-h-[40px] transition-colors ${
                experienceMode === id
                  ? 'bg-[#21865B] text-white'
                  : 'text-[#30483C] dark:text-slate-200 hover:bg-[#F5FAF6]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <LocalLanguageSelector />
          <button
            onClick={() => setHelpOpen((h) => !h)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-[#132622] border border-[#DCE9DF] dark:border-slate-700 text-xs font-bold text-[#183A30] dark:text-white min-h-[44px]"
          >
            <HelpCircle className="w-4 h-4 text-[#21865B]" />
            Help
          </button>
        </div>
      </div>

      {helpOpen && (
        <div className="wg-card rounded-3xl p-5 bg-[#E9F7EF] border-[#40A875] flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-[#183A30] space-y-1">
            <p className="font-bold">How to use WeatherGPT:</p>
            <p>
              Tap the green <strong>Speak to WeatherGPT</strong> button to ask by voice, or tap any large card below like <strong>Will It Rain?</strong> or <strong>Help Me Farm</strong>.
            </p>
          </div>
          <button
            onClick={replayOnboarding}
            className="px-4 py-2.5 rounded-xl bg-[#21865B] text-white text-xs font-bold min-h-[44px]"
          >
            Start 5-Step 3D Guide
          </button>
        </div>
      )}

      {weatherError && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-800 font-medium">
          {weatherError}
        </div>
      )}

      {/* City Identity Landmark Photograph + CPCB AQI + Floating Weather Hero */}
      <CityIdentityHero />

      {/* Voice Assistant Advice & Quick Speech Summary Bar */}
      {current && (
        <div className="wg-card rounded-3xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="p-3 rounded-2xl bg-[#E9F7EF] text-[#21865B] shrink-0">
              <Volume2 className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-extrabold tracking-wide text-[#21865B] uppercase">
                {greeting} • {current.location_name}
              </p>
              <p className="text-base font-bold text-[#183A30] dark:text-white mt-0.5">
                {simpleAdvice}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {speechSynthesisSupported && (
              <button
                type="button"
                onClick={() => speak(spokenSummary, 'easy-home')}
                aria-label="Listen to today's weather summary"
                className="inline-flex items-center gap-1.5 px-4 py-3 rounded-2xl bg-[#EAF5FC] text-[#183A30] font-bold text-xs border border-[#75C8EA]/50 min-h-[48px]"
              >
                <Volume2 className="w-4 h-4 text-[#21865B]" />
                Listen
              </button>
            )}
            <button
              type="button"
              onClick={handleVoiceTap}
              className={`inline-flex items-center gap-2 px-5 py-3 rounded-2xl font-display font-extrabold text-sm transition-colors min-h-[48px] ${
                isListening
                  ? 'bg-rose-600 text-white'
                  : 'bg-[#21865B] hover:bg-[#176645] text-white shadow-sm'
              }`}
            >
              <Mic className="w-5 h-5" />
              {isListening ? 'Listening... Speak Now' : 'Speak to WeatherGPT'}
            </button>
          </div>
        </div>
      )}

      {/* Clear Weather Alert Indicator (Never Color-Only) */}
      <button
        type="button"
        onClick={() => navigate('/alerts')}
        className={`w-full text-left wg-card rounded-3xl p-5 flex items-center justify-between gap-4 min-h-[64px] ${
          alerts.length > 0 || riskAnalysis?.overall_level === 'HIGH' || riskAnalysis?.overall_level === 'SEVERE'
            ? 'border-amber-400 bg-amber-50/70 dark:bg-amber-950/20'
            : 'border-[#DCE9DF]'
        }`}
      >
        <div className="flex items-center gap-4">
          <div className={`p-3 rounded-2xl ${alerts.length > 0 ? 'bg-amber-100 text-amber-800' : 'bg-[#E9F7EF] text-[#21865B]'}`}>
            {alerts.length > 0 ? <AlertTriangle className="w-6 h-6" /> : <ShieldCheck className="w-6 h-6" />}
          </div>
          <div>
            <p className="text-base font-bold text-[#183A30] dark:text-white">
              {alerts.length > 0
                ? `${alerts.length} Weather Alert(s) Active for ${activeLocation}`
                : `No Severe Warnings Active in ${activeLocation}`}
            </p>
            <p className="text-sm text-[#53675D] dark:text-slate-300">
              {alerts.length > 0
                ? alerts[0].title
                : `Current Advisory Level: ${riskAnalysis?.overall_level || 'LOW'} — Tap to view alerts`}
            </p>
          </div>
        </div>
        <ChevronRight className="w-5 h-5 text-[#53675D] shrink-0" />
      </button>

      {/* 5 Large Illustrated Activity Cards */}
      <div className="space-y-3">
        <h2 className="font-display text-lg font-extrabold text-[#183A30] dark:text-white">
          What would you like to check?
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          {activityButtons.map((btn) => {
            const Icon = btn.icon;
            return (
              <button
                key={btn.title}
                type="button"
                onClick={btn.action}
                className="wg-card wg-card-hover rounded-3xl p-5 text-left flex sm:flex-col items-center sm:items-start gap-4 sm:gap-3 min-h-[76px]"
              >
                <div className={`p-3.5 rounded-2xl ${btn.bg} text-[#21865B] shrink-0`}>
                  <Icon className="w-7 h-7" />
                </div>
                <div>
                  <p className="font-display text-base font-extrabold text-[#183A30] dark:text-white">
                    {btn.title}
                  </p>
                  <p className="text-xs text-[#53675D] dark:text-slate-400 mt-0.5">{btn.sub}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Quick Link to Detailed Forecast & Charts */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-sm">
        <button
          onClick={() => navigate('/forecast')}
          className="px-4 py-2.5 rounded-xl bg-white dark:bg-[#132622] border border-[#DCE9DF] dark:border-slate-700 font-bold text-[#183A30] dark:text-white min-h-[48px]"
        >
          View Hourly & 7-Day Forecast Charts →
        </button>
        <button
          onClick={() => navigate('/live')}
          className="px-4 py-2.5 rounded-xl bg-[#EAF5FC] dark:bg-[#152B38] border border-[#75C8EA]/40 font-bold text-[#183A30] dark:text-white min-h-[48px]"
        >
          View Detailed Live Weather & Map →
        </button>
      </div>
    </div>
  );
}
