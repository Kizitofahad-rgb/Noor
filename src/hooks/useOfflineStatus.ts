import { useState, useEffect, useCallback, useRef } from 'react';
import {
  ALL_SURAH_NUMBERS,
  ESSENTIAL_OFFLINE_SURAHS,
  clearAllOfflineSurahs,
  downloadSurahsForOffline,
  getCachedOfflineSurahNumbers,
  isSurahCachedOffline,
  preloadSurahForOffline,
  subscribeToOfflineCache,
} from '@/lib/quranApi';

export interface BatchDownloadState {
  active: boolean;
  label: string;
  completed: number;
  total: number;
  currentSurah: number | null;
  failed: number;
}

export function useOfflineStatus() {
  const [isOnline, setIsOnline] = useState<boolean>(() => {
    return typeof navigator !== 'undefined' ? navigator.onLine : true;
  });

  const [cachedSurahs, setCachedSurahs] = useState<number[]>(() => {
    return getCachedOfflineSurahNumbers();
  });

  const [isCaching, setIsCaching] = useState<number | null>(null);
  const [appShellReady, setAppShellReady] = useState<boolean>(false);
  const cancelFlagRef = useRef(false);

  const [batchProgress, setBatchProgress] = useState<BatchDownloadState>({
    active: false,
    label: '',
    completed: 0,
    total: 0,
    currentSurah: null,
    failed: 0,
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const unsubscribe = subscribeToOfflineCache(() => {
      setCachedSurahs(getCachedOfflineSurahNumbers());
    });

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.ready
        .then(() => setAppShellReady(true))
        .catch(() => {});
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      unsubscribe();
    };
  }, []);

  const cacheSurah = useCallback(async (surahNumber: number): Promise<boolean> => {
    setIsCaching(surahNumber);
    try {
      const ok = await preloadSurahForOffline(surahNumber);
      if (ok) {
        setCachedSurahs(getCachedOfflineSurahNumbers());
      }
      return ok;
    } finally {
      setIsCaching(null);
    }
  }, []);

  const runBatchDownload = useCallback(async (surahNumbers: number[], label: string) => {
    if (batchProgress.active) return;
    cancelFlagRef.current = false;
    setBatchProgress({
      active: true,
      label,
      completed: 0,
      total: surahNumbers.length,
      currentSurah: surahNumbers[0] ?? null,
      failed: 0,
    });

    try {
      await downloadSurahsForOffline(
        surahNumbers,
        (prog) => {
          setBatchProgress({
            active: true,
            label,
            completed: prog.completed,
            total: prog.total,
            currentSurah: prog.currentSurah,
            failed: prog.failed,
          });
        },
        () => cancelFlagRef.current
      );
    } finally {
      setCachedSurahs(getCachedOfflineSurahNumbers());
      setBatchProgress((prev) => ({
        ...prev,
        active: false,
        currentSurah: null,
      }));
    }
  }, [batchProgress.active]);

  const downloadAllQuran = useCallback(() => {
    return runBatchDownload(ALL_SURAH_NUMBERS, 'Full Quran (114 Surahs)');
  }, [runBatchDownload]);

  const downloadEssentialSurahs = useCallback(() => {
    return runBatchDownload(ESSENTIAL_OFFLINE_SURAHS, 'Essential & Jumu‘ah Surahs');
  }, [runBatchDownload]);

  const cancelBatchDownload = useCallback(() => {
    cancelFlagRef.current = true;
  }, []);

  const clearOfflineCache = useCallback(async () => {
    cancelFlagRef.current = true;
    await clearAllOfflineSurahs();
    setCachedSurahs([]);
  }, []);

  const isCached = useCallback(
    (surahNumber: number) => {
      return cachedSurahs.includes(surahNumber) || isSurahCachedOffline(surahNumber);
    },
    [cachedSurahs]
  );

  return {
    isOnline,
    cachedSurahs,
    cachedCount: cachedSurahs.length,
    isCached,
    cacheSurah,
    isCaching,
    appShellReady,
    batchProgress,
    downloadAllQuran,
    downloadEssentialSurahs,
    cancelBatchDownload,
    clearOfflineCache,
  };
}
