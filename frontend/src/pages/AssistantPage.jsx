import { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Database,
  Loader2,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { assistantApi } from '../services/api';
import { useWeather } from '../context/WeatherContext';
import { useSpeech } from '../hooks/useSpeech';
import { AgentActivityPanel } from '../components/AgentActivityPanel';
import { RiskBadge } from '../components/RiskBadge';
import { t } from '../utils/i18n';

const SAMPLE_PROMPTS = [
  'Will heavy rainfall affect my travel tomorrow?',
  'What is the weather forecast for Hyderabad?',
  'Is tomorrow suitable for farming?',
  'Should I carry an umbrella today?',
  'Are there any severe weather warnings near me?',
];

export function AssistantPage() {
  const { activeLocation, language, loadUserCollections } = useWeather();
  const {
    isListening,
    speakingId,
    speechRecognitionSupported,
    speechSynthesisSupported,
    startListening,
    speak,
  } = useSpeech(language);

  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [activeStageLabel, setActiveStageLabel] = useState('');
  const [latestTrace, setLatestTrace] = useState([]);
  const [error, setError] = useState('');
  const bottomRef = useRef(null);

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
      `LangGraph Orchestrator routing "${query.slice(0, 42)}..." through Weather, Risk, Alert & Advisory Agents`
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
        llm_mode: res.llm_mode,
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
      loadUserCollections();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to get AI weather response.');
    } finally {
      setSending(false);
      setActiveStageLabel('');
    }
  };

  const handleClear = async () => {
    await assistantApi.clearHistory('default');
    setMessages([]);
    setLatestTrace([]);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
      {/* Chat Column */}
      <div className="xl:col-span-2 glass-card rounded-3xl flex flex-col h-[calc(100vh-145px)] min-h-[560px]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-cyan-500/15 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-gradient-to-br from-cyan-400/20 to-blue-600/20 border border-cyan-400/35 text-cyan-300">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-white">
                WeatherGPT AI Assistant
              </h2>
              <p className="text-xs text-slate-400">
                Context: <span className="text-cyan-300 font-medium">{activeLocation}</span> • Grounded in live Open-Meteo telemetry
              </p>
            </div>
          </div>

          <button
            onClick={handleClear}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/70 border border-slate-700 hover:border-rose-400/40 text-xs text-slate-300 hover:text-rose-200 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear Chat
          </button>
        </div>

        {/* Sample Prompts */}
        <div className="px-5 py-2.5 border-b border-slate-800/80 flex items-center gap-2 overflow-x-auto">
          <Sparkles className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
          {SAMPLE_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              onClick={() => sendMessage(prompt)}
              disabled={sending}
              className="shrink-0 px-3 py-1 rounded-full bg-slate-900/80 hover:bg-cyan-500/15 border border-slate-700 hover:border-cyan-400/35 text-xs text-slate-200 transition-colors"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center text-cyan-300">
                <Bot className="w-7 h-7" />
              </div>
              <h3 className="font-display text-lg font-bold text-white">
                Ask Anything About Weather, Travel, or Farming
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Every response runs through the LangGraph Orchestrator, Weather Agent, Risk Analysis Agent,
                Smart Alert Agent, and Advisory Agent. Zero invented weather data.
              </p>
            </div>
          )}

          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl p-4 text-sm leading-relaxed ${
                    isUser
                      ? 'bg-gradient-to-r from-cyan-500/25 to-blue-600/25 border border-cyan-400/35 text-white'
                      : 'bg-slate-900/80 border border-slate-800 text-slate-100'
                  }`}
                >
                  <div className="whitespace-pre-wrap">{msg.content}</div>

                  {!isUser && (
                    <div className="mt-3 pt-2.5 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                      <div className="flex flex-wrap items-center gap-2">
                        {msg.location_context && (
                          <span className="px-2 py-0.5 rounded-md bg-slate-800 text-cyan-300">
                            {msg.location_context}
                          </span>
                        )}
                        {msg.risk_summary?.overall_level && (
                          <RiskBadge level={msg.risk_summary.overall_level} />
                        )}
                        {msg.data_sources?.length > 0 && (
                          <span className="inline-flex items-center gap-1">
                            <Database className="w-3 h-3 text-cyan-400" />
                            {msg.data_sources[0]}
                          </span>
                        )}
                      </div>

                      {speechSynthesisSupported && (
                        <button
                          type="button"
                          onClick={() => speak(msg.content, msg.id)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300"
                        >
                          {speakingId === msg.id ? (
                            <>
                              <VolumeX className="w-3.5 h-3.5" /> Stop
                            </>
                          ) : (
                            <>
                              <Volume2 className="w-3.5 h-3.5" /> Listen
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {sending && (
            <div className="flex items-center gap-2 text-xs text-cyan-300">
              <Loader2 className="w-4 h-4 animate-spin" />
              Coordinating LangGraph multi-agent weather pipeline...
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-rose-500/15 border border-rose-400/35 px-4 py-2.5 text-xs text-rose-200">
              {error}
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Input Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="p-4 border-t border-cyan-500/15 flex items-center gap-2.5"
        >
          {speechRecognitionSupported && (
            <button
              type="button"
              onClick={() => startListening((transcript) => setInput(transcript))}
              className={`p-3 rounded-xl border transition-colors ${
                isListening
                  ? 'bg-rose-500/20 border-rose-400/50 text-rose-200 animate-pulse'
                  : 'bg-slate-900/80 border-slate-700 text-cyan-300 hover:border-cyan-400/40'
              }`}
              title="Voice Input"
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
          )}

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t(language, 'askPlaceholder')}
            className="flex-1 px-4 py-3 rounded-xl bg-slate-900/85 border border-cyan-500/25 focus:border-cyan-400 focus:outline-none text-sm text-white placeholder-slate-400"
          />

          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="px-4 py-3 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-600 text-slate-950 font-semibold text-sm flex items-center gap-2 disabled:opacity-50 shadow-glow"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </div>

      {/* Right Column: Live AI Agent Activity Panel */}
      <div className="space-y-4">
        <AgentActivityPanel
          trace={latestTrace}
          isRunning={sending}
          activeStageLabel={activeStageLabel}
        />
      </div>
    </div>
  );
}
