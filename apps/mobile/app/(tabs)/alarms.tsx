import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { alarmsService, notificationsService } from '../../services/api';
import { useAppTheme } from '../../context/ThemeContext';

export default function AlarmsTab() {
  const { theme } = useAppTheme();
  const [alarms, setAlarms] = useState<any[]>([]);

  const load = async () => {
    const data = await alarmsService.list();
    setAlarms(data);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  return (
    <ScrollView style={{ backgroundColor: theme.bg }} contentContainerStyle={styles.container}>
      <Pressable
        onPress={() => notificationsService.test()}
        style={[styles.btn, { backgroundColor: theme.accent }]}
      >
        <Text style={{ color: '#050b1a', fontWeight: '800' }}>Send Test Weather Alarm</Text>
      </Pressable>

      {alarms.length === 0 ? (
        <Text style={{ color: theme.muted, textAlign: 'center', marginTop: 20 }}>
          No alarms yet. Creating an event in Weather Calendar automatically creates an alarm.
        </Text>
      ) : (
        alarms.map((a) => (
          <View key={a.id} style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Text style={{ color: theme.text, fontWeight: '700', fontSize: 15 }}>{a.title}</Text>
            <Text style={{ color: theme.muted, fontSize: 12 }}>
              {a.location_name} • Priority: {a.priority} • {a.monitoring_status}
            </Text>
            {a.trigger_reason ? (
              <Text style={{ color: '#fcd34d', fontSize: 12 }}>{a.trigger_reason}</Text>
            ) : null}
            <View style={styles.row}>
              <Pressable
                onPress={async () => {
                  await alarmsService.update(a.id, { enabled: !a.enabled });
                  await load();
                }}
                style={[styles.smallBtn, { borderColor: theme.border }]}
              >
                <Text style={{ color: theme.text, fontSize: 12 }}>{a.enabled ? 'Pause' : 'Enable'}</Text>
              </Pressable>
              <Pressable
                onPress={async () => {
                  await alarmsService.snooze(a.id, 60);
                  await load();
                }}
                style={[styles.smallBtn, { borderColor: theme.accent }]}
              >
                <Text style={{ color: theme.accent, fontSize: 12 }}>Snooze 1h</Text>
              </Pressable>
            </View>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12 },
  btn: { borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  card: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 6 },
  row: { flexDirection: 'row', gap: 8, marginTop: 4 },
  smallBtn: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
});
