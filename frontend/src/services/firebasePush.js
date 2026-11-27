import { notificationsV2Api } from './api';

export function getFirebaseWebConfig() {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;
  const messagingSenderId = import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID;
  const appId = import.meta.env.VITE_FIREBASE_APP_ID;
  const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY;

  if (!apiKey || !projectId || !messagingSenderId || !appId) {
    return null;
  }
  return {
    config: { apiKey, projectId, messagingSenderId, appId },
    vapidKey,
  };
}

export async function registerWebPushNotifications(onForegroundMessage) {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { status: 'unsupported', reason: 'Browser notifications not supported; using in-app fallback.' };
  }

  let permission = Notification.permission;
  if (permission === 'default') {
    permission = await Notification.requestPermission();
  }

  if (permission !== 'granted') {
    return {
      status: 'denied',
      reason: 'Browser notification permission denied; alerts will display inside the application.',
    };
  }

  if ('serviceWorker' in navigator) {
    try {
      await navigator.serviceWorker.register('/sw.js');
    } catch {
      // Service worker registration optional in non-HTTPS dev
    }
  }

  const fb = getFirebaseWebConfig();
  if (!fb) {
    // Register a browser-local Web Push capability marker so backend tracks web preference
    const fallbackToken = `web-local-${window.location.host}-${navigator.userAgent.slice(0, 32)}`;
    try {
      await notificationsV2Api.registerDevice({
        platform: 'web',
        token: fallbackToken,
        device_name: navigator.userAgent.slice(0, 120),
        app_version: '2.0.0',
      });
    } catch {
      // Ignore if unauthenticated
    }
    return {
      status: 'browser_granted',
      reason: 'Browser notifications enabled (configure VITE_FIREBASE_* + HTTPS for remote FCM web push).',
    };
  }

  try {
    // Dynamic import only when Firebase web config is provided
    const { initializeApp, getApps } = await import('firebase/app');
    const { getMessaging, getToken, onMessage } = await import('firebase/messaging');
    const app = getApps().length ? getApps()[0] : initializeApp(fb.config);
    const messaging = getMessaging(app);
    const swReg = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
    const fcmToken = await getToken(messaging, {
      vapidKey: fb.vapidKey,
      serviceWorkerRegistration: swReg,
    });

    if (fcmToken) {
      await notificationsV2Api.registerDevice({
        platform: 'web',
        token: fcmToken,
        device_name: navigator.userAgent.slice(0, 120),
        app_version: '2.0.0',
      });
    }

    onMessage(messaging, (payload) => {
      if (onForegroundMessage) {
        onForegroundMessage(payload);
      }
    });

    return { status: 'fcm_active', token: fcmToken };
  } catch (err) {
    return {
      status: 'browser_granted',
      reason: `Using browser notifications (${err?.message || 'FCM fallback'}).`,
    };
  }
}
