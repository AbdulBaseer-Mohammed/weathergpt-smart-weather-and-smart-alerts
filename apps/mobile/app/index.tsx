import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../context/ThemeContext';

export default function SplashScreen() {
  const { user, loading } = useAuth();
  const { theme } = useAppTheme();
  const router = useRouter();

  useEffect(() => {
    if (!loading) {
      const timer = setTimeout(() => {
        router.replace(user ? '/(tabs)/dashboard' : '/auth');
      }, 600);
      return () => clearTimeout(timer);
    }
  }, [loading, user, router]);

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <View style={[styles.logoBox, { backgroundColor: theme.card, borderColor: theme.accent }]}>
        <Ionicons name="thunderstorm" size={44} color={theme.accent} />
      </View>
      <Text style={[styles.title, { color: theme.text }]}>WeatherGPT</Text>
      <Text style={[styles.sub, { color: theme.muted }]}>
        Weather Smarter. Plan Better. Live Better.
      </Text>
      <ActivityIndicator size="large" color={theme.accent} style={{ marginTop: 24 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  logoBox: { width: 88, height: 88, borderRadius: 24, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 28, fontWeight: '800', marginTop: 18 },
  sub: { fontSize: 13, textAlign: 'center', marginTop: 8, maxWidth: 280 },
});
