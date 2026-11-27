import React, { createContext, useContext, useState } from 'react';

export interface AppTheme {
  mode: 'dark' | 'light';
  bg: string;
  card: string;
  mint: string;
  softBlue: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  primary: string;
}

const LIGHT_THEME: AppTheme = {
  mode: 'light',
  bg: '#F7FBF8',
  card: '#FFFFFF',
  mint: '#E9F7EF',
  softBlue: '#EAF5FC',
  border: '#D9EAE0',
  text: '#183A30',
  muted: '#71827B',
  accent: '#21865B',
  primary: '#21865B',
};

const DARK_THEME: AppTheme = {
  mode: 'dark',
  bg: '#0D1B18',
  card: '#132622',
  mint: '#16362C',
  softBlue: '#152B38',
  border: '#234239',
  text: '#EEF7F3',
  muted: '#A1B5AD',
  accent: '#75C8EA',
  primary: '#34B37E',
};

const ThemeContext = createContext<{
  theme: AppTheme;
  toggleTheme: () => void;
}>({ theme: LIGHT_THEME, toggleTheme: () => {} });

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<'dark' | 'light'>('light');
  const toggleTheme = () => setMode((m) => (m === 'dark' ? 'light' : 'dark'));
  return (
    <ThemeContext.Provider value={{ theme: mode === 'dark' ? DARK_THEME : LIGHT_THEME, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useAppTheme() {
  return useContext(ThemeContext);
}
