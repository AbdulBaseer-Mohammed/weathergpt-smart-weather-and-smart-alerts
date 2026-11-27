import React, { useEffect } from 'react';
import { Stack, useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider } from '../context/AuthContext';
import { ThemeProvider, useAppTheme } from '../context/ThemeContext';
import { WeatherProvider } from '../context/WeatherContext';

function RootStack() {
  const router = useRouter();
  const { theme } = useAppTheme();

  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as Record<string, unknown>;
      if (data?.activity_id) {
        router.push(`/(tabs)/calendar?planId=${data.activity_id}` as any);
      } else if (data?.alarm_id) {
        router.push('/(tabs)/alarms' as any);
      } else {
        router.push('/notifications' as any);
      }
    });
    return () => sub.remove();
  }, [router]);

  return (
    <>
      <StatusBar style={theme.mode === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: theme.card },
          headerTintColor: theme.text,
          contentStyle: { backgroundColor: theme.bg },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="auth" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="live" options={{ title: 'Live Weather' }} />
        <Stack.Screen name="farmer" options={{ title: 'Farmer Mode' }} />
        <Stack.Screen name="hourly" options={{ title: 'Hourly Forecast (24h)' }} />
        <Stack.Screen name="forecast7d" options={{ title: '7-Day Forecast' }} />
        <Stack.Screen name="my-day" options={{ title: 'My Day Planner' }} />
        <Stack.Screen name="emergency" options={{ title: 'Emergency Ready Mode' }} />
        <Stack.Screen name="locations" options={{ title: 'Saved Locations' }} />
        <Stack.Screen name="notifications" options={{ title: 'Notification Centre' }} />
        <Stack.Screen name="settings" options={{ title: 'Settings' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <WeatherProvider>
          <RootStack />
        </WeatherProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
