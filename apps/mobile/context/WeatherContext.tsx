import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { weatherService } from '../services/api';
import { useAuth } from './AuthContext';
import { Lang } from '../utils/i18n';

interface WeatherCtx {
  location: string;
  setLocation: (loc: string) => void;
  language: Lang;
  setLanguage: (lang: Lang) => void;
  bundle: any;
  risk: any;
  loading: boolean;
  refresh: (loc?: string) => Promise<void>;
}

const WeatherContext = createContext<WeatherCtx>({} as WeatherCtx);

export function WeatherProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [location, setLocation] = useState(user?.default_location || 'Hyderabad');
  const [language, setLanguage] = useState<Lang>(user?.preferred_language || 'en');
  const [bundle, setBundle] = useState<any>(null);
  const [risk, setRisk] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user?.default_location) setLocation(user.default_location);
    if (user?.preferred_language) setLanguage(user.preferred_language);
  }, [user]);

  const refresh = useCallback(
    async (loc?: string) => {
      const target = loc || location;
      setLoading(true);
      try {
        const [f, r] = await Promise.all([
          weatherService.forecast(target),
          weatherService.risk(target),
        ]);
        setBundle(f);
        setRisk(r);
        if (f?.current?.location_name) setLocation(f.current.location_name);
      } finally {
        setLoading(false);
      }
    },
    [location]
  );

  useEffect(() => {
    if (user) {
      refresh(user.default_location || 'Hyderabad').catch(() => {});
    }
  }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <WeatherContext.Provider
      value={{ location, setLocation, language, setLanguage, bundle, risk, loading, refresh }}
    >
      {children}
    </WeatherContext.Provider>
  );
}

export function useWeather() {
  return useContext(WeatherContext);
}
