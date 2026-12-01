import React, { useEffect, useState, useMemo } from 'react';
import {
  CheckCircle2,
  Circle,
  BookOpen,
  Volume2,
  RotateCcw,
  Clock,
  Scroll,
  Sparkles,
  ArrowRight,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  JUMUAH_SUNAN,
  JUMUAH_SALAWAT,
  JUMUAH_SURAHS,
  getJumuahStatus,
} from '@/lib/jumuahData';
import { surahs, type Surah } from '@/lib/content';
import { getSurahAudioUrl } from '@/lib/recitationAudio';
import { useNoor } from '@/context/NoorContext';
import type { ActiveAudioState } from './AudioPlayerBar';
import { OrnamentedCard, BorderedSubPanel } from './Ornamentation';

interface JumuahSanctuaryCardProps {
  onNavigate: (tab: any, options?: { storyId?: string }) => void;
  onOpenSurah: (surah: Surah) => void;
  onPlayAudio: (state: ActiveAudioState) => void;
}

const SALAWAT_GOAL = 100;

function formatClockTime(date: Date | null): string {
  if (!date) return '--:--';
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function JumuahSanctuaryCard({
  onNavigate,
  onOpenSurah,
  onPlayAudio,
}: JumuahSanctuaryCardProps) {
  const { reciterId, recordActivity } = useNoor();
  const [now, setNow] = useState<Date>(() => new Date());

  // Tick every second while visible so Sa'at al-Ijabah countdown stays accurate
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const status = useMemo(() => getJumuahStatus(now), [now]);

  // Automatically expanded during Friday / Thursday evening; collapsible preview on other days
  const [isExpanded, setIsExpanded] = useState<boolean>(() => status.isBlessedWindow);

  useEffect(() => {
    if (status.isBlessedWindow) {
      setIsExpanded(true);
    }
  }, [status.isBlessedWindow]);

  const checklistStorageKey = `noor_jumuah_sunan_${status.fridayKey}`;
  const salawatStorageKey = `noor_jumuah_salawat_${status.fridayKey}`;

  const [checkedSunan, setCheckedSunan] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem(checklistStorageKey);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [salawatCount, setSalawatCount] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(salawatStorageKey);
      return saved ? Math.max(0, parseInt(saved, 10) || 0) : 0;
    } catch {
      return 0;
    }
  });

  const [selectedSalawatId, setSelectedSalawatId] = useState<string>('concise');

  // Re-sync if Friday key changes across midnight
  useEffect(() => {
    try {
      const savedSunan = localStorage.getItem(checklistStorageKey);
      setCheckedSunan(savedSunan ? JSON.parse(savedSunan) : {});
      const savedSalawat = localStorage.getItem(salawatStorageKey);
      setSalawatCount(savedSalawat ? Math.max(0, parseInt(savedSalawat, 10) || 0) : 0);
    } catch {
      // Ignore storage error
    }
  }, [checklistStorageKey, salawatStorageKey]);

  const toggleSunnah = (id: string, title: string) => {
    setCheckedSunan((prev) => {
      const nextVal = !prev[id];
      const updated = { ...prev, [id]: nextVal };
      try {
        localStorage.setItem(checklistStorageKey, JSON.stringify(updated));
      } catch {}
      if (nextVal) {
        recordActivity('wisdom', `Jumu‘ah · ${title}`);
      }
      return updated;
    });
  };

  const addSalawat = (delta: number) => {
    setSalawatCount((prev) => {
      const next = prev + delta;
      try {
        localStorage.setItem(salawatStorageKey, String(next));
      } catch {}
      const milestones = [10, 33, 50, 100];
      const crossed = milestones.some((m) => prev < m && next >= m);
      if (crossed || prev === 0) {
        recordActivity('wisdom', `Jumu‘ah Salawat (${next})`);
      }
      return next;
    });
  };

  const resetSalawat = () => {
    setSalawatCount(0);
    try {
      localStorage.setItem(salawatStorageKey, '0');
    } catch {}
  };

  const completedCount = JUMUAH_SUNAN.filter((s) => checkedSunan[s.id]).length;
  const activeSalawat =
    JUMUAH_SALAWAT.find((s) => s.id === selectedSalawatId) || JUMUAH_SALAWAT[0];

  const handleOpenSurahByNumber = (num: number) => {
    const target = surahs.find((s) => s.number === num);
    if (target) {
      onOpenSurah(target);
    } else {
      onNavigate('quran');
    }
  };

  const handleListenSurah = (num: number, title: string, arabic: string, meaning: string) => {
    onPlayAudio({
      title: `Surah ${title}`,
      subtitle: `${meaning} · Friday Recitation`,
      url: getSurahAudioUrl(num, reciterId),
      arabicSnippet: arabic,
    });
  };

  // Compact non-Friday preparation strip when collapsed
  if (!isExpanded) {
    return (
      <OrnamentedCard className="p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="font-ui text-xs sm:text-sm font-medium text-accent-gold flex items-center gap-2 flex-wrap">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>Jumu‘ah Sanctuary · يَوْمُ الجُمُعَة</span>
              <span aria-hidden="true" className="text-text-muted">·</span>
              <span className="text-text-secondary tabular-nums">{status.saatCountdownLabel}</span>
            </div>
            <p className="font-ui text-sm sm:text-base text-text-secondary">
              Opens automatically every Thursday evening and Friday with Surah Al-Kahf, Salawat counter, and Sa‘at al-Ijabah timing.
            </p>
          </div>

          <button
            onClick={() => setIsExpanded(true)}
            className="px-4 py-2.5 rounded-xl bg-bg-inset hover:bg-accent-gold hover:text-bg-primary border border-[var(--border-subtle)] hover:border-accent-gold text-accent-gold font-ui text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <span>Open Jumu‘ah Sanctuary</span>
            <ChevronDown className="w-4 h-4" />
          </button>
        </div>
      </OrnamentedCard>
    );
  }

  return (
    <OrnamentedCard className="p-7 sm:p-9 space-y-8 border-accent-gold/45">
      {/* Sanctuary Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 border-b border-[var(--border-subtle)] pb-6">
        <div className="space-y-2">
          <div className="font-ui text-sm font-medium text-accent-gold flex items-center gap-2.5 flex-wrap">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>
              {status.isFriday
                ? 'Jumu‘ah Mubarak · Blessed Day of Gathering'
                : status.isThursdayNight
                ? 'Laylat al-Jumu‘ah · Eve of Friday'
                : 'Jumu‘ah Sanctuary · Friday Preparation'}
            </span>
            <span aria-hidden="true" className="text-text-muted">·</span>
            <span className="font-arabic text-lg text-accent-gold">يَوْمُ الجُمُعَة المبارك</span>
          </div>

          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-display font-semibold text-text-primary leading-tight">
            {status.isFriday
              ? 'The Master of Days Upon Which the Sun Rises'
              : 'Prepare Your Heart for the Gathering of Jumu‘ah'}
          </h2>

          <p className="text-base sm:text-lg text-text-secondary max-w-3xl leading-relaxed">
            Illuminated weekly worship centered on purification, Surah Al-Kahf, abundant Salawat upon the Prophet ﷺ, and the golden hour of answered supplication before sunset.
          </p>
        </div>

        <div className="flex items-center gap-3 self-start lg:self-auto shrink-0">
          {!status.isBlessedWindow && (
            <button
              onClick={() => setIsExpanded(false)}
              className="px-3.5 py-2 rounded-xl bg-bg-inset hover:bg-bg-primary border border-[var(--border-subtle)] text-text-secondary hover:text-text-primary font-ui text-sm font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Collapse</span>
              <ChevronUp className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Main Split: 7 Prophetic Friday Sunan (Left) + Salawat & Sa'at al-Ijabah (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Interactive Jumu'ah Sunan Checklist */}
        <div className="lg:col-span-7 bg-bg-inset p-6 rounded-xl border border-[var(--border-subtle)] space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-xl sm:text-2xl font-semibold text-text-primary">
                Prophetic Jumu‘ah Checklist
              </h3>
              <p className="font-ui text-sm text-text-muted mt-0.5">
                Tap each Sunnah as you observe it this Friday
              </p>
            </div>

            <div className="font-display text-2xl font-bold text-accent-gold tabular-nums shrink-0">
              {completedCount} / {JUMUAH_SUNAN.length}
            </div>
          </div>

          {/* Smooth Progress Line */}
          <div className="w-full bg-bg-card h-2 rounded-full overflow-hidden">
            <div
              className="bg-accent-gold h-full rounded-full transition-all duration-300"
              style={{ width: `${(completedCount / JUMUAH_SUNAN.length) * 100}%` }}
            />
          </div>

          <div className="space-y-2.5">
            {JUMUAH_SUNAN.map((item) => {
              const isChecked = !!checkedSunan[item.id];
              return (
                <button
                  key={item.id}
                  onClick={() => toggleSunnah(item.id, item.title)}
                  className={`w-full p-4 rounded-xl border text-left transition-colors flex items-start justify-between gap-3 cursor-pointer ${
                    isChecked
                      ? 'bg-accent-gold/15 border-accent-gold text-text-primary'
                      : 'bg-bg-card border-[var(--border-subtle)] hover:border-accent-gold/50 text-text-primary'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="font-ui text-sm sm:text-base font-semibold">
                      {item.title}
                    </div>
                    <div className="font-ui text-xs sm:text-sm text-text-secondary">
                      {item.subtitle}
                    </div>
                    <div className="font-editorial italic text-xs sm:text-sm text-accent-gold/90 pt-0.5">
                      “{item.hadith}” · <span className="not-italic text-text-muted">{item.source}</span>
                    </div>
                  </div>
                  {isChecked ? (
                    <CheckCircle2 className="w-5 h-5 text-accent-gold shrink-0 mt-0.5" />
                  ) : (
                    <Circle className="w-5 h-5 text-text-muted shrink-0 mt-0.5" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Salawat Counter & Sa'at al-Ijabah Golden Hour */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          {/* Interactive Friday Salawat Counter */}
          <div className="bg-bg-inset p-6 rounded-xl border border-[var(--border-subtle)] space-y-5">
            <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
              <div>
                <div className="font-ui text-xs text-accent-gold font-medium">
                  Sunnah of Abundant Blessings
                </div>
                <h3 className="font-display text-xl font-semibold text-text-primary mt-0.5">
                  Friday Salawat Counter
                </h3>
              </div>

              <div className="text-right font-ui">
                <div className="font-display text-2xl font-bold text-accent-gold tabular-nums">
                  {salawatCount}
                  <span className="text-sm font-normal text-text-muted"> / {SALAWAT_GOAL}</span>
                </div>
              </div>
            </div>

            {/* Formula Selector */}
            <div className="flex items-center gap-2 font-ui text-xs">
              {JUMUAH_SALAWAT.map((f) => (
                <button
                  key={f.id}
                  onClick={() => setSelectedSalawatId(f.id)}
                  className={`px-3 py-1.5 rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    selectedSalawatId === f.id
                      ? 'bg-accent-gold text-bg-primary border-accent-gold font-semibold'
                      : 'bg-bg-card text-text-secondary border-[var(--border-subtle)] hover:text-text-primary'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="p-4 rounded-xl bg-bg-card border border-[var(--border-subtle)] text-center space-y-2.5">
              <div className="font-arabic text-2xl sm:text-3xl text-accent-gold leading-[2.1] select-text" dir="rtl">
                {activeSalawat.arabic}
              </div>
              <div className="font-editorial italic text-sm text-text-primary">
                {activeSalawat.transliteration}
              </div>
              <p className="font-ui text-xs sm:text-sm text-text-secondary leading-relaxed">
                “{activeSalawat.translation}”
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                onClick={() => addSalawat(1)}
                className="flex-1 py-2.5 px-4 rounded-xl bg-accent-gold hover:bg-accent-gold-dim text-bg-primary font-ui text-sm font-semibold transition-transform active:scale-95 cursor-pointer whitespace-nowrap"
              >
                +1 Salawat
              </button>
              <button
                onClick={() => addSalawat(10)}
                className="py-2.5 px-4 rounded-xl bg-bg-card hover:bg-bg-primary border border-[var(--border-subtle)] hover:border-accent-gold/50 text-accent-gold font-ui text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                +10
              </button>
              <button
                onClick={resetSalawat}
                title="Reset Friday Salawat counter"
                className="p-2.5 rounded-xl bg-bg-card hover:bg-bg-primary border border-[var(--border-subtle)] text-text-secondary hover:text-text-primary transition-colors cursor-pointer shrink-0"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>

            <p className="font-ui text-xs text-text-muted leading-relaxed">
              {activeSalawat.virtue}
            </p>
          </div>

          {/* Sa'at al-Ijabah (Golden Hour Before Maghrib) */}
          <BorderedSubPanel className="bg-bg-inset p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="font-ui text-sm font-semibold text-accent-gold flex items-center gap-2">
                <Clock className="w-4 h-4 shrink-0" />
                <span>Sa‘at al-Ijabah · Golden Hour</span>
              </div>
              <span className="font-ui text-xs text-text-muted truncate">{status.city}</span>
            </div>

            <div className="space-y-1">
              <div className="font-display text-xl font-semibold text-text-primary">
                {status.saatState === 'active'
                  ? 'The Hour of Acceptance Is Open Now'
                  : status.saatState === 'upcoming-today'
                  ? 'Final Hour Before Maghrib Today'
                  : status.saatState === 'passed-today'
                  ? 'Golden Hour Concluded at Maghrib'
                  : 'Friday Pre-Maghrib Du‘a Window'}
              </div>
              <p className="font-ui text-sm text-accent-gold font-medium tabular-nums">
                {status.saatCountdownLabel}
              </p>
            </div>

            {status.asrTime && status.maghribTime && (
              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[var(--border-subtle)] font-ui">
                <div>
                  <div className="text-xs text-text-muted">Window Begins (Asr)</div>
                  <div className="text-base font-semibold text-text-primary tabular-nums mt-0.5">
                    {formatClockTime(status.asrTime)}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-text-muted">Closes at Sunset (Maghrib)</div>
                  <div className="text-base font-semibold text-text-primary tabular-nums mt-0.5">
                    {formatClockTime(status.maghribTime)}
                  </div>
                </div>
              </div>
            )}

            <p className="font-ui text-xs sm:text-sm text-text-secondary leading-relaxed">
              Classical scholars highlight the final hour between Asr and Maghrib on Friday as the most hoped-for time when sincere prayers are answered.
            </p>
          </BorderedSubPanel>
        </div>
      </div>

      {/* Bottom Sacred Readings: Al-Kahf, Al-Jumu'ah, Al-A'la, Al-Ghashiyah + Friday Story Spotlight */}
      <div className="space-y-4 pt-2 border-t border-[var(--border-subtle)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-xl sm:text-2xl font-semibold text-text-primary">
              Sacred Friday Surahs & Story Companion
            </h3>
            <p className="font-ui text-sm text-text-secondary mt-0.5">
              Open or listen directly to the chapters paired with Friday’s Sunnah and congregation.
            </p>
          </div>

          <button
            onClick={() => onNavigate('stories', { storyId: 'ashab-al-kahf' })}
            className="px-4 py-2.5 rounded-xl bg-bg-inset hover:bg-accent-gold hover:text-bg-primary border border-[var(--border-subtle)] hover:border-accent-gold text-accent-gold font-ui text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Scroll className="w-4 h-4" />
            <span>Story: Companions of the Cave</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {JUMUAH_SURAHS.map((s) => (
            <div
              key={s.number}
              className="p-4 rounded-xl bg-bg-inset border border-[var(--border-subtle)] flex flex-col justify-between space-y-4"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between font-ui text-xs text-text-muted">
                  <span className="text-accent-gold font-semibold tabular-nums">Surah {s.number}</span>
                  <span>{s.role}</span>
                </div>

                <div className="flex items-baseline justify-between gap-2">
                  <div className="font-display text-lg font-semibold text-text-primary">
                    {s.name}
                  </div>
                  <div className="font-arabic text-2xl text-accent-gold" dir="rtl">
                    {s.arabicName}
                  </div>
                </div>

                <p className="font-ui text-xs sm:text-sm text-text-secondary leading-relaxed">
                  {s.hadithOrNote}
                </p>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-[var(--border-subtle)]">
                <button
                  onClick={() => handleOpenSurahByNumber(s.number)}
                  className="flex-1 py-2 px-3 rounded-lg bg-accent-gold hover:bg-accent-gold-dim text-bg-primary font-ui text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Read</span>
                </button>
                <button
                  onClick={() => handleListenSurah(s.number, s.name, s.arabicName, s.meaning)}
                  className="py-2 px-3 rounded-lg bg-bg-card hover:bg-bg-primary border border-[var(--border-subtle)] text-text-primary hover:text-accent-gold font-ui text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  title={`Listen to Surah ${s.name}`}
                >
                  <Volume2 className="w-3.5 h-3.5 text-accent-gold" />
                  <span>Listen</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </OrnamentedCard>
  );
}
