import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useWeather } from '../context/WeatherContext';
import { useAppTheme } from '../context/ThemeContext';
import { WeatherCard } from '../components/WeatherCard';

export default function LiveWeatherScreen() {
  const { bundle } = useWeather();
  const { theme } = useAppTheme();
  const cur = bundle?.current;

  return (
    <ScrollView style={{ backgroundColor: theme.bg }} contentContainerStyle={styles.container}>
      <Text style={[styles.heading, { color: theme.text }]}>
        Live Weather — {cur?.location_name || 'City'}
      </Text>
      <Text style={{ color: theme.muted, fontSize: 13 }}>
        Observed: {cur?.observed_at || '--'} • {cur?.source || 'Open-Meteo'}
      </Text>

      <View style={styles.grid}>
        <WeatherCard title="Temperature" value={`${cur?.temperature_c ?? '--'}°C`} subtitle={`Feels ${cur?.feels_like_c ?? '--'}°C`} />
        <WeatherCard title="Humidity" value={`${cur?.humidity ?? '--'}%`} />
        <WeatherCard title="Pressure" value={`${cur?.pressure_hpa ?? '--'} hPa`} />
        <WeatherCard title="Visibility" value={`${cur?.visibility_km ?? '--'} km`} />
        <WeatherCard title="Wind Speed" value={`${cur?.wind_speed_kmh ?? '--'} km/h`} />
        <WeatherCard title="Rain Chance" value={`${cur?.rain_probability ?? 0}%`} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12 },
  heading: { fontSize: 22, fontWeight: '800' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 6 },
});
