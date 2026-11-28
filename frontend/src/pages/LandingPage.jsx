import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlarmClock,
  ArrowRight,
  Bot,
  Calendar,
  Check,
  ChevronDown,
  CloudLightning,
  CloudRain,
  Crown,
  Globe,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  Thermometer,
  Users,
  Wind,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useWeather } from '../context/WeatherContext';
import { DynamicWeatherBackground } from '../components/DynamicWeatherBackground';
import { WeatherGlobe3D } from '../components/WeatherGlobe3D';
import { WeatherHero } from '../components/WeatherHero';
import { LocalLanguageSelector } from '../components/LocalLanguageSelector';
import { PremiumFeatureCard } from '../components/PremiumFeatureCard';
import { FloatingAIAssistant } from '../components/FloatingAIAssistant';
import { getSimpleWeatherPhrase } from '../theme/tokens';
import { weatherApi } from '../services/api';

const AUDIENCES = [
  { title: 'Farmers', note: 'Spray timing, rainfall windows, heat & wind checks for crops.' },
  { title: 'Students', note: 'Morning commute & campus outdoor event readiness.' },
  { title: 'Families', note: 'Picnics, weddings, and weekend travel clarity.' },
  { title: 'Travelers', note: 'Visibility, highway wind, and rain disruption alerts.' },
  { title: 'Event Organizers', note: 'Host Mode guest QR invites, risk tracking & backup times.' },
  { title: 'Outdoor Workers', note: 'Heat-stress, UV exposure, and midday safety guidance.' },
  { title: 'Tech Professionals', note: 'LangGraph 4-agent orchestration grounded in Open-Meteo.' },
];

const FAQS = [
  {
    q: 'Does WeatherGPT invent or guess weather numbers?',
    a: 'Never. Every forecast, risk score, and AI answer is grounded in live Open-Meteo API telemetry and official IMD/NDMA feeds when accessible. Dates outside the forecast horizon are clearly marked "Forecast not yet available".',
  },
  {
    q: 'What is the difference between Customer Mode and Host Mode?',
    a: 'Customer Mode focuses on large, simple, everyday weather advice in English, Hindi, or Telugu. Host Mode adds event analytics, guest QR invitations, event monitoring, alternative times, and downloadable event reports.',
  },
  {
    q: 'Are emergency weather alerts free?',
    a: 'Yes. Essential emergency safety guidance, risk alerts, and official warning checks are always available to every user on the Free plan.',
  },
];

const SEO_CITIES = ['Hyderabad', 'Vijayawada', 'Mumbai', 'Bengaluru', 'Delhi', 'Chennai'];

export function LandingPage() {
  const { isAuthenticated } = useAuth();
  const { weatherBundle, riskAnalysis, activeEnvironment, language, selectLocation, loadingWeather } =
    useWeather();
  const navigate = useNavigate();

  const [cityQuery, setCityQuery] = useState('');
  const [cityResults, setCityResults] = useState([]);
  const [openFaq, setOpenFaq] = useState(0);
  const [orbOpen, setOrbOpen] = useState(false);

  const cur = weatherBundle?.current;
  const aiInsight = cur ? getSimpleWeatherPhrase(cur, language) : 'Fetching live Open-Meteo telemetry...';

  const handlePublicSearch = async (e) => {
    e.preventDefault();
    if (!cityQuery.trim()) return;
    const matches = await weatherApi.search(cityQuery.trim()).catch(() => []);
    setCityResults(matches);
    if (matches.length > 0) {
      await selectLocation(matches[0]);
    } else {
      await selectLocation(cityQuery.trim());
    }
  };

  return (
    <DynamicWeatherBackground>
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 wg-glass border-b border-[#D9EAE0] dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <Link to="/explore" className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-[#21865B] text-white flex items-center justify-center shadow-sm">
              <CloudLightning className="w-5 h-5" />
            </div>
            <div>
              <span className="font-display font-extrabold text-lg text-[#183A30] dark:text-white">
                WeatherGPT
              </span>
              <p className="text-[11px] text-[#53675D] dark:text-slate-400">
                Understand Weather. Predict Possibilities. Protect Tomorrow.
              </p>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-5 text-xs font-semibold text-[#183A30] dark:text-slate-200">
            <a href="#live-preview" className="hover:text-[#21865B]">Live Weather</a>
            <a href="#agents" className="hover:text-[#21865B]">AI Agents</a>
            <a href="#modes" className="hover:text-[#21865B]">Host & Customer</a>
            <a href="#pricing" className="hover:text-[#21865B]">Free & Premium</a>
            <a href="#faq" className="hover:text-[#21865B]">FAQ</a>
          </nav>

          <div className="flex items-center gap-2.5">
            <LocalLanguageSelector compact />
            <Link
              to={isAuthenticated ? '/dashboard' : '/auth'}
              className="px-4 py-2 rounded-xl bg-[#21865B] hover:bg-[#176645] text-white text-xs font-semibold transition-colors"
            >
              {isAuthenticated ? 'Open Dashboard' : 'Start Free'}
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-20">
        {/* 1. FUTURISTIC 3D DIGITAL GLOBE HERO */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-5">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#E9F7EF] text-[#21865B] text-xs font-bold border border-[#DCE9DF]">
              <Sparkles className="w-3.5 h-3.5" />
              WeatherGPT • Understand Weather. Predict Possibilities. Protect Tomorrow.
            </span>
            <h1 className="font-display text-4xl sm:text-5xl font-extrabold text-[#183A30] dark:text-white leading-tight">
              Weather Intelligence for a Smarter Tomorrow.
            </h1>
            <p className="text-base text-[#30483C] dark:text-slate-300 leading-relaxed">
              Experience intelligent weather forecasting, personalized alerts and smarter everyday decisions with WeatherGPT.
            </p>

            {/* Public City Lookup Bar */}
            <form onSubmit={handlePublicSearch} className="flex flex-wrap gap-2">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-4 h-4 text-[#53675D] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={cityQuery}
                  onChange={(e) => setCityQuery(e.target.value)}
                  placeholder="Enter any city or village (no signup needed)..."
                  className="w-full pl-10 pr-4 py-3 rounded-2xl bg-white/95 dark:bg-slate-900 border border-[#DCE9DF] dark:border-slate-700 text-sm text-[#183A30] dark:text-white focus:border-[#21865B] focus:outline-none shadow-sm min-h-[48px]"
                />
              </div>
              <button
                type="submit"
                disabled={loadingWeather}
                className="px-5 py-3 rounded-2xl bg-[#21865B] hover:bg-[#176645] text-white font-bold text-sm shadow-sm min-h-[48px]"
              >
                Check My Weather
              </button>
            </form>

            {cityResults.length > 1 && (
              <div className="flex flex-wrap gap-1.5">
                {cityResults.slice(0, 4).map((c, i) => (
                  <button
                    key={i}
                    onClick={() => selectLocation(c)}
                    className="px-3 py-1.5 rounded-full bg-white border border-[#DCE9DF] text-xs font-semibold text-[#183A30] hover:border-[#21865B]"
                  >
                    {c.name}, {c.admin1 || c.country}
                  </button>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() => navigate(isAuthenticated ? '/dashboard' : '/auth')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#EAF5FC] text-[#183A30] font-bold text-sm border border-[#75C8EA]/60 min-h-[48px]"
              >
                Explore WeatherGPT <ArrowRight className="w-4 h-4 text-[#21865B]" />
              </button>
              <button
                type="button"
                onClick={() => setOrbOpen(true)}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-white text-[#21865B] font-bold text-sm border border-[#21865B]/35 hover:bg-[#E9F7EF] min-h-[48px]"
              >
                <Bot className="w-4 h-4" /> Ask AI Assistant
              </button>
            </div>
          </div>

          {/* Right Side: Interactive 3D Weather Globe + Live Floating API Cards */}
          <div className="lg:col-span-6 relative">
            <div className="wg-card rounded-[2rem] p-4 sm:p-5 relative overflow-hidden">
              <div className="h-[340px] sm:h-[410px] w-full">
                <WeatherGlobe3D environment={activeEnvironment} interactive className="w-full h-full" />
              </div>

              {/* Floating Live API Telemetry Cards */}
              {cur && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-3">
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="rounded-2xl bg-white/90 dark:bg-slate-900/85 border border-[#DCE9DF] p-3 backdrop-blur-md"
                  >
                    <p className="text-[11px] font-bold text-[#53675D] flex items-center gap-1">
                      <Thermometer className="w-3.5 h-3.5 text-[#21865B]" /> Temp
                    </p>
                    <p className="font-display text-xl font-extrabold text-[#183A30] dark:text-white mt-0.5">
                      {cur.temperature_c ?? '--'}°C
                    </p>
                  </motion.div>

                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.05 }}
                    className="rounded-2xl bg-white/90 dark:bg-slate-900/85 border border-[#DCE9DF] p-3 backdrop-blur-md"
                  >
                    <p className="text-[11px] font-bold text-[#53675D] flex items-center gap-1">
                      <CloudRain className="w-3.5 h-3.5 text-[#75C8EA]" /> Rain Prob
                    </p>
                    <p className="font-display text-xl font-extrabold text-[#183A30] dark:text-white mt-0.5">
                      {cur.rain_probability ?? 0}%
                    </p>
                  </motion.div>

                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 }}
                    className="rounded-2xl bg-white/90 dark:bg-slate-900/85 border border-[#DCE9DF] p-3 backdrop-blur-md"
                  >
                    <p className="text-[11px] font-bold text-[#53675D] flex items-center gap-1">
                      <Wind className="w-3.5 h-3.5 text-[#21865B]" /> Wind
                    </p>
                    <p className="font-display text-xl font-extrabold text-[#183A30] dark:text-white mt-0.5">
                      {cur.wind_speed_kmh ?? '--'} <span className="text-xs font-normal">km/h</span>
                    </p>
                  </motion.div>

                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.15 }}
                    className="rounded-2xl bg-white/90 dark:bg-slate-900/85 border border-[#DCE9DF] p-3 backdrop-blur-md"
                  >
                    <p className="text-[11px] font-bold text-[#53675D] flex items-center gap-1">
                      <Sun className="w-3.5 h-3.5 text-amber-500" /> Sky
                    </p>
                    <p className="font-display text-sm font-extrabold text-[#183A30] dark:text-white mt-1 truncate">
                      {cur.condition_text}
                    </p>
                  </motion.div>
                </div>
              )}

              {/* AI Weather Insight Banner */}
              {cur && (
                <div className="mt-2.5 rounded-2xl bg-[#E9F7EF]/95 border border-[#40A875]/35 px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#183A30]">
                    <strong className="text-[#21865B]">AI Insight ({cur.location_name}):</strong> {aiInsight}
                  </span>
                  {riskAnalysis && (
                    <span className="shrink-0 px-2 py-0.5 rounded-full bg-white text-[#21865B] font-bold border border-[#DCE9DF]">
                      Risk: {riskAnalysis.overall_level}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 2. LIVE WEATHER PREVIEW (ACTUAL API DATA) */}
        <section id="live-preview" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-[#183A30] dark:text-white">
                Live Weather Preview
              </h2>
              <p className="text-xs text-[#71827B] dark:text-slate-400">
                Real-time telemetry fetched directly from Open-Meteo
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {SEO_CITIES.map((city) => (
                <Link
                  key={city}
                  to={`/weather/${city.toLowerCase()}`}
                  className="px-3 py-1 rounded-full bg-white dark:bg-slate-900 border border-[#D9EAE0] dark:border-slate-700 text-xs font-medium text-[#183A30] dark:text-slate-200 hover:border-[#21865B]"
                >
                  {city}
                </Link>
              ))}
            </div>
          </div>
          <WeatherHero current={weatherBundle?.current} />
        </section>

        {/* 3. HOW WEATHERGPT WORKS */}
        <section className="space-y-6">
          <h2 className="font-display text-2xl font-extrabold text-[#183A30] dark:text-white">
            How WeatherGPT Works
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              { step: '01', title: 'Live Telemetry & Forecasts', desc: 'Retrieves real-time conditions, 24h trends, and 16-day forecasts from Open-Meteo plus official IMD/NDMA feeds.' },
              { step: '02', title: 'Deterministic Risk & Smart Alarms', desc: 'Evaluates rainfall, heat, wind, and lightning hazards against your saved calendar activities and thresholds.' },
              { step: '03', title: 'Clear Actionable Advice', desc: 'Delivers simple English, Hindi, or Telugu guidance and lower-risk alternative time windows.' },
            ].map((item) => (
              <div key={item.step} className="wg-card rounded-3xl p-6 space-y-2">
                <span className="text-xs font-extrabold text-[#21865B] bg-[#E9F7EF] px-2.5 py-1 rounded-full">
                  STEP {item.step}
                </span>
                <h3 className="font-display text-lg font-bold text-[#183A30] dark:text-white pt-1">{item.title}</h3>
                <p className="text-xs text-[#71827B] dark:text-slate-300 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 4. AI MULTI-AGENT INTELLIGENCE */}
        <section id="agents" className="space-y-6">
          <h2 className="font-display text-2xl font-extrabold text-[#183A30] dark:text-white flex items-center gap-2">
            <Bot className="w-6 h-6 text-[#21865B]" />
            4-Agent Hybrid Intelligence (LangGraph)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <PremiumFeatureCard icon={Sun} tier="Agent 1" title="Weather Agent" description="Fetches live conditions, hourly trends, and multi-day forecasts from Open-Meteo." />
            <PremiumFeatureCard icon={ShieldCheck} tier="Agent 2" title="Risk Analysis Agent" description="Scores rainfall, heat, wind, and lightning risk deterministically with full transparency." />
            <PremiumFeatureCard icon={AlarmClock} tier="Agent 3" title="Smart Alert Agent" description="Checks official IMD/NDMA feeds and user thresholds without duplicate spam." />
            <PremiumFeatureCard icon={Sparkles} tier="Agent 4" title="Advisory Agent" description="Synthesizes practical travel, farming, and event guidance in English, Hindi, and Telugu." />
          </div>
        </section>

        {/* 5, 6, 7 & 10. PLANNER, CALENDAR, ALARMS & EMERGENCY */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="wg-card rounded-3xl p-6 space-y-2">
            <Calendar className="w-6 h-6 text-[#21865B]" />
            <h3 className="font-display text-lg font-bold text-[#183A30] dark:text-white">
              My Day Planner & Smart Weather Calendar
            </h3>
            <p className="text-xs text-[#71827B] dark:text-slate-300 leading-relaxed">
              Plan cricket matches, weddings, travel, or farming days. View monthly, weekly, and daily timelines and check lower-risk alternative time windows manually.
            </p>
          </div>

          <div className="wg-card rounded-3xl p-6 space-y-2">
            <AlarmClock className="w-6 h-6 text-[#21865B]" />
            <h3 className="font-display text-lg font-bold text-[#183A30] dark:text-white">
              Predictive Weather Alarms & Emergency Ready Mode
            </h3>
            <p className="text-xs text-[#71827B] dark:text-slate-300 leading-relaxed">
              Persistent backend monitoring sends advance reminders (7d, 3d, 24h, 3h) and triggers Emergency Ready checklists when severe weather approaches.
            </p>
          </div>
        </section>

        {/* 8. HOST & CUSTOMER MODES */}
        <section id="modes" className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="wg-card rounded-3xl p-6 space-y-3 border-[#21865B]/30">
            <span className="px-3 py-1 rounded-full bg-[#E9F7EF] text-[#21865B] text-xs font-bold">
              Customer Mode
            </span>
            <h3 className="font-display text-xl font-bold text-[#183A30] dark:text-white">
              Simple, Friendly Everyday Weather
            </h3>
            <p className="text-xs text-[#71827B] dark:text-slate-300 leading-relaxed">
              Large readable numbers, clear guidance like &ldquo;Carry an umbrella when going outside&rdquo;, voice input, and English, Telugu, and Hindi support.
            </p>
          </div>

          <div className="wg-card rounded-3xl p-6 space-y-3 border-[#75C8EA]/50 bg-gradient-to-br from-white to-[#EAF5FC] dark:from-[#132622] dark:to-[#152B38]">
            <span className="px-3 py-1 rounded-full bg-white text-[#183A30] text-xs font-bold border border-[#75C8EA]/40">
              Host Mode (SaaS)
            </span>
            <h3 className="font-display text-xl font-bold text-[#183A30] dark:text-white">
              Built for Event Organizers & Operations
            </h3>
            <p className="text-xs text-[#71827B] dark:text-slate-300 leading-relaxed">
              Create events, manage guests with QR code invites, track forecast risk timelines, compare alternative slots, and export event weather impact reports.
            </p>
          </div>
        </section>

        {/* 9. FREE & PREMIUM PLANS */}
        <section id="pricing" className="space-y-6">
          <h2 className="font-display text-2xl font-extrabold text-[#183A30] dark:text-white">
            Free & Premium Comparison
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="wg-card rounded-3xl p-6 space-y-4">
              <h3 className="font-display text-lg font-bold text-[#183A30] dark:text-white">Free Plan</h3>
              <ul className="space-y-2 text-xs text-[#71827B] dark:text-slate-300">
                {['Live weather & 7-day forecast', 'Emergency alerts & safety readiness', 'AI Weather Assistant & basic calendar', 'English, Hindi & Telugu support'].map((f) => (
                  <li key={f} className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#21865B]" /> {f}
                  </li>
                ))}
              </ul>
            </div>

            <div className="wg-card rounded-3xl p-6 space-y-4 border-[#21865B] bg-gradient-to-br from-white to-[#E9F7EF] dark:from-[#132622] dark:to-[#16362C]">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-[#183A30] dark:text-white flex items-center gap-2">
                  <Crown className="w-5 h-5 text-[#21865B]" /> Premium Plan
                </h3>
                <span className="text-xs font-bold text-[#21865B]">Pro Intelligence</span>
              </div>
              <ul className="space-y-2 text-xs text-[#183A30] dark:text-slate-200">
                {['Multi-location side-by-side comparison', 'Detailed Event Impact Reports & QR Invites', 'Advanced Activity Planning & Premium Calendar', 'Additional configurable forecast assessments'].map((f) => (
                  <li key={f} className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#21865B]" /> {f}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* 11. LOCAL AUDIENCE CAMPAIGNS & LANGUAGES */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-extrabold text-[#183A30] dark:text-white flex items-center gap-2">
              <Users className="w-6 h-6 text-[#21865B]" />
              Designed for Everyone Across India
            </h2>
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#21865B]">
              <Globe className="w-4 h-4" /> English • हिन्दी • తెలుగు
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {AUDIENCES.map((a) => (
              <div key={a.title} className="wg-card rounded-2xl p-4 space-y-1">
                <p className="text-sm font-bold text-[#183A30] dark:text-white">{a.title}</p>
                <p className="text-xs text-[#71827B] dark:text-slate-300">{a.note}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 12. FAQ */}
        <section id="faq" className="space-y-4">
          <h2 className="font-display text-2xl font-extrabold text-[#183A30] dark:text-white">
            Frequently Asked Questions
          </h2>
          <div className="space-y-2.5">
            {FAQS.map((item, idx) => (
              <div key={idx} className="wg-card rounded-2xl p-4">
                <button
                  onClick={() => setOpenFaq(openFaq === idx ? -1 : idx)}
                  className="w-full flex items-center justify-between text-left text-sm font-bold text-[#183A30] dark:text-white"
                >
                  {item.q}
                  <ChevronDown className={`w-4 h-4 transition-transform ${openFaq === idx ? 'rotate-180' : ''}`} />
                </button>
                {openFaq === idx && (
                  <p className="mt-2 text-xs text-[#71827B] dark:text-slate-300 leading-relaxed">{item.a}</p>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* 13. FOOTER */}
        <footer className="border-t border-[#D9EAE0] dark:border-slate-800 pt-8 pb-6 flex flex-wrap items-center justify-between gap-4 text-xs text-[#71827B] dark:text-slate-400">
          <div>
            <p className="font-display font-bold text-[#183A30] dark:text-white">
              WeatherGPT — Weather Smarter. Plan Better. Live Better.
            </p>
            <p className="mt-1">
              Weather data by Open-Meteo. Advisory risk levels are not official government warnings.
            </p>
          </div>
          <div className="flex items-center gap-4">
            <span>Contact: support@weathergpt.local</span>
            <span>Privacy: Device tokens & credentials encrypted on backend</span>
          </div>
        </footer>
      </main>
      <FloatingAIAssistant openExternal={orbOpen} onOpenChange={setOrbOpen} />
    </DynamicWeatherBackground>
  );
}
