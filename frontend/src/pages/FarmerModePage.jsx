import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CloudRain, Droplets, Sun, Tractor, Volume2, Wind } from 'lucide-react';
import { useWeather } from '../context/WeatherContext';
import { useSpeech } from '../hooks/useSpeech';
import { WeatherScene3D } from '../components/WeatherScene3D';
import { ForecastTimeline } from '../components/ForecastTimeline';
import { LocalLanguageSelector } from '../components/LocalLanguageSelector';

export function FarmerModePage() {
  const { activeLocation, activeEnvironment, weatherBundle, alerts, language } = useWeather();
  const { speak, speechSynthesisSupported } = useSpeech(language);
  const navigate = useNavigate();

  const cur = weatherBundle?.current;
  const hourly = weatherBundle?.hourly || [];
  const daily = weatherBundle?.daily || [];
  const tomorrow = daily[1] || daily[0];

  const [selectedTopic, setSelectedTopic] = useState('farm-work');

  const getAdvisoryText = (topic) => {
    const rainToday = cur?.rain_probability ?? 0;
    const rainTomorrow = tomorrow?.rain_probability_max ?? 0;
    const temp = cur?.temperature_c ?? 28;
    const wind = cur?.wind_speed_kmh ?? 12;
    const hum = cur?.humidity ?? 55;

    if (language === 'hi') {
      if (topic === 'rainfall') {
        return `आज बारिश की संभावना ${rainToday}% और कल ${rainTomorrow}% है। पानी जमा होने से बचाने के लिए खेत की नालियाँ जांच लें।`;
      }
      if (topic === 'heat') {
        return `वर्तमान तापमान ${temp}°C और आर्द्रता ${hum}% है। दोपहर में कड़ी धूप में काम कम करें और पानी साथ रखें।`;
      }
      if (topic === 'irrigation') {
        return rainTomorrow >= 50
          ? `कल बारिश की संभावना (${rainTomorrow}%) है। सिंचाई तय करने से पहले स्थानीय मौसम की जांच करें।`
          : `कल बारिश की संभावना कम (${rainTomorrow}%) है। सुबह के समय सिंचाई करना बेहतर रहेगा।`;
      }
      return `आज हवा की गति ${wind} किमी/घंटा और तापमान ${temp}°C है। सुबह और शाम के समय खेत का काम आरामदायक रहेगा।`;
    }

    if (language === 'te') {
      if (topic === 'rainfall') {
        return `ఈ రోజు వర్షం అవకాశం ${rainToday}% మరియు రేపు ${rainTomorrow}% ఉంది. పొలంలో నీరు నిల్వ కాకుండా కాలువలను పరిశీలించండి.`;
      }
      if (topic === 'heat') {
        return `ప్రస్తుత ఉష్ణోగ్రత ${temp}°C మరియు తేమ ${hum}% ఉంది. మధ్యాహ్నం ఎండ ఎక్కువగా ఉన్నప్పుడు నీడలో విశ్రాంతి తీసుకోండి.`;
      }
      if (topic === 'irrigation') {
        return rainTomorrow >= 50
          ? `రేపు వర్షం పడే అవకాశం (${rainTomorrow}%) ఉంది. నీరు పెట్టే ముందు స్థానిక పరిస్థితులను చూసుకోండి.`
          : `రేపు వర్షం అవకాశం తక్కువ (${rainTomorrow}%). ఉదయం వేళల్లో నీరు పెట్టడం మంచిది.`;
      }
      return `ప్రస్తుతం గాలి వేగం ${wind} కి.మీ./గం. మరియు ఉష్ణోగ్రత ${temp}°C. ఉదయం పనులకు వాతావరణం అనుకూలంగా ఉంది.`;
    }

    if (topic === 'rainfall') {
      return `Rain probability is ${rainToday}% today and ${rainTomorrow}% tomorrow. Check field drainage before heavy showers.`;
    }
    if (topic === 'heat') {
      return `Current temperature is ${temp}°C with ${hum}% humidity. Schedule heavy fieldwork in early morning or late afternoon and carry drinking water.`;
    }
    if (topic === 'irrigation') {
      return rainTomorrow >= 50
        ? `Rain is possible tomorrow (${rainTomorrow}% probability). Check local conditions before planning irrigation.`
        : `Rain chance tomorrow is low (${rainTomorrow}%). Morning irrigation is favorable with lower evaporation.`;
    }
    return `Current temperature is ${temp}°C, wind ${wind} km/h, humidity ${hum}%. Conditions are based on live Open-Meteo data.`;
  };

  const advisoryMessage = getAdvisoryText(selectedTopic);

  const cards = [
    { id: 'farm-work', label: 'Plan Farm Work', icon: Tractor },
    { id: 'rainfall', label: 'Check Rainfall', icon: CloudRain },
    { id: 'heat', label: 'Check Heat Conditions', icon: Sun },
    { id: 'irrigation', label: 'Plan Irrigation', icon: Droplets },
    { id: 'alerts', label: 'View Weather Alerts', icon: AlertTriangle, nav: '/alerts' },
  ];

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="px-3 py-1 rounded-full bg-[#E9F7EF] text-[#21865B] text-xs font-bold">
            FARMER MODE • {activeLocation}
          </span>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#183A30] dark:text-white mt-1">
            Friendly Farm Weather Guide
          </h2>
        </div>
        <LocalLanguageSelector />
      </div>

      {/* 3D Farm Scene + Key Farm Metrics */}
      <div className="wg-card rounded-[2rem] p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-5">
          <WeatherScene3D environment={activeEnvironment} variant="farm" className="h-60 w-full" />
        </div>

        <div className="lg:col-span-7 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-2xl bg-[#F5FAF6] border border-[#DCE9DF] p-3.5">
              <p className="text-xs font-semibold text-[#53675D]">Temperature</p>
              <p className="text-2xl font-display font-extrabold text-[#183A30] mt-1">{cur?.temperature_c ?? '--'}°C</p>
            </div>
            <div className="rounded-2xl bg-[#EAF5FC] border border-[#75C8EA]/40 p-3.5">
              <p className="text-xs font-semibold text-[#53675D]">Rain Chance</p>
              <p className="text-2xl font-display font-extrabold text-[#183A30] mt-1">{cur?.rain_probability ?? 0}%</p>
            </div>
            <div className="rounded-2xl bg-[#F5FAF6] border border-[#DCE9DF] p-3.5">
              <p className="text-xs font-semibold text-[#53675D]">Wind</p>
              <p className="text-2xl font-display font-extrabold text-[#183A30] mt-1">{cur?.wind_speed_kmh ?? '--'} <span className="text-xs font-normal">km/h</span></p>
            </div>
            <div className="rounded-2xl bg-[#E9F7EF] border border-[#DCE9DF] p-3.5">
              <p className="text-xs font-semibold text-[#53675D]">Humidity</p>
              <p className="text-2xl font-display font-extrabold text-[#183A30] mt-1">{cur?.humidity ?? '--'}%</p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#E9F7EF] border border-[#40A875]/40 p-4 flex items-center justify-between gap-3">
            <p className="text-base font-semibold text-[#183A30] leading-relaxed">{advisoryMessage}</p>
            {speechSynthesisSupported && (
              <button
                type="button"
                onClick={() => speak(advisoryMessage, `farmer-${selectedTopic}`)}
                className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white text-[#21865B] font-bold text-xs border border-[#DCE9DF] min-h-[48px]"
              >
                <Volume2 className="w-5 h-5" /> Listen
              </button>
            )}
          </div>

          <p className="text-xs text-[#53675D]">
            Weather advisory based on Open-Meteo forecast metrics. Always verify local field and soil conditions directly.
          </p>
        </div>
      </div>

      {/* 5 Large Activity Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {cards.map((c) => {
          const Icon = c.icon;
          const active = selectedTopic === c.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => (c.nav ? navigate(c.nav) : setSelectedTopic(c.id))}
              className={`wg-card wg-card-hover rounded-3xl p-4 text-left flex sm:flex-col items-center sm:items-start gap-3 min-h-[72px] ${
                active ? 'border-[#21865B] bg-[#E9F7EF]' : ''
              }`}
            >
              <div className="p-3 rounded-2xl bg-white border border-[#DCE9DF] text-[#21865B]">
                <Icon className="w-6 h-6" />
              </div>
              <div>
                <p className="font-display font-extrabold text-sm text-[#183A30] dark:text-white">{c.label}</p>
                {c.id === 'alerts' && (
                  <p className="text-xs text-[#53675D]">{alerts.length} active</p>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Hourly Forecast Strip */}
      <div className="wg-card rounded-3xl p-5 space-y-3">
        <h3 className="text-base font-display font-bold text-[#183A30] dark:text-white flex items-center gap-2">
          <Wind className="w-4 h-4 text-[#21865B]" />
          Hourly Farm Weather Outlook
        </h3>
        <ForecastTimeline hourly={hourly} />
      </div>
    </div>
  );
}
