import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useWeather } from '../context/WeatherContext';
import { useAppTheme } from '../context/ThemeContext';

export default function Forecast7DScreen() {
  const { bundle } = useWeather();
  const { theme } = useAppTheme();
  const daily = bundle?.daily || [];

  return (
    <ScrollView style={{ backgroundColor: theme.bg }} contentContainerStyle={styles.container}>
      {daily.map((d: any) => (
        <View key={d.date} style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={styles.top}>
            <Text style={{ color: theme.accent, fontWeight: '700' }}>{d.date}</Text>
            <Text style={{ color: theme.text, fontWeight: '700' }}>
              {d.temp_min_c}° / {d.temp_max_c}°C
            </Text>
          </View>
          <Text style={{ color: theme.text }}>{d.condition_text}</Text>
          <Text style={{ color: theme.muted, fontSize: 12 }}>
            Rain: {d.rain_probability_max ?? 0}% ({d.precipitation_sum_mm ?? 0} mm) • Wind: {d.wind_speed_max_kmh ?? '--'} km/h
          </Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 14, gap: 10 },
  card: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 4 },
  top: { flexDirection: 'row', justifyContent: 'space-between' },
});
