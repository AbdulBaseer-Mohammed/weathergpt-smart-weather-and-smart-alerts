import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { notificationsService } from './api';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export async function registerMobilePushToken(): Promise<{ granted: boolean; token?: string; reason?: string }> {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('weathergpt-alerts', {
        name: 'WeatherGPT Alerts',
        importance: Notifications.AndroidImportance.HIGH,
      });
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      return {
        granted: false,
        reason: 'Push permission denied; alerts will still appear in Notification Centre.',
      };
    }

    if (!Device.isDevice) {
      return { granted: true, reason: 'Emulator detected; local notifications active.' };
    }

    const tokenResp = await Notifications.getExpoPushTokenAsync();
    const token = tokenResp.data;
    const platform = Platform.OS === 'ios' ? 'ios' : 'android';
    await notificationsService.registerDevice(platform, token, Device.modelName || platform);
    return { granted: true, token };
  } catch (err) {
    return { granted: false, reason: String(err) };
  }
}
