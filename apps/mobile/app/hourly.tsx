import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useWeather } from '../context/WeatherContext';
import { useAppTheme } from '../context/ThemeContext';

export default function HourlyScreen() {
  const { bundle } = useWeather();
  const { theme } = useAppTheme();
  const hourly = bundle?.hourly || [];

  return (
    <ScrollView style={{ backgroundColor: theme.bg }} contentContainerStyle={styles.container}>
      {hourly.slice(0, 24).map((h: any) => (
        <View key={h.time} style={[styles.rowCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Text style={{ color: theme.accent, fontWeight: '700', width: 52 }}>{h.time?.slice(11, 16)}</Text>
          <Text style={{ color: theme.text, flex: 1 }}>{h.condition_text}</Text>
          <Text style={{ color: '#60a5fa', width: 48 }}>{h.rain_probability ?? 0}%</Text>
          <Text style={{ color: theme.text, fontWeight: '700', width: 52, textAlign: 'right' }}>
            {h.temperature_c}°C
          </Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 14, gap: 8 },
  rowCard: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 12, padding: 12 },
});
