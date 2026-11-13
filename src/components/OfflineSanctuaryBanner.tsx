import React, { useState } from 'react';
import { WifiOff, CheckCircle2, ChevronRight, X, BookOpen } from 'lucide-react';
import { useOfflineStatus } from '@/hooks/useOfflineStatus';

interface OfflineSanctuaryBannerProps {
  onOpenSurahById?: (surahNumber: number) => void;
}

export function OfflineSanctuaryBanner({ onOpenSurahById }: OfflineSanctuaryBannerProps) {
  const { isOnline, cachedCount, cachedSurahs } = useOfflineStatus();
  const [isDismissed, setIsDismissed] = useState(false);
  const [showDrawer, setShowDrawer] = useState(false);

  if (isOnline || isDismissed) {
    return null;
  }

  return (
    <div className="relative mb-6">
      <div className="bg-amber-950/35 border border-amber-500/35 rounded-xl p-4 sm:p-5 text-text-primary">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div className="w-9 h-9 rounded-lg bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
              <WifiOff className="w-4 h-4" />
            </div>

            <div>
              <div className="font-ui text-sm font-semibold text-amber-300">
                Offline Reading Mode · {cachedCount} Surah{cachedCount !== 1 ? 's' : ''} Saved
              </div>
              <p className="text-sm text-text-secondary mt-0.5">
                No internet connection. Saved Surahs, Hadith library, and prayer times remain accessible.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto shrink-0 font-ui">
            {cachedCount > 0 && onOpenSurahById && (
              <button
                onClick={() => setShowDrawer(!showDrawer)}
                className="px-3.5 py-2 rounded-lg bg-bg-card border border-[var(--border-subtle)] text-amber-300 text-sm font-medium transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <BookOpen className="w-4 h-4" />
                <span>Saved Surahs</span>
              </button>
            )}

            <button
              onClick={() => setIsDismissed(true)}
              className="p-2 rounded-lg hover:bg-bg-inset text-text-muted hover:text-text-primary transition-colors cursor-pointer"
              title="Dismiss banner"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {showDrawer && cachedSurahs.length > 0 && onOpenSurahById && (
          <div className="mt-3 pt-3 border-t border-amber-500/25 font-ui">
            <div className="text-xs font-medium text-amber-300 mb-2 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Available Offline:</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {cachedSurahs.map((num) => (
                <button
                  key={num}
                  onClick={() => onOpenSurahById(num)}
                  className="px-3 py-1.5 rounded-lg bg-bg-card hover:bg-bg-inset border border-[var(--border-subtle)] text-accent-gold text-sm font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <span>Surah {num}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
