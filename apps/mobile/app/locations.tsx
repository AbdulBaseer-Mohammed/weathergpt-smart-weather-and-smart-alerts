import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { locationsService, weatherService } from '../services/api';
import { useWeather } from '../context/WeatherContext';
import { useAppTheme } from '../context/ThemeContext';

export default function LocationsScreen() {
  const { refresh } = useWeather();
  const { theme } = useAppTheme();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [saved, setSaved] = useState<any[]>([]);

  const loadSaved = async () => {
    const rows = await locationsService.list();
    setSaved(rows);
  };

  useEffect(() => {
    loadSaved().catch(() => {});
  }, []);

  const search = async () => {
    if (!query.trim()) return;
    const rows = await weatherService.search(query.trim());
    setResults(rows);
  };

  return (
    <ScrollView style={{ backgroundColor: theme.bg }} contentContainerStyle={styles.container}>
      <View style={styles.row}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search city..."
          placeholderTextColor={theme.muted}
          style={[styles.input, { color: theme.text, borderColor: theme.border, backgroundColor: theme.card }]}
        />
        <Pressable onPress={search} style={[styles.btn, { backgroundColor: theme.accent }]}>
          <Text style={{ color: '#050b1a', fontWeight: '800' }}>Search</Text>
        </Pressable>
      </View>

      {results.map((r, i) => (
        <View key={i} style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Text style={{ color: theme.text, fontWeight: '700' }}>{r.name}, {r.country}</Text>
          <View style={styles.row}>
            <Pressable
              onPress={async () => {
                await refresh(r.name);
                router.back();
              }}
              style={[styles.smallBtn, { borderColor: theme.accent }]}
            >
              <Text style={{ color: theme.accent, fontSize: 12 }}>Select</Text>
            </Pressable>
            <Pressable
              onPress={async () => {
                await locationsService.add({
                  city_name: r.name,
                  country: r.country,
                  admin1: r.admin1,
                  latitude: r.latitude,
                  longitude: r.longitude,
                  timezone: r.timezone,
                });
                await loadSaved();
              }}
              style={[styles.smallBtn, { borderColor: theme.border }]}
            >
              <Text style={{ color: theme.text, fontSize: 12 }}>Save</Text>
            </Pressable>
          </View>
        </View>
      ))}

      <Text style={{ color: theme.text, fontWeight: '700', marginTop: 8 }}>Saved Locations</Text>
      {saved.map((s) => (
        <Pressable
          key={s.id}
          onPress={async () => {
            await refresh(s.city_name);
            router.back();
          }}
          style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}
        >
          <Text style={{ color: theme.text, fontWeight: '700' }}>{s.city_name}</Text>
          <Text style={{ color: theme.muted, fontSize: 12 }}>{s.country}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 14, gap: 10 },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  input: { flex: 1, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10 },
  btn: { borderRadius: 10, paddingHorizontal: 16, paddingVertical: 12 },
  card: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 6 },
  smallBtn: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
});
