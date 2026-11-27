import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { weatherService } from '../services/api';
import { useWeather } from '../context/WeatherContext';
import { useAppTheme } from '../context/ThemeContext';

export default function MyDayScreen() {
  const { location } = useWeather();
  const { theme } = useAppTheme();
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    weatherService.myDay(location).then(setData).catch(() => {});
  }, [location]);

  return (
    <ScrollView style={{ backgroundColor: theme.bg }} contentContainerStyle={styles.container}>
      {(data?.blocks || []).map((b: any) => (
        <View key={b.window} style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={styles.row}>
            <Text style={{ color: theme.accent, fontWeight: '700' }}>{b.window}</Text>
            <Text style={{ color: theme.text, fontWeight: '700' }}>{b.suitability}</Text>
          </View>
          <Text style={{ color: theme.text, fontSize: 18, fontWeight: '800' }}>{b.temp_avg_c}°C • {b.condition}</Text>
          <Text style={{ color: theme.muted, fontSize: 12 }}>{b.advice}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 14, gap: 10 },
  card: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 6 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
});
