import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../context/ThemeContext';

export default function AuthScreen() {
  const { login, register } = useAuth();
  const { theme } = useAppTheme();
  const router = useRouter();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [city, setCity] = useState('Hyderabad');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async () => {
    setError('');
    setBusy(true);
    try {
      if (mode === 'login') {
        await login(email.trim(), password);
      } else {
        await register({
          email: email.trim(),
          full_name: fullName.trim(),
          password,
          default_location: city.trim() || 'Hyderabad',
          preferred_language: 'en',
        });
      }
      router.replace('/(tabs)/dashboard');
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={[styles.container, { backgroundColor: theme.bg }]}>
      <Text style={[styles.title, { color: theme.text }]}>WeatherGPT</Text>
      <Text style={[styles.subtitle, { color: theme.accent }]}>
        Weather Smarter. Plan Better. Live Better.
      </Text>

      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <View style={styles.tabRow}>
          <Pressable
            onPress={() => setMode('login')}
            style={[styles.tabBtn, mode === 'login' && { backgroundColor: theme.accent }]}
          >
            <Text style={{ fontWeight: '700', color: mode === 'login' ? '#050b1a' : theme.text }}>
              Sign In
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setMode('register')}
            style={[styles.tabBtn, mode === 'register' && { backgroundColor: theme.accent }]}
          >
            <Text style={{ fontWeight: '700', color: mode === 'register' ? '#050b1a' : theme.text }}>
              Register
            </Text>
          </Pressable>
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        {mode === 'register' && (
          <TextInput
            placeholder="Full Name"
            placeholderTextColor={theme.muted}
            value={fullName}
            onChangeText={setFullName}
            style={[styles.input, { color: theme.text, borderColor: theme.border }]}
          />
        )}

        <TextInput
          placeholder="Email Address"
          placeholderTextColor={theme.muted}
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
          style={[styles.input, { color: theme.text, borderColor: theme.border }]}
        />

        <TextInput
          placeholder="Password"
          placeholderTextColor={theme.muted}
          secureTextEntry
          value={password}
          onChangeText={setPassword}
          style={[styles.input, { color: theme.text, borderColor: theme.border }]}
        />

        {mode === 'register' && (
          <TextInput
            placeholder="Default City (e.g., Hyderabad)"
            placeholderTextColor={theme.muted}
            value={city}
            onChangeText={setCity}
            style={[styles.input, { color: theme.text, borderColor: theme.border }]}
          />
        )}

        <Pressable
          onPress={handleSubmit}
          disabled={busy}
          style={[styles.submitBtn, { backgroundColor: theme.accent }]}
        >
          <Text style={styles.submitText}>
            {busy ? 'Please wait...' : mode === 'login' ? 'Launch WeatherGPT' : 'Create Account'}
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  title: { fontSize: 30, fontWeight: '800', textAlign: 'center' },
  subtitle: { fontSize: 13, textAlign: 'center', marginTop: 6, marginBottom: 24 },
  card: { borderWidth: 1, borderRadius: 20, padding: 18, gap: 12 },
  tabRow: { flexDirection: 'row', gap: 8, marginBottom: 6 },
  tabBtn: { flex: 1, paddingVertical: 10, borderRadius: 12, alignItems: 'center' },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14 },
  submitBtn: { borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 6 },
  submitText: { color: '#050b1a', fontWeight: '800', fontSize: 15 },
  error: { color: '#fda4af', fontSize: 12 },
});
