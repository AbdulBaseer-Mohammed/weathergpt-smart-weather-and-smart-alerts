import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Calendar, Mic, Search, Share2, Umbrella } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useWeather } from '../context/WeatherContext';
import { useSpeech } from '../hooks/useSpeech';
import { WeatherIcon } from '../components/WeatherIcon';
import { getSimpleWeatherPhrase } from '../theme/tokens';
import { LocalLanguageSelector } from '../components/LocalLanguageSelector';
import { ReadAloudButton } from '../components/ReadAloudButton';

import { ConsumerBillingSection } from '../components/ConsumerBillingSection';

export function CustomerModePage() {
  const { t } = useTranslation();
  const { activeLocation, weatherBundle, alerts, language, dir, speechPrefs, selectLocation } = useWeather();
  const speechHook = useSpeech(language, speechPrefs);
  const { isListening, speechRecognitionSupported, startListening } = speechHook;
  const navigate = useNavigate();
  const [cityInput, setCityInput] = useState('');

  const cur = weatherBundle?.current;
  const simpleAdvice = getSimpleWeatherPhrase(cur, language);

  const handleVoiceQuestion = () => {
    startListening((transcript) => {
      navigate(`/assistant?q=${encodeURIComponent(transcript)}`);
    });
  };

  const customerSpeechText = cur
    ? `${cur.location_name}: ${cur.temperature_c}°C, ${cur.condition_text}. ${simpleAdvice}`
    : '';

  return (
    <div className="max-w-4xl mx-auto space-y-6" dir={dir}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="px-3 py-1 rounded-full bg-[#EAF2ED] text-[#238B62] text-xs font-bold">
            {t('dashboard.simpleViewBtn')}
          </span>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#193D31] dark:text-white mt-1">
            {cur?.location_name || activeLocation}
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ReadAloudButton id="customer-summary" text={customerSpeechText} compact speechHook={speechHook} />
          <LocalLanguageSelector />
        </div>
      </div>

      {/* Large Easy City Search + Voice Button */}
      <div className="wg-card rounded-3xl p-4 flex flex-wrap gap-3 items-center">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (cityInput.trim()) selectLocation(cityInput.trim());
          }}
          className="flex-1 min-w-[210px] flex gap-2"
        >
          <div className="relative flex-1">
            <Search className="w-5 h-5 text-[#71827B] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={cityInput}
              onChange={(e) => setCityInput(e.target.value)}
              placeholder={`Search your town or city (currently ${activeLocation})...`}
              className="w-full pl-11 pr-4 py-3 rounded-2xl bg-[#F7FBF8] border border-[#D9EAE0] text-base text-[#183A30] focus:border-[#21865B] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-3 rounded-2xl bg-[#21865B] hover:bg-[#176645] text-white font-bold text-sm"
          >
            Check
          </button>
        </form>

        {speechRecognitionSupported && (
          <button
            onClick={handleVoiceQuestion}
            className={`inline-flex items-center gap-2 px-4 py-3 rounded-2xl font-bold text-sm border ${
              isListening
                ? 'bg-rose-50 border-rose-300 text-rose-700'
                : 'bg-[#EAF5FC] border-[#75C8EA]/50 text-[#183A30]'
            }`}
          >
            <Mic className="w-5 h-5 text-[#21865B]" />
            {isListening ? 'Listening...' : 'Ask by Voice'}
          </button>
        )}
      </div>

      {/* Big Friendly Weather Summary Card */}
      {cur && (
        <div className="wg-card rounded-[2rem] p-6 sm:p-8 bg-gradient-to-br from-white via-[#F7FBF8] to-[#E9F7EF] space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-6">
            <div className="flex items-center gap-5">
              <div className="p-4 rounded-3xl bg-[#EAF5FC]">
                <WeatherIcon code={cur.weather_code} isDay={cur.is_day} className="w-16 h-16" />
              </div>
              <div>
                <p className="text-sm font-bold text-[#21865B]">{cur.location_name}</p>
                <p className="font-display text-5xl sm:text-6xl font-extrabold text-[#183A30]">
                  {cur.temperature_c}°C
                </p>
                <p className="text-lg font-semibold text-[#183A30]">{cur.condition_text}</p>
              </div>
            </div>

            <div className="space-y-2 text-sm text-[#183A30]">
              <p className="flex items-center gap-2 font-semibold">
                <Umbrella className="w-5 h-5 text-[#21865B]" />
                Rain Chance: {cur.rain_probability ?? 0}%
              </p>
              <p className="text-[#71827B]">Feels like {cur.feels_like_c}°C</p>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-[#D9EAE0] p-4 text-base font-semibold text-[#183A30]">
            {simpleAdvice}
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => navigate('/calendar')}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#21865B] text-white font-bold text-sm"
            >
              <Calendar className="w-4 h-4" /> Plan My Activity
            </button>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(`${cur.location_name} Weather: ${cur.temperature_c}°C, ${cur.condition_text}. ${simpleAdvice}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#EAF5FC] text-[#183A30] font-bold text-sm border border-[#75C8EA]/50"
            >
              <Share2 className="w-4 h-4 text-[#21865B]" /> Share on WhatsApp
            </a>
          </div>
        </div>
      )}

      {/* Simple Notification Cards */}
      <div className="wg-card rounded-3xl p-5 space-y-3">
        <h3 className="text-base font-display font-bold text-[#183A30] dark:text-white flex items-center gap-2">
          <Bell className="w-5 h-5 text-[#21865B]" />
          Your Weather Reminders ({alerts.length})
        </h3>
        {alerts.length === 0 ? (
          <p className="text-sm text-[#71827B]">Everything looks calm right now. No weather warnings active.</p>
        ) : (
          alerts.slice(0, 3).map((a) => (
            <div key={a.id} className="rounded-2xl bg-[#F7FBF8] border border-[#D9EAE0] p-4">
              <p className="font-bold text-sm text-[#183A30]">{a.title}</p>
              <p className="text-sm text-[#71827B] mt-1">{a.description}</p>
            </div>
          ))
        )}
      </div>

      {/* Consumer-Only Subscription & Upgrade */}
      <ConsumerBillingSection compact />
    </div>
  );
}
