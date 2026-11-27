import { useCallback, useEffect, useRef, useState } from 'react';
import { LANGUAGES } from '../utils/i18n';

export function useSpeech(language = 'en') {
  const [isListening, setIsListening] = useState(false);
  const [speakingId, setSpeakingId] = useState(null);
  const recognitionRef = useRef(null);

  const speechLang = LANGUAGES.find((l) => l.code === language)?.speechLang || 'en-IN';
  const speechRecognitionSupported =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  const speechSynthesisSupported =
    typeof window !== 'undefined' && Boolean(window.speechSynthesis);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const startListening = useCallback(
    (onTranscript) => {
      const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SpeechRec) return;

      if (isListening && recognitionRef.current) {
        recognitionRef.current.stop();
        setIsListening(false);
        return;
      }

      const recognition = new SpeechRec();
      recognition.lang = speechLang;
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => setIsListening(true);
      recognition.onend = () => setIsListening(false);
      recognition.onerror = () => setIsListening(false);
      recognition.onresult = (event) => {
        const text = event.results?.[0]?.[0]?.transcript || '';
        if (text && onTranscript) {
          onTranscript(text);
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    },
    [isListening, speechLang]
  );

  const speak = useCallback(
    (text, id = 'default') => {
      if (!window.speechSynthesis) return;
      if (speakingId === id) {
        window.speechSynthesis.cancel();
        setSpeakingId(null);
        return;
      }
      window.speechSynthesis.cancel();
      const cleaned = text.replace(/[*_`#]/g, '');
      const utterance = new SpeechSynthesisUtterance(cleaned);
      utterance.lang = speechLang;
      utterance.rate = 1.0;
      utterance.onend = () => setSpeakingId(null);
      utterance.onerror = () => setSpeakingId(null);
      setSpeakingId(id);
      window.speechSynthesis.speak(utterance);
    },
    [speakingId, speechLang]
  );

  return {
    isListening,
    speakingId,
    speechRecognitionSupported,
    speechSynthesisSupported,
    startListening,
    speak,
  };
}
