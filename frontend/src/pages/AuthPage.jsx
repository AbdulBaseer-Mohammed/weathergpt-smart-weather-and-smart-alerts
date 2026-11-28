import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, CloudLightning, Lock, Mail, MapPin, ShieldCheck, User } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { useWeather } from '../context/WeatherContext';
import { DynamicWeatherBackground } from '../components/DynamicWeatherBackground';
import { LocalLanguageSelector } from '../components/LocalLanguageSelector';

export function AuthPage() {
  const { t } = useTranslation();
  const { dir } = useWeather();
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({
    email: '',
    password: '',
    full_name: '',
    default_location: 'Hyderabad',
    preferred_language: 'en',
    role: 'consumer',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        await login({ email: form.email, password: form.password });
      } else {
        await register(form);
      }
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.detail || 'Authentication failed. Please check your details.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <DynamicWeatherBackground>
      <div className="min-h-screen flex items-center justify-center p-4" dir={dir}>
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-2 wg-card rounded-3xl overflow-hidden shadow-elevated"
        >
          {/* Left Brand Panel */}
          <div className="p-8 lg:p-10 bg-gradient-to-br from-[#E9F7EF] via-white to-[#EAF5FC] dark:from-[#16362C] dark:to-[#152B38] border-b lg:border-b-0 lg:border-r border-[#D9EAE0] dark:border-slate-700 flex flex-col justify-between">
            <div>
              <Link to="/explore" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#21865B] hover:underline mb-6">
                <ArrowLeft className="w-3.5 h-3.5 rtl-mirror" /> Back to WeatherGPT Home
              </Link>
              <div className="mb-4 flex justify-end">
                <LocalLanguageSelector compact />
              </div>

              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-[#21865B] flex items-center justify-center shadow-sm">
                  <CloudLightning className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h1 className="font-display font-extrabold text-2xl text-[#183A30] dark:text-white">WeatherGPT</h1>
                  <p className="text-xs text-[#21865B] font-semibold">Weather Smarter. Plan Better. Live Better.</p>
                </div>
              </div>

              <h2 className="mt-8 font-display text-2xl lg:text-3xl font-extrabold text-[#183A30] dark:text-white leading-snug">
                Your Weather.
                <br />
                <span className="text-[#21865B]">Your Plans.</span>
                <br />
                Your Intelligent Assistant.
              </h2>

              <p className="mt-4 text-sm text-[#71827B] dark:text-slate-300 leading-relaxed">
                Access your Smart Weather Calendar, Predictive Weather Alarms, Host Mode, and Multilingual AI Assistant.
              </p>
            </div>

            <div className="mt-8 space-y-2 text-xs text-[#183A30] dark:text-slate-200">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#21865B] shrink-0" />
                <span>Real-time Open-Meteo & official IMD / NDMA SACHET checks</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#21865B] shrink-0" />
                <span>English, हिन्दी, తెలుగు &amp; اردو support across Web &amp; Mobile</span>
              </div>
            </div>
          </div>

          {/* Right Form Panel */}
          <div className="p-8 lg:p-10 bg-white dark:bg-[#132622]">
            <div className="flex rounded-xl bg-[#F7FBF8] dark:bg-slate-900 p-1 border border-[#D9EAE0] dark:border-slate-700 mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className={`flex-1 py-2 rounded-lg text-sm font-bold transition-all ${
                  mode === 'login' ? 'bg-[#21865B] text-white' : 'text-[#71827B]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
                className={`flex-1 py-2 rounded-lg text-sm font-bold transition-all ${
                  mode === 'register' ? 'bg-[#21865B] text-white' : 'text-[#71827B]'
                }`}
              >
                Create Account
              </button>
            </div>

            {error && (
              <div className="mb-4 rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-semibold text-[#183A30] dark:text-slate-200 mb-1.5">Full Name</label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#71827B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={form.full_name}
                      onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                      placeholder="e.g., Aarav Sharma"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F7FBF8] dark:bg-slate-900 border border-[#D9EAE0] dark:border-slate-700 focus:border-[#21865B] focus:outline-none text-sm text-[#183A30] dark:text-white"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#183A30] dark:text-slate-200 mb-1.5">Email Address</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#71827B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="you@example.com"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F7FBF8] dark:bg-slate-900 border border-[#D9EAE0] dark:border-slate-700 focus:border-[#21865B] focus:outline-none text-sm text-[#183A30] dark:text-white"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-[#183A30] dark:text-slate-200">Password</label>
                  {mode === 'login' && (
                    <Link
                      to="/forgot-password"
                      className="text-xs font-bold text-[#238B62] hover:underline"
                    >
                      {t('auth.forgotPasswordLink')}
                    </Link>
                  )}
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#71827B] absolute start-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="Minimum 6 characters"
                    className="w-full ps-10 pe-4 py-2.5 rounded-xl bg-[#F7FBF8] dark:bg-slate-900 border border-[#D9EAE0] dark:border-slate-700 focus:border-[#21865B] focus:outline-none text-sm text-[#183A30] dark:text-white ltr-keep"
                  />
                </div>
              </div>

              {mode === 'register' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#183A30] dark:text-slate-200 mb-1.5">Default City</label>
                    <div className="relative">
                      <MapPin className="w-4 h-4 text-[#71827B] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={form.default_location}
                        onChange={(e) => setForm({ ...form, default_location: e.target.value })}
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#F7FBF8] dark:bg-slate-900 border border-[#D9EAE0] dark:border-slate-700 text-sm text-[#183A30] dark:text-white"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#183A30] dark:text-slate-200 mb-1.5">Language</label>
                    <select
                      value={form.preferred_language}
                      onChange={(e) => setForm({ ...form, preferred_language: e.target.value })}
                      className="w-full px-3 py-2.5 rounded-xl bg-[#F7FBF8] dark:bg-slate-900 border border-[#D9EAE0] dark:border-slate-700 text-sm text-[#183A30] dark:text-white"
                    >
                      <option value="en">English</option>
                      <option value="hi">हिंदी (Hindi)</option>
                      <option value="te">తెలుగు (Telugu)</option>
                      <option value="ur">اردو (Urdu)</option>
                    </select>
                  </div>
                  <div className="col-span-2">
                    <label className="block text-xs font-semibold text-[#183A30] dark:text-slate-200 mb-1.5">Account Type</label>
                    <select
                      value={form.role}
                      onChange={(e) => setForm({ ...form, role: e.target.value })}
                      className="w-full px-3 py-2.5 rounded-xl bg-[#F7FBF8] dark:bg-slate-900 border border-[#D9EAE0] dark:border-slate-700 text-sm text-[#183A30] dark:text-white"
                    >
                      <option value="consumer">Consumer (Personal / Family / Travelers)</option>
                      <option value="farmer">Farmer (Free Agricultural Advisory Mode)</option>
                    </select>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-[#21865B] hover:bg-[#176645] text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                {loading ? 'Authenticating...' : mode === 'login' ? 'Open Dashboard' : 'Create Free Account'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>
        </motion.div>
      </div>
    </DynamicWeatherBackground>
  );
}
