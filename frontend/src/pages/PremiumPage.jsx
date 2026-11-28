import { useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  CalendarCheck,
  Crown,
  FileSpreadsheet,
  Globe2,
  ShieldCheck,
  Sliders,
} from 'lucide-react';
import { weatherApi } from '../services/api';
import { useWeather } from '../context/WeatherContext';
import { PremiumFeatureCard } from '../components/PremiumFeatureCard';

import { ConsumerBillingSection } from '../components/ConsumerBillingSection';

export function PremiumPage() {
  const { savedLocations } = useWeather();
  const [comparisons, setComparisons] = useState([]);

  useEffect(() => {
    const cities = savedLocations.length > 0
      ? savedLocations.slice(0, 3).map((l) => l.city_name)
      : ['Hyderabad', 'Mumbai', 'Bengaluru'];
    Promise.all(cities.map((c) => weatherApi.current({ location: c }).catch(() => null))).then(
      (res) => setComparisons(res.filter(Boolean))
    );
  }, [savedLocations]);

  return (
    <div className="space-y-6">
      <div className="wg-card rounded-3xl p-6 lg:p-8 bg-gradient-to-br from-white via-[#F7FBF8] to-[#E9F7EF] border-[#21865B]/30">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#21865B] text-white text-xs font-bold">
              <Crown className="w-3.5 h-3.5" /> WeatherGPT Premium
            </span>
            <h2 className="font-display text-3xl font-extrabold text-[#183A30]">
              Precision Intelligence for Planners & Organizers
            </h2>
            <p className="text-sm text-[#71827B]">
              Unlock multi-location comparisons, deeper event impact analytics, and custom forecast assessments. Essential emergency alerts and safety information are always free for everyone.
            </p>
          </div>

          <div className="rounded-2xl bg-white border border-[#D9EAE0] p-4 text-center min-w-[180px]">
            <p className="text-xs text-[#71827B] font-semibold">Safety Guarantee</p>
            <p className="text-sm font-bold text-[#21865B] mt-1 flex items-center justify-center gap-1">
              <ShieldCheck className="w-4 h-4" /> Emergency Alerts Always Free
            </p>
          </div>
        </div>
      </div>

      {/* Live Multi-Location Comparison Preview */}
      <div className="wg-card rounded-3xl p-5 space-y-4">
        <h3 className="text-sm font-display font-bold text-[#183A30] dark:text-white flex items-center gap-2">
          <Globe2 className="w-4 h-4 text-[#21865B]" />
          Multi-Location Live Comparison
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {comparisons.map((c) => (
            <div key={c.location_name} className="rounded-2xl bg-[#F7FBF8] dark:bg-slate-900/60 border border-[#D9EAE0] dark:border-slate-700 p-4 space-y-1">
              <p className="text-sm font-bold text-[#183A30] dark:text-white">{c.location_name}</p>
              <p className="text-2xl font-display font-extrabold text-[#21865B]">{c.temperature_c}°C</p>
              <p className="text-xs text-[#71827B] dark:text-slate-400">
                {c.condition_text} • Rain {c.rain_probability ?? 0}% • Wind {c.wind_speed_kmh} km/h
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <PremiumFeatureCard
          icon={Activity}
          title="Advanced Weather Intelligence"
          description="Deep multi-agent synthesis across atmospheric pressure, UV, humidity heat index, and convective storm signals."
        />
        <PremiumFeatureCard
          icon={FileSpreadsheet}
          title="Detailed Event Impact Reports"
          description="Downloadable organizer reports with risk breakdowns, guest counts, and backup venue triggers."
        />
        <PremiumFeatureCard
          icon={Globe2}
          title="Multi-Location Comparison"
          description="Compare live conditions and forecast risk across multiple venues or travel stops side by side."
        />
        <PremiumFeatureCard
          icon={CalendarCheck}
          title="Premium Weather Calendar"
          description="Unlimited event monitoring, alternative window evaluation, and organizer QR invitations."
        />
        <PremiumFeatureCard
          icon={Sliders}
          title="Configurable Forecast Assessments"
          description="Fine-tune rain, wind, heat, and custom advance reminder rules per activity category."
        />
        <PremiumFeatureCard
          icon={BarChart3}
          title="Advanced Weather Analytics"
          description="Interactive 24-hour and 7-day trend comparisons designed for professionals and event hosts."
        />
      </div>

      {/* Consumer-Only Razorpay Plans, Checkout & Billing History */}
      <ConsumerBillingSection />
    </div>
  );
}
