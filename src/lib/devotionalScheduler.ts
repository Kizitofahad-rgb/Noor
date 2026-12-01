import { Coordinates, CalculationMethod, PrayerTimes } from 'adhan';
import type { NotificationPreferences } from '@/context/NotificationContext';

const NOTIFIED_CACHE_KEY = 'noor_notified_timestamps';
const LAST_WISDOM_AT_KEY = 'noor_last_wisdom_nudge_at';
const WISDOM_CURSOR_KEY = 'noor_wisdom_cursor';

export const CLIENT_WISDOM_NUDGES: Array<{ title: string; body: string; url: string }> = [
  {
    title: 'Noor · Pause from the Rush',
    body: '“Indeed, with hardship comes ease.” (Quran 94:6) — Step away from distractions for a quiet minute.',
    url: '/?tab=quran',
  },
  {
    title: 'Prophetic Wisdom · Contentment',
    body: '“True richness is the contentment of the soul.” (Bukhari) — Come read today’s Prophetic wisdom in Noor.',
    url: '/?tab=sunnah',
  },
  {
    title: 'Story Reflection · Prophet Yusuf (AS)',
    body: 'Patience in hardship turns trials into honour. Revisit the story of Yusuf (AS) in Noor.',
    url: '/?tab=stories',
  },
  {
    title: 'Quiet Heart · Quran 13:28',
    body: '“In the remembrance of Allah do hearts find rest.” — Take two calm minutes to reconnect.',
    url: '/?tab=home',
  },
  {
    title: 'Consistent Light · Daily Wisdom',
    body: '“The most beloved deeds to Allah are those done consistently, even if small.” — Tap to continue your week.',
    url: '/?tab=profile',
  },
  {
    title: 'Sanctuary Pause · Quran 57:4',
    body: '“And He is with you wherever you are.” — Ground your mind amidst a busy day.',
    url: '/?tab=quran',
  },
  {
    title: 'Library Pearl · Healing Words',
    body: 'Explore a brief Hadith and reflection curated to steady your heart right now.',
    url: '/?tab=library',
  },
];

function getLocalDateStr(now: Date): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getNotifiedSet(): Set<string> {
  try {
    const raw = localStorage.getItem(NOTIFIED_CACHE_KEY);
    return raw ? new Set(JSON.parse(raw)) : new Set();
  } catch {
    return new Set();
  }
}

function markNotified(key: string) {
  try {
    const set = getNotifiedSet();
    set.add(key);
    const arr = Array.from(set).slice(-120);
    localStorage.setItem(NOTIFIED_CACHE_KEY, JSON.stringify(arr));
  } catch {
    // Ignore
  }
}

function isAlreadyNotified(key: string): boolean {
  return getNotifiedSet().has(key);
}

export function getNextClientWisdomNudge() {
  let cursor = 0;
  try {
    cursor = Number(localStorage.getItem(WISDOM_CURSOR_KEY) || '0') || 0;
    localStorage.setItem(WISDOM_CURSOR_KEY, String((cursor + 1) % CLIENT_WISDOM_NUDGES.length));
  } catch {}
  return CLIENT_WISDOM_NUDGES[cursor % CLIENT_WISDOM_NUDGES.length];
}

// Show native desktop/phone OS notification via Service Worker (falls back to Notification API)
export async function triggerNativePhoneNotification(
  title: string,
  options: NotificationOptions & { url?: string; renotify?: boolean }
): Promise<boolean> {
  if (typeof window === 'undefined') return false;

  if (!('Notification' in window) || Notification.permission !== 'granted') {
    return false;
  }

  const targetUrl = options.url || '/?tab=home';
  const notificationOptions: any = {
    icon: '/pwa-192x192.png',
    badge: '/icon.svg',
    vibrate: [150, 75, 150],
    renotify: Boolean(options.renotify),
    data: {
      url: targetUrl,
      dateOfArrival: Date.now(),
    },
    actions: [
      { action: 'open', title: 'Read Wisdom' },
      { action: 'dismiss', title: 'Later' },
    ],
    ...options,
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      await (reg as any).showNotification(title, notificationOptions);
      return true;
    } else {
      const n = new Notification(title, notificationOptions);
      n.onclick = () => {
        window.focus();
        window.location.href = targetUrl;
      };
      return true;
    }
  } catch (err) {
    console.warn('[Scheduler] Notification trigger failed:', err);
    return false;
  }
}

// Trigger a fresh wisdom nudge immediately (for preview or quick inspiration)
export async function triggerWisdomNudgeNow(): Promise<{
  ok: boolean;
  wisdom: { title: string; body: string; url: string };
}> {
  const wisdom = getNextClientWisdomNudge();
  const ok = await triggerNativePhoneNotification(wisdom.title, {
    body: wisdom.body,
    tag: `noor-wisdom-preview-${Date.now()}`,
    url: wisdom.url,
    renotify: true,
  });
  if (ok) {
    try {
      localStorage.setItem(LAST_WISDOM_AT_KEY, String(Date.now()));
    } catch {}
  }
  return { ok, wisdom };
}

// Check scheduled reminders against local Windows PC / device time
export async function checkAndTriggerDevotionalReminders() {
  if (typeof window === 'undefined') return;
  if (!('Notification' in window) || Notification.permission !== 'granted') return;

  const rawPrefs = localStorage.getItem('noor_notification_prefs');
  const prefs: NotificationPreferences = rawPrefs
    ? JSON.parse(rawPrefs)
    : {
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

  const now = new Date();
  const dateStr = getLocalDateStr(now);
  const hours = now.getHours();
  const minutes = now.getMinutes();

  // 1. Prayer Times Checking
  if (prefs.prayerTimes) {
    let lat = 21.4225;
    let lng = 39.8262;
    let city = 'Makkah';

    try {
      const rawLoc = localStorage.getItem('noor_user_location');
      if (rawLoc) {
        const parsed = JSON.parse(rawLoc);
        if (parsed.latitude && parsed.longitude) {
          lat = parsed.latitude;
          lng = parsed.longitude;
          city = parsed.city || 'your city';
        }
      }
    } catch {
      // Fallback to Makkah
    }

    try {
      const coordinates = new Coordinates(lat, lng);
      const params = CalculationMethod.MuslimWorldLeague();
      const prayerTimes = new PrayerTimes(coordinates, now, params);

      const prayers = [
        { name: 'Fajr', time: prayerTimes.fajr, arabic: 'الفجر' },
        { name: 'Dhuhr', time: prayerTimes.dhuhr, arabic: 'الظهر' },
        { name: 'Asr', time: prayerTimes.asr, arabic: 'العصر' },
        { name: 'Maghrib', time: prayerTimes.maghrib, arabic: 'المغرب' },
        { name: 'Isha', time: prayerTimes.isha, arabic: 'العشاء' },
      ];

      for (const prayer of prayers) {
        const diffMs = now.getTime() - prayer.time.getTime();
        if (diffMs >= 0 && diffMs < 3 * 60 * 1000) {
          const key = `prayer_${prayer.name}_${dateStr}`;
          if (!isAlreadyNotified(key)) {
            markNotified(key);
            await triggerNativePhoneNotification(`Time for ${prayer.name} (${prayer.arabic})`, {
              body: `Hayya 'alas-Salah! The time for ${prayer.name} has arrived in ${city}. Take a quiet moment to connect with Allah.`,
              tag: `prayer-${prayer.name}-${dateStr}`,
              url: '/?tab=home',
            });
          }
        }
      }
    } catch (e) {
      console.warn('[Scheduler] Prayer check failed:', e);
    }
  }

  // 2. Daily Ayah & Morning Reflection
  if (prefs.dailyAyah) {
    const [targetH = 7, targetM = 0] = (prefs.dailyTime || '07:00').split(':').map(Number);
    const currentMin = hours * 60 + minutes;
    const targetMin = targetH * 60 + targetM;
    if (Math.abs(currentMin - targetMin) <= 2) {
      const key = `daily_ayah_${dateStr}`;
      if (!isAlreadyNotified(key)) {
        markNotified(key);
        await triggerNativePhoneNotification('Daily Quran Reflection · Noor', {
          body: 'Start your day in tranquility. Read today’s verse and heart contemplation in Noor.',
          tag: `daily-ayah-${dateStr}`,
          url: '/?tab=home',
        });
      }
    }
  }

  // 3. Periodic Words of Wisdom Nudges (pulls user back from PC distractions)
  if (prefs.wisdomNudges !== false) {
    const intervalHours = [2, 3, 4, 6].includes(Number(prefs.wisdomIntervalHours))
      ? Number(prefs.wisdomIntervalHours)
      : 3;
    const quietStart = typeof prefs.quietHoursStart === 'number' ? prefs.quietHoursStart : 22;
    const quietEnd = typeof prefs.quietHoursEnd === 'number' ? prefs.quietHoursEnd : 7;

    const isWakingHour =
      quietStart > quietEnd
        ? hours >= quietEnd + 1 && hours < quietStart
        : hours >= quietEnd + 1 || hours < quietStart;

    if (isWakingHour && minutes <= 5 && hours % intervalHours === 0) {
      const slotIndex = Math.floor(hours / intervalHours);
      const key = `wisdom_${dateStr}_slot_${slotIndex}`;
      let elapsedOk = true;
      try {
        const lastAt = Number(localStorage.getItem(LAST_WISDOM_AT_KEY) || '0');
        if (lastAt && Date.now() - lastAt < (intervalHours * 60 - 15) * 60 * 1000) {
          elapsedOk = false;
        }
      } catch {}

      if (elapsedOk && !isAlreadyNotified(key)) {
        markNotified(key);
        try {
          localStorage.setItem(LAST_WISDOM_AT_KEY, String(Date.now()));
        } catch {}
        const wisdom = getNextClientWisdomNudge();
        await triggerNativePhoneNotification(wisdom.title, {
          body: wisdom.body,
          tag: `noor-wisdom-${dateStr}-slot-${slotIndex}`,
          url: wisdom.url,
          renotify: true,
        });
      }
    }
  }

  // 4. Evening Adhkar (9:00 PM local)
  if (prefs.eveningAdhkar) {
    if (hours === 21 && minutes < 5) {
      const key = `evening_adhkar_${dateStr}`;
      if (!isAlreadyNotified(key)) {
        markNotified(key);
        await triggerNativePhoneNotification('Evening Adhkar & Night Peace', {
          body: 'Unwind from your day with Ayatul Kursi and evening supplications in Noor.',
          tag: `evening-adhkar-${dateStr}`,
          url: '/?tab=library',
        });
      }
    }
  }

  // 5. Blessed Friday (Jumu'ah) Sacred Schedule: Al-Kahf (09:00), Salawat & Early Arrival (11:30), Sa'at al-Ijabah (45 min before Maghrib)
  if (prefs.fridayKahf !== false && now.getDay() === 5) {
    // 5a. 09:00 AM — Surah Al-Kahf & Ghusl Sunnah
    if (hours === 9 && minutes < 5) {
      const key = `friday_kahf_${dateStr}`;
      if (!isAlreadyNotified(key)) {
        markNotified(key);
        await triggerNativePhoneNotification('Jumu‘ah Mubarak · Surah Al-Kahf & Ghusl', {
          body: '“Whoever recites Surah Al-Kahf on Friday will have light shining between the two Fridays.” Begin your Friday checklist in Noor.',
          tag: `friday-kahf-${dateStr}`,
          url: '/?tab=quran&surah=18',
          renotify: true,
        });
      }
    }

    // 5b. 11:30 AM — Pre-Jumu'ah Salawat & Early Masjid Arrival
    if (hours === 11 && minutes >= 30 && minutes < 35) {
      const key = `friday_salawat_${dateStr}`;
      if (!isAlreadyNotified(key)) {
        markNotified(key);
        await triggerNativePhoneNotification('Jumu‘ah Gathering · Send Salawat & Head Early', {
          body: 'Send abundant blessings upon the Prophet ﷺ and prepare calmly for the Friday Khutbah.',
          tag: `friday-salawat-${dateStr}`,
          url: '/?tab=home',
          renotify: true,
        });
      }
    }

    // 5c. Sa'at al-Ijabah — 45 minutes before local Maghrib (or 16:30 fallback)
    let lat = 21.4225;
    let lng = 39.8262;
    try {
      const rawLoc = localStorage.getItem('noor_user_location');
      if (rawLoc) {
        const parsed = JSON.parse(rawLoc);
        if (typeof parsed.latitude === 'number' && typeof parsed.longitude === 'number') {
          lat = parsed.latitude;
          lng = parsed.longitude;
        }
      }
    } catch {}

    let shouldTriggerGoldenHour = hours === 16 && minutes >= 30 && minutes < 35;
    try {
      const pt = new PrayerTimes(new Coordinates(lat, lng), now, CalculationMethod.MuslimWorldLeague());
      const minsToMaghrib = (pt.maghrib.getTime() - now.getTime()) / 60000;
      shouldTriggerGoldenHour = minsToMaghrib > 5 && minsToMaghrib <= 45;
    } catch {}

    if (shouldTriggerGoldenHour) {
      const key = `friday_golden_hour_${dateStr}`;
      if (!isAlreadyNotified(key)) {
        markNotified(key);
        await triggerNativePhoneNotification('Sa‘at al-Ijabah · Friday Golden Hour', {
          body: 'The final hour before Maghrib is open — pause and raise your heartfelt du‘a on this blessed Friday.',
          tag: `friday-golden-hour-${dateStr}`,
          url: '/?tab=home',
          renotify: true,
        });
      }
    }
  }
}

let schedulerInterval: any = null;

export function startDevotionalScheduler() {
  if (typeof window === 'undefined') return;
  if (schedulerInterval) return;

  checkAndTriggerDevotionalReminders();

  schedulerInterval = setInterval(() => {
    checkAndTriggerDevotionalReminders();
  }, 60 * 1000);
}

export function stopDevotionalScheduler() {
  if (schedulerInterval) {
    clearInterval(schedulerInterval);
    schedulerInterval = null;
  }
}
