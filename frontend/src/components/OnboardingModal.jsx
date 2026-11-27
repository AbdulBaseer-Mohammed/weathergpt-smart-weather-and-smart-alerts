import { useState } from 'react';
import { Volume2, X } from 'lucide-react';
import { useWeather } from '../context/WeatherContext';
import { useSpeech } from '../hooks/useSpeech';
import { WeatherScene3D } from './WeatherScene3D';

const STEPS = [
  {
    variant: 'sun',
    en: 'Welcome to WeatherGPT. Your weather assistant.',
    hi: 'WeatherGPT में आपका स्वागत है। यह आपका मौसम सहायक है।',
    te: 'WeatherGPT కి స్వాగతం. ఇది మీ వాతావరణ సహాయకుడు.',
  },
  {
    variant: 'location',
    en: 'Choose your location to see local weather.',
    hi: 'अपने गाँव या शहर का मौसम देखने के लिए स्थान चुनें।',
    te: 'మీ ప్రాంతపు వాతావరణాన్ని చూడటానికి మీ ఊరిని ఎంచుకోండి.',
  },
  {
    variant: 'microphone',
    en: 'Speak to WeatherGPT in your language.',
    hi: 'अपनी भाषा में WeatherGPT से बोलकर सवाल पूछें।',
    te: 'మీ భాషలో WeatherGPT తో మాట్లాడి అడగండి.',
  },
  {
    variant: 'calendar',
    en: 'Plan your activities and receive weather reminders.',
    hi: 'अपने काम की योजना बनाएं और समय पर मौसम अलर्ट पाएं।',
    te: 'మీ పనులను ప్లాన్ చేసుకుని వాతావరణ రిమైండర్లు పొందండి.',
  },
  {
    variant: 'alert',
    en: 'Receive important weather warnings.',
    hi: 'जरूरी मौसम चेतावनियां और सुरक्षा सलाह तुरंत पाएं।',
    te: 'ముఖ్యమైన వాతావరణ హెచ్చరికలను వెంటనే పొందండి.',
  },
];

export function OnboardingModal() {
  const { onboardingOpen, completeOnboarding, language } = useWeather();
  const { speak, speechSynthesisSupported } = useSpeech(language);
  const [step, setStep] = useState(0);

  if (!onboardingOpen) return null;

  const current = STEPS[step];
  const text = current[language] || current.en;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#183A30]/55 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="WeatherGPT Guided Onboarding"
    >
      <div className="wg-card rounded-[2rem] max-w-md w-full p-6 space-y-5 shadow-elevated bg-white dark:bg-[#132622]">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-[#21865B] bg-[#E9F7EF] px-3 py-1 rounded-full">
            Step {step + 1} of {STEPS.length}
          </span>
          <button
            onClick={completeOnboarding}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-[#53675D] hover:text-[#183A30] min-h-[40px]"
          >
            Skip <X className="w-4 h-4" />
          </button>
        </div>

        <WeatherScene3D variant={current.variant} className="h-56 w-full" />

        <div className="text-center space-y-3">
          <p className="font-display text-xl font-extrabold text-[#183A30] dark:text-white leading-snug">
            {text}
          </p>

          {speechSynthesisSupported && (
            <button
              type="button"
              onClick={() => speak(text, `onboarding-${step}`)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#EAF5FC] text-[#183A30] text-sm font-bold border border-[#75C8EA]/50 min-h-[48px]"
            >
              <Volume2 className="w-5 h-5 text-[#21865B]" />
              Listen
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 pt-2">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="px-5 py-3 rounded-xl bg-[#F5FAF6] border border-[#DCE9DF] text-[#183A30] font-bold text-sm disabled:opacity-40 min-h-[48px]"
          >
            Back
          </button>

          {step < STEPS.length - 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => s + 1)}
              className="flex-1 px-5 py-3 rounded-xl bg-[#21865B] hover:bg-[#176645] text-white font-bold text-sm min-h-[48px]"
            >
              Next
            </button>
          ) : (
            <button
              type="button"
              onClick={completeOnboarding}
              className="flex-1 px-5 py-3 rounded-xl bg-[#21865B] hover:bg-[#176645] text-white font-bold text-sm min-h-[48px]"
            >
              Get Started
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
