import React from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useWeather } from '../../context/WeatherContext';
import { useAppTheme } from '../../context/ThemeContext';
import { Lang } from '../../utils/i18n';

export default function DashboardTab() {
  const { bundle, risk, location, language, setLanguage, loading, refresh } = useWeather();
  const { theme } = useAppTheme();
  const router = useRouter();
  const cur = bundle?.current;

  const simplePhrase =
    (cur?.rain_probability ?? 0) >= 60
      ? 'Rain is likely today. Carry an umbrella when going outside.'
      : (cur?.temperature_c ?? 25) >= 36
      ? 'It may be hot in the afternoon. Carry water when going outside.'
      : 'Weather looks calm and comfortable for outdoor work and travel.';

  const actions = [
    { label: 'Will It Rain?', sub: 'Rain & umbrella check', icon: 'rainy', route: '/(tabs)/assistant' },
    { label: 'Help Me Farm', sub: 'Farmer weather guide', icon: 'leaf', route: '/farmer' },
    { label: 'Plan My Travel', sub: 'Road & rain safety', icon: 'car', route: '/my-day' },
    { label: 'Check My Event', sub: 'Weather Calendar', icon: 'calendar', route: '/(tabs)/calendar' },
    { label: 'Ask WeatherGPT', sub: 'Voice & AI answers', icon: 'mic', route: '/(tabs)/assistant' },
  ];

  const extraLinks = [
    { label: 'Live Weather', route: '/live' },
    { label: 'Hourly (24h)', route: '/hourly' },
    { label: '7-Day Outlook', route: '/forecast7d' },
    { label: 'Emergency Mode', route: '/emergency' },
    { label: 'Saved Locations', route: '/locations' },
    { label: 'Notifications', route: '/notifications' },
  ];

  return (
    <ScrollView
      style={{ backgroundColor: theme.bg }}
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => refresh()} />}
    >
      {/* Quick Language Pills */}
      <View style={styles.langRow}>
        {(['en', 'hi', 'te'] as Lang[]).map((code) => (
          <Pressable
            key={code}
            onPress={() => setLanguage(code)}
            style={[
              styles.langPill,
              {
                backgroundColor: language === code ? theme.primary : theme.card,
                borderColor: theme.border,
              },
            ]}
          >
            <Text style={{ color: language === code ? '#FFFFFF' : theme.text, fontWeight: '700', fontSize: 13 }}>
              {code === 'en' ? 'English' : code === 'hi' ? 'हिन्दी' : 'తెలుగు'}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* Main Accessible Weather Card */}
      <View style={[styles.hero, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <View style={styles.heroHeader}>
          <View>
            <Text style={[styles.city, { color: theme.primary }]}>{cur?.location_name || location}</Text>
            <Text style={[styles.temp, { color: theme.text }]}>{cur?.temperature_c ?? '--'}°C</Text>
          </View>
          <View style={[styles.iconCircle, { backgroundColor: theme.softBlue }]}>
            <Ionicons
              name={(cur?.rain_probability ?? 0) >= 55 ? 'rainy' : cur?.is_day === false ? 'moon' : 'sunny'}
              size={40}
              color={theme.primary}
            />
          </View>
        </View>

        <Text style={[styles.cond, { color: theme.text }]}>
          Today&apos;s weather is {(cur?.condition_text || 'clear').toLowerCase()}.
        </Text>

        <View style={[styles.adviceBox, { backgroundColor: theme.mint, borderColor: theme.border }]}>
          <Text style={{ color: theme.text, fontSize: 15, fontWeight: '600', lineHeight: 22 }}>
            {simplePhrase}
          </Text>
        </View>

        <Pressable
          onPress={() => router.push('/(tabs)/assistant' as any)}
          style={[styles.voiceBtn, { backgroundColor: theme.primary }]}
        >
          <Ionicons name="mic" size={22} color="#FFFFFF" />
          <Text style={styles.voiceBtnText}>Speak to WeatherGPT</Text>
        </Pressable>

        {risk ? (
          <Text style={[styles.riskLine, { color: theme.muted }]}>
            Alert Status: {risk.overall_level} ({risk.overall_score}/100)
          </Text>
        ) : null}
      </View>

      {/* 5 Large Activity Cards */}
      <Text style={[styles.sectionTitle, { color: theme.text }]}>What would you like to check?</Text>
      <View style={styles.actionList}>
        {actions.map((a) => (
          <Pressable
            key={a.label}
            onPress={() => router.push(a.route as any)}
            style={[styles.actionCard, { backgroundColor: theme.card, borderColor: theme.border }]}
          >
            <View style={[styles.actionIcon, { backgroundColor: theme.mint }]}>
              <Ionicons name={a.icon as any} size={24} color={theme.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: theme.text, fontSize: 16, fontWeight: '800' }}>{a.label}</Text>
              <Text style={{ color: theme.muted, fontSize: 13, marginTop: 2 }}>{a.sub}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={theme.muted} />
          </Pressable>
        ))}
      </View>

      <Text style={[styles.sectionTitle, { color: theme.text }]}>More Tools</Text>
      <View style={styles.linkGrid}>
        {extraLinks.map((item) => (
          <Pressable
            key={item.route}
            onPress={() => router.push(item.route as any)}
            style={[styles.linkBtn, { backgroundColor: theme.card, borderColor: theme.border }]}
          >
            <Text style={{ color: theme.text, fontWeight: '700', fontSize: 14 }}>{item.label}</Text>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 16 },
  langRow: { flexDirection: 'row', gap: 8 },
  langPill: { flex: 1, borderWidth: 1, borderRadius: 12, paddingVertical: 10, alignItems: 'center', minHeight: 44, justifyContent: 'center' },
  hero: { borderWidth: 1, borderRadius: 22, padding: 20, gap: 8 },
  heroHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  iconCircle: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  city: { fontSize: 14, fontWeight: '800', textTransform: 'uppercase' },
  temp: { fontSize: 48, fontWeight: '800', marginTop: 2 },
  cond: { fontSize: 17, fontWeight: '700' },
  adviceBox: { borderWidth: 1, borderRadius: 14, padding: 14, marginTop: 4 },
  voiceBtn: { borderRadius: 14, paddingVertical: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 6, minHeight: 54 },
  voiceBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  riskLine: { fontSize: 13, marginTop: 4 },
  sectionTitle: { fontSize: 17, fontWeight: '800', marginTop: 4 },
  actionList: { gap: 10 },
  actionCard: { borderWidth: 1, borderRadius: 18, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 68 },
  actionIcon: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  linkGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  linkBtn: { borderWidth: 1, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 14, minWidth: '47%', flex: 1, minHeight: 48, justifyContent: 'center' },
});
