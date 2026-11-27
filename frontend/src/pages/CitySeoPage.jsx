import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CloudLightning } from 'lucide-react';
import { useWeather } from '../context/WeatherContext';
import { DynamicWeatherBackground } from '../components/DynamicWeatherBackground';
import { WeatherHero } from '../components/WeatherHero';
import { ForecastTimeline } from '../components/ForecastTimeline';
import { LocalLanguageSelector } from '../components/LocalLanguageSelector';

export function CitySeoPage() {
  const { city } = useParams();
  const { weatherBundle, loadWeatherData, loadingWeather } = useWeather();

  const cityName = decodeURIComponent(city || 'Hyderabad').replace(/-/g, ' ');

  useEffect(() => {
    document.title = `${cityName} Live Weather & Forecast — WeatherGPT`;
    loadWeatherData({ location: cityName });
  }, [cityName]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <DynamicWeatherBackground>
      <header className="wg-glass border-b border-[#D9EAE0]">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
          <Link to="/explore" className="inline-flex items-center gap-2 text-sm font-bold text-[#183A30]">
            <ArrowLeft className="w-4 h-4 text-[#21865B]" />
            <CloudLightning className="w-5 h-5 text-[#21865B]" />
            WeatherGPT
          </Link>
          <div className="flex items-center gap-2.5">
            <LocalLanguageSelector compact />
            <Link to="/auth" className="px-4 py-2 rounded-xl bg-[#21865B] text-white text-xs font-semibold">
              Open Full App
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8 space-y-6">
        {loadingWeather && !weatherBundle ? (
          <div className="wg-card rounded-3xl p-10 text-center text-sm text-[#71827B]">
            Loading live forecast for {cityName}...
          </div>
        ) : (
          <>
            <WeatherHero current={weatherBundle?.current} />
            <div className="wg-card rounded-3xl p-5 space-y-3">
              <h2 className="text-sm font-display font-bold text-[#183A30]">
                Hourly Weather Timeline — {weatherBundle?.current?.location_name || cityName}
              </h2>
              <ForecastTimeline hourly={weatherBundle?.hourly || []} />
            </div>
          </>
        )}
      </main>
    </DynamicWeatherBackground>
  );
}
