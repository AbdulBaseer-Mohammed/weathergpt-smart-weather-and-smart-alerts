import { useCallback, useEffect, useRef, useState } from 'react';

export const SPEECH_LOCALE_MAP = {
  en: 'en-IN',
  hi: 'hi-IN',
  te: 'te-IN',
  ur: 'ur-IN',
};

const LANG_PREFIX_MAP = {
  en: ['en-in', 'en-gb', 'en-us', 'en'],
  hi: ['hi-in', 'hi'],
  te: ['te-in', 'te'],
  ur: ['ur-in', 'ur-pk', 'ur'],
};

function stripMarkdownForSpeech(text) {
  return String(text || '')
    .replace(/[*_`>#~]/g, ' ')
    .replace(/\[(.*?)\]\(.*?\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

export function selectBestVoice(voices, language = 'en', preferredVoiceName = '') {
  if (!Array.isArray(voices) || voices.length === 0) {
    return { voice: null, fallbackNote: '' };
  }

  if (preferredVoiceName) {
    const manual = voices.find((v) => v.name === preferredVoiceName);
    if (manual) {
      return { voice: manual, fallbackNote: '' };
    }
  }

  const priorities = LANG_PREFIX_MAP[language] || LANG_PREFIX_MAP.en;
  for (const prefix of priorities) {
    const match = voices.find((v) => v.lang?.toLowerCase() === prefix) ||
      voices.find((v) => v.lang?.toLowerCase().startsWith(prefix));
    if (match) {
      let fallbackNote = '';
      if (language === 'ur' && match.lang?.toLowerCase().startsWith('ur-pk')) {
        fallbackNote = 'Using ur-PK voice because ur-IN is unavailable in this browser.';
      }
      return { voice: match, fallbackNote };
    }
  }

  return {
    voice: null,
    fallbackNote: `No native ${SPEECH_LOCALE_MAP[language] || language} speech voice found in this browser.`,
  };
}

export function useSpeech(language = 'en', speechPrefs = {}) {
  const [isListening, setIsListening] = useState(false);
  const [speakingId, setSpeakingId] = useState(null);
  const [isPaused, setIsPaused] = useState(false);
  const [micPermission, setMicPermission] = useState('unknown');
  const [speechError, setSpeechError] = useState('');
  const [voices, setVoices] = useState([]);
  const [hasSpokenIds, setHasSpokenIds] = useState({});
  const recognitionRef = useRef(null);
  const lastSpokenRef = useRef({ text: '', id: null, options: {} });

  const speechLang = SPEECH_LOCALE_MAP[language] || 'en-IN';
  const speechRate = Number(speechPrefs?.speechSpeed || 1.0);
  const preferredVoiceName = speechPrefs?.preferredVoice || '';

  const speechRecognitionSupported =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  const speechSynthesisSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    if (!speechSynthesisSupported) return undefined;
    const loadVoices = () => {
      try {
        const list = window.speechSynthesis.getVoices() || [];
        setVoices(list);
      } catch {
        setVoices([]);
      }
    };
    loadVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
    };
  }, [speechSynthesisSupported]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort?.();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, []);

  const { voice: selectedVoice, fallbackNote: voiceFallbackNote } = selectBestVoice(
    voices,
    language,
    preferredVoiceName
  );

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop?.();
    } catch {
      // Ignore stop errors
    }
    setIsListening(false);
  }, []);

  const startListening = useCallback(
    (onTranscriptOrOptions, extraOptions = {}) => {
      const options =
        typeof onTranscriptOrOptions === 'function'
          ? { onResult: onTranscriptOrOptions, ...extraOptions }
          : onTranscriptOrOptions || {};

      const SpeechRec =
        typeof window !== 'undefined' &&
        (window.SpeechRecognition || window.webkitSpeechRecognition);

      if (!SpeechRec) {
        const msg = 'Voice recognition is unavailable in this browser. Please type your query.';
        setSpeechError(msg);
        options.onError?.('unsupported', msg);
        return false;
      }

      try {
        recognitionRef.current?.abort?.();
      } catch {
        // Ignore abort errors
      }

      setSpeechError('');
      const recognition = new SpeechRec();
      recognitionRef.current = recognition;
      const targetLang = SPEECH_LOCALE_MAP[options.langOverride || language] || speechLang;
      recognition.lang = targetLang;
      recognition.interimResults = Boolean(options.onInterim);
      recognition.continuous = Boolean(options.continuous);
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        setIsListening(true);
        setMicPermission('granted');
        options.onStart?.();
      };

      recognition.onresult = (event) => {
        let interim = '';
        let finalText = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const text = result?.[0]?.transcript || '';
          if (result.isFinal) {
            finalText += text;
          } else {
            interim += text;
          }
        }
        if (interim && options.onInterim) {
          options.onInterim(interim.trim());
        }
        const combined = (finalText || event.results?.[0]?.[0]?.transcript || '').trim();
        if (finalText && options.onResult) {
          options.onResult(finalText.trim());
        } else if (!recognition.interimResults && combined && options.onResult) {
          options.onResult(combined);
        }
      };

      recognition.onerror = (event) => {
        const code = event?.error || 'unknown';
        let msg = 'Voice recognition could not understand audio. Please try typing.';
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          setMicPermission('denied');
          msg = 'Microphone permission denied. Please enable mic access in browser settings.';
        } else if (code === 'language-not-supported') {
          msg = `Speech recognition for ${targetLang} is unsupported in this browser. Please type your search.`;
        } else if (code === 'no-speech') {
          msg = 'No speech detected. Please speak clearly or type your search.';
        } else if (code === 'audio-capture') {
          msg = 'No microphone detected on this device.';
        }
        if (code !== 'aborted') {
          setSpeechError(msg);
          options.onError?.(code, msg);
        }
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
        options.onEnd?.();
      };

      try {
        recognition.start();
        return true;
      } catch {
        setIsListening(false);
        const msg = 'Could not start microphone listening. Please try again.';
        setSpeechError(msg);
        options.onError?.('start-failed', msg);
        return false;
      }
    },
    [language, speechLang]
  );

  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId(null);
    setIsPaused(false);
  }, []);

  const pauseSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.pause();
      setIsPaused(true);
    }
  }, []);

  const resumeSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.resume();
      setIsPaused(false);
    }
  }, []);

  const speak = useCallback(
    (text, id = 'default', forceOrOptions = false) => {
      if (!speechSynthesisSupported) {
        setSpeechError('Text-to-speech is unavailable in this browser.');
        return false;
      }
      const opts =
        typeof forceOrOptions === 'boolean'
          ? { force: forceOrOptions }
          : forceOrOptions || {};
      const cleaned = stripMarkdownForSpeech(text);
      if (!cleaned) return false;

      if (speakingId === id && !opts.force) {
        window.speechSynthesis.cancel();
        setSpeakingId(null);
        setIsPaused(false);
        return false;
      }

      window.speechSynthesis.cancel();
      setIsPaused(false);

      const utterance = new SpeechSynthesisUtterance(cleaned);
      const { voice, fallbackNote } = selectBestVoice(
        voices.length ? voices : window.speechSynthesis.getVoices(),
        language,
        opts.voiceName || preferredVoiceName
      );

      utterance.lang = voice?.lang || speechLang;
      utterance.rate = Math.min(1.5, Math.max(0.7, Number(opts.rate || speechRate || 1.0)));
      if (voice) {
        utterance.voice = voice;
      }
      if (fallbackNote && !voice) {
        setSpeechError(fallbackNote);
      } else {
        setSpeechError('');
      }

      utterance.onend = () => {
        setSpeakingId(null);
        setIsPaused(false);
        setHasSpokenIds((prev) => ({ ...prev, [id]: true }));
      };
      utterance.onerror = () => {
        setSpeakingId(null);
        setIsPaused(false);
      };

      lastSpokenRef.current = { text: cleaned, id, options: opts };
      setSpeakingId(id);
      window.speechSynthesis.speak(utterance);
      return true;
    },
    [
      speechSynthesisSupported,
      speakingId,
      voices,
      language,
      preferredVoiceName,
      speechLang,
      speechRate,
    ]
  );

  const replayLast = useCallback(() => {
    if (!lastSpokenRef.current.text) return false;
    return speak(lastSpokenRef.current.text, lastSpokenRef.current.id, {
      ...lastSpokenRef.current.options,
      force: true,
    });
  }, [speak]);

  return {
    isListening,
    speakingId,
    isSpeaking: Boolean(speakingId),
    isPaused,
    hasSpokenIds,
    micPermission,
    speechError,
    clearSpeechError: () => setSpeechError(''),
    speechRecognitionSupported,
    speechSynthesisSupported,
    speechLang,
    availableVoices: voices,
    selectedVoice,
    voiceFallbackNote,
    startListening,
    stopListening,
    speak,
    pauseSpeaking,
    resumeSpeaking,
    stopSpeaking,
    replayLast,
  };
}
