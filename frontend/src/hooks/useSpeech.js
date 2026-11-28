import { useCallback, useEffect, useRef, useState } from 'react';
import { LANGUAGES } from '../utils/i18n';

export function useSpeech(language = 'en') {
  const [isListening, setIsListening] = useState(false);
  const [speakingId, setSpeakingId] = useState(null);
  const [micPermission, setMicPermission] = useState('prompt'); // prompt | granted | denied | unsupported
  const [speechError, setSpeechError] = useState('');
  const recognitionRef = useRef(null);
  const lastSpokenRef = useRef({ text: '', id: 'default' });

  const speechLang = LANGUAGES.find((l) => l.code === language)?.speechLang || 'en-IN';
  const speechRecognitionSupported =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  const speechSynthesisSupported =
    typeof window !== 'undefined' && Boolean(window.speechSynthesis);

  useEffect(() => {
    if (!speechRecognitionSupported) {
      setMicPermission('unsupported');
      return;
    }
    if (navigator?.permissions?.query) {
      navigator.permissions
        .query({ name: 'microphone' })
        .then((res) => {
          setMicPermission(res.state);
          res.onchange = () => setMicPermission(res.state);
        })
        .catch(() => {});
    }
  }, [speechRecognitionSupported]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore cleanup stop errors
        }
      }
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const startListening = useCallback(
    (onTranscript) => {
      const SpeechRec = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
      if (!SpeechRec) {
        setMicPermission('unsupported');
        setSpeechError('Voice input is not supported in this browser. Please type your question.');
        return false;
      }

      if (isListening && recognitionRef.current) {
        recognitionRef.current.stop();
        setIsListening(false);
        return true;
      }

      setSpeechError('');
      try {
        const recognition = new SpeechRec();
        recognition.lang = speechLang;
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;

        recognition.onstart = () => {
          setIsListening(true);
          setMicPermission('granted');
        };
        recognition.onend = () => setIsListening(false);
        recognition.onerror = (evt) => {
          setIsListening(false);
          if (evt?.error === 'not-allowed' || evt?.error === 'service-not-allowed') {
            setMicPermission('denied');
            setSpeechError('Microphone permission denied. Enable mic access in browser settings.');
          } else if (evt?.error === 'no-speech') {
            setSpeechError('No speech detected. Tap the microphone and speak clearly.');
          } else if (evt?.error) {
            setSpeechError(`Voice input error: ${evt.error}`);
          }
        };
        recognition.onresult = (event) => {
          const text = event.results?.[0]?.[0]?.transcript || '';
          if (text && onTranscript) {
            onTranscript(text);
          }
        };

        recognitionRef.current = recognition;
        recognition.start();
        return true;
      } catch {
        setIsListening(false);
        setSpeechError('Could not start microphone capture.');
        return false;
      }
    },
    [isListening, speechLang]
  );

  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId(null);
  }, []);

  const speak = useCallback(
    (text, id = 'default', forceReplay = false) => {
      if (typeof window === 'undefined' || !window.speechSynthesis || !text) return false;
      if (!forceReplay && speakingId === id) {
        window.speechSynthesis.cancel();
        setSpeakingId(null);
        return false;
      }
      window.speechSynthesis.cancel();
      const cleaned = text.replace(/[*_`#]/g, '');
      const utterance = new SpeechSynthesisUtterance(cleaned);
      utterance.lang = speechLang;
      utterance.rate = 1.0;

      const voices = window.speechSynthesis.getVoices?.() || [];
      const exactVoice =
        voices.find((v) => v.lang?.toLowerCase() === speechLang.toLowerCase()) ||
        voices.find((v) => v.lang?.toLowerCase().startsWith(language.toLowerCase()));
      if (exactVoice) {
        utterance.voice = exactVoice;
      }

      utterance.onend = () => setSpeakingId(null);
      utterance.onerror = () => setSpeakingId(null);
      lastSpokenRef.current = { text: cleaned, id };
      setSpeakingId(id);
      window.speechSynthesis.speak(utterance);
      return true;
    },
    [speakingId, speechLang, language]
  );

  const replayLast = useCallback(() => {
    if (!lastSpokenRef.current.text) return false;
    return speak(lastSpokenRef.current.text, lastSpokenRef.current.id, true);
  }, [speak]);

  return {
    isListening,
    speakingId,
    isSpeaking: Boolean(speakingId),
    micPermission,
    speechError,
    speechRecognitionSupported,
    speechSynthesisSupported,
    startListening,
    speak,
    stopSpeaking,
    replayLast,
  };
}
