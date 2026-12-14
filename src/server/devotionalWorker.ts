import {
  broadcastDevotionalReminder,
  getAllSubscriptions,
  getSubscriptionByEndpoint,
  sendPushToSubscription,
  type PushPayload,
  type NotificationPreferences,
} from './pushNotifications.ts';

export interface DispatchLog {
  timestamp: string;
  category: string;
  title: string;
  recipientsCount: number;
}

const dispatchLogs: DispatchLog[] = [];
let workerInterval: NodeJS.Timeout | null = null;

// Track per-subscriber dispatches to prevent duplicates (capped at 1000 keys)
const sentPerSubscriber = new Set<string>();
let wisdomCursor = 0;

function markSent(key: string) {
  sentPerSubscriber.add(key);
  if (sentPerSubscriber.size > 1000) {
    const first = sentPerSubscriber.values().next().value;
    if (first) sentPerSubscriber.delete(first);
  }
}

export const WORDS_OF_WISDOM: Array<{ title: string; body: string; url: string }> = [
  {
    title: 'Noor · Pause from the Rush',
    body: '“Indeed, with hardship comes ease.” (Quran 94:6) — Step away from your busy screen for sixty seconds and breathe with certainty.',
    url: '/?tab=quran',
  },
  {
    title: 'Prophetic Wisdom · What Matters Most',
    body: '“Richness is not having many possessions, rather true richness is contentment of the soul.” (Bukhari) — Revisit today’s Sunnah.',
    url: '/?tab=sunnah',
  },
  {
    title: 'Words of Wisdom · Prophet Yusuf (AS)',
    body: 'Even inside a prison cell, Yusuf (AS) stayed kind and purposeful. Read a brief reflection from his story in Noor.',
    url: '/?tab=stories',
  },
  {
    title: 'Quiet Mind · Quran 13:28',
    body: '“Unquestionably, in the remembrance of Allah do hearts find rest.” — Open Noor for one calming verse before your next task.',
    url: '/?tab=home',
  },
  {
    title: 'Daily Perspective · Prophetic Character',
    body: '“The most beloved deeds to Allah are those done consistently, even if they are small.” (Muslim) — Keep your wisdom rhythm alive.',
    url: '/?tab=profile',
  },
  {
    title: 'Sanctuary Reflection · Quran 57:4',
    body: '“And He is with you wherever you are.” — Whatever deadline or distraction weighs on you right now, you are never walking alone.',
    url: '/?tab=quran',
  },
  {
    title: 'Treasury of Wisdom · Gratitude',
    body: 'When Imam al-Shafi‘i sought clarity, he turned from noise to quiet study. Take two peaceful minutes in the Noor Library.',
    url: '/?tab=library',
  },
  {
    title: 'Gentle Reset · Surah Ad-Duha',
    body: '“Your Lord has not forsaken you, nor has He become displeased.” (Quran 93:3) — Read a soothing message of hope in Noor.',
    url: '/?tab=quran',
  },
  {
    title: 'Prophetic Counsel · Smiling & Gentleness',
    body: '“Gentleness is not in anything except that it adorns it.” (Muslim) — Carry calm patience into your next conversation.',
    url: '/?tab=sunnah',
  },
  {
    title: 'Story Lesson · Prophet Musa (AS)',
    body: 'When the sea lay ahead and Pharaoh behind, Musa (AS) said: “Indeed, with me is my Lord; He will guide me.” Open Stories to reflect.',
    url: '/?tab=stories',
  },
];

const dailyVerses = [
  {
    title: 'Morning Light · Ayah of the Day',
    body: '“Indeed, with hardship comes ease.” (Quran 94:6) — Begin your day with unshakeable trust in Allah.',
    url: '/?tab=quran',
  },
  {
    title: 'Morning Tranquility · Remembrance',
    body: '“Unquestionably, by the remembrance of Allah hearts find rest.” (Quran 13:28) — Take three deep breaths and begin with Bismillah.',
    url: '/?tab=home',
  },
  {
    title: 'Sacred Reflection · Noor',
    body: '“And He is with you wherever you are.” (Quran 57:4) — You are never alone in your quiet efforts today.',
    url: '/?tab=quran',
  },
  {
    title: 'Morning Awakening · Divine Mercy',
    body: '“My mercy encompasses all things.” (Quran 7:156) — Step into this day covered by His boundless grace.',
    url: '/?tab=library',
  },
  {
    title: 'Guidance & Peace · Noor',
    body: '“Call upon Me; I will respond to you.” (Quran 40:60) — Whisper your hopes in prayer today; your Lord is near.',
    url: '/?tab=quran',
  },
];

const eveningAdhkarVerses = [
  {
    title: 'Evening Peace & Protection',
    body: 'Recite Ayat al-Kursi and the Mu‘awwidhat (Al-Falaq & An-Nas) before resting for calm guardianship.',
    url: '/?tab=library',
  },
  {
    title: 'Bedtime Remembrance · Adhkar',
    body: '“In Your name, my Lord, I lay down my side and in Your name I raise it up.” Rest your heart in quiet gratitude.',
    url: '/?tab=home',
  },
  {
    title: 'Night Peace · Surah Al-Mulk',
    body: 'Spend a few tranquil minutes with Surah Al-Mulk before sleep to unwind from the noise of the day.',
    url: '/?tab=quran',
  },
];

function getLocalClock(nowUtcMs: number, timezoneOffsetMinutes?: number) {
  const offsetMin = typeof timezoneOffsetMinutes === 'number' ? timezoneOffsetMinutes : 0;
  // JS getTimezoneOffset() is (UTC - Local) in minutes
  const localDate = new Date(nowUtcMs - offsetMin * 60 * 1000);
  const year = localDate.getUTCFullYear();
  const month = String(localDate.getUTCMonth() + 1).padStart(2, '0');
  const day = String(localDate.getUTCDate()).padStart(2, '0');
  return {
    dateStr: `${year}-${month}-${day}`,
    hours: localDate.getUTCHours(),
    minutes: localDate.getUTCMinutes(),
    dayOfWeek: localDate.getUTCDay(), // 5 = Friday
  };
}

export function getNextWisdomNudge() {
  const item = WORDS_OF_WISDOM[wisdomCursor % WORDS_OF_WISDOM.length];
  wisdomCursor = (wisdomCursor + 1) % WORDS_OF_WISDOM.length;
  return item;
}

/**
 * Evaluates each subscriber's local schedule and sends timely Web Push notifications
 */
export async function runDevotionalCheck(): Promise<void> {
  const subs = await getAllSubscriptions();
  if (subs.length === 0) return;

  const nowMs = Date.now();

  for (const sub of subs) {
    const prefs = sub.preferences || {};
    const local = getLocalClock(nowMs, prefs.timezoneOffsetMinutes);

    // 1. Morning Ayah around user's chosen dailyTime (default 07:00 local)
    if (prefs.dailyAyah !== false) {
      const [targetH = 7, targetM = 0] = (prefs.dailyTime || '07:00').split(':').map(Number);
      const currentTotalMin = local.hours * 60 + local.minutes;
      const targetTotalMin = targetH * 60 + targetM;
      const morningKey = `${sub.endpoint}:${local.dateStr}:morning-ayah`;

      if (Math.abs(currentTotalMin - targetTotalMin) <= 10 && !sentPerSubscriber.has(morningKey)) {
        markSent(morningKey);
        const verse = dailyVerses[Math.floor(Math.random() * dailyVerses.length)];
        const ok = await sendPushToSubscription(sub, {
          title: verse.title,
          body: verse.body,
          url: verse.url,
          tag: `daily-ayah-${local.dateStr}`,
          category: 'daily',
        });
        if (ok) logDispatch('dailyAyah', verse.title, 1);
      }
    }

    // 2. Periodic "Words of Wisdom" Nudges during waking hours
    if (prefs.wisdomNudges !== false) {
      const intervalHours = [2, 3, 4, 6].includes(Number(prefs.wisdomIntervalHours))
        ? Number(prefs.wisdomIntervalHours)
        : 3;
      const quietStart = typeof prefs.quietHoursStart === 'number' ? prefs.quietHoursStart : 22;
      const quietEnd = typeof prefs.quietHoursEnd === 'number' ? prefs.quietHoursEnd : 7;

      const isWakingHour =
        quietStart > quietEnd
          ? local.hours >= quietEnd + 1 && local.hours < quietStart
          : local.hours >= quietEnd + 1 || local.hours < quietStart;

      // Trigger near the top of aligned interval slots (e.g. 9:00, 12:00, 15:00, 18:00, 21:00)
      if (isWakingHour && local.minutes <= 5 && local.hours % intervalHours === 0) {
        const slotIndex = Math.floor(local.hours / intervalHours);
        const wisdomKey = `${sub.endpoint}:${local.dateStr}:wisdom-${slotIndex}`;

        if (!sentPerSubscriber.has(wisdomKey)) {
          markSent(wisdomKey);
          const wisdom = getNextWisdomNudge();
          const ok = await sendPushToSubscription(sub, {
            title: wisdom.title,
            body: wisdom.body,
            url: wisdom.url,
            tag: `noor-wisdom-${local.dateStr}-slot-${slotIndex}`,
            category: 'wisdom',
            renotify: true,
          });
          if (ok) {
            logDispatch('wisdomNudges', wisdom.title, 1);
            console.log(`[DevotionalWorker] Sent Wisdom Nudge (${wisdom.title}) to subscriber.`);
          }
        }
      }
    }

    // 3. Evening Adhkar (21:00 local)
    if (prefs.eveningAdhkar !== false && local.hours === 21 && local.minutes <= 10) {
      const eveningKey = `${sub.endpoint}:${local.dateStr}:evening-adhkar`;
      if (!sentPerSubscriber.has(eveningKey)) {
        markSent(eveningKey);
        const adhkar = eveningAdhkarVerses[Math.floor(Math.random() * eveningAdhkarVerses.length)];
        const ok = await sendPushToSubscription(sub, {
          title: adhkar.title,
          body: adhkar.body,
          url: adhkar.url,
          tag: `evening-adhkar-${local.dateStr}`,
          category: 'adhkar',
        });
        if (ok) logDispatch('eveningAdhkar', adhkar.title, 1);
      }
    }

    // 4. Blessed Friday Sacred Schedule (Al-Kahf 09:00, Salawat 11:30, Sa'at al-Ijabah 16:30 local)
    if (prefs.fridayKahf !== false && local.dayOfWeek === 5) {
      if (local.hours === 9 && local.minutes <= 15) {
        const fridayKey = `${sub.endpoint}:${local.dateStr}:friday-kahf`;
        if (!sentPerSubscriber.has(fridayKey)) {
          markSent(fridayKey);
          const ok = await sendPushToSubscription(sub, {
            title: 'Jumu‘ah Mubarak · Surah Al-Kahf & Ghusl',
            body: '“Whoever reads Surah Al-Kahf on Friday, light will shine for him between the two Fridays.” Open your Jumu‘ah Sanctuary in Noor.',
            url: '/?tab=quran&surah=18',
            tag: `friday-kahf-${local.dateStr}`,
            category: 'friday',
            renotify: true,
          });
          if (ok) logDispatch('fridayKahf', 'Jumu‘ah Mubarak · Surah Al-Kahf & Ghusl', 1);
        }
      }

      if (local.hours === 11 && local.minutes >= 30 && local.minutes <= 45) {
        const salawatKey = `${sub.endpoint}:${local.dateStr}:friday-salawat`;
        if (!sentPerSubscriber.has(salawatKey)) {
          markSent(salawatKey);
          const ok = await sendPushToSubscription(sub, {
            title: 'Jumu‘ah Gathering · Salawat & Early Arrival',
            body: 'Increase your blessings upon the Prophet ﷺ and enter the masjid early with calm presence.',
            url: '/?tab=home',
            tag: `friday-salawat-${local.dateStr}`,
            category: 'friday',
            renotify: true,
          });
          if (ok) logDispatch('fridayKahf', 'Jumu‘ah Gathering · Salawat & Early Arrival', 1);
        }
      }

      if (local.hours === 16 && local.minutes >= 30 && local.minutes <= 45) {
        const goldenKey = `${sub.endpoint}:${local.dateStr}:friday-golden-hour`;
        if (!sentPerSubscriber.has(goldenKey)) {
          markSent(goldenKey);
          const ok = await sendPushToSubscription(sub, {
            title: 'Sa‘at al-Ijabah · Friday Golden Hour',
            body: 'The final hour before Maghrib on Friday is a sacred window for sincere du‘a. Pause for a quiet prayer in Noor.',
            url: '/?tab=home',
            tag: `friday-golden-hour-${local.dateStr}`,
            category: 'friday',
            renotify: true,
          });
          if (ok) logDispatch('fridayKahf', 'Sa‘at al-Ijabah · Friday Golden Hour', 1);
        }
      }
    }

    // 5. Daily Quran Practice Streak (18:00 local)
    if (prefs.quranStreak !== false && local.hours === 18 && local.minutes <= 10) {
      const streakKey = `${sub.endpoint}:${local.dateStr}:streak-reminder`;
      if (!sentPerSubscriber.has(streakKey)) {
        markSent(streakKey);
        const ok = await sendPushToSubscription(sub, {
          title: 'Keep Your Weekly Wisdom Streak Alive',
          body: 'Spend three calm minutes in Noor today to add another bright green square to your weekly tracker.',
          url: '/?tab=profile',
          tag: `noor-streak-${local.dateStr}`,
          category: 'streak',
        });
        if (ok) logDispatch('quranStreak', 'Keep Your Weekly Wisdom Streak Alive', 1);
      }
    }
  }
}

function logDispatch(category: string, title: string, count: number) {
  dispatchLogs.unshift({
    timestamp: new Date().toISOString(),
    category,
    title,
    recipientsCount: count,
  });
  if (dispatchLogs.length > 50) dispatchLogs.pop();
}

/**
 * Manually trigger an immediate reminder for testing or user request
 */
export async function triggerImmediateReminder(
  category: keyof NotificationPreferences = 'dailyAyah',
  targetEndpoint?: string
): Promise<{ success: boolean; count: number; title: string; body: string }> {
  let payload: PushPayload;

  if (category === 'wisdomNudges') {
    const wisdom = getNextWisdomNudge();
    payload = {
      title: wisdom.title,
      body: wisdom.body,
      url: wisdom.url,
      category: 'wisdom',
      tag: `noor-wisdom-preview-${Date.now()}`,
      renotify: true,
    };
  } else if (category === 'eveningAdhkar') {
    const adhkar = eveningAdhkarVerses[0];
    payload = {
      title: adhkar.title,
      body: adhkar.body,
      url: adhkar.url,
      category: 'adhkar',
      renotify: true,
    };
  } else if (category === 'fridayKahf') {
    payload = {
      title: 'Blessed Friday · Surah Al-Kahf',
      body: 'A special Friday reminder to recite Surah Al-Kahf and illuminate your soul with divine light.',
      url: '/?tab=quran&surah=18',
      category: 'friday',
      renotify: true,
    };
  } else if (category === 'quranStreak') {
    payload = {
      title: 'Keep Your Weekly Wisdom Streak Alive',
      body: 'Take a quiet moment in Noor today to refresh your heart and light up today’s square.',
      url: '/?tab=profile',
      category: 'streak',
      renotify: true,
    };
  } else if (category === 'prayerTimes') {
    payload = {
      title: 'Call to Prayer · Adhan Remembrance',
      body: 'It is time for prayer. Turn your heart toward the Creator and stand in peaceful connection.',
      url: '/?tab=home',
      category: 'prayer',
      renotify: true,
    };
  } else {
    const verse = dailyVerses[0];
    payload = {
      title: verse.title,
      body: verse.body,
      url: verse.url,
      category: 'daily',
      renotify: true,
    };
  }

  if (targetEndpoint) {
    const sub = await getSubscriptionByEndpoint(targetEndpoint);
    if (!sub) {
      return { success: false, count: 0, title: payload.title, body: payload.body };
    }
    const ok = await sendPushToSubscription(sub, payload);
    if (ok) logDispatch(category, payload.title, 1);
    return { success: ok, count: ok ? 1 : 0, title: payload.title, body: payload.body };
  }

  const count = await broadcastDevotionalReminder(category, payload);
  logDispatch(category, payload.title, count);
  return { success: count > 0, count, title: payload.title, body: payload.body };
}

export function getWorkerStatus() {
  return {
    isActive: Boolean(workerInterval),
    recentLogs: dispatchLogs.slice(0, 10),
    sentTodayCount: sentPerSubscriber.size,
    currentServerTimeUtc: new Date().toISOString(),
  };
}

/**
 * Start the autonomous server-side background worker (ticks every 60s)
 */
export function startDevotionalWorker(): void {
  if (workerInterval) return;

  console.log('[DevotionalWorker] Autonomous background scheduler started (60s ticker).');

  setTimeout(() => {
    runDevotionalCheck().catch((err) => {
      console.warn('[DevotionalWorker] Initial check error:', err);
    });
  }, 10000);

  workerInterval = setInterval(() => {
    runDevotionalCheck().catch((err) => {
      console.warn('[DevotionalWorker] Interval check error:', err);
    });
  }, 60 * 1000);
}

export function stopDevotionalWorker(): void {
  if (workerInterval) {
    clearInterval(workerInterval);
    workerInterval = null;
    console.log('[DevotionalWorker] Stopped.');
  }
}
