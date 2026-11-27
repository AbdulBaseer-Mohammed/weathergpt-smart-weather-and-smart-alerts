import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import { useAppTheme } from '../../context/ThemeContext';
import { useWeather } from '../../context/WeatherContext';

export default function ProfileTab() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useAppTheme();
  const { language } = useWeather();
  const router = useRouter();

  return (
    <ScrollView style={{ backgroundColor: theme.bg }} contentContainerStyle={styles.container}>
      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={{ color: theme.text, fontSize: 22, fontWeight: '800' }}>{user?.full_name || 'WeatherGPT User'}</Text>
        <Text style={{ color: theme.primary, marginTop: 4, fontSize: 15 }}>{user?.email}</Text>
        <Text style={{ color: theme.muted, marginTop: 8, fontSize: 14 }}>
          Default City: {user?.default_location || 'Hyderabad'} • Language: {language.toUpperCase()}
        </Text>
      </View>

      <Pressable
        onPress={toggleTheme}
        style={[styles.btn, { backgroundColor: theme.card, borderColor: theme.border }]}
      >
        <Text style={{ color: theme.text, fontWeight: '700', fontSize: 15 }}>
          Switch to {theme.mode === 'light' ? 'Dark' : 'Light'} Mode
        </Text>
      </Pressable>

      <Pressable
        onPress={() => router.push('/settings' as any)}
        style={[styles.btn, { backgroundColor: theme.card, borderColor: theme.border }]}
      >
        <Text style={{ color: theme.text, fontWeight: '700', fontSize: 15 }}>
          Open All Settings & Push Setup
        </Text>
      </Pressable>

      <Pressable
        onPress={async () => {
          await logout();
          router.replace('/auth');
        }}
        style={styles.logoutBtn}
      >
        <Text style={{ color: '#b91c1c', fontWeight: '800', fontSize: 15 }}>Sign Out</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 14 },
  card: { borderWidth: 1, borderRadius: 18, padding: 18 },
  btn: { borderWidth: 1, borderRadius: 14, paddingVertical: 16, alignItems: 'center', minHeight: 52 },
  logoutBtn: { borderWidth: 1, borderColor: '#fca5a5', backgroundColor: '#fef2f2', borderRadius: 14, paddingVertical: 16, alignItems: 'center', minHeight: 52 },
});
