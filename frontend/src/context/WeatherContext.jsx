import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { alertsApi, locationsApi, riskApi, weatherApi } from '../services/api';
import { useAuth } from './AuthContext';
import { mapWeatherToVisualState } from '../theme/tokens';
import { playWeatherAlertSound } from '../utils/soundAlerts';

const WeatherContext = createContext(null);

export function WeatherProvider({ children }) {
  const { user, isAuthenticated } = useAuth();

  const [activeLocation, setActiveLocation] = useState(user?.default_location || 'Hyderabad');
  const [language, setLanguage] = useState(() => localStorage.getItem('wg_lang') || user?.preferred_language || 'en');

  // Visual & Accessibility Preferences
  const [colorMode, setColorMode] = useState(() => localStorage.getItem('wg_color_mode') || 'light');
  const [wallpaperMode, setWallpaperMode] = useState(() => localStorage.getItem('wg_wallpaper') || 'auto');
  const [animationsEnabled, setAnimationsEnabled] = useState(() => {
    const saved = localStorage.getItem('wg_animations');
    return saved === null ? true : saved === 'true';
  });
  const [lightweightMode, setLightweightMode] = useState(() => localStorage.getItem('wg_lightweight') === 'true');
  const [autoSpeak, setAutoSpeak] = useState(() => localStorage.getItem('wg_auto_speak') === 'true');
  const [experienceMode, setExperienceMode] = useState(() => localStorage.getItem('wg_experience') || 'general'); // general | farmer | customer | host
  const [onboardingOpen, setOnboardingOpen] = useState(() => localStorage.getItem('wg_onboarding_done') !== 'true');
  const [floatingAssistantOpen, setFloatingAssistantOpen] = useState(false);
  const [soundPrefs, setSoundPrefs] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('wg_sound_prefs') || '{}');
      return {
        enabled: saved.enabled ?? true,
        volume: saved.volume ?? 0.65,
        criticalOnly: saved.criticalOnly ?? false,
        voiceAnnouncement: saved.voiceAnnouncement ?? false,
      };
    } catch {
      return { enabled: true, volume: 0.65, criticalOnly: false, voiceAnnouncement: false };
    }
  });

  const [weatherBundle, setWeatherBundle] = useState(null);
  const [riskAnalysis, setRiskAnalysis] = useState(null);
  const [cityIdentity, setCityIdentity] = useState(null);
  const [aqiData, setAqiData] = useState(null);
  const [activeJourney, setActiveJourney] = useState(null);
  const [savedLocations, setSavedLocations] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [toasts, setToasts] = useState([]);
  const [loadingWeather, setLoadingWeather] = useState(false);
  const [weatherError, setWeatherError] = useState('');

  useEffect(() => {
    if (user?.default_location) setActiveLocation(user.default_location);
    if (user?.preferred_language) setLanguage(user.preferred_language);
  }, [user]);

  useEffect(() => {
    localStorage.setItem('wg_lang', language);
  }, [language]);

  useEffect(() => {
    localStorage.setItem('wg_color_mode', colorMode);
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', colorMode === 'dark');
    }
  }, [colorMode]);

  useEffect(() => {
    localStorage.setItem('wg_wallpaper', wallpaperMode);
  }, [wallpaperMode]);

  useEffect(() => {
    localStorage.setItem('wg_animations', String(animationsEnabled));
  }, [animationsEnabled]);

  useEffect(() => {
    localStorage.setItem('wg_lightweight', String(lightweightMode));
  }, [lightweightMode]);

  useEffect(() => {
    localStorage.setItem('wg_auto_speak', String(autoSpeak));
  }, [autoSpeak]);

  useEffect(() => {
    localStorage.setItem('wg_experience', experienceMode);
  }, [experienceMode]);

  useEffect(() => {
    localStorage.setItem('wg_sound_prefs', JSON.stringify(soundPrefs));
  }, [soundPrefs]);

  const completeOnboarding = useCallback(() => {
    localStorage.setItem('wg_onboarding_done', 'true');
    setOnboardingOpen(false);
  }, []);

  const replayOnboarding = useCallback(() => {
    setOnboardingOpen(true);
  }, []);

  const visualWeatherState = useMemo(
    () => mapWeatherToVisualState(weatherBundle, alerts, wallpaperMode),
    [weatherBundle, alerts, wallpaperMode]
  );

  const activeEnvironment = visualWeatherState.scene;

  const pushToast = useCallback(
    (toast) => {
      const id = `${Date.now()}-${Math.random()}`;
      setToasts((prev) => [...prev, { id, ...toast }]);
      if (toast.playSound !== false && soundPrefs.enabled) {
        playWeatherAlertSound({
          severity: toast.severity || 'LOW',
          enabled: soundPrefs.enabled,
          volume: soundPrefs.volume,
          criticalOnly: soundPrefs.criticalOnly,
        });
      }
      setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 6500);
    },
    [soundPrefs]
  );

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const triggerBrowserNotification = useCallback((title, body) => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission === 'granted') {
      new Notification(title, { body });
    }
  }, []);

  const loadWeatherData = useCallback(
    async (locParams) => {
      const params =
        typeof locParams === 'string'
          ? { location: locParams }
          : locParams || { location: activeLocation };

      setLoadingWeather(true);
      setWeatherError('');
      // Clear previous city identity & AQI immediately so old city never lingers during city switch
      setCityIdentity(null);
      setAqiData(null);
      try {
        const [bundle, risk, identity, aqi] = await Promise.all([
          weatherApi.forecast(params),
          riskApi.analyze(params),
          weatherApi.cityIdentity(params).catch(() => null),
          weatherApi.aqi(params).catch(() => null),
        ]);
        setWeatherBundle(bundle);
        setRiskAnalysis(risk);
        if (identity) setCityIdentity(identity);
        if (aqi) setAqiData(aqi);
        if (bundle?.current?.location_name) {
          setActiveLocation(bundle.current.location_name);
        }
      } catch (err) {
        const msg =
          err.response?.data?.detail ||
          err.message ||
          'Unable to load live weather data.';
        setWeatherError(msg);
      } finally {
        setLoadingWeather(false);
      }
    },
    [activeLocation]
  );

  const loadUserCollections = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const [locs, activeAlerts, notifs] = await Promise.all([
        locationsApi.list(),
        alertsApi.list(),
        alertsApi.notifications(),
      ]);
      setSavedLocations(locs);
      setAlerts(activeAlerts);
      setNotifications(notifs);
    } catch {
      // Handled gracefully
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadWeatherData({ location: activeLocation });
    if (isAuthenticated) {
      loadUserCollections();
    }
  }, [isAuthenticated]); // eslint-disable-line react-hooks/exhaustive-deps

  const selectLocation = async (loc) => {
    if (typeof loc === 'string') {
      await loadWeatherData({ location: loc });
    } else if (loc && loc.latitude !== undefined && loc.longitude !== undefined) {
      await loadWeatherData({
        location: loc.city_name || loc.name,
        lat: loc.latitude,
        lon: loc.longitude,
      });
    }
  };

  const saveLocationItem = async (loc) => {
    const saved = await locationsApi.add({
      city_name: loc.name || loc.city_name,
      country: loc.country || '',
      admin1: loc.admin1 || '',
      latitude: loc.latitude,
      longitude: loc.longitude,
      timezone: loc.timezone || 'auto',
      is_primary: false,
    });
    await loadUserCollections();
    pushToast({
      title: 'Location Saved',
      message: `${saved.city_name} added to your saved locations.`,
      severity: 'LOW',
    });
    return saved;
  };

  const removeSavedLocation = async (id) => {
    await locationsApi.remove(id);
    await loadUserCollections();
  };

  const runAlertCheck = async (locName = activeLocation) => {
    const res = await alertsApi.check({ location: locName });
    await loadUserCollections();
    if (res.new_alerts_created > 0) {
      const top = res.active_alerts?.[0];
      pushToast({
        title: top?.title || `New Weather Alert for ${res.location_name}`,
        message: top?.description || `${res.new_alerts_created} alert(s) triggered.`,
        severity: top?.severity || 'HIGH',
      });
      triggerBrowserNotification(
        top?.title || `WeatherGPT Alert (${res.location_name})`,
        top?.description || 'Check WeatherGPT Alerts.'
      );
    } else {
      pushToast({
        title: `Alert Check Complete (${res.location_name})`,
        message: `${res.active_alerts?.length || 0} active alert(s); official feeds checked.`,
        severity: 'LOW',
      });
    }
    return res;
  };

  const triggerPreviewNotification = async () => {
    const alert = await alertsApi.preview(activeLocation);
    await loadUserCollections();
    pushToast({
      title: alert.title,
      message: alert.description,
      severity: alert.severity,
    });
    triggerBrowserNotification(alert.title, alert.description);
    return alert;
  };

  return (
    <WeatherContext.Provider
      value={{
        activeLocation,
        setActiveLocation,
        language,
        setLanguage,
        colorMode,
        setColorMode,
        wallpaperMode,
        setWallpaperMode,
        animationsEnabled,
        setAnimationsEnabled,
        lightweightMode,
        setLightweightMode,
        autoSpeak,
        setAutoSpeak,
        experienceMode,
        setExperienceMode,
        onboardingOpen,
        completeOnboarding,
        replayOnboarding,
        floatingAssistantOpen,
        setFloatingAssistantOpen,
        soundPrefs,
        setSoundPrefs,
        activeEnvironment,
        visualWeatherState,
        weatherBundle,
        riskAnalysis,
        cityIdentity,
        aqiData,
        activeJourney,
        setActiveJourney,
        savedLocations,
        alerts,
        notifications,
        toasts,
        loadingWeather,
        weatherError,
        loadWeatherData,
        loadUserCollections,
        selectLocation,
        saveLocationItem,
        removeSavedLocation,
        runAlertCheck,
        triggerPreviewNotification,
        pushToast,
        dismissToast,
      }}
    >
      {children}
    </WeatherContext.Provider>
  );
}

export function useWeather() {
  return useContext(WeatherContext);
}
