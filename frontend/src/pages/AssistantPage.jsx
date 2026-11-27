import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Bot,
  ChevronDown,
  Database,
  Loader2,
  Mic,
  MicOff,
  Send,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { assistantApi } from '../services/api';
import { useWeather } from '../context/WeatherContext';
import { useSpeech } from '../hooks/useSpeech';
import { AgentActivityPanel } from '../components/AgentActivityPanel';
import { WeatherScene3D } from '../components/WeatherScene3D';
import { RiskBadge } from '../components/RiskBadge';
import { LocalLanguageSelector } from '../components/LocalLanguageSelector';
import { t } from '../utils/i18n';

const QUICK_QUESTIONS = [
  'Will it rain tomorrow?',
  'Is it good to work in my farm today?',
  'Will it be too hot this afternoon?',
  'Do I need an umbrella?',
  'Will heavy rainfall affect my travel tomorrow?',
];

export function AssistantPage() {
  const { activeLocation, activeEnvironment, language, autoSpeak, setAutoSpeak, loadUserCollections } =
    useWeather();
  const {
    isListening,
    speakingId,
    speechRecognitionSupported,
    speechSynthesisSupported,
    startListening,
    speak,
  } = useSpeech(language);

  const [searchParams] = useSearchParams();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState(() => searchParams.get('q') || '');
  const [sending, setSending] = useState(false);
  const [activeStageLabel, setActiveStageLabel] = useState('');
  const [latestTrace, setLatestTrace] = useState([]);
  const [showAgentPanel, setShowAgentPanel] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef(null);
  const autoTriggeredRef = useRef(false);

  useEffect(() => {
    assistantApi
      .history('default')
      .then((rows) => {
        setMessages(rows);
        const lastAssistant = [...rows].reverse().find((m) => m.role === 'assistant');
        if (lastAssistant?.agent_trace?.length) {
          setLatestTrace(lastAssistant.agent_trace);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const sendMessage = async (textOverride) => {
    const query = (textOverride ?? input).trim();
    if (!query || sending) return;

    setError('');
    setInput('');
    setSending(true);
    setLatestTrace([]);
    setActiveStageLabel(
      `Checking weather, risks & alerts for "${query.slice(0, 40)}"...`
    );

    const optimisticUser = {
      id: `local-user-${Date.now()}`,
      role: 'user',
      content: query,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);

    try {
      const res = await assistantApi.chat({
        message: query,
        location: activeLocation,
        language,
        session_id: 'default',
      });

      setLatestTrace(res.agent_trace || []);
      const assistantMsg = {
        id: `local-ai-${Date.now()}`,
        role: 'assistant',
        content: res.reply,
        location_context: res.location_used,
        data_sources: res.data_sources,
        updated_at: res.updated_at,
        risk_summary: res.risk_summary,
        recommendations: res.recommendations,
        agent_trace: res.agent_trace,
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
      if (autoSpeak && speechSynthesisSupported) {
        speak(res.reply, assistantMsg.id);
      }
      loadUserCollections();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to get AI weather response.');
    } finally {
      setSending(false);
      setActiveStageLabel('');
    }
  };

  useEffect(() => {
    const q = searchParams.get('q');
    const auto = searchParams.get('auto');
    if (q && auto === '1' && !autoTriggeredRef.current) {
      autoTriggeredRef.current = true;
      sendMessage(q);
    }
  }, [searchParams]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleClear = async () => {
    await assistantApi.clearHistory('default');
    setMessages([]);
    setLatestTrace([]);
  };

  const lastAssistantMsg = [...messages].reverse().find((m) => m.role === 'assistant');

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      {/* Voice-First Hero Bar */}
      <div className="wg-card rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-2xl bg-[#E9F7EF] text-[#21865B]">
            <Bot className="w-6 h-6" />
          </div>
          <div>
            <h2 className="font-display text-xl font-extrabold text-[#183A30] dark:text-white">
              Voice-First Weather Assistant
            </h2>
            <p className="text-xs text-[#53675D] dark:text-slate-400">
              City: <strong className="text-[#21865B]">{activeLocation}</strong> • Speak or tap a simple question below
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <LocalLanguageSelector />

          {speechSynthesisSupported && (
            <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#F5FAF6] border border-[#DCE9DF] text-xs font-bold text-[#183A30] cursor-pointer min-h-[44px]">
              <input
                type="checkbox"
                checked={autoSpeak}
                onChange={(e) => setAutoSpeak(e.target.checked)}
                className="accent-[#21865B] w-4 h-4"
              />
              Auto-Speak Answers
            </label>
          )}

          <button
            onClick={() => setShowAgentPanel((s) => !s)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#EAF5FC] border border-[#75C8EA]/40 text-xs font-bold text-[#183A30] min-h-[44px]"
          >
            AI Agents
            <ChevronDown className={`w-4 h-4 transition-transform ${showAgentPanel ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </div>

      {/* Huge Microphone Button + Quick Questions */}
      <div className="wg-card rounded-3xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          {speechRecognitionSupported ? (
            <button
              type="button"
              onClick={() => startListening((transcript) => sendMessage(transcript))}
              className={`px-6 py-4 rounded-2xl font-display font-extrabold text-base flex items-center justify-center gap-3 min-h-[56px] transition-colors ${
                isListening
                  ? 'bg-rose-600 text-white animate-pulse'
                  : 'bg-[#21865B] hover:bg-[#176645] text-white'
              }`}
            >
              {isListening ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
              {isListening ? 'Listening... Tap to Stop' : 'Tap to Speak Question'}
            </button>
          ) : (
            <div className="px-4 py-3 rounded-2xl bg-[#EAF5FC] text-xs font-semibold text-[#183A30]">
              Voice microphone not supported in this browser — type your question below.
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="flex-1 flex gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t(language, 'askPlaceholder')}
              className="flex-1 px-4 py-3.5 rounded-2xl bg-[#F5FAF6] dark:bg-slate-900 border border-[#DCE9DF] dark:border-slate-700 text-base text-[#183A30] dark:text-white focus:border-[#21865B] focus:outline-none min-h-[56px]"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="px-5 py-3.5 rounded-2xl bg-[#21865B] hover:bg-[#176645] text-white font-bold text-sm flex items-center gap-2 disabled:opacity-50 min-h-[56px]"
            >
              <Send className="w-4 h-4" /> Ask
            </button>
          </form>
        </div>

        <div className="flex flex-wrap gap-2">
          {QUICK_QUESTIONS.map((q) => (
            <button
              key={q}
              onClick={() => sendMessage(q)}
              disabled={sending}
              className="px-3.5 py-2 rounded-full bg-[#E9F7EF] hover:bg-[#d7f0e2] text-[#183A30] text-xs font-bold border border-[#DCE9DF] min-h-[40px]"
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Conversation & Supporting 3D Illustration */}
        <div className={`${showAgentPanel ? 'lg:col-span-8' : 'lg:col-span-12'} space-y-4`}>
          <div className="wg-card rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-display font-bold text-[#183A30] dark:text-white">
                WeatherGPT Answers
              </h3>
              <button
                onClick={handleClear}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#53675D] hover:text-rose-600"
              >
                <Trash2 className="w-3.5 h-3.5" /> Clear
              </button>
            </div>

            {lastAssistantMsg && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center rounded-2xl bg-[#F5FAF6] dark:bg-slate-900/60 border border-[#DCE9DF] dark:border-slate-700 p-4">
                <div className="md:col-span-4">
                  <WeatherScene3D environment={activeEnvironment} className="h-40 w-full" />
                </div>
                <div className="md:col-span-8 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#21865B]">
                      Latest Spoken Summary ({lastAssistantMsg.location_context || activeLocation})
                    </span>
                    {speechSynthesisSupported && (
                      <button
                        type="button"
                        onClick={() => speak(lastAssistantMsg.content, 'featured')}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#21865B] text-white text-xs font-bold min-h-[40px]"
                      >
                        {speakingId === 'featured' ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                        {speakingId === 'featured' ? 'Stop Audio' : 'Play Audio'}
                      </button>
                    )}
                  </div>
                  {lastAssistantMsg.recommendations?.length > 0 && (
                    <ul className="space-y-1 text-sm text-[#183A30] dark:text-slate-200">
                      {lastAssistantMsg.recommendations.slice(0, 3).map((r, i) => (
                        <li key={i}>• {r}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}

            <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <div key={msg.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[88%] rounded-2xl p-4 text-sm leading-relaxed ${
                        isUser
                          ? 'bg-[#21865B] text-white'
                          : 'bg-[#F5FAF6] dark:bg-slate-900/75 border border-[#DCE9DF] dark:border-slate-700 text-[#183A30] dark:text-slate-100'
                      }`}
                    >
                      <div className="whitespace-pre-wrap">{msg.content}</div>
                      {!isUser && (
                        <div className="mt-3 pt-2 border-t border-[#DCE9DF] flex flex-wrap items-center justify-between gap-2 text-xs text-[#53675D]">
                          <div className="flex flex-wrap items-center gap-2">
                            {msg.risk_summary?.overall_level && <RiskBadge level={msg.risk_summary.overall_level} />}
                            {msg.data_sources?.length > 0 && (
                              <span className="inline-flex items-center gap-1">
                                <Database className="w-3.5 h-3.5 text-[#21865B]" /> {msg.data_sources[0]}
                              </span>
                            )}
                          </div>
                          {speechSynthesisSupported && (
                            <button
                              type="button"
                              onClick={() => speak(msg.content, msg.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#DCE9DF] text-[#21865B] font-bold"
                            >
                              <Volume2 className="w-3.5 h-3.5" /> Listen
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {sending && (
                <div className="flex items-center gap-2 text-sm text-[#21865B] font-semibold">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {activeStageLabel || 'Checking weather...'}
                </div>
              )}

              {error && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-700">
                  {error}
                </div>
              )}
              <div ref={bottomRef} />
            </div>
          </div>
        </div>

        {showAgentPanel && (
          <div className="lg:col-span-4">
            <AgentActivityPanel trace={latestTrace} isRunning={sending} activeStageLabel={activeStageLabel} />
          </div>
        )}
      </div>
    </div>
  );
}
