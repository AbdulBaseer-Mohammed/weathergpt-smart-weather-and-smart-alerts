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
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useWeather } from '../context/WeatherContext';
import { useSpeech } from '../hooks/useSpeech';
import { AgentActivityPanel } from '../components/AgentActivityPanel';
import { WeatherScene3D } from '../components/WeatherScene3D';
import { RiskBadge } from '../components/RiskBadge';
import { LocalLanguageSelector } from '../components/LocalLanguageSelector';
import { ReadAloudButton } from '../components/ReadAloudButton';

const QUICK_BY_LANG = {
  en: [
    'What is the weather in Hyderabad tomorrow?',
    'Compare Delhi and Hyderabad weather',
    'Will it rain here tomorrow?',
    'Is today suitable for farming?',
    'Will heavy rainfall affect my travel tomorrow?',
  ],
  hi: [
    'कल हैदराबाद का मौसम कैसा रहेगा?',
    'दिल्ली और हैदराबाद के मौसम की तुलना करें',
    'क्या यहाँ कल बारिश होगी?',
    'क्या आज खेती के लिए मौसम ठीक है?',
    'क्या कल यात्रा पर बारिश का असर होगा?',
  ],
  te: [
    'రేపు హైదరాబాద్ వాతావరణం ఎలా ఉంటుంది?',
    'ఢిల్లీ మరియు హైదరాబాద్ వాతావరణాన్ని పోల్చండి',
    'ఇక్కడ రేపు వర్షం పడుతుందా?',
    'ఈరోజు వ్యవసాయానికి అనుకూలంగా ఉందా?',
    'రేపు ప్రయాణంపై వర్షం ప్రభావం ఉంటుందా?',
  ],
  ur: [
    'کل حیدرآباد کا موسم کیسا رہے گا؟',
    'دہلی اور حیدرآباد کے موسم کا موازنہ کریں',
    'کیا کل یہاں بارش ہوگی؟',
    'کیا آج کھیتی کے لیے موسم مناسب ہے؟',
    'کیا کل سفر پر بارش کا اثر پڑے گا؟',
  ],
};

export function AssistantPage() {
  const { t } = useTranslation();
  const {
    activeLocation,
    activeEnvironment,
    language,
    dir,
    speechPrefs,
    autoSpeak,
    setAutoSpeak,
    loadUserCollections,
    assistantMessages,
    assistantLoading,
    assistantError,
    assistantTrace,
    loadAssistantHistory,
    clearAssistantHistory,
    askWeatherGPT,
  } = useWeather();

  const speechHook = useSpeech(language, speechPrefs);
  const {
    isListening,
    speechRecognitionSupported,
    speechSynthesisSupported,
    speechError,
    startListening,
    stopListening,
    speak,
  } = speechHook;

  const [searchParams] = useSearchParams();
  const [input, setInput] = useState(() => searchParams.get('q') || '');
  const [showAgentPanel, setShowAgentPanel] = useState(false);
  const bottomRef = useRef(null);
  const autoTriggeredRef = useRef(false);

  useEffect(() => {
    loadAssistantHistory();
  }, [loadAssistantHistory]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [assistantMessages, assistantLoading]);

  const sendMessage = async (textOverride, voiceOrigin = false) => {
    const query = (textOverride ?? input).trim();
    if (!query || assistantLoading) return;
    setInput('');
    const aiMsg = await askWeatherGPT(query);
    if (aiMsg && (autoSpeak || voiceOrigin) && speechSynthesisSupported && speechPrefs.speechEnabled) {
      speak(aiMsg.text, aiMsg.id, true);
    }
    loadUserCollections();
  };

  useEffect(() => {
    const q = searchParams.get('q');
    const auto = searchParams.get('auto');
    if (q && auto === '1' && !autoTriggeredRef.current) {
      autoTriggeredRef.current = true;
      sendMessage(q);
    }
  }, [searchParams]); // eslint-disable-line react-hooks/exhaustive-deps

  const quickQuestions = QUICK_BY_LANG[language] || QUICK_BY_LANG.en;
  const lastAssistantMsg = [...assistantMessages].reverse().find((m) => m.role === 'assistant');

  return (
    <div className="max-w-6xl mx-auto space-y-5" dir={dir}>
      {/* Voice-First Hero Bar */}
      <div className="wg-card rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-2xl bg-[#EAF2ED] text-[#238B62]">
            <Bot className="w-6 h-6" />
          </div>
          <div>
            <h2 className="font-display text-xl font-extrabold text-[#193D31] dark:text-white">
              {t('nav.assistant')}
            </h2>
            <p className="text-xs text-[#64766C] dark:text-slate-400">
              {t('nav.activeLocation')}: <strong className="text-[#238B62]">{activeLocation}</strong>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <LocalLanguageSelector />

          {speechSynthesisSupported && (
            <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#F2F6F3] border border-[#DCE7E0] text-xs font-bold text-[#193D31] cursor-pointer min-h-[44px]">
              <input
                type="checkbox"
                checked={autoSpeak}
                onChange={(e) => setAutoSpeak(e.target.checked)}
                className="accent-[#238B62] w-4 h-4"
              />
              {t('common.listen')}
            </label>
          )}

          <button
            type="button"
            onClick={() => setShowAgentPanel((s) => !s)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#DCEFFA] border border-[#3799D0]/40 text-xs font-bold text-[#193D31] min-h-[44px]"
          >
            AI Agents
            <ChevronDown className={`w-4 h-4 transition-transform ${showAgentPanel ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </div>

      {/* Microphone + Input + Quick Questions */}
      <div className="wg-card rounded-3xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <button
            type="button"
            onClick={() => {
              if (!speechRecognitionSupported) {
                startListening(() => {});
                return;
              }
              if (isListening) {
                stopListening();
                return;
              }
              startListening({
                onInterim: (txt) => setInput(txt),
                onResult: (transcript) => sendMessage(transcript, true),
              });
            }}
            className={`px-6 py-4 rounded-2xl font-display font-extrabold text-sm flex items-center justify-center gap-3 min-h-[56px] transition-colors ${
              isListening
                ? 'bg-[#E76F51] text-white animate-pulse'
                : speechRecognitionSupported
                ? 'bg-[#238B62] hover:bg-[#193D31] text-white'
                : 'bg-[#EAF2ED] text-[#64766C] border border-[#DCE7E0]'
            }`}
          >
            {isListening || !speechRecognitionSupported ? (
              <MicOff className="w-5 h-5" />
            ) : (
              <Mic className="w-5 h-5" />
            )}
            {isListening ? t('common.micListening') : t('common.speakToWeatherGPT')}
          </button>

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
              placeholder={t('common.askPlaceholder')}
              className="flex-1 px-4 py-3.5 rounded-2xl bg-[#F2F6F3] dark:bg-slate-900 border border-[#DCE7E0] dark:border-slate-700 text-base text-[#193D31] dark:text-white focus:border-[#238B62] focus:outline-none min-h-[56px]"
            />
            <button
              type="submit"
              disabled={assistantLoading || !input.trim()}
              className="px-5 py-3.5 rounded-2xl bg-[#238B62] hover:bg-[#193D31] text-white font-bold text-sm flex items-center gap-2 disabled:opacity-50 min-h-[56px]"
            >
              <Send className="w-4 h-4" /> {t('common.send')}
            </button>
          </form>
        </div>

        {!speechRecognitionSupported && (
          <p className="text-xs text-[#64766C] font-medium">{t('common.micUnavailable')}</p>
        )}
        {speechError && (
          <p className="text-xs text-[#9F2E1A] bg-[#FEEAE5] border border-[#F6BFB1] rounded-xl px-3 py-2">
            {speechError}
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          {quickQuestions.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => sendMessage(q)}
              disabled={assistantLoading}
              className="px-3.5 py-2 rounded-full bg-[#EAF2ED] hover:bg-[#d7ebe0] text-[#193D31] text-xs font-bold border border-[#DCE7E0] min-h-[40px]"
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className={`${showAgentPanel ? 'lg:col-span-8' : 'lg:col-span-12'} space-y-4`}>
          <div className="wg-card rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-display font-bold text-[#193D31] dark:text-white">
                WeatherGPT
              </h3>
              <button
                type="button"
                onClick={clearAssistantHistory}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#64766C] hover:text-[#E76F51]"
              >
                <Trash2 className="w-3.5 h-3.5" /> {t('common.clear')}
              </button>
            </div>

            {lastAssistantMsg && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center rounded-2xl bg-[#F2F6F3] dark:bg-slate-900/60 border border-[#DCE7E0] dark:border-slate-700 p-4">
                <div className="md:col-span-4">
                  <WeatherScene3D environment={activeEnvironment} className="h-40 w-full" />
                </div>
                <div className="md:col-span-8 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#238B62]">
                      {lastAssistantMsg.location_context || lastAssistantMsg.location || activeLocation}
                    </span>
                    <ReadAloudButton
                      id="featured-assistant-audio"
                      text={lastAssistantMsg.text || lastAssistantMsg.content}
                      speechHook={speechHook}
                    />
                  </div>
                  <p className="text-sm text-[#193D31] dark:text-slate-100 whitespace-pre-wrap">
                    {lastAssistantMsg.text || lastAssistantMsg.content}
                  </p>
                </div>
              </div>
            )}

            <div className="space-y-3 max-h-[420px] overflow-y-auto pe-1">
              {assistantMessages.map((msg) => {
                const isUser = msg.role === 'user';
                const body = msg.text || msg.content;
                return (
                  <div key={msg.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[88%] rounded-2xl p-4 text-sm leading-relaxed ${
                        isUser
                          ? 'bg-[#238B62] text-white'
                          : 'bg-[#F2F6F3] dark:bg-slate-900/75 border border-[#DCE7E0] dark:border-slate-700 text-[#193D31] dark:text-slate-100'
                      }`}
                    >
                      <div className="whitespace-pre-wrap">{body}</div>
                      {!isUser && (
                        <div className="mt-3 pt-2 border-t border-[#DCE7E0] flex flex-wrap items-center justify-between gap-2 text-xs text-[#64766C]">
                          <div className="flex flex-wrap items-center gap-2">
                            {msg.risk_summary?.overall_level && <RiskBadge level={msg.risk_summary.overall_level} />}
                            {msg.data_sources?.length > 0 && (
                              <span className="inline-flex items-center gap-1">
                                <Database className="w-3.5 h-3.5 text-[#238B62]" /> {msg.data_sources[0]}
                              </span>
                            )}
                          </div>
                          <ReadAloudButton
                            id={`msg-${msg.id}`}
                            text={body}
                            compact
                            speechHook={speechHook}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {assistantLoading && (
                <div className="flex items-center gap-2 text-sm text-[#238B62] font-semibold">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {t('common.loading')}
                </div>
              )}

              {assistantError && (
                <div className="rounded-xl bg-[#FEEAE5] border border-[#F6BFB1] px-4 py-2.5 text-xs text-[#9F2E1A]">
                  {assistantError}
                </div>
              )}
              <div ref={bottomRef} />
            </div>
          </div>
        </div>

        {showAgentPanel && (
          <div className="lg:col-span-4">
            <AgentActivityPanel trace={assistantTrace} isRunning={assistantLoading} />
          </div>
        )}
      </div>
    </div>
  );
}
