import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { notificationsService } from '../services/api';
import { useAppTheme } from '../context/ThemeContext';

export default function NotificationsScreen() {
  const { theme } = useAppTheme();
  const router = useRouter();
  const [items, setItems] = useState<any[]>([]);

  const load = async () => {
    const rows = await notificationsService.list();
    setItems(rows);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  return (
    <ScrollView style={{ backgroundColor: theme.bg }} contentContainerStyle={styles.container}>
      {items.length === 0 ? (
        <Text style={{ color: theme.muted, textAlign: 'center', marginTop: 20 }}>
          No notifications yet.
        </Text>
      ) : (
        items.map((n) => (
          <Pressable
            key={n.id}
            onPress={async () => {
              await notificationsService.markRead(n.id);
              if (n.activity_id) {
                router.push('/(tabs)/calendar');
              }
            }}
            style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}
          >
            <Text style={{ color: theme.text, fontWeight: '700' }}>{n.title}</Text>
            <Text style={{ color: theme.muted, fontSize: 12 }}>{n.message}</Text>
            <Text style={{ color: theme.accent, fontSize: 10 }}>
              {n.priority} • {n.channel} • {new Date(n.sent_at).toLocaleString()}
            </Text>
          </Pressable>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 14, gap: 10 },
  card: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 6 },
});
