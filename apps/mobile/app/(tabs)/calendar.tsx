import React, { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { plansService } from '../../services/api';
import { useWeather } from '../../context/WeatherContext';
import { useAppTheme } from '../../context/ThemeContext';

export default function CalendarTab() {
  const { location } = useWeather();
  const { theme } = useAppTheme();
  const [plans, setPlans] = useState<any[]>([]);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(() => new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState('16:00');
  const [category, setCategory] = useState('Cricket match');

  const load = async () => {
    const data = await plansService.list();
    setPlans(data);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const createPlan = async () => {
    if (!title.trim()) return;
    await plansService.create({
      title: title.trim(),
      location_name: location,
      planned_date: date,
      start_time: startTime,
      duration_minutes: 180,
      category,
      timezone: 'Asia/Kolkata',
      monitoring_enabled: true,
    });
    setTitle('');
    await load();
  };

  const checkAlternatives = async (planId: number) => {
    const res = await plansService.alternatives(planId);
    const msg = res.forecast_available
      ? (res.alternatives || [])
          .slice(0, 3)
          .map((a: any) => `${a.start_time}-${a.end_time}: ${a.risk_level} (${a.rain_probability_max}% rain)`)
          .join('\n')
      : res.message;
    Alert.alert('Alternative Windows', msg || 'No alternatives found.');
  };

  return (
    <ScrollView style={{ backgroundColor: theme.bg }} contentContainerStyle={styles.container}>
      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.title, { color: theme.text }]}>Plan Activity ({location})</Text>
        <TextInput
          placeholder="Event name (e.g., Outdoor Cricket Match)"
          placeholderTextColor={theme.muted}
          value={title}
          onChangeText={setTitle}
          style={[styles.input, { color: theme.text, borderColor: theme.border }]}
        />
        <View style={styles.row}>
          <TextInput
            value={date}
            onChangeText={setDate}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={theme.muted}
            style={[styles.input, styles.half, { color: theme.text, borderColor: theme.border }]}
          />
          <TextInput
            value={startTime}
            onChangeText={setStartTime}
            placeholder="HH:MM"
            placeholderTextColor={theme.muted}
            style={[styles.input, styles.half, { color: theme.text, borderColor: theme.border }]}
          />
        </View>
        <TextInput
          value={category}
          onChangeText={setCategory}
          placeholder="Category (Wedding, Travel, Farming...)"
          placeholderTextColor={theme.muted}
          style={[styles.input, { color: theme.text, borderColor: theme.border }]}
        />
        <Pressable onPress={createPlan} style={[styles.btn, { backgroundColor: theme.accent }]}>
          <Text style={{ color: '#050b1a', fontWeight: '800' }}>Save & Monitor Weather</Text>
        </Pressable>
      </View>

      {plans.map((p) => (
        <View key={p.id} style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Text style={{ color: theme.text, fontWeight: '700', fontSize: 15 }}>{p.title}</Text>
          <Text style={{ color: theme.muted, fontSize: 12 }}>
            {p.planned_date} at {p.start_time} • {p.location_name} • {p.category}
          </Text>
          <Text style={{ color: theme.accent, fontSize: 12 }}>
            Status: {p.monitoring_status} | Forecast: {p.forecast_status}
          </Text>
          <View style={styles.row}>
            <Pressable
              onPress={() => checkAlternatives(p.id)}
              style={[styles.smallBtn, { borderColor: theme.accent }]}
            >
              <Text style={{ color: theme.accent, fontSize: 12 }}>Alternative Times</Text>
            </Pressable>
            <Pressable
              onPress={async () => {
                await plansService.remove(p.id);
                await load();
              }}
              style={[styles.smallBtn, { borderColor: '#fb7185' }]}
            >
              <Text style={{ color: '#fb7185', fontSize: 12 }}>Delete</Text>
            </Pressable>
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12 },
  card: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 8 },
  title: { fontSize: 16, fontWeight: '700' },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 13 },
  row: { flexDirection: 'row', gap: 8 },
  half: { flex: 1 },
  btn: { borderRadius: 10, paddingVertical: 12, alignItems: 'center', marginTop: 4 },
  smallBtn: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
});
