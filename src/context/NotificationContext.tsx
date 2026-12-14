import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { triggerWisdomNudgeNow } from '@/lib/devotionalScheduler';
import { getAuthHeaders } from '@/context/AuthContext';

export interface NotificationPreferences {
  prayerTimes: boolean;
  dailyAyah: boolean;
  eveningAdhkar: boolean;
  fridayKahf: boolean;
  quranStreak: boolean;
  wisdomNudges: boolean;
  wisdomIntervalHours: 2 | 3 | 4 | 6;
  quietHoursStart: number; // local hour 0-23
  quietHoursEnd: number; // local hour 0-23
  timezoneOffsetMinutes?: number;
  dailyTime: string; // e.g. "07:00"
}

export const DEFAULT_PREFERENCES: NotificationPreferences = {
  prayerTimes: true,
  dailyAyah: true,
  eveningAdhkar: true,
  fridayKahf: true,
  quranStreak: true,
  wisdomNudges: true,
  wisdomIntervalHours: 3,
  quietHoursStart: 22,
  quietHoursEnd: 7,
  dailyTime: '07:00',
};

interface NotificationContextType {
  permission: NotificationPermission | 'unsupported';
  isSupported: boolean;
  isSubscribed: boolean;
  isSubscribing: boolean;
  preferences: NotificationPreferences;
  isIOS: boolean;
  isWindows: boolean;
  isDesktop: boolean;
  isStandalone: boolean;
  enableNotifications: () => Promise<boolean>;
  disableNotifications: () => Promise<boolean>;
  updatePreferences: (newPrefs: Partial<NotificationPreferences>) => Promise<void>;
  sendTestNotification: () => Promise<{ success: boolean; message: string }>;
  sendWisdomNudge: () => Promise<{ success: boolean; message: string }>;
  isModalOpen: boolean;
  openModal: () => void;
  closeModal: () => void;
  lastTestStatus: string | null;
}

const NotificationContext = createContext<NotificationContextType | null>(null);

const STORAGE_KEY = 'noor_notification_prefs';
const SUBSCRIBED_KEY = 'noor_push_subscribed';

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>('default');
  const [isSupported, setIsSupported] = useState<boolean>(true);
  const [isSubscribed, setIsSubscribed] = useState<boolean>(false);
  const [isSubscribing, setIsSubscribing] = useState<boolean>(false);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [lastTestStatus, setLastTestStatus] = useState<string | null>(null);

  const [preferences, setPreferences] = useState<NotificationPreferences>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored
        ? { ...DEFAULT_PREFERENCES, ...JSON.parse(stored) }
        : DEFAULT_PREFERENCES;
    } catch {
      return DEFAULT_PREFERENCES;
    }
  });

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isIOS =
    typeof navigator !== 'undefined' &&
    (/iPad|iPhone|iPod/.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
  const isWindows = /Windows/i.test(ua);
  const isDesktop = !/Android|iPhone|iPad|iPod|Mobile/i.test(ua);

  const isStandalone =
    typeof window !== 'undefined' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true);

  const syncSubscriptionWithServer = useCallback(
    async (sub: PushSubscription, prefsToSync: NotificationPreferences) => {
      await fetch('/api/notifications/subscribe', {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'include',
        body: JSON.stringify({
          subscription: sub.toJSON(),
          preferences: {
            ...prefsToSync,
            timezoneOffsetMinutes: new Date().getTimezoneOffset(),
          },
        }),
      });
    },
    []
  );

  // Check support, permission, and keep server timezone/preferences synced
  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (!('Notification' in window) || !('serviceWorker' in navigator)) {
      setIsSupported(false);
      setPermission('unsupported');
      return;
    }

    setIsSupported(true);
    setPermission(Notification.permission);

    navigator.serviceWorker.ready
      .then(async (reg) => {
        if ('pushManager' in reg) {
          return reg.pushManager.getSubscription();
        }
        return null;
      })
      .then((sub) => {
        if (sub) {
          setIsSubscribed(true);
          localStorage.setItem(SUBSCRIBED_KEY, 'true');
          syncSubscriptionWithServer(sub, preferences).catch(() => {});
        } else {
          setIsSubscribed(false);
          localStorage.removeItem(SUBSCRIBED_KEY);
        }
      })
      .catch((err) => {
        console.warn('[Notifications] Could not query subscription:', err);
      });
  }, []);

  const updatePreferences = useCallback(
    async (newPrefs: Partial<NotificationPreferences>) => {
      let mergedSnapshot: NotificationPreferences = {
        ...preferences,
        ...newPrefs,
        timezoneOffsetMinutes: new Date().getTimezoneOffset(),
      };

      setPreferences((prev) => {
        const updated: NotificationPreferences = {
          ...prev,
          ...newPrefs,
          timezoneOffsetMinutes: new Date().getTimezoneOffset(),
        };
        mergedSnapshot = updated;
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
        } catch {}
        return updated;
      });

      if (isSubscribed && 'serviceWorker' in navigator) {
        try {
          const reg = await navigator.serviceWorker.ready;
          const sub = await reg.pushManager.getSubscription();
          if (sub) {
            await syncSubscriptionWithServer(sub, mergedSnapshot);
          }
        } catch (e) {
          console.warn('[Notifications] Failed to update server preferences:', e);
        }
      }
    },
    [isSubscribed, preferences, syncSubscriptionWithServer]
  );

  const enableNotifications = useCallback(async (): Promise<boolean> => {
    if (!isSupported) {
      setLastTestStatus('Browser notifications are not supported on this browser.');
      return false;
    }

    setIsSubscribing(true);
    setLastTestStatus(null);

    try {
      const result = await Notification.requestPermission();
      setPermission(result);

      if (result !== 'granted') {
        setLastTestStatus(
          result === 'denied'
            ? 'Notifications are blocked in your browser site settings. Click the lock/tune icon in your address bar and allow Notifications for Noor.'
            : 'Notification permission prompt was dismissed. Tap Enable Alerts when ready.'
        );
        return false;
      }

      const reg = await navigator.serviceWorker.ready;

      let vapidPublicKey = '';
      try {
        const res = await fetch('/api/notifications/vapid-key', { credentials: 'include' });
        if (res.ok) {
          const data = await res.json();
          vapidPublicKey = typeof data.publicKey === 'string' ? data.publicKey : '';
        }
      } catch (err) {
        console.warn('[Notifications] Failed to fetch VAPID key:', err);
      }

      if (!vapidPublicKey) {
        setLastTestStatus('Unable to retrieve server push credentials. Please check your connection and try again.');
        return false;
      }

      let subscription: PushSubscription | null = null;
      if ('pushManager' in reg) {
        subscription = await reg.pushManager.getSubscription();
        if (!subscription) {
          subscription = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
          });
        }
      }

      if (subscription) {
        await syncSubscriptionWithServer(subscription, preferences);
      }

      setIsSubscribed(true);
      localStorage.setItem(SUBSCRIBED_KEY, 'true');

      try {
        await (reg as any).showNotification('Noor · Words of Wisdom Enabled', {
          body: isWindows
            ? 'Noor will now gently invite you back to your Windows desktop with verses, stories, and calming wisdom throughout the day.'
            : 'You will now receive calming words of wisdom, daily verses, and prayer alerts.',
          icon: '/pwa-192x192.png',
          badge: '/icon.svg',
          tag: 'noor-welcome-notification',
          renotify: true,
          data: { url: '/?tab=home' },
        });
      } catch (e) {
        console.warn('Local confirmation notification notice:', e);
      }

      return true;
    } catch (err) {
      console.error('[Notifications] Failed to enable notifications:', err);
      setLastTestStatus('Could not register push subscription in this browser window. Check browser site permissions.');
      return false;
    } finally {
      setIsSubscribing(false);
    }
  }, [isSupported, isWindows, preferences, syncSubscriptionWithServer]);

  const disableNotifications = useCallback(async (): Promise<boolean> => {
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        if (sub) {
          const endpoint = sub.endpoint;
          await sub.unsubscribe();
          await fetch('/api/notifications/unsubscribe', {
            method: 'POST',
            headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
            credentials: 'include',
            body: JSON.stringify({ endpoint }),
          });
        }
      }
      setIsSubscribed(false);
      localStorage.removeItem(SUBSCRIBED_KEY);
      return true;
    } catch (err) {
      console.error('[Notifications] Failed to unsubscribe:', err);
      return false;
    }
  }, []);

  const sendTestNotification = useCallback(async (): Promise<{ success: boolean; message: string }> => {
    setLastTestStatus('Sending test alert to your device...');

    try {
      let currentEndpoint: string | undefined;
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready;
        if ('pushManager' in reg) {
          const sub = await reg.pushManager.getSubscription();
          currentEndpoint = sub?.endpoint;
        }
        if (Notification.permission === 'granted') {
          await (reg as any).showNotification('Noor · Desktop Wisdom Ready', {
            body: 'Alhamdulillah! Notifications are active. Click any Noor alert to open straight into Quran, Stories, or Sunnah wisdom.',
            icon: '/pwa-192x192.png',
            badge: '/icon.svg',
            vibrate: [200, 100, 200],
            tag: 'noor-test-alert',
            renotify: true,
            data: { url: '/?tab=home' },
          });
        }
      }

      let serverSuccess = false;
      if (currentEndpoint) {
        const res = await fetch('/api/notifications/send-test', {
          method: 'POST',
          headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
          credentials: 'include',
          body: JSON.stringify({ endpoint: currentEndpoint }),
        });
        const data = await res.json();
        serverSuccess = Boolean(data.success);
      }

      const msg =
        Notification.permission === 'granted'
          ? isWindows
            ? 'Test alert delivered to your Windows Notification Center (bottom-right taskbar).'
            : 'Test notification delivered to your device.'
          : serverSuccess
          ? 'Test notification pushed to this device.'
          : 'Please allow notifications in your browser first.';

      setLastTestStatus(msg);
      return { success: Notification.permission === 'granted' || serverSuccess, message: msg };
    } catch (err) {
      console.error('[Notifications] Test failed:', err);
      const errMsg = 'Failed to dispatch test notification. Please verify browser permissions.';
      setLastTestStatus(errMsg);
      return { success: false, message: errMsg };
    }
  }, [isWindows]);

  const sendWisdomNudge = useCallback(async (): Promise<{ success: boolean; message: string }> => {
    setLastTestStatus('Delivering a fresh Words of Wisdom reminder...');

    try {
      if (Notification.permission === 'granted') {
        const { ok, wisdom } = await triggerWisdomNudgeNow();
        if (ok) {
          const msg = `Sent "${wisdom.title}" — click the notification banner to jump straight into that section.`;
          setLastTestStatus(msg);
          return { success: true, message: msg };
        }
      }

      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready;
        const sub = 'pushManager' in reg ? await reg.pushManager.getSubscription() : null;
        if (sub?.endpoint) {
          const res = await fetch('/api/notifications/trigger-now', {
            method: 'POST',
            headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
            credentials: 'include',
            body: JSON.stringify({ category: 'wisdomNudges', endpoint: sub.endpoint }),
          });
          const data = await res.json();
          if (data.success) {
            const msg = `Sent "${data.title}" to your device.`;
            setLastTestStatus(msg);
            return { success: true, message: msg };
          }
        }
      }

      const fallbackMsg = 'Enable notifications first so Noor can deliver wisdom alerts to your Windows screen.';
      setLastTestStatus(fallbackMsg);
      return { success: false, message: fallbackMsg };
    } catch {
      const errMsg = 'Could not send wisdom nudge. Check notification permissions.';
      setLastTestStatus(errMsg);
      return { success: false, message: errMsg };
    }
  }, []);

  const openModal = () => setIsModalOpen(true);
  const closeModal = () => setIsModalOpen(false);

  return (
    <NotificationContext.Provider
      value={{
        permission,
        isSupported,
        isSubscribed,
        isSubscribing,
        preferences,
        isIOS,
        isWindows,
        isDesktop,
        isStandalone,
        enableNotifications,
        disableNotifications,
        updatePreferences,
        sendTestNotification,
        sendWisdomNudge,
        isModalOpen,
        openModal,
        closeModal,
        lastTestStatus,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return context;
}
