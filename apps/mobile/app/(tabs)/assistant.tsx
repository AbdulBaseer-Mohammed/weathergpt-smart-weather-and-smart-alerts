import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { assistantService } from '../../services/api';
import { useWeather } from '../../context/WeatherContext';
import { useAppTheme } from '../../context/ThemeContext';

export default function AssistantTab() {
  const { location, language } = useWeather();
  const { theme } = useAppTheme();
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Array<{ role: string; text: string; trace?: string }>>([]);

  const ask = async (q?: string) => {
    const query = (q || input).trim();
    if (!query || loading) return;
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', text: query }]);
    setLoading(true);
    try {
      const res = await assistantService.chat(query, location, language);
      const agents = (res.agent_trace || []).map((t: any) => `${t.agent} (${t.duration_ms}ms)`).join(' → ');
      setMessages((prev) => [...prev, { role: 'assistant', text: res.reply, trace: agents }]);
    } catch {
      setMessages((prev) => [...prev, { role: 'assistant', text: 'Unable to reach AI assistant right now.' }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <ScrollView contentContainerStyle={styles.chatList}>
        <Pressable
          onPress={() => ask('Will heavy rainfall affect my travel tomorrow?')}
          style={[styles.chip, { backgroundColor: theme.card, borderColor: theme.accent }]}
        >
          <Text style={{ color: theme.accent, fontSize: 12 }}>
            Try: &ldquo;Will heavy rainfall affect my travel tomorrow?&rdquo;
          </Text>
        </Pressable>

        {messages.map((m, i) => (
          <View
            key={i}
            style={[
              styles.bubble,
              {
                backgroundColor: m.role === 'user' ? theme.primary : theme.card,
                borderColor: theme.border,
                alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
              },
            ]}
          >
            <Text style={{ color: m.role === 'user' ? '#ffffff' : theme.text, fontSize: 13 }}>{m.text}</Text>
            {m.trace ? <Text style={{ color: theme.accent, fontSize: 10, marginTop: 6 }}>{m.trace}</Text> : null}
          </View>
        ))}
        {loading ? <ActivityIndicator color={theme.accent} /> : null}
      </ScrollView>

      <View style={[styles.inputRow, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder={`Ask about ${location}...`}
          placeholderTextColor={theme.muted}
          style={[styles.input, { color: theme.text }]}
        />
        <Pressable onPress={() => ask()} style={[styles.sendBtn, { backgroundColor: theme.accent }]}>
          <Text style={{ color: '#050b1a', fontWeight: '800', fontSize: 13 }}>Send</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  chatList: { padding: 14, gap: 10 },
  chip: { borderWidth: 1, borderRadius: 20, paddingVertical: 8, paddingHorizontal: 14, alignSelf: 'flex-start' },
  bubble: { borderWidth: 1, borderRadius: 16, padding: 12, maxWidth: '88%' },
  inputRow: { flexDirection: 'row', borderTopWidth: 1, padding: 10, gap: 8, alignItems: 'center' },
  input: { flex: 1, fontSize: 14, paddingHorizontal: 10, paddingVertical: 8 },
  sendBtn: { borderRadius: 10, paddingHorizontal: 16, paddingVertical: 10 },
});
