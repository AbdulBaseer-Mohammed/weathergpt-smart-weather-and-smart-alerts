import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Loader2,
  Mic,
  MicOff,
  Minus,
  RotateCcw,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useWeather } from '../context/WeatherContext';
import { useSpeech } from '../hooks/useSpeech';
import { assistantApi, riskApi, weatherApi } from '../services/api';
import { WeatherIcon } from './WeatherIcon';
import { LocalLanguageSelector } from './LocalLanguageSelector';
import { ReadAloudButton } from './ReadAloudButton';
import { getSimpleWeatherPhrase } from '../theme/tokens';

const I18N_UI = {
  en: {
    buttonLabel: 'Ask WeatherGPT',
    assistantName: 'WeatherGPT AI',
    placeholder: 'Ask WeatherGPT by voice or text...',
    listening: 'Listening in English...',
    thinking: 'Checking live telemetry...',
    speaking: 'Speaking answer...',
    online: 'Live Online',
    micUnsupported: 'Microphone unavailable in this browser. Type your question below.',
    micDenied: 'Microphone permission denied. Allow mic access in browser settings.',
    hearAlert: 'Hear Alert',
    askExplain: 'Explain Alert',
    replay: 'Replay',
    stop: 'Stop',
    retry: 'Retry',
    examples: [
      'Will it rain tomorrow?',
      'Is there strong wind in my area?',
      'Is today suitable for farming?',
      'Can I travel tomorrow morning?',
    ],
  },
  te: {
    buttonLabel: 'WeatherGPT అడగండి',
    assistantName: 'WeatherGPT AI',
    placeholder: 'వాయిస్ లేదా టెక్స్ట్ ద్వారా అడగండి...',
    listening: 'తెలుగులో వింటోంది...',
    thinking: 'వాతావరణ సమాచారం తనిఖీ చేస్తోంది...',
    speaking: 'సమాధానం వినిపిస్తోంది...',
    online: 'లైవ్ ఆన్‌లైన్',
    micUnsupported: 'ఈ బ్రౌజర్‌లో మైక్రోఫోన్ అందుబాటులో లేదు. టైప్ చేయండి.',
    micDenied: 'మైక్రోఫోన్ అనుమతి నిరాకరించబడింది. బ్రౌజర్ సెట్టింగ్స్‌లో అనుమతించండి.',
    hearAlert: 'హెచ్చరిక వినండి',
    askExplain: 'వివరించండి',
    replay: 'మళ్ళీ వినండి',
    stop: 'ఆపండి',
    retry: 'మళ్ళీ ప్రయత్నించండి',
    examples: [
      'రేపు వర్షం పడుతుందా?',
      'మా ప్రాంతంలో బలమైన గాలులు ఉన్నాయా?',
      'ఈరోజు వ్యవసాయానికి అనుకూలంగా ఉందా?',
      'రేపు ఉదయం ప్రయాణం చేయవచ్చా?',
    ],
  },
  hi: {
    buttonLabel: 'WeatherGPT से पूछें',
    assistantName: 'WeatherGPT AI',
    placeholder: 'आवाज़ या टेक्स्ट से सवाल पूछें...',
    listening: 'हिन्दी में सुन रहा है...',
    thinking: 'लाइव मौसम डेटा जांच रहा है...',
    speaking: 'जवाब सुनाया जा रहा है...',
    online: 'लाइव ऑनलाइन',
    micUnsupported: 'इस ब्राउज़र में माइक्रोफ़ोन उपलब्ध नहीं है। कृपया टाइप करें।',
    micDenied: 'माइक्रोफ़ोन अनुमति अस्वीकृत है। ब्राउज़र सेटिंग में अनुमति दें।',
    hearAlert: 'अलर्ट सुनें',
    askExplain: 'AI से समझें',
    replay: 'दोबारा सुनें',
    stop: 'रोकें',
    retry: 'पुनः प्रयास करें',
    examples: [
      'क्या कल बारिश होगी?',
      'क्या मेरे क्षेत्र में तेज़ हवा चलेगी?',
      'क्या आज खेती के लिए मौसम ठीक है?',
      'क्या कल सुबह यात्रा कर सकते हैं?',
    ],
  },
  ur: {
    buttonLabel: 'WeatherGPT سے پوچھیں',
    assistantName: 'WeatherGPT AI',
    placeholder: 'آواز یا ٹیکسٹ سے WeatherGPT سے پوچھیں...',
    listening: 'اردو میں سنا جا رہا ہے...',
    thinking: 'لائیو موسمی ڈیٹا چیک کیا جا رہا ہے...',
    speaking: 'جواب سنایا جا رہا ہے...',
    online: 'لائیو آن لائن',
    micUnsupported: 'اس براؤزر میں مائیکروفون دستیاب نہیں ہے۔ نیچے ٹائپ کریں۔',
    micDenied: 'مائیکروفون کی اجازت مسترد کر دی گئی ہے۔ براؤزر سیٹنگز میں اجازت دیں۔',
    hearAlert: 'وارننگ سنیں',
    askExplain: 'تفصیل سمجھیں',
    replay: 'دوبارہ سنیں',
    stop: 'بند کریں',
    retry: 'دوبارہ کوشش کریں',
    examples: [
      'کیا کل حیدرآباد میں بارش ہوگی؟',
      'دہلی اور حیدرآباد کے موسم کا موازنہ کریں',
      'کیا آج کھیتی کے لیے موسم مناسب ہے؟',
      'کیا کل صبح سفر محفوظ ہے؟',
    ],
  },
};

function detectRouteContext(pathname = '') {
  if (pathname.startsWith('/travel')) return { key: 'travel', label: 'Travel Mode' };
  if (pathname.startsWith('/farmer')) return { key: 'farmer', label: 'Farmer Mode' };
  if (pathname.startsWith('/host')) return { key: 'host', label: 'Host Mode' };
  if (pathname.startsWith('/customer')) return { key: 'customer', label: 'Customer Mode' };
  if (pathname.startsWith('/calendar') || pathname.startsWith('/my-day')) return { key: 'travel', label: 'Travel & Planner' };
  if (pathname.startsWith('/emergency') || pathname.startsWith('/alerts')) return { key: 'safety', label: 'Alerts & Safety' };
  if (pathname.startsWith('/alarms')) return { key: 'alarms', label: 'Smart Alarms' };
  if (pathname.startsWith('/premium')) return { key: 'premium', label: 'Premium' };
  return { key: 'general', label: 'Home Weather' };
}

export function FloatingAIAssistant() {
  const location = useLocation();
  const { isAuthenticated } = useAuth();
  const {
    activeLocation,
    language,
    dir,
    speechPrefs,
    weatherBundle,
    alerts,
    activeJourney,
    floatingAssistantOpen,
    setFloatingAssistantOpen,
    autoSpeak,
    animationsEnabled,
    assistantMessages: messages,
    assistantLoading: loading,
    assistantError: sharedAssistantError,
    askWeatherGPT,
  } = useWeather();

  const speechHook = useSpeech(language, speechPrefs);
  const {
    isListening,
    isSpeaking,
    micPermission,
    speechError,
    speechRecognitionSupported,
    speechSynthesisSupported,
    startListening,
    speak,
    stopSpeaking,
    replayLast,
  } = speechHook;

  const ui = I18N_UI[language] || I18N_UI.en;
  const routeCtx = useMemo(() => detectRouteContext(location.pathname), [location.pathname]);
  const cur = weatherBundle?.current;

  const [question, setQuestion] = useState('');
  const [error, setError] = useState('');
  const [lastFailedQuery, setLastFailedQuery] = useState('');
  const [alertDismissedId, setAlertDismissedId] = useState(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading, floatingAssistantOpen]);

  useEffect(() => {
    if (sharedAssistantError) setError(sharedAssistantError);
  }, [sharedAssistantError]);

  // Keyboard Escape support
  useEffect(() => {
    if (!floatingAssistantOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setFloatingAssistantOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [floatingAssistantOpen, setFloatingAssistantOpen]);

  // Proactive notable alert banner (respects user dismissal)
  const proactiveAlert = useMemo(() => {
    const severe = (alerts || []).find(
      (a) =>
        a &&
        a.id !== alertDismissedId &&
        ['HIGH', 'SEVERE', 'URGENT'].includes(String(a.severity || '').toUpperCase())
    );
    return severe || null;
  }, [alerts, alertDismissedId]);

  // Determine orb visual state: idle | listening | thinking | speaking | error
  const visualState = isListening
    ? 'listening'
    : loading
    ? 'thinking'
    : isSpeaking
    ? 'speaking'
    : error || speechError
    ? 'error'
    : 'idle';

  const askAssistant = useCallback(
    async (textOverride, voiceOrigin = false) => {
      const q = (textOverride ?? question).trim();
      if (!q || loading) return;

      setQuestion('');
      setError('');
      setLastFailedQuery('');

      const journeyContext = activeJourney
        ? ` Active Journey: ${activeJourney.origin?.name} to ${activeJourney.destination?.name} (${activeJourney.transport_mode}, ${activeJourney.overall_hazard_level} hazard, ${activeJourney.summary_advice}).`
        : '';

      const contextPrefix =
        routeCtx.key === 'farmer'
          ? '[Context: Farmer Mode - emphasize agricultural spraying, rainfall, heat & wind field safety] '
          : routeCtx.key === 'travel'
          ? `[Context: Smart Travel Mode - emphasize route rain disruptions, wind gusts, visibility & CPCB AQI.${journeyContext}] `
          : '';

      const aiMsg = await askWeatherGPT(q, { contextPrefix });
      if (!aiMsg) {
        setLastFailedQuery(q);
      } else if ((voiceOrigin || autoSpeak) && speechSynthesisSupported && speechPrefs.speechEnabled) {
        speak(aiMsg.text, aiMsg.id, true);
      }
    },
    [
      question,
      loading,
      activeJourney,
      routeCtx.key,
      askWeatherGPT,
      autoSpeak,
      speechSynthesisSupported,
      speechPrefs.speechEnabled,
      speak,
    ]
  );

  return (
    <>
      {/* Persistent Root Floating 3D-Styled Glowing AI Orb */}
      <motion.button
        type="button"
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.96 }}
        animate={
          animationsEnabled
            ? {
                y: [0, -5, 0],
              }
            : undefined
        }
        transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
        onClick={() => setFloatingAssistantOpen(!floatingAssistantOpen)}
        aria-label={ui.buttonLabel}
        aria-expanded={floatingAssistantOpen}
        className="fixed bottom-20 end-4 lg:bottom-6 lg:end-6 z-40 flex items-center gap-2.5 ps-2.5 pe-4 py-2 rounded-full bg-white/95 dark:bg-[#102620]/95 text-[#193D31] dark:text-white font-display font-bold text-xs shadow-elevated border border-[#238B62]/35 backdrop-blur-md min-h-[54px]"
      >
        {/* Glowing Multi-Layer AI Orb */}
        <span className="relative flex items-center justify-center w-10 h-10 rounded-full shrink-0">
          <span
            className={`absolute inset-0 rounded-full blur-md transition-transform duration-500 ${
              visualState === 'listening'
                ? 'bg-[#75C8EA] scale-125 opacity-80 animate-pulse'
                : visualState === 'thinking'
                ? 'bg-[#40A875] scale-110 opacity-75 animate-spin'
                : visualState === 'speaking'
                ? 'bg-[#21865B] scale-125 opacity-85 animate-ping'
                : 'bg-gradient-to-tr from-[#21865B] to-[#75C8EA] opacity-55'
            }`}
          />
          <span className="relative w-9 h-9 rounded-full bg-gradient-to-tr from-[#21865B] via-[#40A875] to-[#75C8EA] flex items-center justify-center text-white shadow-inner border border-white/70">
            <Sparkles className="w-4 h-4" />
          </span>
        </span>
        <span className="hidden sm:inline tracking-tight">{ui.buttonLabel}</span>
      </motion.button>

      {/* Expandable Floating AI Conversation Panel (Desktop side drawer / Mobile responsive sheet) */}
      <AnimatePresence>
        {floatingAssistantOpen && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            dir={dir}
            transition={{ duration: 0.22 }}
            className="fixed inset-x-3 bottom-20 sm:inset-x-auto sm:bottom-24 sm:end-6 z-50 sm:w-[410px] max-h-[78vh] flex flex-col wg-card rounded-3xl shadow-elevated bg-white/95 dark:bg-[#0F211C]/95 border border-[#238B62]/30 overflow-hidden backdrop-blur-xl"
            role="dialog"
            aria-label={ui.assistantName}
          >
            {/* Assistant Header with State-Aware Orb */}
            <div className="p-4 border-b border-[#DCE9DF] dark:border-slate-800 bg-gradient-to-r from-[#E9F7EF]/90 via-white to-[#EAF5FC]/90 dark:from-[#143026] dark:to-[#132630] flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div className="relative w-11 h-11 flex items-center justify-center shrink-0">
                  <span
                    className={`absolute inset-0 rounded-full transition-all ${
                      visualState === 'listening'
                        ? 'bg-[#75C8EA]/45 animate-ping'
                        : visualState === 'thinking'
                        ? 'border-2 border-dashed border-[#21865B] animate-spin'
                        : visualState === 'speaking'
                        ? 'bg-[#40A875]/45 animate-pulse scale-110'
                        : 'bg-[#E9F7EF]'
                    }`}
                  />
                  <div className="relative w-9 h-9 rounded-full bg-gradient-to-tr from-[#21865B] via-[#40A875] to-[#75C8EA] flex items-center justify-center text-white shadow-sm">
                    <Sparkles className="w-4 h-4" />
                  </div>
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h3 className="font-display font-extrabold text-sm text-[#183A30] dark:text-white truncate">
                      {ui.assistantName}
                    </h3>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#E9F7EF] text-[#21865B]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#21865B]" />
                      {ui.online}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#53675D] dark:text-slate-300 truncate">
                    {visualState === 'listening'
                      ? ui.listening
                      : visualState === 'thinking'
                      ? ui.thinking
                      : visualState === 'speaking'
                      ? ui.speaking
                      : `${activeLocation} • ${routeCtx.label}`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <LocalLanguageSelector compact />
                <button
                  type="button"
                  onClick={() => setFloatingAssistantOpen(false)}
                  aria-label="Minimize AI Assistant"
                  className="p-1.5 rounded-lg text-[#53675D] hover:bg-[#E9F7EF] hover:text-[#183A30]"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopSpeaking();
                    setFloatingAssistantOpen(false);
                  }}
                  aria-label="Close AI Assistant"
                  className="p-1.5 rounded-lg text-[#53675D] hover:bg-rose-50 hover:text-rose-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Proactive Severe Weather Notification Card */}
            {proactiveAlert && (
              <div className="mx-3 mt-3 p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 text-amber-900 dark:text-amber-200">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">{proactiveAlert.title}</p>
                      <p className="text-[11px] opacity-90">{proactiveAlert.description}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAlertDismissedId(proactiveAlert.id)}
                    className="text-amber-700 hover:text-amber-950"
                    aria-label="Dismiss weather alert"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {speechSynthesisSupported && (
                    <button
                      type="button"
                      onClick={() => speak(`${proactiveAlert.title}. ${proactiveAlert.description}`, `alert-${proactiveAlert.id}`, true)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-amber-300 text-amber-900 font-bold text-[11px]"
                    >
                      <Volume2 className="w-3 h-3" /> {ui.hearAlert}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => askAssistant(`Explain this alert for ${activeLocation}: ${proactiveAlert.title}`)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#21865B] text-white font-bold text-[11px]"
                  >
                    {ui.askExplain}
                  </button>
                </div>
              </div>
            )}

            {/* Persistent Conversation Area */}
            <div className="flex-1 overflow-y-auto p-3.5 space-y-3 min-h-[190px]">
              {messages.length === 0 && (
                <div className="space-y-2.5">
                  <div className="rounded-2xl bg-[#F5FAF6] dark:bg-slate-900/70 border border-[#DCE9DF] p-3 flex items-center gap-2.5 text-xs text-[#30483C] dark:text-slate-200">
                    <WeatherIcon code={cur?.weather_code} isDay={cur?.is_day} className="w-7 h-7 shrink-0" />
                    <span>
                      {cur
                        ? `${cur.location_name}: ${cur.temperature_c}°C • ${cur.condition_text}. Ask in English, Hindi, Telugu, or Urdu!`
                        : `Ask WeatherGPT for live weather, farm advice, or travel forecasts in ${activeLocation}.`}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {ui.examples.map((ex) => (
                      <button
                        key={ex}
                        type="button"
                        onClick={() => askAssistant(ex)}
                        disabled={loading}
                        className="px-2.5 py-1.5 rounded-full bg-[#E9F7EF] hover:bg-[#d6f0e1] text-[#183A30] text-[11px] font-semibold border border-[#DCE9DF] text-left"
                      >
                        {ex}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-[#21865B] text-white rounded-br-sm'
                        : 'bg-[#F5FAF6] dark:bg-slate-900/80 border border-[#DCE9DF] dark:border-slate-700 text-[#183A30] dark:text-slate-100 rounded-bl-sm space-y-2'
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{msg.text}</p>
                    {msg.role === 'assistant' && (
                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#DCE9DF]/60 text-[10px] text-[#53675D]">
                        <span>{msg.source || 'Open-Meteo API'}</span>
                        <ReadAloudButton
                          id={`float-${msg.id}`}
                          text={msg.text}
                          compact
                          speechHook={speechHook}
                        />
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {/* Thinking Sound/Ring State */}
              {loading && (
                <div className="rounded-2xl bg-[#F5FAF6] border border-[#DCE9DF] p-3 flex items-center gap-2 text-xs font-semibold text-[#21865B]">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {ui.thinking}
                </div>
              )}

              {/* Listening Equalizer State */}
              {isListening && (
                <div className="rounded-2xl bg-[#EAF5FC] border border-[#75C8EA]/60 p-3 flex items-center justify-between gap-2 text-xs font-bold text-[#183A30]">
                  <span className="flex items-center gap-2">
                    <Mic className="w-4 h-4 text-[#21865B] animate-pulse" />
                    {ui.listening}
                  </span>
                  <div className="flex items-end gap-1 h-4">
                    <span className="w-1 bg-[#21865B] rounded-full animate-bounce h-2.5" />
                    <span className="w-1 bg-[#75C8EA] rounded-full animate-bounce h-4" />
                    <span className="w-1 bg-[#40A875] rounded-full animate-bounce h-3" />
                  </div>
                </div>
              )}

              {/* Calm Error State with Retry */}
              {(error || speechError) && (
                <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800 space-y-2">
                  <p>{error || speechError}</p>
                  {lastFailedQuery && (
                    <button
                      type="button"
                      onClick={() => askAssistant(lastFailedQuery)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-rose-300 font-bold text-rose-700"
                    >
                      <RotateCcw className="w-3 h-3" /> {ui.retry}
                    </button>
                  )}
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            {/* Footer Controls: Mic + Input + Speaker Toggle + Send */}
            <div className="p-3 border-t border-[#DCE9DF] dark:border-slate-800 bg-white dark:bg-[#0D1B18] space-y-1.5">
              {(!speechRecognitionSupported || micPermission === 'denied') && (
                <p className="text-[11px] text-amber-700 dark:text-amber-300 px-1">
                  {micPermission === 'denied' ? ui.micDenied : ui.micUnsupported}
                </p>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  askAssistant();
                }}
                className="flex items-center gap-1.5"
              >
                <button
                  type="button"
                  disabled={!speechRecognitionSupported}
                  onClick={() => startListening((transcript) => askAssistant(transcript, true))}
                  aria-label="Voice Question"
                  title={speechRecognitionSupported ? ui.listening : ui.micUnsupported}
                  className={`p-2.5 rounded-xl border min-h-[44px] min-w-[44px] flex items-center justify-center transition-colors disabled:opacity-45 ${
                    isListening
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-[#E9F7EF] text-[#21865B] border-[#DCE9DF] hover:bg-[#d7f0e2]'
                  }`}
                >
                  {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>

                <input
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder={ui.placeholder}
                  className="flex-1 px-3 py-2 rounded-xl bg-[#F5FAF6] dark:bg-slate-900 border border-[#DCE9DF] dark:border-slate-700 text-xs text-[#183A30] dark:text-white min-h-[44px] focus:outline-none focus:border-[#21865B]"
                />

                {speechSynthesisSupported && (
                  <button
                    type="button"
                    onClick={() => (isSpeaking ? stopSpeaking() : replayLast())}
                    aria-label={isSpeaking ? ui.stop : ui.replay}
                    title={isSpeaking ? ui.stop : ui.replay}
                    className={`p-2.5 rounded-xl border min-h-[44px] min-w-[44px] flex items-center justify-center ${
                      isSpeaking
                        ? 'bg-[#75C8EA]/25 text-[#183A30] border-[#75C8EA]'
                        : 'bg-[#F5FAF6] text-[#21865B] border-[#DCE9DF]'
                    }`}
                  >
                    {isSpeaking ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  </button>
                )}

                <button
                  type="submit"
                  disabled={loading || !question.trim()}
                  aria-label="Send Question"
                  className="p-2.5 rounded-xl bg-[#21865B] hover:bg-[#176645] text-white disabled:opacity-50 min-h-[44px] min-w-[44px] flex items-center justify-center"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
