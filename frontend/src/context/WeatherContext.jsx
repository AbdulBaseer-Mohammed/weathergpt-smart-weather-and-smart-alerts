import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { alertsApi, assistantApi, locationsApi, riskApi, settingsApi, weatherApi } from '../services/api';
import { useAuth } from './AuthContext';
import { getSimpleWeatherPhrase, mapWeatherToVisualState } from '../theme/tokens';
import { playWeatherAlertSound } from '../utils/soundAlerts';
import i18n from '../i18n';
import { SPEECH_LOCALE_MAP } from '../hooks/useSpeech';
import { isSupportedLanguageInput, normalizeLanguageCode } from '../utils/i18n';

const WeatherContext = createContext(null);

export function WeatherProvider({ children }) {
  const { user, isAuthenticated } = useAuth();

  const [activeLocation, setActiveLocation] = useState(user?.default_location || 'Hyderabad');
  const [language, setLanguageState] = useState(() => {
    const saved = localStorage.getItem('wg_lang');
    if (isSupportedLanguageInput(saved)) return normalizeLanguageCode(saved);
    if (isSupportedLanguageInput(user?.preferred_language)) {
      return normalizeLanguageCode(user.preferred_language);
    }
    return 'en';
  });
  const [speechPrefs, setSpeechPrefs] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('wg_speech_prefs') || '{}');
      return {
        speechEnabled: saved.speechEnabled ?? true,
        autoCriticalSpeech: saved.autoCriticalSpeech ?? false,
        speechSpeed: Number(saved.speechSpeed || 1.0),
        preferredVoice: saved.preferredVoice || '',
      };
    } catch {
      return { speechEnabled: true, autoCriticalSpeech: false, speechSpeed: 1.0, preferredVoice: '' };
    }
  });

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
    if (isSupportedLanguageInput(user?.preferred_language)) {
      setLanguageState(normalizeLanguageCode(user.preferred_language));
    }
  }, [user]);

  useEffect(() => {
    if (!isAuthenticated) return;
    settingsApi
      .get()
      .then((prefs) => {
        if (isSupportedLanguageInput(prefs?.preferred_language)) {
          setLanguageState(normalizeLanguageCode(prefs.preferred_language));
        } else if (isSupportedLanguageInput(prefs?.preferred_voice_language)) {
          setLanguageState(normalizeLanguageCode(prefs.preferred_voice_language));
        }
        setSpeechPrefs({
          speechEnabled: prefs?.speech_enabled ?? true,
          autoCriticalSpeech: prefs?.automatic_critical_alert_speech ?? false,
          speechSpeed: Number(prefs?.speech_speed || 1.0),
          preferredVoice: prefs?.preferred_voice || '',
        });
      })
      .catch(() => {});
  }, [isAuthenticated]);

  useEffect(() => {
    const safeLang = normalizeLanguageCode(language);
    localStorage.setItem('wg_lang', safeLang);
    if (i18n.language !== safeLang) {
      i18n.changeLanguage(safeLang);
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = safeLang;
      document.documentElement.dir = safeLang === 'ur' ? 'rtl' : 'ltr';
    }
  }, [language]);

  useEffect(() => {
    localStorage.setItem('wg_speech_prefs', JSON.stringify(speechPrefs));
  }, [speechPrefs]);

  const setLanguage = useCallback(
    (nextLang) => {
      const safeLang = normalizeLanguageCode(nextLang);
      setLanguageState(safeLang);
      localStorage.setItem('wg_lang', safeLang);
      i18n.changeLanguage(safeLang);
      if (typeof document !== 'undefined') {
        document.documentElement.lang = safeLang;
        document.documentElement.dir = safeLang === 'ur' ? 'rtl' : 'ltr';
      }
      try {
        const stored = JSON.parse(localStorage.getItem('weathergpt_user') || 'null');
        if (stored) {
          localStorage.setItem(
            'weathergpt_user',
            JSON.stringify({ ...stored, preferred_language: safeLang })
          );
        }
      } catch {
        // Ignore storage error
      }
      if (isAuthenticated) {
        settingsApi
          .update({
            preferred_language: safeLang,
            preferred_voice_language: SPEECH_LOCALE_MAP[safeLang] || 'en-IN',
          })
          .catch(() => {});
      }
    },
    [isAuthenticated]
  );

  const updateSpeechPrefs = useCallback(
    (partial) => {
      setSpeechPrefs((prev) => {
        const next = { ...prev, ...partial };
        localStorage.setItem('wg_speech_prefs', JSON.stringify(next));
        if (isAuthenticated) {
          settingsApi
            .update({
              speech_enabled: next.speechEnabled,
              automatic_critical_alert_speech: next.autoCriticalSpeech,
              speech_speed: next.speechSpeed,
              preferred_voice: next.preferredVoice || null,
            })
            .catch(() => {});
        }
        return next;
      });
    },
    [isAuthenticated]
  );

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

  // Unified AI Assistant conversation state shared across Homepage Speak-or-Type bar, Floating AI Orb, and /assistant
  const [assistantMessages, setAssistantMessages] = useState([]);
  const [assistantLoading, setAssistantLoading] = useState(false);
  const [assistantError, setAssistantError] = useState('');
  const [assistantTrace, setAssistantTrace] = useState([]);
  const loadedHistoryRef = useRef(false);

  const loadAssistantHistory = useCallback(async (force = false) => {
    if (!isAuthenticated) return [];
    if (loadedHistoryRef.current && !force) return assistantMessages;
    loadedHistoryRef.current = true;
    try {
      const rows = await assistantApi.history('default', 30);
      if (Array.isArray(rows)) {
        const mapped = rows.map((r) => ({
          id: `hist-${r.id}`,
          role: r.role,
          text: r.content,
          content: r.content,
          location: r.location_context,
          location_context: r.location_context,
          data_sources: r.data_sources || ['Open-Meteo API'],
          source: r.data_sources?.[0] || 'Open-Meteo API',
          agent_trace: r.agent_trace || [],
          created_at: r.created_at,
        }));
        setAssistantMessages(mapped);
        const lastAi = [...mapped].reverse().find((m) => m.role === 'assistant');
        if (lastAi?.agent_trace?.length) {
          setAssistantTrace(lastAi.agent_trace);
        }
        return mapped;
      }
    } catch {
      // Ignore history load error
    }
    return [];
  }, [isAuthenticated]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!isAuthenticated) {
      loadedHistoryRef.current = false;
      return;
    }
    loadAssistantHistory();
  }, [isAuthenticated, loadAssistantHistory]);

  const clearAssistantHistory = useCallback(async () => {
    if (isAuthenticated) {
      await assistantApi.clearHistory('default');
    }
    setAssistantMessages([]);
    setAssistantTrace([]);
    setAssistantError('');
  }, [isAuthenticated]);

  const extractGuestLocations = (queryText) => {
    const cleaned = String(queryText || '').trim();
    const compareMatch =
      cleaned.match(/\bcompare\s+([a-zA-Z0-9\s\-]{2,30}?)\s+(?:and|vs|with|&)\s+([a-zA-Z0-9\s\-]{2,30})(?:[?.!,]|$)/i) ||
      cleaned.match(/\b([a-zA-Z0-9\s\-]{2,30}?)\s+(?:vs|versus)\s+([a-zA-Z0-9\s\-]{2,30})(?:[?.!,]|$)/i);
    if (compareMatch) {
      return {
        primary: compareMatch[1].trim(),
        secondary: compareMatch[2].trim(),
        explicit: true,
      };
    }
    if (/\b(here|my location|current location)\b|یہاں|میرے مقام|ఇక్కడ|నా ప్రదేశం|यहाँ|मेरे स्थान/i.test(cleaned)) {
      return { primary: activeLocation, secondary: null, explicit: false };
    }
    const locMatch = cleaned.match(
      /\b(?:in|at|for|of|from)\s+([a-zA-Z][a-zA-Z0-9\s\-]{1,28}?)(?:\s+(?:today|tomorrow|tonight|now|this|next|week|please|currently)\b|[?.!,]|$)/i
    );
    if (locMatch) {
      const candidate = locMatch[1].trim();
      const nonLoc = new Set([
        'morning',
        'afternoon',
        'evening',
        'night',
        'today',
        'tomorrow',
        'summer',
        'winter',
        'monsoon',
        'area',
        'city',
        'farm',
        'english',
        'hindi',
        'telugu',
        'urdu',
      ]);
      if (!nonLoc.has(candidate.toLowerCase())) {
        return { primary: candidate, secondary: null, explicit: true };
      }
    }
    return { primary: activeLocation, secondary: null, explicit: false };
  };

  const askWeatherGPT = useCallback(
    async (rawQuery, { contextPrefix = '' } = {}) => {
      const q = String(rawQuery || '').trim();
      if (!q || assistantLoading) return null;

      setAssistantError('');
      setAssistantLoading(true);
      const userEntry = {
        id: `u-${Date.now()}`,
        role: 'user',
        text: q,
        content: q,
        location: activeLocation,
        location_context: activeLocation,
        created_at: new Date().toISOString(),
      };
      setAssistantMessages((prev) => [...prev, userEntry]);

      try {
        let aiMsg;
        if (isAuthenticated) {
          const res = await assistantApi.chat({
            message: `${contextPrefix}${q}`,
            location: activeLocation,
            language,
            session_id: 'default',
          });
          setAssistantTrace(res.agent_trace || []);
          aiMsg = {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: res.reply,
            content: res.reply,
            location: res.location_used || activeLocation,
            location_context: res.location_used || activeLocation,
            data_sources: res.data_sources || ['Open-Meteo API'],
            source: res.data_sources?.[0] || 'Open-Meteo API',
            risk_summary: res.risk_summary,
            recommendations: res.recommendations || [],
            agent_trace: res.agent_trace || [],
            updated_at: res.updated_at,
            created_at: new Date().toISOString(),
          };
        } else {
          const parsed = extractGuestLocations(q);
          const primaryMatches = parsed.explicit
            ? await weatherApi.search(parsed.primary).catch(() => [])
            : null;
          if (parsed.explicit && (!primaryMatches || primaryMatches.length === 0)) {
            const clarify =
              language === 'hi'
                ? `क्षमा करें, मुझे "${parsed.primary}" का लाइव मौसम स्थान नहीं मिला। कृपया स्पष्ट शहर नाम लिखें।`
                : language === 'te'
                ? `క్షమించండి, "${parsed.primary}" కోసం ప్రత్యక్ష వాతావరణ ప్రదేశం కనుగొనబడలేదు. దయచేసి సరైన నగరం పేరు నమోదు చేయండి.`
                : language === 'ur'
                ? `معذرت، "${parsed.primary}" کے لیے لائیو موسمی مقام نہیں ملا۔ براہ کرم درست شہر کا نام درج کریں۔`
                : `I could not find a live weather location matching "${parsed.primary}". Please check the city spelling or include the country.`;
            aiMsg = {
              id: `a-${Date.now()}`,
              role: 'assistant',
              text: clarify,
              content: clarify,
              location: parsed.primary,
              location_context: parsed.primary,
              data_sources: ['Open-Meteo Geocoding API'],
              source: 'Open-Meteo Geocoding API',
              created_at: new Date().toISOString(),
            };
          } else {
            const pTarget = primaryMatches?.[0]
              ? { location: primaryMatches[0].name, lat: primaryMatches[0].latitude, lon: primaryMatches[0].longitude }
              : { location: parsed.primary };
            const [fc, rk] = await Promise.all([
              weatherApi.forecast(pTarget),
              riskApi.analyze(pTarget),
            ]);
            const c = fc.current;
            const tmr = fc.daily?.[1] || fc.daily?.[0];
            const phrase = getSimpleWeatherPhrase(c, language);
            let replyText = '';
            if (parsed.secondary) {
              const secMatches = await weatherApi.search(parsed.secondary).catch(() => []);
              if (secMatches?.length) {
                const fc2 = await weatherApi.forecast({
                  location: secMatches[0].name,
                  lat: secMatches[0].latitude,
                  lon: secMatches[0].longitude,
                });
                const c2 = fc2.current;
                const diff = (Number(c.temperature_c || 0) - Number(c2.temperature_c || 0)).toFixed(1);
                replyText =
                  language === 'ur'
                    ? `${c.location_name}: ${c.temperature_c}°C (${c.condition_text}، بارش ${c.rain_probability ?? 0}%) بمقابلہ ${c2.location_name}: ${c2.temperature_c}°C (${c2.condition_text}، بارش ${c2.rain_probability ?? 0}%)۔ درجہ حرارت کا فرق ${Math.abs(Number(diff))}°C ہے۔`
                    : language === 'hi'
                    ? `${c.location_name}: ${c.temperature_c}°C (${c.condition_text}, बारिश ${c.rain_probability ?? 0}%) बनाम ${c2.location_name}: ${c2.temperature_c}°C (${c2.condition_text}, बारिश ${c2.rain_probability ?? 0}%)। तापमान अंतर ${Math.abs(Number(diff))}°C है।`
                    : language === 'te'
                    ? `${c.location_name}: ${c.temperature_c}°C (${c.condition_text}, వర్షం ${c.rain_probability ?? 0}%) vs ${c2.location_name}: ${c2.temperature_c}°C (${c2.condition_text}, వర్షం ${c2.rain_probability ?? 0}%). ఉష్ణోగ్రత తేడా ${Math.abs(Number(diff))}°C.`
                    : `${c.location_name}: ${c.temperature_c}°C (${c.condition_text}, rain ${c.rain_probability ?? 0}%, wind ${c.wind_speed_kmh ?? 0} km/h) vs ${c2.location_name}: ${c2.temperature_c}°C (${c2.condition_text}, rain ${c2.rain_probability ?? 0}%, wind ${c2.wind_speed_kmh ?? 0} km/h). Temperature difference: ${Math.abs(Number(diff))}°C.`;
              }
            }
            if (!replyText) {
              replyText =
                language === 'ur'
                  ? `${c.location_name}: اس وقت ${c.temperature_c}°C (${c.condition_text})، بارش کا امکان ${c.rain_probability ?? 0}%، ہوا ${c.wind_speed_kmh ?? 0} km/h۔ کل: ${tmr?.temp_min_c}°C سے ${tmr?.temp_max_c}°C، بارش ${tmr?.rain_probability_max ?? 0}%۔ ${phrase}`
                  : language === 'hi'
                  ? `${c.location_name}: अभी ${c.temperature_c}°C (${c.condition_text}), बारिश संभावना ${c.rain_probability ?? 0}%, हवा ${c.wind_speed_kmh ?? 0} km/h। कल: ${tmr?.temp_min_c}°C–${tmr?.temp_max_c}°C, बारिश ${tmr?.rain_probability_max ?? 0}%। ${phrase}`
                  : language === 'te'
                  ? `${c.location_name}: ప్రస్తుతం ${c.temperature_c}°C (${c.condition_text}), వర్షం అవకాశం ${c.rain_probability ?? 0}%, గాలి ${c.wind_speed_kmh ?? 0} km/h. రేపు: ${tmr?.temp_min_c}°C–${tmr?.temp_max_c}°C, వర్షం ${tmr?.rain_probability_max ?? 0}%. ${phrase}`
                  : `${c.location_name}: Currently ${c.temperature_c}°C (${c.condition_text}), rain probability ${c.rain_probability ?? 0}%, wind ${c.wind_speed_kmh ?? 0} km/h. Tomorrow: ${tmr?.temp_min_c}°C–${tmr?.temp_max_c}°C, rain chance ${tmr?.rain_probability_max ?? 0}%. ${phrase} (Overall Risk: ${rk.overall_level}).`;
            }
            aiMsg = {
              id: `a-${Date.now()}`,
              role: 'assistant',
              text: replyText,
              content: replyText,
              location: c.location_name,
              location_context: c.location_name,
              data_sources: [fc.source || 'Open-Meteo API'],
              source: fc.source || 'Open-Meteo API',
              risk_summary: rk,
              recommendations: [],
              created_at: new Date().toISOString(),
            };
          }
        }

        setAssistantMessages((prev) => [...prev, aiMsg]);
        return aiMsg;
      } catch (err) {
        const msg = err?.response?.data?.detail || 'Unable to connect to WeatherGPT AI right now.';
        setAssistantError(msg);
        return null;
      } finally {
        setAssistantLoading(false);
      }
    },
    [assistantLoading, activeLocation, isAuthenticated, language]
  );

  return (
    <WeatherContext.Provider
      value={{
        activeLocation,
        setActiveLocation,
        language,
        setLanguage,
        dir: language === 'ur' ? 'rtl' : 'ltr',
        speechPrefs,
        updateSpeechPrefs,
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
        assistantMessages,
        assistantLoading,
        assistantError,
        assistantTrace,
        loadAssistantHistory,
        clearAssistantHistory,
        askWeatherGPT,
      }}
    >
      {children}
    </WeatherContext.Provider>
  );
}

export function useWeather() {
  return useContext(WeatherContext);
}
