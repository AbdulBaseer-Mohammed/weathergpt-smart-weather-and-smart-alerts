import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../context/ThemeContext';
import { useWeather } from '../context/WeatherContext';
import { settingsService } from '../services/api';
import { registerMobilePushToken } from '../services/notifications';
import { Lang } from '../utils/i18n';

export default function SettingsScreen() {
  const { theme, toggleTheme } = useAppTheme();
  const { language, setLanguage } = useWeather();
  const [pushStatus, setPushStatus] = useState('');

  const updateLang = async (lang: Lang) => {
    setLanguage(lang);
    await settingsService.update({ preferred_language: lang }).catch(() => {});
  };

  return (
    <ScrollView style={{ backgroundColor: theme.bg }} contentContainerStyle={styles.container}>
      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={{ color: theme.text, fontWeight: '700' }}>Appearance</Text>
        <Pressable onPress={toggleTheme} style={[styles.btn, { borderColor: theme.accent }]}>
          <Text style={{ color: theme.accent, fontWeight: '700' }}>
            Switch to {theme.mode === 'dark' ? 'Light' : 'Dark'} Mode
          </Text>
        </Pressable>
      </View>

      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={{ color: theme.text, fontWeight: '700' }}>Language</Text>
        <View style={styles.row}>
          {(['en', 'hi', 'te'] as Lang[]).map((code) => (
            <Pressable
              key={code}
              onPress={() => updateLang(code)}
              style={[
                styles.langBtn,
                { borderColor: language === code ? theme.accent : theme.border },
              ]}
            >
              <Text style={{ color: language === code ? theme.accent : theme.text, fontWeight: '700' }}>
                {code.toUpperCase()}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={{ color: theme.text, fontWeight: '700' }}>Push Notifications</Text>
        <Pressable
          onPress={async () => {
            const res = await registerMobilePushToken();
            setPushStatus(res.token ? `Token registered: ${res.token}` : res.reason || 'Checked');
          }}
          style={[styles.btn, { borderColor: theme.accent }]}
        >
          <Text style={{ color: theme.accent, fontWeight: '700' }}>Register Device Push Token</Text>
        </Pressable>
        {pushStatus ? <Text style={{ color: theme.muted, fontSize: 12 }}>{pushStatus}</Text> : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 14, gap: 12 },
  card: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 10 },
  btn: { borderWidth: 1, borderRadius: 10, paddingVertical: 10, alignItems: 'center' },
  row: { flexDirection: 'row', gap: 8 },
  langBtn: { flex: 1, borderWidth: 1, borderRadius: 10, paddingVertical: 10, alignItems: 'center' },
});
