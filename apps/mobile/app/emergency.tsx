import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { weatherService } from '../services/api';
import { useWeather } from '../context/WeatherContext';
import { useAppTheme } from '../context/ThemeContext';

export default function EmergencyScreen() {
  const { location } = useWeather();
  const { theme } = useAppTheme();
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    weatherService.emergency(location).then(setData).catch(() => {});
  }, [location]);

  return (
    <ScrollView style={{ backgroundColor: theme.bg }} contentContainerStyle={styles.container}>
      <View
        style={[
          styles.banner,
          {
            backgroundColor: data?.emergency_mode_recommended ? '#4c0519' : theme.card,
            borderColor: data?.emergency_mode_recommended ? '#f43f5e' : theme.border,
          },
        ]}
      >
        <Text style={{ color: '#ffffff', fontSize: 18, fontWeight: '800' }}>
          {data?.emergency_mode_recommended ? 'HIGH / SEVERE READINESS' : 'STANDBY READINESS'}
        </Text>
        <Text style={{ color: '#e2e8f0', marginTop: 4 }}>
          {location} • Risk: {data?.overall_risk || '--'} ({data?.overall_score ?? 0}/100)
        </Text>
      </View>

      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={{ color: theme.text, fontWeight: '700' }}>Emergency Checklist</Text>
        {(data?.checklist || []).map((c: string, i: number) => (
          <Text key={i} style={{ color: theme.muted, fontSize: 13 }}>• {c}</Text>
        ))}
      </View>

      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={{ color: theme.text, fontWeight: '700' }}>Emergency Helplines</Text>
        {(data?.emergency_contacts_india || []).map((h: any) => (
          <Text key={h.number} style={{ color: theme.accent, fontWeight: '700', fontSize: 14 }}>
            {h.label}: {h.number}
          </Text>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 14, gap: 12 },
  banner: { borderWidth: 1.5, borderRadius: 16, padding: 16 },
  card: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 8 },
});
