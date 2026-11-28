import { Globe, LogOut, Mail, MapPin, ShieldCheck, User } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useWeather } from '../context/WeatherContext';
import { getLanguageOption } from '../utils/i18n';
import { MultiChannelNotificationSettings } from '../components/MultiChannelNotificationSettings';

export function ProfilePage() {
  const { user, logout } = useAuth();
  const { savedLocations, alerts, notifications } = useWeather();
  const navigate = useNavigate();

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-white">User Profile</h2>
        <p className="text-xs text-slate-400">Account security and personalization overview</p>
      </div>

      <div className="glass-card rounded-3xl p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-600 text-slate-950 font-display font-bold text-2xl flex items-center justify-center shadow-glow">
              {user?.full_name?.[0]?.toUpperCase() || 'W'}
            </div>
            <div>
              <h3 className="text-xl font-bold text-white">{user?.full_name}</h3>
              <p className="text-xs text-cyan-300 flex items-center gap-1.5 mt-1">
                <Mail className="w-3.5 h-3.5" /> {user?.email}
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              logout();
              navigate('/auth');
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-500/15 border border-rose-400/35 text-xs font-semibold text-rose-200 hover:bg-rose-500/25"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-slate-800 pt-5 text-xs">
          <div className="rounded-2xl bg-slate-900/75 border border-slate-800 p-4">
            <p className="text-slate-400 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-cyan-300" /> Default Location
            </p>
            <p className="text-base font-bold text-white mt-1">{user?.default_location}</p>
          </div>
          <div className="rounded-2xl bg-slate-900/75 border border-slate-800 p-4">
            <p className="text-slate-400 flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-cyan-300" /> Preferred Language
            </p>
            <p className="text-base font-bold text-white mt-1">
              {getLanguageOption(user?.preferred_language).nativeLabel}
            </p>
          </div>
          <div className="rounded-2xl bg-slate-900/75 border border-slate-800 p-4">
            <p className="text-slate-400 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" /> Auth Status
            </p>
            <p className="text-base font-bold text-emerald-300 mt-1">JWT Protected</p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4 border-t border-slate-800 pt-5 text-center">
          <div>
            <p className="text-2xl font-display font-bold text-white">{savedLocations.length}</p>
            <p className="text-xs text-slate-400">Saved Locations</p>
          </div>
          <div>
            <p className="text-2xl font-display font-bold text-amber-300">{alerts.length}</p>
            <p className="text-xs text-slate-400">Active Alerts</p>
          </div>
          <div>
            <p className="text-2xl font-display font-bold text-cyan-300">{notifications.length}</p>
            <p className="text-xs text-slate-400">Notifications Sent</p>
          </div>
        </div>
      </div>

      {/* Multi-Channel Mobile, WhatsApp, SMS, Push & Sound Notification Settings */}
      <MultiChannelNotificationSettings />
    </div>
  );
}
