import { Pause, Play, RotateCcw, Square, Volume2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useWeather } from '../context/WeatherContext';
import { useSpeech } from '../hooks/useSpeech';

export function ReadAloudButton({
  text,
  id = 'read-aloud',
  compact = false,
  showLabel = true,
  className = '',
  speechHook = null,
}) {
  const { t } = useTranslation();
  const { language, speechPrefs } = useWeather();
  const internalSpeech = useSpeech(language, speechPrefs);
  const {
    speakingId,
    isPaused,
    hasSpokenIds,
    speechSynthesisSupported,
    voiceFallbackNote,
    speak,
    pauseSpeaking,
    resumeSpeaking,
    stopSpeaking,
  } = speechHook || internalSpeech;

  const isThisActive = speakingId === id;
  const hasReplayed = Boolean(hasSpokenIds?.[id]);
  const disabled = !speechSynthesisSupported || !String(text || '').trim();

  if (!speechSynthesisSupported) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#EAF2ED] border border-[#DCE7E0] text-xs font-semibold text-[#64766C] ${className}`}
        title={t('common.noVoiceWarning')}
      >
        <Volume2 className="w-3.5 h-3.5 shrink-0" />
        {showLabel && <span>{t('common.unavailable')}</span>}
      </span>
    );
  }

  return (
    <div
      className={`inline-flex flex-wrap items-center gap-1.5 ${className}`}
      title={voiceFallbackNote || t('common.listen')}
    >
      {!isThisActive ? (
        <>
          <button
            type="button"
            disabled={disabled}
            onClick={() => speak(text, id, true)}
            className={`inline-flex items-center gap-1.5 rounded-xl font-bold border transition-colors disabled:opacity-50 ${
              compact ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-xs sm:text-sm'
            } bg-[#EAF2ED] hover:bg-[#238B62] hover:text-white text-[#193D31] border-[#DCE7E0]`}
            aria-label={t('common.play')}
          >
            <Volume2 className="w-4 h-4 shrink-0" />
            {showLabel && <span>{t('common.listen')}</span>}
          </button>
          {hasReplayed && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => speak(text, id, true)}
              className="p-2 rounded-xl bg-white hover:bg-[#EAF2ED] text-[#193D31] border border-[#DCE7E0] transition-colors"
              aria-label={t('common.replay')}
              title={t('common.replay')}
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </>
      ) : (
        <>
          <button
            type="button"
            onClick={() => (isPaused ? resumeSpeaking() : pauseSpeaking())}
            className={`inline-flex items-center gap-1.5 rounded-xl font-bold border transition-colors ${
              compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-xs sm:text-sm'
            } bg-[#238B62] text-white border-[#238B62]`}
            aria-label={isPaused ? t('common.resume') : t('common.pause')}
          >
            {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            {showLabel && <span>{isPaused ? t('common.resume') : t('common.pause')}</span>}
          </button>
          <button
            type="button"
            onClick={stopSpeaking}
            className={`inline-flex items-center gap-1.5 rounded-xl font-bold border transition-colors ${
              compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-xs sm:text-sm'
            } bg-[#FEEAE5] hover:bg-[#E76F51] hover:text-white text-[#9F2E1A] border-[#F6BFB1]`}
            aria-label={t('common.stop')}
          >
            <Square className="w-3.5 h-3.5 fill-current" />
            {showLabel && <span>{t('common.stop')}</span>}
          </button>
        </>
      )}
    </div>
  );
}
