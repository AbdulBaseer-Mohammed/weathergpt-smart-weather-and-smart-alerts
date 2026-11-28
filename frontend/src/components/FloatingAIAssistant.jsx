import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bot, Loader2, Mic, MicOff, Send, Sparkles, Volume2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useWeather } from '../context/WeatherContext';
import { useSpeech } from '../hooks/useSpeech';
import { assistantApi, riskApi, weatherApi } from '../services/api';
import { WeatherIcon } from './WeatherIcon';
import { LocalLanguageSelector } from './LocalLanguageSelector';
import { getSimpleWeatherPhrase } from '../theme/tokens';

const EXAMPLES = [
  'Will it rain tomorrow?',
  'Can I work on my farm today?',
  'Should I carry an umbrella?',
  'Is tomorrow suitable for travelling?',
];

export function FloatingAIAssistant({ openExternal, onOpenChange }) {
  const { isAuthenticated } = useAuth();
  const { activeLocation, language, weatherBundle } = useWeather();
  const { isListening, speechRecognitionSupported, speechSynthesisSupported, startListening, speak } =
    useSpeech(language);

  const [internalOpen, setInternalOpen] = useState(false);
  const open = openExternal !== undefined ? openExternal : internalOpen;
  const setOpen = onOpenChange || setInternalOpen;

  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [answer, setAnswer] = useState(null);
  const [error, setError] = useState('');

  const cur = weatherBundle?.current;

  const askAssistant = async (textOverride) => {
    const q = (textOverride ?? question).trim();
    if (!q || loading) return;
    setQuestion('');
    setError('');
    setLoading(true);
    try {
      if (isAuthenticated) {
        const res = await assistantApi.chat({
          message: q,
          location: activeLocation,
          language,
          session_id: 'floating-orb',
        });
        setAnswer({
          text: res.reply,
          location: res.location_used,
          recommendations: res.recommendations || [],
          source: res.data_sources?.[0] || 'Open-Meteo API',
        });
      } else {
        // Public grounded lookup without requiring signup
        const [fc, rk] = await Promise.all([
          weatherApi.forecast({ location: activeLocation }),
          riskApi.analyze({ location: activeLocation }),
        ]);
        const c = fc.current;
        const tmr = fc.daily?.[1] || fc.daily?.[0];
        const phrase = getSimpleWeatherPhrase(c, language);
        const summary =
          language === 'hi'
            ? `${c.location_name}: अभी ${c.temperature_c}°C (${c.condition_text}), बारिश संभावना ${c.rain_probability ?? 0}%। कल: ${tmr?.temp_min_c}°C–${tmr?.temp_max_c}°C, बारिश ${tmr?.rain_probability_max ?? 0}%। ${phrase}`
            : language === 'te'
            ? `${c.location_name}: ప్రస్తుతం ${c.temperature_c}°C (${c.condition_text}), వర్షం అవకాశం ${c.rain_probability ?? 0}%. రేపు: ${tmr?.temp_min_c}°C–${tmr?.temp_max_c}°C, వర్షం ${tmr?.rain_probability_max ?? 0}%. ${phrase}`
            : `${c.location_name}: Currently ${c.temperature_c}°C (${c.condition_text}), rain probability ${c.rain_probability ?? 0}%. Tomorrow: ${tmr?.temp_min_c}°C–${tmr?.temp_max_c}°C with ${tmr?.rain_probability_max ?? 0}% max rain probability. ${phrase} (Risk: ${rk.overall_level}).`;

        setAnswer({
          text: summary,
          location: c.location_name,
          recommendations: [phrase],
          source: fc.source,
        });
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Unable to retrieve live weather answer.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Floating AI Weather Orb Button */}
      <motion.button
        type="button"
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.96 }}
        onClick={() => setOpen(!open)}
        aria-label="Open Floating AI Weather Assistant"
        className="fixed bottom-20 right-4 lg:bottom-6 lg:right-6 z-40 flex items-center gap-2.5 px-4 py-3 rounded-full bg-[#21865B] hover:bg-[#176645] text-white font-display font-bold text-sm shadow-elevated border-2 border-white/80 min-h-[52px]"
      >
        <span className="relative flex h-3 w-3">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#75C8EA] opacity-75" />
          <span className="relative inline-flex rounded-full h-3 w-3 bg-[#E9F7EF]" />
        </span>
        <Bot className="w-5 h-5" />
        <span className="hidden sm:inline">Ask AI Orb</span>
      </motion.button>

      {/* Animated AI Assistant Drawer */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            className="fixed bottom-36 right-4 lg:bottom-24 lg:right-6 z-50 w-[calc(100vw-2rem)] max-w-md wg-card rounded-3xl p-5 shadow-elevated bg-white/95 dark:bg-[#132622]/95 border-[#21865B]/30 space-y-4"
            role="dialog"
            aria-label="WeatherGPT AI Assistant"
          >
            {/* Holographic AI Orb Header */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-gradient-to-tr from-[#21865B] via-[#40A875] to-[#75C8EA] flex items-center justify-center text-white shadow-sm">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-extrabold text-sm text-[#183A30] dark:text-white">
                    WeatherGPT AI Orb
                  </h3>
                  <p className="text-xs text-[#53675D] dark:text-slate-300">
                    Live context: <strong className="text-[#21865B]">{activeLocation}</strong>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <LocalLanguageSelector compact />
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close AI Orb"
                  className="p-2 rounded-xl text-[#53675D] hover:text-[#183A30] dark:hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Quick Example Questions */}
            <div className="flex flex-wrap gap-1.5">
              {EXAMPLES.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => askAssistant(ex)}
                  disabled={loading}
                  className="px-2.5 py-1.5 rounded-full bg-[#E9F7EF] hover:bg-[#d7f0e2] text-[#183A30] text-xs font-semibold border border-[#DCE9DF]"
                >
                  {ex}
                </button>
              ))}
            </div>

            {/* Answer Display with Weather Illustration */}
            {loading && (
              <div className="rounded-2xl bg-[#F5FAF6] border border-[#DCE9DF] p-4 flex items-center gap-2 text-xs font-semibold text-[#21865B]">
                <Loader2 className="w-4 h-4 animate-spin" />
                Analyzing live Open-Meteo telemetry...
              </div>
            )}

            {error && (
              <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">
                {error}
              </div>
            )}

            {answer && !loading && (
              <div className="rounded-2xl bg-[#F5FAF6] dark:bg-slate-900/75 border border-[#DCE9DF] dark:border-slate-700 p-4 space-y-2.5 max-h-56 overflow-y-auto">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <WeatherIcon code={cur?.weather_code} isDay={cur?.is_day} className="w-6 h-6" />
                    <span className="text-xs font-bold text-[#21865B]">{answer.location}</span>
                  </div>
                  {speechSynthesisSupported && (
                    <button
                      type="button"
                      onClick={() => speak(answer.text, 'orb-reply')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#DCE9DF] text-[#21865B] text-xs font-bold"
                    >
                      <Volume2 className="w-3.5 h-3.5" /> Listen
                    </button>
                  )}
                </div>
                <p className="text-xs text-[#183A30] dark:text-slate-100 whitespace-pre-wrap leading-relaxed">
                  {answer.text}
                </p>
                <p className="text-[11px] text-[#53675D]">Source: {answer.source}</p>
              </div>
            )}

            {/* Voice + Text Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                askAssistant();
              }}
              className="flex items-center gap-2"
            >
              {speechRecognitionSupported && (
                <button
                  type="button"
                  onClick={() => startListening((txt) => askAssistant(txt))}
                  aria-label="Voice Question"
                  className={`p-3 rounded-xl border min-h-[48px] ${
                    isListening
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-[#E9F7EF] text-[#21865B] border-[#DCE9DF]'
                  }`}
                >
                  {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>
              )}
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask a weather question..."
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#F5FAF6] dark:bg-slate-900 border border-[#DCE9DF] dark:border-slate-700 text-sm text-[#183A30] dark:text-white min-h-[48px]"
              />
              <button
                type="submit"
                disabled={loading || !question.trim()}
                aria-label="Send Question"
                className="p-3 rounded-xl bg-[#21865B] hover:bg-[#176645] text-white disabled:opacity-50 min-h-[48px]"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
