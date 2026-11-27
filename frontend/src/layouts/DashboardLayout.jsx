import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  Bookmark,
  Bot,
  CalendarDays,
  CloudLightning,
  Globe,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Plus,
  Radio,
  Search,
  Settings,
  ShieldAlert,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useWeather } from '../context/WeatherContext';
import { weatherApi } from '../services/api';
import { LANGUAGES, t } from '../utils/i18n';
import { NotificationToast } from '../components/NotificationToast';

export function DashboardLayout() {
  const { user, logout } = useAuth();
  const {
    activeLocation,
    language,
    setLanguage,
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

  const navItems = [
    { to: '/', label: t(language, 'nav.dashboard'), icon: LayoutDashboard },
    { to: '/live', label: t(language, 'nav.live'), icon: Radio },
    { to: '/forecast', label: t(language, 'nav.forecast'), icon: CalendarDays },
    { to: '/assistant', label: t(language, 'nav.assistant'), icon: Bot },
    { to: '/alerts', label: t(language, 'nav.alerts'), icon: AlertTriangle, badge: alerts.length },
    { to: '/risk', label: t(language, 'nav.risk'), icon: ShieldAlert },
    { to: '/locations', label: t(language, 'nav.locations'), icon: MapPin },
    { to: '/settings', label: t(language, 'nav.settings'), icon: Settings },
    { to: '/profile', label: t(language, 'nav.profile'), icon: User },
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
    if (typeof window !== 'undefined' && 'Notification' in window) {
      await Notification.requestPermission();
    }
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <div className="min-h-screen flex text-slate-100 relative overflow-x-hidden">
      <NotificationToast />

      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Navigation Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen w-72 shrink-0 border-r border-cyan-500/15 bg-[#060f23]/95 backdrop-blur-xl flex flex-col transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="px-5 py-5 border-b border-cyan-500/15 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center shadow-glow">
              <CloudLightning className="w-5 h-5 text-slate-950" />
            </div>
            <div>
              <h1 className="font-display font-bold text-lg tracking-tight text-white leading-none">
                WeatherGPT
              </h1>
              <p className="text-[11px] text-cyan-300/80 mt-1">AI Weather & Alert Agent</p>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden text-slate-400 hover:text-white"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-gradient-to-r from-cyan-500/20 to-blue-600/20 text-cyan-200 border border-cyan-400/35 shadow-glow'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/50 border border-transparent'
                  }`
                }
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </span>
                {item.badge > 0 && (
                  <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/35">
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-cyan-500/15 space-y-3">
          <div className="rounded-xl bg-slate-900/70 border border-slate-800 px-3 py-2.5">
            <p className="text-[11px] text-slate-400">Active Location</p>
            <p className="text-sm font-semibold text-cyan-300 flex items-center gap-1.5 mt-0.5 truncate">
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              {activeLocation}
            </p>
          </div>
          <button
            onClick={() => {
              logout();
              navigate('/auth');
            }}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="sticky top-0 z-20 border-b border-cyan-500/15 bg-[#060f23]/80 backdrop-blur-xl px-4 lg:px-6 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-1 min-w-[240px] max-w-xl relative">
              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2 rounded-xl bg-slate-800/70 border border-slate-700 text-slate-200"
                aria-label="Open menu"
              >
                <Menu className="w-5 h-5" />
              </button>

              <form onSubmit={handleSearchSubmit} className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t(language, 'searchPlaceholder')}
                  className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-900/80 border border-cyan-500/25 focus:border-cyan-400 focus:outline-none text-sm text-white placeholder-slate-400"
                />
              </form>

              {/* Autocomplete dropdown */}
              {(searchResults.length > 0 || searching || searchErr) && (
                <div className="absolute top-full left-0 right-0 mt-2 glass-card rounded-2xl p-2 z-30 max-h-72 overflow-y-auto">
                  {searching && (
                    <p className="px-3 py-2 text-xs text-slate-400">Searching Open-Meteo Geocoding...</p>
                  )}
                  {searchErr && <p className="px-3 py-2 text-xs text-rose-300">{searchErr}</p>}
                  {searchResults.map((item, idx) => (
                    <div
                      key={`${item.name}-${item.latitude}-${idx}`}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl hover:bg-slate-800/70 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectCity(item)}
                        className="text-left flex-1 min-w-0"
                      >
                        <p className="text-sm font-medium text-white truncate">{item.name}</p>
                        <p className="text-xs text-slate-400 truncate">
                          {[item.admin1, item.country].filter(Boolean).join(', ')} (
                          {item.latitude.toFixed(2)}, {item.longitude.toFixed(2)})
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => saveLocationItem(item)}
                        className="p-1.5 rounded-lg bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/25 border border-cyan-400/25"
                        title="Save location"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Right controls */}
            <div className="flex items-center gap-2.5 flex-wrap">
              {/* Saved location quick pills */}
              {savedLocations.slice(0, 3).map((loc) => (
                <button
                  key={loc.id}
                  onClick={() => selectLocation(loc)}
                  className={`hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition-all ${
                    activeLocation.toLowerCase() === loc.city_name.toLowerCase()
                      ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/40'
                      : 'bg-slate-900/70 text-slate-300 border-slate-700 hover:border-cyan-500/35'
                  }`}
                >
                  <Bookmark className="w-3 h-3" />
                  {loc.city_name}
                </button>
              ))}

              {/* Language selector */}
              <div className="flex items-center gap-1 bg-slate-900/80 border border-slate-700 rounded-xl px-2 py-1">
                <Globe className="w-3.5 h-3.5 text-cyan-300" />
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="bg-transparent text-xs text-slate-100 focus:outline-none cursor-pointer"
                  aria-label="Select Language"
                >
                  {LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code} className="bg-slate-900 text-white">
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Notification Bell */}
              <div className="relative">
                <button
                  onClick={() => {
                    setNotifOpen((o) => !o);
                    requestBrowserNotifications();
                  }}
                  className="relative p-2 rounded-xl bg-slate-900/80 border border-slate-700 hover:border-cyan-400/40 text-slate-200 transition-colors"
                  aria-label="Notifications"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-cyan-400 text-slate-950 text-[10px] font-bold flex items-center justify-center">
                      {unreadCount}
                    </span>
                  )}
                </button>
                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 glass-card rounded-2xl p-3 z-30 space-y-2 max-h-80 overflow-y-auto">
                    <div className="flex items-center justify-between px-1">
                      <span className="text-xs font-semibold text-white">Recent Notifications</span>
                      <button
                        onClick={() => {
                          setNotifOpen(false);
                          navigate('/alerts');
                        }}
                        className="text-xs text-cyan-300 hover:underline"
                      >
                        Manage
                      </button>
                    </div>
                    {notifications.length === 0 ? (
                      <p className="text-xs text-slate-400 px-1 py-3">
                        No notifications yet. Run a Smart Alert Check to test delivery.
                      </p>
                    ) : (
                      notifications.slice(0, 6).map((n) => (
                        <div
                          key={n.id}
                          className="rounded-xl bg-slate-900/75 border border-slate-800 p-2.5 text-xs"
                        >
                          <p className="font-semibold text-white">{n.title}</p>
                          <p className="text-slate-300 mt-0.5 line-clamp-2">{n.message}</p>
                          <p className="text-[10px] text-slate-400 mt-1">
                            Channel: {n.channel} • {new Date(n.sent_at).toLocaleString()}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* User pill */}
              <button
                onClick={() => navigate('/profile')}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-slate-900/80 border border-slate-700 hover:border-cyan-400/40 text-xs"
              >
                <div className="w-6 h-6 rounded-full bg-gradient-to-br from-cyan-400 to-blue-600 text-slate-950 font-bold flex items-center justify-center">
                  {user?.full_name?.[0]?.toUpperCase() || 'W'}
                </div>
                <span className="hidden sm:inline text-slate-200 font-medium max-w-[110px] truncate">
                  {user?.full_name}
                </span>
              </button>
            </div>
          </div>
        </header>

        {/* Page body */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
