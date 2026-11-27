import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useWeather } from '../context/WeatherContext';
import { useAppTheme } from '../context/ThemeContext';
import { WeatherCard } from '../components/WeatherCard';

export default function FarmerModeScreen() {
  const { bundle, location } = useWeather();
  const { theme } = useAppTheme();
  const router = useRouter();
  const cur = bundle?.current;
  const tomorrow = bundle?.daily?.[1] || bundle?.daily?.[0];

  const [topic, setTopic] = useState<'work' | 'rain' | 'heat' | 'irrigation'>('work');

  const advice =
    topic === 'rain'
      ? `Rain probability is ${cur?.rain_probability ?? 0}% today and ${tomorrow?.rain_probability_max ?? 0}% tomorrow. Check local field drainage.`
      : topic === 'heat'
      ? `Temperature is ${cur?.temperature_c ?? '--'}°C with ${cur?.humidity ?? '--'}% humidity. Plan heavy farm work in cooler morning hours.`
      : topic === 'irrigation'
      ? `Tomorrow rain probability is ${tomorrow?.rain_probability_max ?? 0}%. Check local conditions before planning irrigation.`
      : `Wind is ${cur?.wind_speed_kmh ?? '--'} km/h and temperature is ${cur?.temperature_c ?? '--'}°C.`;

  return (
    <ScrollView style={{ backgroundColor: theme.bg }} contentContainerStyle={styles.container}>
      <Text style={[styles.heading, { color: theme.text }]}>Farmer Mode — {location}</Text>

      <View style={styles.grid}>
        <WeatherCard title="Temp" value={`${cur?.temperature_c ?? '--'}°C`} />
        <WeatherCard title="Rain Prob" value={`${cur?.rain_probability ?? 0}%`} />
        <WeatherCard title="Wind" value={`${cur?.wind_speed_kmh ?? '--'} km/h`} />
        <WeatherCard title="Humidity" value={`${cur?.humidity ?? '--'}%`} />
      </View>

      <View style={[styles.adviceBox, { backgroundColor: theme.mint, borderColor: theme.border }]}>
        <Text style={{ color: theme.text, fontSize: 16, fontWeight: '700', lineHeight: 23 }}>{advice}</Text>
      </View>

      <View style={styles.btnGrid}>
        {[
          ['work', 'Plan Farm Work'],
          ['rain', 'Check Rainfall'],
          ['heat', 'Check Heat'],
          ['irrigation', 'Plan Irrigation'],
        ].map(([id, label]) => (
          <Pressable
            key={id}
            onPress={() => setTopic(id as any)}
            style={[
              styles.btn,
              { backgroundColor: topic === id ? theme.primary : theme.card, borderColor: theme.border },
            ]}
          >
            <Text style={{ color: topic === id ? '#FFFFFF' : theme.text, fontWeight: '700', fontSize: 14 }}>
              {label}
            </Text>
          </Pressable>
        ))}
        <Pressable
          onPress={() => router.push('/(tabs)/alarms' as any)}
          style={[styles.btn, { backgroundColor: theme.softBlue, borderColor: theme.border }]}
        >
          <Text style={{ color: theme.text, fontWeight: '700', fontSize: 14 }}>View Weather Alerts</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 14 },
  heading: { fontSize: 22, fontWeight: '800' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  adviceBox: { borderWidth: 1, borderRadius: 16, padding: 16 },
  btnGrid: { gap: 10 },
  btn: { borderWidth: 1, borderRadius: 14, paddingVertical: 16, paddingHorizontal: 16, minHeight: 52, justifyContent: 'center' },
});
