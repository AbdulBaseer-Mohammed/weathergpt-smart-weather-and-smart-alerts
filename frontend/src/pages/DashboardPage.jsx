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
  Loader2,
  Mic,
  MicOff,
  Send,
  ShieldCheck,
  Tractor,
  Volume2,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useWeather } from '../context/WeatherContext';
import { useSpeech } from '../hooks/useSpeech';
import { CityIdentityHero } from '../components/CityIdentityHero';
import { LocalLanguageSelector } from '../components/LocalLanguageSelector';
import { ReadAloudButton } from '../components/ReadAloudButton';
import { getGreeting, getSimpleWeatherPhrase } from '../theme/tokens';

export function DashboardPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const {
    activeLocation,
    language,
    dir,
    speechPrefs,
    experienceMode,
    setExperienceMode,
    weatherBundle,
    riskAnalysis,
    alerts,
    weatherError,
    replayOnboarding,
    setFloatingAssistantOpen,
    assistantMessages,
    assistantLoading,
    assistantError,
    askWeatherGPT,
  } = useWeather();

  const speechHook = useSpeech(language, speechPrefs);
  const {
    isListening,
    speechRecognitionSupported,
    speechError,
    clearSpeechError,
    startListening,
    stopListening,
    speak,
    speechSynthesisSupported,
  } = speechHook;

  const [helpOpen, setHelpOpen] = useState(false);
  const [questionInput, setQuestionInput] = useState('');

  const current = weatherBundle?.current;
  const greeting = getGreeting(language);
  const simpleAdvice = getSimpleWeatherPhrase(current, language);

  const spokenSummary = current
    ? `${greeting} ${current.location_name}: ${current.condition_text}. ${t('live.temperature')}: ${current.temperature_c}°C. ${simpleAdvice}`
    : '';

  const latestAssistantMsg = [...assistantMessages].reverse().find((m) => m.role === 'assistant');

  const handleSubmitQuestion = async (e) => {
    e?.preventDefault?.();
    const q = questionInput.trim();
    if (!q || assistantLoading) return;
    setQuestionInput('');
    const aiMsg = await askWeatherGPT(q);
    if (aiMsg && speechPrefs.speechEnabled && speechSynthesisSupported) {
      speak(aiMsg.text, aiMsg.id, true);
    }
  };

  const handleVoiceInput = () => {
    if (!speechRecognitionSupported) {
      startListening(() => {});
      return;
    }
    if (isListening) {
      stopListening();
      return;
    }
    clearSpeechError?.();
    startListening({
      onInterim: (txt) => setQuestionInput(txt),
      onResult: async (transcript) => {
        setQuestionInput(transcript);
        const aiMsg = await askWeatherGPT(transcript);
        if (aiMsg && speechSynthesisSupported && speechPrefs.speechEnabled) {
          speak(aiMsg.text, aiMsg.id, true);
        }
        setQuestionInput('');
      },
    });
  };

  const activityButtons = [
    {
      title: t('dashboard.willItRain'),
      sub: t('dashboard.willItRainSub'),
      icon: CloudRain,
      bg: 'bg-[#DCEFFA]',
      action: () => navigate(`/assistant?q=${encodeURIComponent('Will it rain today or tomorrow?')}&auto=1`),
    },
    {
      title: t('dashboard.helpMeFarm'),
      sub: t('dashboard.helpMeFarmSub'),
      icon: Tractor,
      bg: 'bg-[#EAF2ED]',
      action: () => navigate('/farmer'),
    },
    {
      title: t('dashboard.planMyTravel'),
      sub: t('dashboard.planMyTravelSub'),
      icon: Car,
      bg: 'bg-[#DCEFFA]',
      action: () => navigate('/travel'),
    },
    {
      title: t('dashboard.checkMyEvent'),
      sub: t('dashboard.checkMyEventSub'),
      icon: Calendar,
      bg: 'bg-[#EAF2ED]',
      action: () => navigate('/calendar'),
    },
    {
      title: t('dashboard.askWeatherGPTCard'),
      sub: t('dashboard.askWeatherGPTSub'),
      icon: Bot,
      bg: 'bg-[#EAF2ED]',
      action: () => navigate('/assistant'),
    },
  ];

  return (
    <div className="max-w-5xl mx-auto space-y-6" dir={dir}>
      {/* Top Personalization & Language Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 bg-white dark:bg-[#132622] p-1 rounded-2xl border border-[#DCE7E0] dark:border-slate-700">
          {[
            ['general', t('dashboard.cityWeatherBtn'), '/dashboard'],
            ['travel', t('dashboard.travelModeBtn'), '/travel'],
            ['farmer', t('dashboard.farmerModeBtn'), '/farmer'],
            ['customer', t('dashboard.simpleViewBtn'), '/customer'],
          ].map(([id, label, path]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setExperienceMode(id);
                if (path !== '/dashboard') navigate(path);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold min-h-[40px] transition-colors ${
                experienceMode === id
                  ? 'bg-[#238B62] text-white'
                  : 'text-[#193D31] dark:text-slate-200 hover:bg-[#EAF2ED]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <LocalLanguageSelector />
          <button
            type="button"
            onClick={() => setHelpOpen((h) => !h)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-[#132622] border border-[#DCE7E0] dark:border-slate-700 text-xs font-bold text-[#193D31] dark:text-white min-h-[44px]"
          >
            <HelpCircle className="w-4 h-4 text-[#238B62]" />
            {t('dashboard.helpBtn')}
          </button>
        </div>
      </div>

      {helpOpen && (
        <div className="wg-card rounded-3xl p-5 bg-[#EAF2ED] border-[#238B62]/40 flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-[#193D31] space-y-1">
            <p className="font-bold">{t('common.speakToWeatherGPT')}</p>
            <p>{t('common.askPlaceholder')}</p>
          </div>
          <button
            type="button"
            onClick={replayOnboarding}
            className="px-4 py-2.5 rounded-xl bg-[#238B62] text-white text-xs font-bold min-h-[44px]"
          >
            {t('dashboard.helpBtn')} (3D Tour)
          </button>
        </div>
      )}

      {weatherError && (
        <div className="rounded-2xl bg-[#FEEAE5] border border-[#F6BFB1] p-4 text-sm text-[#9F2E1A] font-medium">
          {weatherError}
        </div>
      )}

      {/* City Identity Landmark Photograph + CPCB AQI + Floating Weather Hero */}
      <CityIdentityHero />

      {/* Speak OR Type to WeatherGPT Unified Panel */}
      <div className="wg-card rounded-3xl p-5 space-y-4">
        {current && (
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-[#DCE7E0]">
            <div className="flex items-center gap-3.5">
              <div className="p-3 rounded-2xl bg-[#EAF2ED] text-[#238B62] shrink-0">
                <Volume2 className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-extrabold tracking-wide text-[#238B62] uppercase">
                  {greeting} • {current.location_name}
                </p>
                <p className="text-base font-bold text-[#193D31] dark:text-white mt-0.5">
                  {simpleAdvice}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <ReadAloudButton id="easy-home-summary" text={spokenSummary} speechHook={speechHook} />
              <button
                type="button"
                onClick={() => setFloatingAssistantOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#DCEFFA] hover:bg-[#c5e4f8] text-[#193D31] border border-[#3799D0]/40 text-xs font-bold"
              >
                <Bot className="w-4 h-4 text-[#3799D0]" />
                {t('nav.assistant')}
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmitQuestion} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative flex-1">
            <input
              type="text"
              value={questionInput}
              onChange={(e) => setQuestionInput(e.target.value)}
              placeholder={t('common.askPlaceholder')}
              aria-label={t('common.askPlaceholder')}
              className="w-full ps-4 pe-10 py-3 rounded-2xl bg-[#F2F6F3] dark:bg-slate-900 border border-[#DCE7E0] dark:border-slate-700 text-sm text-[#193D31] dark:text-white placeholder-[#64766C] focus:border-[#238B62] focus:outline-none min-h-[48px]"
            />
            {questionInput && (
              <button
                type="button"
                onClick={() => setQuestionInput('')}
                aria-label={t('common.clear')}
                className="absolute end-3 top-1/2 -translate-y-1/2 p-1 rounded-lg text-[#64766C] hover:text-[#193D31]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleVoiceInput}
              className={`inline-flex items-center gap-2 px-4 py-3 rounded-2xl font-display font-bold text-xs sm:text-sm transition-colors min-h-[48px] ${
                isListening
                  ? 'bg-[#E76F51] text-white animate-pulse'
                  : speechRecognitionSupported
                  ? 'bg-[#EAF2ED] hover:bg-[#d7ebe0] text-[#193D31] border border-[#DCE7E0]'
                  : 'bg-[#F2F6F3] text-[#64766C] border border-[#DCE7E0]'
              }`}
            >
              {isListening || !speechRecognitionSupported ? (
                <MicOff className="w-4 h-4" />
              ) : (
                <Mic className="w-4 h-4 text-[#238B62]" />
              )}
              {isListening ? t('common.micListening') : t('common.speakToWeatherGPT')}
            </button>

            <button
              type="submit"
              disabled={assistantLoading || !questionInput.trim()}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#238B62] hover:bg-[#193D31] text-white font-display font-extrabold text-sm transition-colors disabled:opacity-50 min-h-[48px]"
            >
              {assistantLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              {t('common.send')}
            </button>
          </div>
        </form>

        {(speechError || assistantError) && (
          <p className="text-xs rounded-xl px-3.5 py-2 bg-[#FEEAE5] border border-[#F6BFB1] text-[#9F2E1A]">
            {speechError || assistantError}
          </p>
        )}

        {latestAssistantMsg && (
          <div className="rounded-2xl bg-[#F2F6F3] dark:bg-slate-900/75 border border-[#DCE7E0] dark:border-slate-700 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#238B62] flex items-center gap-1.5">
                <Bot className="w-4 h-4" />
                WeatherGPT • {latestAssistantMsg.location_context || latestAssistantMsg.location || activeLocation}
              </span>
              <ReadAloudButton
                id={`home-reply-${latestAssistantMsg.id}`}
                text={latestAssistantMsg.text || latestAssistantMsg.content}
                compact
                speechHook={speechHook}
              />
            </div>
            <p className="text-sm text-[#193D31] dark:text-slate-100 whitespace-pre-wrap leading-relaxed">
              {latestAssistantMsg.text || latestAssistantMsg.content}
            </p>
          </div>
        )}
      </div>

      {/* Clear Weather Alert Indicator */}
      <button
        type="button"
        onClick={() => navigate('/alerts')}
        className={`w-full text-start wg-card rounded-3xl p-5 flex items-center justify-between gap-4 min-h-[64px] ${
          alerts.length > 0 || riskAnalysis?.overall_level === 'HIGH' || riskAnalysis?.overall_level === 'SEVERE'
            ? 'border-[#F3B44A] bg-amber-50/70 dark:bg-amber-950/20'
            : 'border-[#DCE7E0]'
        }`}
      >
        <div className="flex items-center gap-4">
          <div className={`p-3 rounded-2xl ${alerts.length > 0 ? 'bg-amber-100 text-amber-800' : 'bg-[#EAF2ED] text-[#238B62]'}`}>
            {alerts.length > 0 ? <AlertTriangle className="w-6 h-6" /> : <ShieldCheck className="w-6 h-6" />}
          </div>
          <div>
            <p className="text-base font-bold text-[#193D31] dark:text-white">
              {alerts.length > 0
                ? `${alerts.length} ${t('nav.alerts')} • ${activeLocation}`
                : `${activeLocation} • ${riskAnalysis?.overall_level || 'LOW'}`}
            </p>
            <p className="text-sm text-[#64766C] dark:text-slate-300">
              {alerts.length > 0 ? alerts[0].title : t('nav.risk')}
            </p>
          </div>
        </div>
        <ChevronRight className="w-5 h-5 text-[#64766C] shrink-0 rtl-mirror" />
      </button>

      {/* 5 Large Activity Cards */}
      <div className="space-y-3">
        <h2 className="font-display text-lg font-extrabold text-[#193D31] dark:text-white">
          {t('dashboard.whatToCheck')}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          {activityButtons.map((btn) => {
            const Icon = btn.icon;
            return (
              <button
                key={btn.title}
                type="button"
                onClick={btn.action}
                className="wg-card wg-card-hover rounded-3xl p-5 text-start flex sm:flex-col items-center sm:items-start gap-4 sm:gap-3 min-h-[76px]"
              >
                <div className={`p-3.5 rounded-2xl ${btn.bg} text-[#238B62] shrink-0`}>
                  <Icon className="w-7 h-7" />
                </div>
                <div>
                  <p className="font-display text-base font-extrabold text-[#193D31] dark:text-white">
                    {btn.title}
                  </p>
                  <p className="text-xs text-[#64766C] dark:text-slate-400 mt-0.5">{btn.sub}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Quick Link to Detailed Forecast & Charts */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-sm">
        <button
          type="button"
          onClick={() => navigate('/forecast')}
          className="px-4 py-2.5 rounded-xl bg-white dark:bg-[#132622] border border-[#DCE7E0] dark:border-slate-700 font-bold text-[#193D31] dark:text-white min-h-[48px]"
        >
          {t('dashboard.viewHourlyForecast')}
        </button>
        <button
          type="button"
          onClick={() => navigate('/live')}
          className="px-4 py-2.5 rounded-xl bg-[#DCEFFA] dark:bg-[#152B38] border border-[#3799D0]/40 font-bold text-[#193D31] dark:text-white min-h-[48px]"
        >
          {t('dashboard.viewLiveWeather')}
        </button>
      </div>
    </div>
  );
}
