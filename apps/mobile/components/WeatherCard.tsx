import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../context/ThemeContext';

export function WeatherCard({
  title,
  value,
  subtitle,
}: {
  title: string;
  value: string;
  subtitle?: string;
}) {
  const { theme } = useAppTheme();
  return (
    <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <Text style={[styles.title, { color: theme.muted }]}>{title}</Text>
      <Text style={[styles.value, { color: theme.text }]}>{value}</Text>
      {subtitle ? <Text style={[styles.sub, { color: theme.accent }]}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    flex: 1,
    minWidth: '45%',
  },
  title: { fontSize: 11, textTransform: 'uppercase', fontWeight: '600' },
  value: { fontSize: 20, fontWeight: '700', marginTop: 4 },
  sub: { fontSize: 11, marginTop: 3 },
});
