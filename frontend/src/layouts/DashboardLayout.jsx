import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  AlarmClock,
  AlertOctagon,
  AlertTriangle,
  Bell,
  Bookmark,
  Bot,
  Briefcase,
  Calendar,
  CalendarDays,
  CloudLightning,
  Crown,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Moon,
  Navigation,
  Plus,
  Radio,
  Search,
  Settings,
  ShieldAlert,
  Smile,
  Sun,
  Tractor,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useWeather } from '../context/WeatherContext';
import { weatherApi } from '../services/api';
import { registerWebPushNotifications } from '../services/firebasePush';
import { t } from '../utils/i18n';
import { NotificationToast } from '../components/NotificationToast';
import { DynamicWeatherBackground } from '../components/DynamicWeatherBackground';
import { LocalLanguageSelector } from '../components/LocalLanguageSelector';
import { useTranslation } from 'react-i18next';
import { useSpeech } from '../hooks/useSpeech';
import { Mic, MicOff, X as CloseIcon } from 'lucide-react';
import { OnboardingModal } from '../components/OnboardingModal';

export function DashboardLayout() {
  const { user, logout } = useAuth();
  const {
    activeLocation,
    language,
    colorMode,
    setColorMode,
    experienceMode,
    setExperienceMode,
    savedLocations,
    alerts,
    notifications,
    selectLocation,
    saveLocationItem,
  } = useWeather();

  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchErr, setSearchErr] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);

  const { t: tx } = useTranslation();
  const {
    isListening: headerMicListening,
    speechRecognitionSupported: headerMicSupported,
    speechError: headerSpeechError,
    clearSpeechError: clearHeaderSpeechError,
    startListening: startHeaderListening,
    stopListening: stopHeaderListening,
  } = useSpeech(language);

  const navItems = [
    { to: '/dashboard', label: tx('nav.dashboard'), icon: LayoutDashboard },
    { to: '/travel', label: tx('nav.travel'), icon: Navigation },
    { to: '/farmer', label: tx('nav.farmer'), icon: Tractor },
    { to: '/host', label: tx('nav.host'), icon: Briefcase },
    { to: '/customer', label: tx('nav.customer'), icon: Smile },
    { to: '/live', label: tx('nav.live'), icon: Radio },
    { to: '/forecast', label: tx('nav.forecast'), icon: CalendarDays },
    { to: '/my-day', label: tx('nav.myDay'), icon: Sun },
    { to: '/calendar', label: tx('nav.calendar'), icon: Calendar },
    { to: '/alarms', label: tx('nav.alarms'), icon: AlarmClock },
    { to: '/assistant', label: tx('nav.assistant'), icon: Bot },
    { to: '/alerts', label: tx('nav.alerts'), icon: AlertTriangle, badge: alerts.length },
    { to: '/risk', label: tx('nav.risk'), icon: ShieldAlert },
    { to: '/emergency', label: tx('nav.emergency'), icon: AlertOctagon },
    { to: '/locations', label: tx('nav.locations'), icon: MapPin },
    { to: '/premium', label: tx('nav.premium'), icon: Crown },
    { to: '/settings', label: tx('nav.settings'), icon: Settings },
    { to: '/profile', label: tx('nav.profile'), icon: User },
  ];

  const mobileTabs = [
    { to: '/dashboard', label: tx('nav.dashboard'), icon: LayoutDashboard },
    { to: '/assistant', label: tx('nav.assistant'), icon: Bot },
    { to: '/calendar', label: tx('nav.calendar'), icon: Calendar },
    { to: '/alerts', label: tx('nav.alerts'), icon: AlertTriangle },
    { to: '/profile', label: tx('nav.profile'), icon: User },
  ];

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchResults([]);
      setSearchErr('');
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      setSearchErr('');
      try {
        const res = await weatherApi.search(q);
        setSearchResults(res);
      } catch (err) {
        setSearchErr(err.response?.data?.detail || 'Search failed');
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleSearchSubmit = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    await selectLocation(searchQuery.trim());
    setSearchResults([]);
    setSearchQuery('');
  };

  const handleSelectCity = async (item) => {
    await selectLocation(item);
    setSearchResults([]);
    setSearchQuery('');
  };

  const requestBrowserNotifications = async () => {
    await registerWebPushNotifications(() => {});
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <DynamicWeatherBackground>
      <div className="min-h-dvh flex relative overflow-x-clip">
        <NotificationToast />
        <OnboardingModal />

        {sidebarOpen && (
          <div
            className="fixed inset-0 bg-[#183A30]/35 backdrop-blur-sm z-30 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Sidebar */}
        <aside
          className={`fixed lg:sticky top-0 start-0 z-40 h-dvh w-72 shrink-0 border-e border-[#D9EAE0] dark:border-slate-800 bg-white/90 dark:bg-[#0D1B18]/95 backdrop-blur-xl flex flex-col transition-transform duration-200 ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full rtl:translate-x-full lg:translate-x-0 lg:rtl:translate-x-0'
          }`}
        >
          <div className="px-5 py-4 border-b border-[#D9EAE0] dark:border-slate-800 flex items-center justify-between">
            <Link to="/explore" className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#21865B] flex items-center justify-center shadow-sm">
                <CloudLightning className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="font-display font-extrabold text-lg text-[#183A30] dark:text-white leading-none">
                  WeatherGPT
                </h1>
                <p className="text-[11px] text-[#71827B] dark:text-slate-400 mt-1">
                  Weather Smarter. Plan Better.
                </p>
              </div>
            </Link>
            <button
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden text-[#71827B] hover:text-[#183A30]"
              aria-label="Close sidebar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Customer / Farmer Mode Quick Switch */}
          <div className="px-4 pt-3">
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F7FBF8] dark:bg-slate-900 border border-[#D9EAE0] dark:border-slate-700 text-xs">
              <button
                onClick={() => {
                  setExperienceMode('customer');
                  navigate('/customer');
                }}
                className={`py-1.5 rounded-lg font-semibold transition-colors ${
                  experienceMode === 'customer'
                    ? 'bg-[#21865B] text-white'
                    : 'text-[#71827B] dark:text-slate-300'
                }`}
              >
                Customer
              </button>
              <button
                onClick={() => {
                  setExperienceMode('farmer');
                  navigate('/farmer');
                }}
                className={`py-1.5 rounded-lg font-semibold transition-colors ${
                  experienceMode === 'farmer'
                    ? 'bg-[#21865B] text-white'
                    : 'text-[#71827B] dark:text-slate-300'
                }`}
              >
                Farmer Mode
              </button>
            </div>
          </div>

          <nav className="flex-1 min-h-0 overflow-y-auto px-3 py-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                      isActive
                        ? 'bg-[#E9F7EF] dark:bg-[#16362C] text-[#21865B] dark:text-[#34B37E] border border-[#21865B]/25'
                        : 'text-[#183A30] dark:text-slate-300 hover:bg-[#F7FBF8] dark:hover:bg-slate-800/60 border border-transparent'
                    }`
                  }
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-4 h-4 shrink-0" />
                    {item.label}
                  </span>
                  {item.badge > 0 && (
                    <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-amber-100 text-amber-800">
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>

          <div className="p-4 border-t border-[#D9EAE0] dark:border-slate-800 space-y-2.5">
            <div className="rounded-xl bg-[#F7FBF8] dark:bg-slate-900 border border-[#D9EAE0] dark:border-slate-700 px-3 py-2">
              <p className="text-[11px] text-[#71827B] dark:text-slate-400">Active Location</p>
              <p className="text-sm font-bold text-[#21865B] dark:text-[#34B37E] flex items-center gap-1.5 mt-0.5 truncate">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                {activeLocation}
              </p>
            </div>
            <button
              onClick={() => {
                logout();
                navigate('/');
              }}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/30 hover:bg-rose-100 border border-rose-200 dark:border-rose-800 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          <header className="sticky top-0 z-20 border-b border-[#D9EAE0] dark:border-slate-800 wg-glass px-4 lg:px-6 py-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 flex-1 min-w-[230px] max-w-xl relative">
                <button
                  onClick={() => setSidebarOpen(true)}
                  className="lg:hidden p-2 rounded-xl bg-white dark:bg-slate-900 border border-[#D9EAE0] dark:border-slate-700 text-[#183A30] dark:text-white"
                  aria-label="Open menu"
                >
                  <Menu className="w-5 h-5" />
                </button>

                <form onSubmit={handleSearchSubmit} className="relative flex-1">
                  <Search className="w-4 h-4 text-[#64766C] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      clearHeaderSpeechError?.();
                    }}
                    placeholder={tx('common.searchPlaceholder')}
                    aria-label={tx('common.searchPlaceholder')}
                    className="w-full ps-10 pe-24 py-2 rounded-xl bg-white dark:bg-slate-900 border border-[#DCE7E0] dark:border-slate-700 focus:border-[#238B62] focus:outline-none text-sm text-[#193D31] dark:text-white placeholder-[#64766C]"
                  />
                  <div className="absolute end-1.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          clearHeaderSpeechError?.();
                        }}
                        aria-label={tx('common.clear')}
                        title={tx('common.clear')}
                        className="p-1.5 rounded-lg text-[#64766C] hover:text-[#193D31] hover:bg-[#EAF2ED] transition-colors"
                      >
                        <CloseIcon className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (!headerMicSupported) {
                          startHeaderListening(() => {});
                          return;
                        }
                        if (headerMicListening) {
                          stopHeaderListening();
                          return;
                        }
                        startHeaderListening({
                          onInterim: (txt) => setSearchQuery(txt),
                          onResult: (txt) => setSearchQuery(txt),
                        });
                      }}
                      aria-label={headerMicListening ? tx('common.micListening') : tx('common.speakToWeatherGPT')}
                      title={headerMicListening ? tx('common.micListening') : headerMicSupported ? tx('common.speakToWeatherGPT') : tx('common.micUnavailable')}
                      className={`p-1.5 rounded-lg transition-colors ${
                        headerMicListening
                          ? 'bg-[#E76F51] text-white animate-pulse'
                          : headerMicSupported
                          ? 'text-[#238B62] bg-[#EAF2ED] hover:bg-[#238B62] hover:text-white'
                          : 'text-[#64766C] bg-[#EAF2ED] opacity-75'
                      }`}
                    >
                      {headerMicSupported ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="submit"
                      className="px-2.5 py-1 rounded-lg bg-[#238B62] hover:bg-[#193D31] text-white text-[11px] font-bold transition-colors"
                    >
                      <Search className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {(headerMicListening || headerSpeechError) && (
                    <p className="mt-1 px-2.5 py-1 rounded-lg bg-[#EAF2ED] border border-[#DCE7E0] text-[11px] font-semibold text-[#193D31]">
                      {headerMicListening ? tx('common.micListening') : headerSpeechError}
                    </p>
                  )}
                </form>

                {(searchResults.length > 0 || searching || searchErr) && (
                  <div className="absolute top-full left-0 right-0 mt-2 wg-card rounded-2xl p-2 z-30 max-h-72 overflow-y-auto shadow-elevated">
                    {searching && <p className="px-3 py-2 text-xs text-[#71827B]">Searching Open-Meteo...</p>}
                    {searchErr && <p className="px-3 py-2 text-xs text-rose-600">{searchErr}</p>}
                    {searchResults.map((item, idx) => (
                      <div
                        key={`${item.name}-${item.latitude}-${idx}`}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl hover:bg-[#F7FBF8] dark:hover:bg-slate-800 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectCity(item)}
                          className="text-left flex-1 min-w-0"
                        >
                          <p className="text-sm font-semibold text-[#183A30] dark:text-white truncate">{item.name}</p>
                          <p className="text-xs text-[#71827B] truncate">
                            {[item.admin1, item.country].filter(Boolean).join(', ')}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => saveLocationItem(item)}
                          className="p-1.5 rounded-lg bg-[#E9F7EF] text-[#21865B]"
                          title="Save location"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {savedLocations.slice(0, 2).map((loc) => (
                  <button
                    key={loc.id}
                    onClick={() => selectLocation(loc)}
                    className={`hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                      activeLocation.toLowerCase() === loc.city_name.toLowerCase()
                        ? 'bg-[#E9F7EF] text-[#21865B] border-[#21865B]/40'
                        : 'bg-white dark:bg-slate-900 text-[#183A30] dark:text-slate-200 border-[#D9EAE0] dark:border-slate-700'
                    }`}
                  >
                    <Bookmark className="w-3 h-3" />
                    {loc.city_name}
                  </button>
                ))}

                <LocalLanguageSelector compact />

                <button
                  onClick={() => setColorMode(colorMode === 'light' ? 'dark' : 'light')}
                  className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-[#D9EAE0] dark:border-slate-700 text-[#183A30] dark:text-slate-100"
                  aria-label="Toggle color theme"
                  title={colorMode === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
                >
                  {colorMode === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                </button>

                <div className="relative">
                  <button
                    onClick={() => {
                      setNotifOpen((o) => !o);
                      requestBrowserNotifications();
                    }}
                    className="relative p-2 rounded-xl bg-white dark:bg-slate-900 border border-[#D9EAE0] dark:border-slate-700 text-[#183A30] dark:text-slate-100"
                    aria-label="Notifications"
                  >
                    <Bell className="w-4 h-4" />
                    {unreadCount > 0 && (
                      <span className="absolute -top-1 -end-1 w-4 h-4 rounded-full bg-[#238B62] text-white text-[10px] font-bold flex items-center justify-center">
                        {unreadCount}
                      </span>
                    )}
                  </button>
                  {notifOpen && (
                    <div className="absolute end-0 mt-2 w-80 wg-card rounded-2xl p-3 z-30 space-y-2 max-h-80 overflow-y-auto shadow-elevated">
                      <div className="flex items-center justify-between px-1">
                        <span className="text-xs font-bold text-[#183A30] dark:text-white">Recent Notifications</span>
                        <button
                          onClick={() => {
                            setNotifOpen(false);
                            navigate('/alarms');
                          }}
                          className="text-xs text-[#21865B] font-semibold hover:underline"
                        >
                          Alarms
                        </button>
                      </div>
                      {notifications.length === 0 ? (
                        <p className="text-xs text-[#71827B] px-1 py-3">No notifications yet.</p>
                      ) : (
                        notifications.slice(0, 6).map((n) => (
                          <div
                            key={n.id}
                            className="rounded-xl bg-[#F7FBF8] dark:bg-slate-900 border border-[#D9EAE0] dark:border-slate-700 p-2.5 text-xs"
                          >
                            <p className="font-bold text-[#183A30] dark:text-white">{n.title}</p>
                            <p className="text-[#71827B] dark:text-slate-300 mt-0.5 line-clamp-2">{n.message}</p>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>

                <button
                  onClick={() => navigate('/profile')}
                  className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-[#D9EAE0] dark:border-slate-700 text-xs"
                >
                  <div className="w-6 h-6 rounded-full bg-[#21865B] text-white font-bold flex items-center justify-center">
                    {user?.full_name?.[0]?.toUpperCase() || 'W'}
                  </div>
                  <span className="hidden sm:inline text-[#183A30] dark:text-slate-200 font-semibold max-w-[110px] truncate">
                    {user?.full_name}
                  </span>
                </button>
              </div>
            </div>
          </header>

          <main className="flex-1 p-4 lg:p-6 pb-20 lg:pb-6 max-w-[1440px] w-full mx-auto">
            <Outlet />
          </main>

          {/* Mobile-First 5-Tab Bottom Navigation Bar */}
          <nav
            aria-label="Mobile Bottom Navigation"
            className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-[#132622]/95 backdrop-blur-md border-t border-[#DCE9DF] dark:border-slate-800 grid grid-cols-5 px-1 py-1.5"
          >
            {mobileTabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <NavLink
                  key={tab.to}
                  to={tab.to}
                  className={({ isActive }) =>
                    `flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[11px] font-bold min-h-[48px] ${
                      isActive
                        ? 'text-[#21865B] bg-[#E9F7EF] dark:bg-[#16362C]'
                        : 'text-[#53675D] dark:text-slate-300'
                    }`
                  }
                >
                  <Icon className="w-5 h-5" />
                  <span>{tab.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>
      </div>
    </DynamicWeatherBackground>
  );
}
