import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { alertsApi, locationsApi, riskApi, weatherApi } from '../services/api';
import { useAuth } from './AuthContext';

const WeatherContext = createContext(null);

export function WeatherProvider({ children }) {
  const { user, isAuthenticated } = useAuth();

  const [activeLocation, setActiveLocation] = useState(user?.default_location || 'Hyderabad');
  const [language, setLanguage] = useState(user?.preferred_language || 'en');
  const [weatherBundle, setWeatherBundle] = useState(null);
  const [riskAnalysis, setRiskAnalysis] = useState(null);
  const [savedLocations, setSavedLocations] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [toasts, setToasts] = useState([]);
  const [loadingWeather, setLoadingWeather] = useState(false);
  const [weatherError, setWeatherError] = useState('');

  useEffect(() => {
    if (user?.default_location) {
      setActiveLocation(user.default_location);
    }
    if (user?.preferred_language) {
      setLanguage(user.preferred_language);
    }
  }, [user]);

  const pushToast = useCallback((toast) => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, ...toast }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 6500);
  }, []);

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
      try {
        const [bundle, risk] = await Promise.all([
          weatherApi.forecast(params),
          riskApi.analyze(params),
        ]);
        setWeatherBundle(bundle);
        setRiskAnalysis(risk);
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
    if (isAuthenticated) {
      loadWeatherData({ location: activeLocation });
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
        top?.description || 'Check WeatherGPT Smart Alerts dashboard.'
      );
    } else {
      pushToast({
        title: `Smart Alert Check Complete (${res.location_name})`,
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
        weatherBundle,
        riskAnalysis,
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
