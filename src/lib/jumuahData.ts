import { Coordinates, CalculationMethod, PrayerTimes, Madhab } from 'adhan';

export interface JumuahSunnahItem {
  id: string;
  title: string;
  subtitle: string;
  hadith: string;
  source: string;
}

export interface JumuahSalawatFormula {
  id: string;
  label: string;
  arabic: string;
  transliteration: string;
  translation: string;
  virtue: string;
}

export interface JumuahSurahHighlight {
  number: number;
  name: string;
  arabicName: string;
  meaning: string;
  role: string;
  hadithOrNote: string;
}

export const JUMUAH_SUNAN: JumuahSunnahItem[] = [
  {
    id: 'ghusl',
    title: 'Perform Ghusl (Purifying Bath)',
    subtitle: 'Begin Friday in physical and spiritual freshness.',
    hadith: 'Taking a bath on Friday is incumbent upon every adult.',
    source: 'Sahih al-Bukhari 879',
  },
  {
    id: 'attire',
    title: 'Miswak, Clean Attire & Fragrance',
    subtitle: 'Wear your cleanest garments and honor the gathering.',
    hadith: 'Whoever bathes on Friday, uses a miswak, applies scent, and wears his best clothes...',
    source: 'Musnad Ahmad · Hasan',
  },
  {
    id: 'kahf',
    title: 'Recite Surah Al-Kahf (Ch. 18)',
    subtitle: 'Anchor your week with the four stories of faith and protection.',
    hadith: 'Whoever reads Surah Al-Kahf on Friday, light will shine for him between the two Fridays.',
    source: 'Al-Mustadrak · Sahih',
  },
  {
    id: 'salawat',
    title: 'Send Abundant Salawat upon the Prophet ﷺ',
    subtitle: 'Aim for 100+ blessings throughout Friday and Thursday night.',
    hadith: 'Increase your blessings upon me on Friday, for your blessings are presented to me.',
    source: 'Sunan Abi Dawud 1047 · Sahih',
  },
  {
    id: 'early',
    title: 'Arrive Early & Walk with Composure',
    subtitle: 'Every unhurried step toward the masjid carries elevated reward.',
    hadith: 'Whoever washes thoroughly and sets out in the first hour receives reward like sacrificing a camel.',
    source: 'Sahih al-Bukhari 881',
  },
  {
    id: 'khutbah',
    title: 'Attentive Silence During the Khutbah',
    subtitle: 'Listen with presence and refrain from idle distraction.',
    hadith: 'If you tell your companion to be quiet while the Imam is speaking on Friday, you have engaged in idle talk.',
    source: 'Sahih al-Bukhari 934',
  },
  {
    id: 'dua',
    title: 'Earnest Du‘a in Sa‘at al-Ijabah',
    subtitle: 'Pause before sunset (Asr to Maghrib) to ask Allah sincerely.',
    hadith: 'Seek the hour hoped for on Friday after Asr until the sun sets.',
    source: 'Jami‘ at-Tirmidhi 489 · Sahih',
  },
];

export const JUMUAH_SALAWAT: JumuahSalawatFormula[] = [
  {
    id: 'concise',
    label: 'Concise Salawat',
    arabic: 'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ',
    transliteration: 'Allahumma salli wa sallim ‘ala Nabiyyina Muhammad',
    translation: 'O Allah, send Your peace and blessings upon our Prophet Muhammad.',
    virtue: 'Whoever sends one blessing upon the Prophet ﷺ, Allah sends ten blessings upon him (Sahih Muslim 384).',
  },
  {
    id: 'ibrahimiyyah',
    label: 'Salawat Ibrahimiyyah',
    arabic:
      'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ كَمَا صَلَّيْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ إِنَّكَ حَمِيدٌ مَجِيدٌ',
    transliteration:
      'Allahumma salli ‘ala Muhammadin wa ‘ala ali Muhammad, kama sallayta ‘ala Ibrahima wa ‘ala ali Ibrahim, innaka Hamidun Majid.',
    translation:
      'O Allah, send grace upon Muhammad and the family of Muhammad, as You sent grace upon Ibrahim and the family of Ibrahim; indeed You are Praiseworthy, Glorious.',
    virtue: 'The complete prophetic formula taught directly by the Messenger of Allah ﷺ (Sahih al-Bukhari 3370).',
  },
];

export const JUMUAH_SURAHS: JumuahSurahHighlight[] = [
  {
    number: 18,
    name: 'Al-Kahf',
    arabicName: 'الكَهْف',
    meaning: 'The Cave',
    role: 'Weekly Light & Protection',
    hadithOrNote: 'Illuminates the week between two Fridays and guards the heart.',
  },
  {
    number: 62,
    name: 'Al-Jumu‘ah',
    arabicName: 'الجُمُعَة',
    meaning: 'The Congregation',
    role: 'Namesake of Friday',
    hadithOrNote: 'Calls believers to leave worldly trade and hasten to the remembrance of Allah.',
  },
  {
    number: 87,
    name: 'Al-A‘la',
    arabicName: 'الأَعْلَى',
    meaning: 'The Most High',
    role: 'Jumu‘ah 1st Rak‘ah Sunnah',
    hadithOrNote: 'Often recited by the Prophet ﷺ in the first rak‘ah of Friday prayer (Muslim 878).',
  },
  {
    number: 88,
    name: 'Al-Ghashiyah',
    arabicName: 'الغَاشِيَة',
    meaning: 'The Overwhelming',
    role: 'Jumu‘ah 2nd Rak‘ah Sunnah',
    hadithOrNote: 'Paired with Al-A‘la in the Prophet’s ﷺ Friday congregation recitation.',
  },
];

const METHOD_MAP: Record<string, () => any> = {
  MWL: CalculationMethod.MuslimWorldLeague,
  ISNA: CalculationMethod.NorthAmerica,
  Egyptian: CalculationMethod.Egyptian,
  UmmAlQura: CalculationMethod.UmmAlQura,
  Dubai: CalculationMethod.Dubai,
  Karachi: CalculationMethod.Karachi,
  Qatar: CalculationMethod.Qatar,
  Kuwait: CalculationMethod.Kuwait,
  Singapore: CalculationMethod.Singapore,
  MoonsightingCommittee: CalculationMethod.MoonsightingCommittee,
};

export interface JumuahStatus {
  isFriday: boolean;
  isThursdayNight: boolean;
  isBlessedWindow: boolean;
  fridayKey: string;
  city: string;
  asrTime: Date | null;
  maghribTime: Date | null;
  saatState: 'active' | 'upcoming-today' | 'passed-today' | 'countdown-friday';
  saatCountdownLabel: string;
  daysUntilFriday: number;
}

function getLocalDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatCountdown(ms: number): string {
  const safe = Math.max(0, ms);
  const totalSec = Math.floor(safe / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) {
    return `${h}h ${String(m).padStart(2, '0')}m`;
  }
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

export function isJumuahBlessedWindow(now: Date = new Date()): boolean {
  const day = now.getDay();
  const hour = now.getHours();
  return day === 5 || (day === 4 && hour >= 18);
}

export function getJumuahStatus(now: Date = new Date()): JumuahStatus {
  const day = now.getDay(); // 5 = Friday
  const hour = now.getHours();
  const isFriday = day === 5;
  const isThursdayNight = day === 4 && hour >= 18;
  const isBlessedWindow = isFriday || isThursdayNight;

  // Compute canonical Friday YYYY-MM-DD key so Thursday night & Friday share the same Friday record
  const daysUntilFriday = (5 - day + 7) % 7;
  const upcomingOrCurrentFriday = new Date(now);
  upcomingOrCurrentFriday.setHours(12, 0, 0, 0);
  upcomingOrCurrentFriday.setDate(upcomingOrCurrentFriday.getDate() + daysUntilFriday);
  const fridayKey = getLocalDateKey(upcomingOrCurrentFriday);

  let lat = 21.4225;
  let lng = 39.8262;
  let city = 'Makkah';
  let methodId = 'MWL';
  let madhab: 'shafi' | 'hanafi' = 'shafi';

  if (typeof window !== 'undefined') {
    try {
      const rawLoc = localStorage.getItem('noor_user_location');
      if (rawLoc) {
        const parsed = JSON.parse(rawLoc);
        if (typeof parsed.latitude === 'number' && typeof parsed.longitude === 'number') {
          lat = parsed.latitude;
          lng = parsed.longitude;
          city = parsed.city || 'Your City';
        }
      }
      methodId = localStorage.getItem('noor_prayer_method') || 'MWL';
      const storedMadhab = localStorage.getItem('noor_prayer_madhab');
      if (storedMadhab === 'hanafi' || storedMadhab === 'shafi') {
        madhab = storedMadhab;
      }
    } catch {
      // Fallback safely
    }
  }

  let asrTime: Date | null = null;
  let maghribTime: Date | null = null;

  try {
    const coords = new Coordinates(lat, lng);
    const fn = METHOD_MAP[methodId] || CalculationMethod.MuslimWorldLeague;
    const params = fn();
    params.madhab = madhab === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
    const pt = new PrayerTimes(coords, now, params);
    asrTime = pt.asr;
    maghribTime = pt.maghrib;
  } catch {
    asrTime = null;
    maghribTime = null;
  }

  let saatState: JumuahStatus['saatState'] = 'countdown-friday';
  let saatCountdownLabel = '';

  if (isFriday && asrTime && maghribTime) {
    const nowMs = now.getTime();
    if (nowMs >= asrTime.getTime() && nowMs <= maghribTime.getTime()) {
      saatState = 'active';
      saatCountdownLabel = `${formatCountdown(maghribTime.getTime() - nowMs)} left before Maghrib`;
    } else if (nowMs < asrTime.getTime()) {
      saatState = 'upcoming-today';
      saatCountdownLabel = `Opens in ${formatCountdown(asrTime.getTime() - nowMs)} at Asr`;
    } else {
      saatState = 'passed-today';
      saatCountdownLabel = 'Sunset window concluded for this Friday';
    }
  } else if (isThursdayNight) {
    saatState = 'countdown-friday';
    saatCountdownLabel = 'Laylat al-Jumu‘ah has begun · Friday arrives at Fajr';
  } else {
    saatState = 'countdown-friday';
    saatCountdownLabel =
      daysUntilFriday === 1 ? 'Arrives tomorrow (Thursday sunset)' : `${daysUntilFriday} days until Jumu‘ah`;
  }

  return {
    isFriday,
    isThursdayNight,
    isBlessedWindow,
    fridayKey,
    city,
    asrTime,
    maghribTime,
    saatState,
    saatCountdownLabel,
    daysUntilFriday,
  };
}
