/**
 * Quran Data Service — Multi-Source Keyless API + IndexedDB Full Offline Sanctuary
 *
 * Combines:
 *  - Quran.com v4 (Uthmani text, Saheeh International, Word-by-Word transliteration & meaning)
 *  - Tafsir Ibn Kathir in English (spa5k/tafsir_api)
 *  - AlQuran Cloud (Arabic Tafsir Al-Muyassar + fallback)
 *
 * Persists full chapters in IndexedDB (no 5MB localStorage limit), enabling all 114 Surahs
 * to be downloaded and studied 100% offline.
 */

import type { TajweedRule } from './content';

export interface RemoteWord {
  arabic: string;
  transliteration: string;
  translation: string;
  tajweed?: TajweedRule[];
}

export interface RemoteAyah {
  numberInSurah: number;
  globalNumber?: number;
  arabic: string;
  translation: string;
  transliteration?: string;
  words?: RemoteWord[];
  insights?: string[];
  tafsirEn?: string;
  arabicTafsir?: string;
  tafsir?: string;
}

export interface RemoteSurahData {
  surahNumber: number;
  ayahs: RemoteAyah[];
  source: string;
  richVersion?: number;
  cachedAt?: number;
}

export const RICH_SURAH_VERSION = 2;

export const ESSENTIAL_OFFLINE_SURAHS = [
  1, 2, 18, 36, 55, 56, 67, 78, 87, 93, 94, 97, 103, 108, 109, 112, 113, 114,
];

export const ALL_SURAH_NUMBERS = Array.from({ length: 114 }, (_, i) => i + 1);

// In-memory cache for zero-latency reads during active session
const memoryCache = new Map<number, RemoteSurahData>();

const CACHE_PREFIX = 'noor_cached_surah_';
const INDEX_KEY = 'noor_cached_surahs_index';

const IDB_NAME = 'noor_offline_quran_db';
const IDB_VERSION = 1;
const IDB_STORE = 'surahs';

let cachedIndexSet = new Set<number>(readLocalIndexSync());
let hydrationStarted = false;

const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // Ignore listener failure
    }
  });
}

export function subscribeToOfflineCache(callback: () => void): () => void {
  ensureHydrated();
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

function readLocalIndexSync(): number[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(INDEX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((n) => typeof n === 'number') : [];
  } catch {
    return [];
  }
}

function syncIndexToLocalStorage(nums: Set<number>) {
  if (typeof window === 'undefined') return;
  try {
    const sorted = Array.from(nums).sort((a, b) => a - b);
    localStorage.setItem(INDEX_KEY, JSON.stringify(sorted));
  } catch {
    // Ignore storage quota issues
  }
}

function openQuranDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(IDB_NAME, IDB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: 'surahNumber' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGetSurah(surahNumber: number): Promise<RemoteSurahData | null> {
  const db = await openQuranDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(surahNumber);
      req.onsuccess = () => resolve((req.result as RemoteSurahData) || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbPutSurah(record: RemoteSurahData): Promise<boolean> {
  const db = await openQuranDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put(record);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

async function idbGetAllKeys(): Promise<number[]> {
  const db = await openQuranDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.getAllKeys();
      req.onsuccess = () => {
        const keys = (req.result || []).map((k) => Number(k)).filter((n) => !Number.isNaN(n));
        resolve(keys);
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

async function idbClearAll(): Promise<void> {
  const db = await openQuranDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function readLegacyLocalSurah(surahNumber: number): RemoteSurahData | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${surahNumber}`);
    if (!raw) return null;
    const parsed: RemoteSurahData = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.ayahs) && parsed.ayahs.length > 0) {
      return parsed;
    }
  } catch {
    // Ignore parse error
  }
  return null;
}

function ensureHydrated() {
  if (hydrationStarted || typeof window === 'undefined') return;
  hydrationStarted = true;

  (async () => {
    const idbKeys = await idbGetAllKeys();
    const merged = new Set<number>(idbKeys);

    // Migrate any legacy localStorage surah blobs cleanly into IndexedDB
    const localKeys = readLocalIndexSync();
    for (const num of localKeys) {
      const legacy = readLegacyLocalSurah(num);
      if (legacy) {
        if (!merged.has(num)) {
          const saved = await idbPutSurah(legacy);
          if (saved) merged.add(num);
        }
        try {
          localStorage.removeItem(`${CACHE_PREFIX}${num}`);
        } catch {
          // Ignore removal errors
        }
      } else if (idbKeys.includes(num)) {
        merged.add(num);
      }
    }

    cachedIndexSet = merged;
    syncIndexToLocalStorage(cachedIndexSet);
    notifyListeners();
  })();
}

if (typeof window !== 'undefined') {
  ensureHydrated();
}

export function getCachedOfflineSurahNumbers(): number[] {
  ensureHydrated();
  return Array.from(cachedIndexSet).sort((a, b) => a - b);
}

export function isSurahCachedOffline(surahNumber: number): boolean {
  if (typeof window === 'undefined') return false;
  ensureHydrated();
  if (memoryCache.has(surahNumber) || cachedIndexSet.has(surahNumber)) return true;
  try {
    return localStorage.getItem(`${CACHE_PREFIX}${surahNumber}`) !== null;
  } catch {
    return false;
  }
}

export async function saveSurahToPersistentStorage(
  surahNumber: number,
  ayahs: RemoteAyah[],
  richVersion: number = RICH_SURAH_VERSION,
  source = 'Quran.com + Tafsir Ibn Kathir (Offline Sanctuary)'
): Promise<void> {
  if (typeof window === 'undefined' || !ayahs || ayahs.length === 0) return;

  const record: RemoteSurahData = {
    surahNumber,
    ayahs,
    richVersion,
    source,
    cachedAt: Date.now(),
  };

  memoryCache.set(surahNumber, record);

  const storedInIdb = await idbPutSurah(record);
  if (!storedInIdb) {
    // Fallback to localStorage only if IndexedDB is blocked
    try {
      localStorage.setItem(`${CACHE_PREFIX}${surahNumber}`, JSON.stringify(record));
    } catch {
      // Ignore quota errors
    }
  } else {
    try {
      localStorage.removeItem(`${CACHE_PREFIX}${surahNumber}`);
    } catch {
      // Ignore cleanup errors
    }
  }

  cachedIndexSet.add(surahNumber);
  syncIndexToLocalStorage(cachedIndexSet);
  notifyListeners();
}

function isRecordRichComplete(record: RemoteSurahData | null | undefined): boolean {
  if (!record || !Array.isArray(record.ayahs) || record.ayahs.length === 0) return false;
  if (record.richVersion === RICH_SURAH_VERSION) return true;
  const sample = record.ayahs[0];
  return Boolean(
    sample &&
      Array.isArray(sample.words) &&
      sample.words.length > 0 &&
      (sample.tafsirEn || sample.tafsir)
  );
}

// ---------------------------------------------------------------------------
// Direct Client-Side Rich Fallback Helpers (mirrors server enrichment)
// ---------------------------------------------------------------------------
function stripHtmlClient(input: string): string {
  if (!input) return '';
  return input
    .replace(/<sup[^>]*>[\s\S]*?<\/sup>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function detectWordTajweedClient(arabicWord: string): TajweedRule[] {
  const rules: TajweedRule[] = [];
  if (!arabicWord) return rules;
  if (/[\u0653\u0622\u0670]/.test(arabicWord)) rules.push('madd');
  if (/[\u0646\u0645]\u0651|[\u06E2\u06ED\u06E8]/.test(arabicWord)) rules.push('ghunnah');
  if (/\u0671/.test(arabicWord)) rules.push('wasl');
  if (/[\u06D6-\u06DC]/.test(arabicWord)) rules.push('waqf');
  return rules;
}

function extractSpiritualInsightsClient(
  tafsirEn: string,
  translation: string,
  words: RemoteWord[]
): string[] {
  const insights: string[] = [];
  const seen = new Set<string>();

  if (tafsirEn) {
    const normalized = tafsirEn.replace(/\s+/g, ' ').trim();
    const rawSentences = normalized
      .split(/(?<=[.!?])\s+(?=[A-Z"(])/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 42 && s.length <= 240);

    const priorityCues =
      /\b(means|meaning|indicates|signifies|teaches|Allah|believers|faith|mercy|guidance|wisdom|reminds|command|forbids|heart|righteous|patience|gratitude|reward|warning|lesson|sincere|worship)\b/i;
    const skipChainCues =
      /^(Imam Ahmad|Al-Bukhari|Muslim|At-Tirmidhi|Abu Dawud|An-Nasa'i|Ibn Abi Hatim|Ibn Jarir|It was reported|Narrated)\b/i;

    const scored = rawSentences
      .filter((s) => !skipChainCues.test(s) && !/^"[^"]{0,30}"$/.test(s))
      .map((s) => {
        let score = 0;
        if (priorityCues.test(s)) score += 3;
        if (s.length >= 65 && s.length <= 185) score += 2;
        if (!s.includes('(') || s.includes('(meaning')) score += 1;
        return { s, score };
      })
      .sort((a, b) => b.score - a.score);

    for (const item of scored) {
      const key = item.s.toLowerCase().slice(0, 48);
      if (!seen.has(key)) {
        seen.add(key);
        insights.push(item.s);
      }
      if (insights.length >= 3) break;
    }
  }

  if (insights.length === 0 && translation) {
    insights.push(`Core Message: ${translation.trim()}`);
  }

  if (insights.length < 2 && words.length > 0) {
    const keyTerms = words
      .filter(
        (w) =>
          w.translation &&
          w.translation.length > 2 &&
          !/^(and|or|in|of|to|the|for|by|from|that|is|on|as)$/i.test(w.translation.trim())
      )
      .slice(0, 4)
      .map((w) => `${w.transliteration || w.arabic} (${w.translation})`);
    if (keyTerms.length > 0) {
      insights.push(`Key Quranic Terms: ${keyTerms.join(' · ')}`);
    }
  }

  return insights.slice(0, 3);
}

async function fetchDirectRichFallback(surahNumber: number): Promise<RemoteAyah[]> {
  const baseUrl = `https://api.quran.com/api/v4/verses/by_chapter/${surahNumber}?language=en&words=true&word_fields=text_uthmani&translations=20&per_page=50`;
  const tafsirUrl = `https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir/en-tafisr-ibn-kathir/${surahNumber}.json`;
  const cloudUrl = `https://api.alquran.cloud/v1/surah/${surahNumber}/editions/quran-uthmani,en.sahih,ar.muyassar`;

  const [qRes1, tRes, cRes] = await Promise.all([
    fetch(`${baseUrl}&page=1`).catch(() => null),
    fetch(tafsirUrl).catch(() => null),
    fetch(cloudUrl).catch(() => null),
  ]);

  const tafsirMap = new Map<number, string>();
  if (tRes && tRes.ok) {
    try {
      const tJson = await tRes.json();
      const entries = Array.isArray(tJson) ? tJson : Array.isArray(tJson?.ayahs) ? tJson.ayahs : [];
      for (const entry of entries) {
        if (entry && typeof entry.ayah === 'number' && entry.text) {
          const clean = stripHtmlClient(entry.text);
          if (clean) tafsirMap.set(entry.ayah, clean);
        }
      }
    } catch {
      // Ignore tafsir parse error
    }
  }

  let cloudArabic: any[] = [];
  let cloudEnglish: any[] = [];
  let cloudMuyassar: any[] = [];
  if (cRes && cRes.ok) {
    try {
      const cJson = await cRes.json();
      if (cJson.code === 200 && Array.isArray(cJson.data)) {
        cloudArabic = cJson.data[0]?.ayahs || [];
        cloudEnglish = cJson.data[1]?.ayahs || [];
        cloudMuyassar = cJson.data[2]?.ayahs || [];
      }
    } catch {
      // Ignore AlQuran Cloud parse error
    }
  }

  let lastTafsir = '';
  if (qRes1 && qRes1.ok) {
    const p1 = await qRes1.json();
    const allVerses: any[] = [...(p1.verses || [])];
    const totalPages = p1.pagination?.total_pages || 1;
    if (totalPages > 1) {
      const pageNums = Array.from({ length: totalPages - 1 }, (_, i) => i + 2);
      const rest = await Promise.all(
        pageNums.map((p) => fetch(`${baseUrl}&page=${p}`).then((r) => (r.ok ? r.json() : null)).catch(() => null))
      );
      for (const pageData of rest) {
        if (pageData?.verses) allVerses.push(...pageData.verses);
      }
    }

    if (allVerses.length > 0) {
      return allVerses.map((v, idx) => {
        const verseNum = v.verse_number || idx + 1;
        const words: RemoteWord[] = Array.isArray(v.words)
          ? v.words
              .filter((w: any) => w.char_type_name === 'word')
              .map((w: any) => {
                const arabicWord = w.text_uthmani || w.text || '';
                return {
                  arabic: arabicWord,
                  transliteration: w.transliteration?.text || '',
                  translation: w.translation?.text || '',
                  tajweed: detectWordTajweedClient(arabicWord),
                };
              })
          : [];
        const translation = stripHtmlClient(
          v.translations?.[0]?.text || cloudEnglish?.[idx]?.text || ''
        );
        const directTafsirEn = tafsirMap.get(verseNum) || '';
        if (directTafsirEn) lastTafsir = directTafsirEn;
        const tafsirEn =
          directTafsirEn ||
          (lastTafsir
            ? `Commentary for this passage is unified with the preceding verses in Tafsir Ibn Kathir:\n\n${lastTafsir}`
            : '');
        const arabicTafsir = cloudMuyassar?.[idx]?.text || '';
        const insights = extractSpiritualInsightsClient(
          directTafsirEn || lastTafsir,
          translation,
          words
        );

        return {
          numberInSurah: verseNum,
          globalNumber: v.id || cloudArabic?.[idx]?.number,
          arabic: v.text_uthmani || cloudArabic?.[idx]?.text || '',
          translation,
          transliteration: words.map((w) => w.transliteration).filter(Boolean).join(' '),
          words,
          insights,
          tafsirEn,
          arabicTafsir,
          tafsir: tafsirEn || arabicTafsir,
        };
      });
    }
  }

  if (cloudArabic.length > 0) {
    return cloudArabic.map((ayah: any, idx: number) => {
      const verseNum = ayah.numberInSurah;
      const translation = cloudEnglish?.[idx]?.text || '';
      const directTafsirEn = tafsirMap.get(verseNum) || '';
      if (directTafsirEn) lastTafsir = directTafsirEn;
      const tafsirEn =
        directTafsirEn ||
        (lastTafsir
          ? `Commentary for this passage is unified with the preceding verses in Tafsir Ibn Kathir:\n\n${lastTafsir}`
          : '');
      const arabicTafsir = cloudMuyassar?.[idx]?.text || '';
      return {
        numberInSurah: verseNum,
        globalNumber: ayah.number,
        arabic: ayah.text,
        translation,
        words: [],
        insights: extractSpiritualInsightsClient(directTafsirEn || lastTafsir, translation, []),
        tafsirEn,
        arabicTafsir,
        tafsir: tafsirEn || arabicTafsir,
      };
    });
  }

  return [];
}

/**
 * Preload and cache a single Surah explicitly for offline reading
 */
export async function preloadSurahForOffline(surahNumber: number): Promise<boolean> {
  const ayahs = await fetchSurahFromAlQuranCloud(surahNumber);
  return ayahs.length > 0;
}

export interface BatchDownloadProgress {
  completed: number;
  total: number;
  currentSurah: number | null;
  failed: number;
}

/**
 * Batch download an ordered list of Surahs into IndexedDB for full offline usage.
 * Skips chapters already stored at RICH_SURAH_VERSION.
 */
export async function downloadSurahsForOffline(
  surahNumbers: number[],
  onProgress?: (progress: BatchDownloadProgress) => void,
  shouldCancel?: () => boolean
): Promise<BatchDownloadProgress> {
  const uniqueList = Array.from(new Set(surahNumbers)).filter((n) => n >= 1 && n <= 114);
  const progress: BatchDownloadProgress = {
    completed: 0,
    total: uniqueList.length,
    currentSurah: null,
    failed: 0,
  };
  onProgress?.({ ...progress });

  const CONCURRENCY = 3;
  let cursor = 0;

  async function worker() {
    while (cursor < uniqueList.length) {
      if (shouldCancel?.()) return;
      const num = uniqueList[cursor++];
      progress.currentSurah = num;
      onProgress?.({ ...progress });

      try {
        const ayahs = await fetchSurahFromAlQuranCloud(num);
        if (!ayahs || ayahs.length === 0) {
          progress.failed += 1;
        }
      } catch {
        progress.failed += 1;
      } finally {
        progress.completed += 1;
        onProgress?.({ ...progress });
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, uniqueList.length) }, () => worker()));
  progress.currentSurah = null;
  onProgress?.({ ...progress });
  return progress;
}

export async function clearAllOfflineSurahs(): Promise<void> {
  memoryCache.clear();
  cachedIndexSet.clear();
  syncIndexToLocalStorage(cachedIndexSet);
  await idbClearAll();
  if (typeof window !== 'undefined') {
    for (let i = 1; i <= 114; i++) {
      try {
        localStorage.removeItem(`${CACHE_PREFIX}${i}`);
      } catch {
        // Ignore errors
      }
    }
  }
  notifyListeners();
}

/**
 * Fetch complete rich Surah data (Uthmani text, English translation, Word-by-Word + Tajweed,
 * English Tafsir Ibn Kathir, Arabic Tafsir Al-Muyassar, and Spiritual Insights).
 *
 * Automatically serves from IndexedDB when offline or already cached at richVersion 2.
 */
export async function fetchSurahFromAlQuranCloud(surahNumber: number): Promise<RemoteAyah[]> {
  ensureHydrated();
  const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;

  // 1. Check in-memory session cache
  const memRecord = memoryCache.get(surahNumber);
  if (memRecord && (!isOnline || isRecordRichComplete(memRecord))) {
    return memRecord.ayahs;
  }

  // 2. Check IndexedDB persistent offline storage (+ legacy localStorage fallback)
  let offlineRecord = await idbGetSurah(surahNumber);
  if (!offlineRecord) {
    offlineRecord = readLegacyLocalSurah(surahNumber);
  }

  if (offlineRecord) {
    memoryCache.set(surahNumber, offlineRecord);
    if (!isOnline || isRecordRichComplete(offlineRecord)) {
      return offlineRecord.ayahs;
    }
  }

  if (!isOnline) {
    return offlineRecord?.ayahs || [];
  }

  // 3. Try local Express backend rich aggregation endpoint
  try {
    const localRes = await fetch(`/api/quran/surah/${surahNumber}`);
    if (localRes.ok) {
      const data: RemoteSurahData = await localRes.json();
      if (data && Array.isArray(data.ayahs) && data.ayahs.length > 0) {
        await saveSurahToPersistentStorage(
          surahNumber,
          data.ayahs,
          data.richVersion || RICH_SURAH_VERSION,
          data.source || 'Noor Rich Quran Service'
        );
        return data.ayahs;
      }
    }
  } catch {
    // Proceed to direct multi-source client fallback
  }

  // 4. Direct client-side rich fetch (Quran.com v4 + Tafsir Ibn Kathir EN + AlQuran Cloud)
  try {
    const richAyahs = await fetchDirectRichFallback(surahNumber);
    if (richAyahs.length > 0) {
      await saveSurahToPersistentStorage(
        surahNumber,
        richAyahs,
        RICH_SURAH_VERSION,
        'Quran.com v4 + Tafsir Ibn Kathir (EN)'
      );
      return richAyahs;
    }
  } catch (err) {
    console.warn(`[Quran API] Direct fetch failed for Surah ${surahNumber}:`, err);
  }

  // 5. Return any previously cached offline version if network failed
  if (offlineRecord?.ayahs?.length) {
    return offlineRecord.ayahs;
  }

  return [];
}
