import React, { useState } from 'react';
import {
  Sparkles,
  CheckCircle2,
  Circle,
  Clock,
  Calendar,
  Heart,
  BookOpen,
  Sun,
  Moon,
  Volume2,
  ShieldAlert,
  Award,
} from 'lucide-react';
import { OrnamentedCard, BorderedSubPanel } from '@/components/Ornamentation';
import {
  dailyPrayerSunan,
  prohibitedPrayerTimes,
  twelveRawatibSummary,
  voluntaryPrayers,
  fastingSunan,
  prohibitedFastingDays,
  fastingEtiquettes,
  lifestyleSunan,
  getNextSunnahFastInfo,
} from '@/lib/sunnahData';
import { playUniversalDua } from '@/lib/spatialAudio3d';

interface SunnahViewProps {
  onNavigate?: (tab: string) => void;
  onOpenSurah?: (surah: any) => void;
}

export function SunnahView({ onNavigate: _onNavigate }: SunnahViewProps) {
  const [activeSubTab, setActiveSubTab] = useState<'prayers' | 'fasting' | 'lifestyle'>('prayers');
  const [selectedPrayerId, setSelectedPrayerId] = useState<string>('fajr');
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);

  const todayKey = new Date().toISOString().slice(0, 10);
  const [rawatibChecked, setRawatibChecked] = useState<Record<string, boolean>>(() => {
    try {
      const stored = localStorage.getItem(`noor_rawatib_${todayKey}`);
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  });

  const toggleRawatibItem = (key: string) => {
    setRawatibChecked((prev) => {
      const updated = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem(`noor_rawatib_${todayKey}`, JSON.stringify(updated));
      } catch {
        // ignore quota
      }
      return updated;
    });
  };

  const rawatibItemsList = [
    { id: 'fajr_before', label: 'Fajr: 2 Rak’ahs Before Fard', rakahs: 2, prayer: 'Fajr', time: 'Before Fard' },
    { id: 'dhuhr_before_1', label: 'Dhuhr: First 2 Rak’ahs Before', rakahs: 2, prayer: 'Dhuhr', time: 'Before Fard' },
    { id: 'dhuhr_before_2', label: 'Dhuhr: Second 2 Rak’ahs Before', rakahs: 2, prayer: 'Dhuhr', time: 'Before Fard' },
    { id: 'dhuhr_after', label: 'Dhuhr: 2 Rak’ahs After Fard', rakahs: 2, prayer: 'Dhuhr', time: 'After Fard' },
    { id: 'maghrib_after', label: 'Maghrib: 2 Rak’ahs After Fard', rakahs: 2, prayer: 'Maghrib', time: 'After Fard' },
    { id: 'isha_after', label: 'Isha: 2 Rak’ahs After Fard', rakahs: 2, prayer: 'Isha', time: 'After Fard' },
  ];

  const totalRawatibCompleted = rawatibItemsList.reduce((acc, item) => {
    return acc + (rawatibChecked[item.id] ? item.rakahs : 0);
  }, 0);

  const isPalaceBuilt = totalRawatibCompleted === 12;
  const fastInfo = getNextSunnahFastInfo();

  const handlePlayDuaAudio = async (
    id: string,
    duaObj: { arabic: string; transliteration?: string; translation: string; title?: string }
  ) => {
    try {
      setPlayingAudioId(id);
      await playUniversalDua(duaObj, (isPlaying) => {
        if (!isPlaying) setPlayingAudioId(null);
      });
    } catch (e) {
      console.warn('Audio play error:', e);
      setPlayingAudioId(null);
    }
  };

  const selectedPrayer =
    dailyPrayerSunan.find((p) => p.id === selectedPrayerId) || dailyPrayerSunan[0];

  return (
    <div className="max-w-6xl mx-auto space-y-10 pb-16 text-text-primary">
      {/* 1. HERO HEADER BANNER */}
      <OrnamentedCard className="p-7 sm:p-10 space-y-7">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-7">
          <div className="space-y-4 max-w-2xl">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="font-ui text-sm font-medium text-accent-gold">
                Prophetic Sunnah Sanctuary
              </span>
              <span aria-hidden="true" className="text-text-muted">·</span>
              <span className="font-arabic text-xl text-accent-gold font-bold">
                سُنَنُ الحَبِيبِ المُصْطَفَى ﷺ
              </span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-[2.65rem] font-display font-semibold text-text-primary leading-tight">
              Walk in the Footsteps of the Prophet ﷺ
            </h1>

            <p className="text-base sm:text-lg text-text-secondary leading-relaxed">
              Every confirmed prayer before and after the five daily prayers, exact Rak’ah counts, clear boundaries for prohibited prayer times, prophetic fasting days, and daily habits.
            </p>

            <BorderedSubPanel className="space-y-1.5">
              <p className="font-arabic text-xl text-accent-gold leading-relaxed text-right" dir="rtl">
                مَنْ أَحْيَا سُنَّتِي عِنْدَ فَسَادِ أُمَّتِي فَلَهُ أَجْرٌ عَظِيمٌ
              </p>
              <p className="text-base text-text-secondary italic leading-relaxed">
                “Whoever revives my Sunnah receives immense reward.” (Al-Tabarani / Al-Bayhaqi)
              </p>
            </BorderedSubPanel>
          </div>

          {/* 12 Sunan Rawatib Progress Card */}
          <div className="w-full lg:w-80 bg-bg-inset border border-[var(--border-subtle)] rounded-xl p-5 sm:p-6 shrink-0 space-y-4">
            <div className="flex items-center justify-between font-ui">
              <div className="text-sm text-accent-gold font-semibold flex items-center gap-2">
                <Award className="w-4 h-4" />
                <span>12 Sunan Rawatib</span>
              </div>
              <span className="text-sm font-bold text-text-primary tabular-nums">
                {totalRawatibCompleted} / 12
              </span>
            </div>

            <div>
              <div className="text-xl font-display font-semibold text-text-primary tabular-nums">
                {isPalaceBuilt ? '12 Rak’ahs Complete' : `${12 - totalRawatibCompleted} Rak’ahs Remaining`}
              </div>
              <p className="text-sm text-text-secondary leading-relaxed mt-1">
                {isPalaceBuilt
                  ? 'All 12 confirmed Sunan completed today (Sahih Muslim #728).'
                  : 'Complete 12 daily Sunnah Rak’ahs for a house in Paradise (Sahih Muslim #728).'}
              </p>
            </div>

            <div className="w-full bg-bg-card h-2.5 rounded-full overflow-hidden border border-[var(--border-subtle)]">
              <div
                className="bg-accent-gold h-full rounded-full transition-all duration-500"
                style={{ width: `${(totalRawatibCompleted / 12) * 100}%` }}
              />
            </div>

            <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between font-ui text-sm">
              <span className="flex items-center gap-1.5 text-text-muted">
                <Moon className="w-4 h-4 text-accent-gold" />
                <span>Next Fast</span>
              </span>
              <span className="text-accent-gold font-semibold tabular-nums">
                {fastInfo.isTodayFastDay ? 'Today (Sunnah Fast)' : `${fastInfo.nextDayName} (${fastInfo.daysRemaining}d)`}
              </span>
            </div>
          </div>
        </div>

        {/* Sub-tab Switcher */}
        <div className="flex items-center gap-2 pt-5 border-t border-[var(--border-subtle)] overflow-x-auto scrollbar-none font-ui text-sm">
          <button
            onClick={() => setActiveSubTab('prayers')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
              activeSubTab === 'prayers'
                ? 'bg-accent-gold text-bg-primary border-accent-gold font-semibold'
                : 'bg-bg-inset border-[var(--border-subtle)] text-text-secondary hover:text-text-primary'
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>Daily Prayers & 12 Rawatib</span>
          </button>

          <button
            onClick={() => setActiveSubTab('fasting')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
              activeSubTab === 'fasting'
                ? 'bg-accent-gold text-bg-primary border-accent-gold font-semibold'
                : 'bg-bg-inset border-[var(--border-subtle)] text-text-secondary hover:text-text-primary'
            }`}
          >
            <Moon className="w-4 h-4" />
            <span>Fasting Calendar & Du’as</span>
          </button>

          <button
            onClick={() => setActiveSubTab('lifestyle')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
              activeSubTab === 'lifestyle'
                ? 'bg-accent-gold text-bg-primary border-accent-gold font-semibold'
                : 'bg-bg-inset border-[var(--border-subtle)] text-text-secondary hover:text-text-primary'
            }`}
          >
            <Heart className="w-4 h-4" />
            <span>Daily Habits & Etiquette</span>
          </button>
        </div>
      </OrnamentedCard>

      {/* ========================================================================= */}
      {/* 2. SUBTAB: DAILY PRAYERS & 12 RAWATIB                                     */}
      {/* ========================================================================= */}
      {activeSubTab === 'prayers' && (
        <div className="space-y-10">
          {/* Today's Interactive 12 Rawatib Checklist */}
          <OrnamentedCard className="p-7 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
              <div>
                <div className="flex items-center gap-2">
                  <Award className="w-5 h-5 text-accent-gold" />
                  <h2 className="text-2xl font-display font-semibold text-text-primary">
                    Today’s 12 Sunan Rawatib Checklist
                  </h2>
                </div>
                <p className="text-base text-text-secondary mt-1">
                  Check off each confirmed Sunnah as you complete it today.
                </p>
              </div>

              <div className="sm:text-right shrink-0 font-ui">
                <span className="text-xs text-text-muted block">Completed</span>
                <span className="text-2xl font-semibold text-accent-gold tabular-nums">
                  {totalRawatibCompleted} / 12 <span className="text-sm text-text-secondary font-normal">Rak’ahs</span>
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {rawatibItemsList.map((item) => {
                const isChecked = !!rawatibChecked[item.id];
                return (
                  <button
                    key={item.id}
                    onClick={() => toggleRawatibItem(item.id)}
                    className={`flex items-center justify-between p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                      isChecked
                        ? 'bg-accent-gold/10 border-accent-gold/50 text-text-primary'
                        : 'bg-bg-inset border-[var(--border-subtle)] hover:border-accent-gold/40 text-text-primary'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="font-ui text-xs font-medium text-accent-gold">
                        {item.prayer} · {item.time}
                      </div>
                      <div className={`text-base font-medium ${isChecked ? 'line-through text-text-muted' : ''}`}>
                        {item.label}
                      </div>
                    </div>

                    <div className="shrink-0 ml-3">
                      {isChecked ? (
                        <CheckCircle2 className="w-5 h-5 text-accent-gold" />
                      ) : (
                        <Circle className="w-5 h-5 text-text-muted" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            <BorderedSubPanel className="space-y-2">
              <p className="font-arabic text-xl text-accent-gold text-right leading-relaxed" dir="rtl">
                {twelveRawatibSummary.hadith.arabic}
              </p>
              <p className="text-base text-text-primary italic leading-relaxed">
                “{twelveRawatibSummary.hadith.translation}”
              </p>
              <p className="font-ui text-sm text-text-muted">
                Narrated by {twelveRawatibSummary.hadith.narrator} — {twelveRawatibSummary.hadith.source}
              </p>
            </BorderedSubPanel>
          </OrnamentedCard>

          {/* PROHIBITED TIMES AFTER OBLIGATORY PRAYERS */}
          <div className="p-7 sm:p-8 rounded-2xl bg-rose-950/20 border border-rose-500/35 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-rose-500/25 pb-4">
              <div className="flex items-start gap-3">
                <ShieldAlert className="w-6 h-6 shrink-0 text-rose-400 mt-0.5" />
                <div>
                  <h3 className="text-2xl font-display font-semibold text-text-primary">
                    Prayers With No Sunnah Permitted Afterward
                  </h3>
                  <p className="text-base text-text-secondary mt-1">
                    Authentic Prophetic prohibitions recorded in Sahih al-Bukhari and Sahih Muslim (أوقات النهي عن الصلاة).
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {prohibitedPrayerTimes.slice(0, 2).map((item) => (
                <div
                  key={item.id}
                  className="p-5 sm:p-6 rounded-xl bg-bg-card border border-rose-500/30 space-y-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-semibold text-xl text-rose-300">
                      {item.prayerName}
                    </span>
                    <span className="font-arabic text-xl text-rose-300 font-bold">
                      {item.arabicTitle}
                    </span>
                  </div>

                  <p className="text-base text-text-primary leading-relaxed">
                    <strong className="text-rose-300 font-semibold">Ruling: </strong>
                    {item.timeWindow}
                  </p>

                  <div className="p-4 rounded-xl bg-bg-inset border border-[var(--border-subtle)] space-y-2">
                    <div className="font-arabic text-xl text-accent-gold text-right leading-[2.2]" dir="rtl">
                      {item.hadithEvidence.arabic}
                    </div>
                    <p className="text-base text-text-primary italic leading-relaxed">
                      “{item.hadithEvidence.english}”
                    </p>
                    <div className="font-ui text-xs text-text-muted">
                      {item.hadithEvidence.source} · Narrated by {item.hadithEvidence.narrator}
                    </div>
                  </div>

                  <p className="text-base text-text-secondary leading-relaxed">
                    <strong className="text-text-primary font-semibold">Reason: </strong>
                    {item.whyForbidden}
                  </p>

                  <div className="p-3.5 rounded-xl bg-bg-inset border border-[var(--border-subtle)] text-base text-text-primary">
                    <strong className="text-accent-gold font-semibold">What to do instead: </strong>
                    {item.whatToPerformInstead}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* CHRONOLOGICAL STEP-BY-STEP PRAYER & SUNNAH GUIDE */}
          <div className="space-y-5">
            <div>
              <h3 className="text-2xl sm:text-3xl font-display font-semibold text-text-primary flex items-center gap-2.5">
                <Clock className="w-6 h-6 text-accent-gold" />
                <span>Chronological Prayer & Sunnah Guide</span>
              </h3>
              <p className="text-base sm:text-lg text-text-secondary mt-1">
                Select any daily prayer to see the exact order of what to pray before, during, and after—and the scholarly evidence for each.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {dailyPrayerSunan.map((prayer) => {
                const isSelected = selectedPrayerId === prayer.id;
                const hasNoAfter = prayer.afterFard.type === 'prohibited';
                return (
                  <button
                    key={prayer.id}
                    onClick={() => setSelectedPrayerId(prayer.id)}
                    className={`p-4 rounded-xl border text-left transition-colors cursor-pointer flex flex-col justify-between space-y-3 ${
                      isSelected
                        ? 'bg-accent-gold text-bg-primary border-accent-gold'
                        : 'bg-bg-card border-[var(--border-subtle)] hover:border-accent-gold/50 text-text-primary'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-lg font-display font-semibold">
                          {prayer.prayerName.split(' ')[0]}
                        </span>
                        <span className="text-base font-arabic opacity-90">{prayer.arabicName}</span>
                      </div>
                      <div className={`font-ui text-sm mt-1 ${isSelected ? 'text-bg-primary/90' : 'text-text-muted'}`}>
                        {prayer.fardRakahs} Fard Rak’ahs
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-current/20 space-y-1 font-ui text-sm">
                      <div>
                        {prayer.beforeFard.rakahs > 0 ? (
                          <span>{prayer.beforeFard.rakahs} Sunnah before</span>
                        ) : (
                          <span className="opacity-75">No Sunnah before</span>
                        )}
                      </div>
                      <div className="font-medium">
                        {hasNoAfter ? (
                          <span className={isSelected ? 'underline font-bold' : 'text-rose-400'}>
                            No prayer after Fard
                          </span>
                        ) : (
                          <span className={isSelected ? 'font-bold' : 'text-accent-gold'}>
                            {prayer.afterFard.rakahs} Sunnah after
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Selected Prayer Detail Card */}
            <OrnamentedCard className="p-7 sm:p-8 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-[var(--border-subtle)]">
                <div>
                  <div className="flex items-baseline gap-3">
                    <span className="text-2xl sm:text-3xl font-display font-semibold text-text-primary">
                      {selectedPrayer.prayerName}
                    </span>
                    <span className="text-2xl font-arabic text-accent-gold font-bold">
                      {selectedPrayer.arabicName}
                    </span>
                  </div>
                  <p className="font-ui text-sm text-text-secondary mt-1">
                    Window: {selectedPrayer.timeWindow}
                  </p>
                </div>

                <div className="font-ui text-sm font-medium text-accent-gold">
                  {selectedPrayer.fardRakahs} Fard ·{' '}
                  {selectedPrayer.afterFard.type === 'prohibited'
                    ? 'No prayer permitted after Fard'
                    : `${selectedPrayer.isRawatibTotal} confirmed Rawatib`}
                </div>
              </div>

              <div className="space-y-4">
                {selectedPrayer.chronologicalSteps.map((stepItem) => {
                  const isProhibited = stepItem.status === 'prohibited-no-prayer';
                  const isFard = stepItem.status === 'fard-obligatory';
                  const isWitr = stepItem.status === 'witr-seal';

                  return (
                    <div
                      key={stepItem.step}
                      className={`p-5 sm:p-6 rounded-xl border space-y-4 ${
                        isProhibited
                          ? 'bg-rose-950/20 border-rose-500/40'
                          : isFard
                          ? 'bg-accent-gold/10 border-accent-gold/40'
                          : 'bg-bg-inset border-[var(--border-subtle)]'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                        <div className="flex items-center gap-3">
                          <span
                            className={`w-7 h-7 rounded-full flex items-center justify-center font-ui font-bold text-sm shrink-0 tabular-nums ${
                              isProhibited
                                ? 'bg-rose-500 text-white'
                                : 'bg-accent-gold text-bg-primary'
                            }`}
                          >
                            {stepItem.step}
                          </span>
                          <span className="font-display font-semibold text-xl text-text-primary">
                            {stepItem.label}
                          </span>
                        </div>

                        <span className="font-ui text-sm font-medium text-accent-gold">
                          {isProhibited
                            ? 'Prohibited after Fard'
                            : isFard
                            ? 'Obligatory (Fard)'
                            : isWitr
                            ? 'Night Seal (Witr)'
                            : 'Confirmed Sunnah'}
                        </span>
                      </div>

                      <p className="text-base sm:text-lg text-text-primary leading-relaxed">
                        {stepItem.description}
                      </p>

                      <BorderedSubPanel className="bg-bg-card space-y-3">
                        <div className="flex items-center gap-2 font-ui font-semibold text-sm text-accent-gold">
                          <BookOpen className="w-4 h-4" />
                          <span>
                            {isProhibited
                              ? 'Why Voluntary Prayer is Forbidden Here'
                              : 'Why Conduct This Prayer & Its Evidence'}
                          </span>
                        </div>

                        <p className="text-base text-text-secondary leading-relaxed">
                          {stepItem.reasonAndEvidence.whyPerformOrAvoid}
                        </p>

                        {stepItem.reasonAndEvidence.hadithArabic && (
                          <div className="font-arabic text-xl sm:text-2xl text-accent-gold text-right leading-[2.2]" dir="rtl">
                            {stepItem.reasonAndEvidence.hadithArabic}
                          </div>
                        )}

                        <p className="text-base text-text-primary italic leading-relaxed">
                          “{stepItem.reasonAndEvidence.hadithEnglish}”
                        </p>

                        <div className="font-ui text-xs text-text-muted pt-2 border-t border-[var(--border-subtle)]">
                          Source: {stepItem.reasonAndEvidence.source}
                        </div>
                      </BorderedSubPanel>
                    </div>
                  );
                })}
              </div>

              <BorderedSubPanel className="space-y-3">
                <div className="font-ui text-sm font-semibold text-accent-gold flex items-center gap-2">
                  <BookOpen className="w-4 h-4" />
                  <span>Key Rulings for {selectedPrayer.prayerName.split(' ')[0]}</span>
                </div>
                <ul className="space-y-2 text-base text-text-secondary">
                  {selectedPrayer.importantRulings.map((r, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <span className="text-accent-gold shrink-0">•</span>
                      <span>{r}</span>
                    </li>
                  ))}
                </ul>
              </BorderedSubPanel>
            </OrnamentedCard>
          </div>

          {/* Voluntary & Night Prayers */}
          <div className="space-y-5">
            <div>
              <h3 className="text-2xl sm:text-3xl font-display font-semibold text-text-primary flex items-center gap-2.5">
                <Moon className="w-6 h-6 text-accent-gold" />
                <span>Voluntary & Night Prayers</span>
              </h3>
              <p className="text-base text-text-secondary mt-1">
                Optional prayers that illuminate the day and quiet hours of the night.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {voluntaryPrayers.map((prayer) => (
                <div
                  key={prayer.id}
                  className="p-6 rounded-2xl bg-bg-card border border-[var(--border-subtle)] space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-ui text-xs font-medium text-accent-gold">
                        {prayer.timing}
                      </span>
                      <span className="font-arabic text-xl text-accent-gold font-bold">
                        {prayer.arabicName}
                      </span>
                    </div>

                    <h4 className="text-xl font-display font-semibold text-text-primary">
                      {prayer.name}
                    </h4>

                    <div className="font-ui text-sm font-medium text-text-muted">
                      {prayer.minRakahs} to {prayer.recommendedRakahs}{' '}
                      {prayer.maxRakahs ? `(up to ${prayer.maxRakahs})` : ''} Rak’ahs
                    </div>

                    <p className="text-base text-text-secondary leading-relaxed">
                      {prayer.significance}
                    </p>

                    <div className="p-3.5 rounded-xl bg-bg-inset border border-[var(--border-subtle)] text-sm text-text-primary">
                      <strong className="font-ui text-accent-gold">How to pray: </strong>
                      {prayer.howToPerform}
                    </div>
                  </div>

                  <div className="pt-3 text-sm text-text-secondary italic border-t border-[var(--border-subtle)] whitespace-pre-line">
                    {prayer.hadith.text}
                    <div className="font-ui text-xs text-text-muted not-italic mt-1">
                      — {prayer.hadith.source}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. SUBTAB: PROPHETIC FASTING CALENDAR & RULES                             */}
      {/* ========================================================================= */}
      {activeSubTab === 'fasting' && (
        <div className="space-y-10">
          <OrnamentedCard className="p-7 sm:p-8">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
              <div className="space-y-2">
                <div className="flex items-center gap-2 font-ui text-sm font-medium text-accent-gold">
                  <Moon className="w-4 h-4" />
                  <span>Upcoming Prophetic Fast</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-display font-semibold text-text-primary">
                  {fastInfo.isTodayFastDay
                    ? 'Today is a recommended Sunnah Fast'
                    : `Next Fast: ${fastInfo.fastName}`}
                </h2>
                <p className="text-base sm:text-lg text-text-secondary max-w-2xl leading-relaxed">
                  {fastInfo.reason}
                </p>
              </div>

              <div className="px-6 py-4 rounded-xl bg-bg-inset border border-[var(--border-subtle)] text-center shrink-0">
                <span className="font-ui text-xs text-text-muted block">Countdown</span>
                <span className="text-2xl font-display font-semibold text-accent-gold tabular-nums">
                  {fastInfo.isTodayFastDay ? 'Today' : `${fastInfo.daysRemaining} Days`}
                </span>
                <span className="font-ui text-sm text-text-secondary block mt-0.5">
                  {fastInfo.nextDayName}
                </span>
              </div>
            </div>
          </OrnamentedCard>

          <div className="space-y-5">
            <div>
              <h3 className="text-2xl font-display font-semibold text-text-primary">
                The Sunnah Fasts of the Prophet ﷺ
              </h3>
              <p className="text-base text-text-secondary mt-1">
                Weekly, monthly, and seasonal fasts recorded in authentic tradition.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {fastingSunan.map((fast) => (
                <div
                  key={fast.id}
                  className="p-6 rounded-2xl bg-bg-card border border-[var(--border-subtle)] space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-ui text-xs font-medium text-accent-gold">
                        {fast.frequency}
                      </span>
                      <span className="font-arabic text-xl text-accent-gold font-bold">
                        {fast.arabicName}
                      </span>
                    </div>

                    <h4 className="text-xl font-display font-semibold text-text-primary">
                      {fast.name}
                    </h4>

                    <div className="font-ui text-sm text-accent-gold flex items-center gap-2">
                      <Calendar className="w-4 h-4 shrink-0" />
                      <span>{fast.timingDescription}</span>
                    </div>

                    <p className="text-base text-text-secondary leading-relaxed">
                      {fast.virtueAndReward}
                    </p>

                    <div className="p-3.5 rounded-xl bg-bg-inset border border-[var(--border-subtle)] text-sm text-text-primary">
                      <strong className="font-ui text-accent-gold">Wisdom: </strong>
                      {fast.whyFast}
                    </div>
                  </div>

                  <div className="pt-3 text-sm text-text-secondary italic border-t border-[var(--border-subtle)] whitespace-pre-line">
                    {fast.hadith.text}
                    <div className="font-ui text-xs text-text-muted not-italic mt-1">
                      — {fast.hadith.source}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="p-6 sm:p-7 rounded-2xl bg-rose-950/20 border border-rose-500/35 space-y-4">
            <div className="flex items-center gap-2.5 text-rose-300">
              <ShieldAlert className="w-5 h-5 shrink-0" />
              <h3 className="text-xl font-display font-semibold text-text-primary">
                Days Prohibited from Fasting (أيام النهي عن الصيام)
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {prohibitedFastingDays.map((p, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-xl bg-bg-card border border-rose-500/25 space-y-1.5"
                >
                  <div className="font-ui text-base font-semibold text-rose-300">{p.day}</div>
                  <div className="font-ui text-xs text-rose-400 font-medium">{p.ruling}</div>
                  <div className="text-sm text-text-secondary leading-relaxed">{p.explanation}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <OrnamentedCard className="p-6 sm:p-7 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Sun className="w-5 h-5 text-accent-gold" />
                  <h4 className="text-xl font-display font-semibold text-text-primary">
                    {fastingEtiquettes.suhoor.title}
                  </h4>
                </div>
                <span className="font-arabic text-xl text-accent-gold">السحور وبركته</span>
              </div>

              <ul className="space-y-2 text-base text-text-secondary">
                {fastingEtiquettes.suhoor.sunan.map((itemText: string, idx: number) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="text-accent-gold font-bold">•</span>
                    <span>{itemText}</span>
                  </li>
                ))}
              </ul>

              <BorderedSubPanel className="text-base italic text-text-primary">
                {fastingEtiquettes.suhoor.hadith}
              </BorderedSubPanel>
            </OrnamentedCard>

            <OrnamentedCard className="p-6 sm:p-7 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Moon className="w-5 h-5 text-accent-gold" />
                  <h4 className="text-xl font-display font-semibold text-text-primary">
                    {fastingEtiquettes.iftar.title}
                  </h4>
                </div>
                <span className="font-arabic text-xl text-accent-gold">الإفطار ودعاؤه</span>
              </div>

              <ul className="space-y-2 text-base text-text-secondary">
                {fastingEtiquettes.iftar.sunan.map((itemText: string, idx: number) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="text-accent-gold font-bold">•</span>
                    <span>{itemText}</span>
                  </li>
                ))}
              </ul>

              <BorderedSubPanel className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-ui text-sm font-semibold text-accent-gold">
                    Authentic Iftar Du’a
                  </span>
                  <button
                    onClick={() =>
                      handlePlayDuaAudio('iftar_dua', {
                        arabic: fastingEtiquettes.iftar.duaArabic,
                        transliteration: fastingEtiquettes.iftar.duaTransliteration,
                        translation: fastingEtiquettes.iftar.duaTranslation,
                        title: 'Iftar Prophetic Du’a',
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-bg-card border border-[var(--border-subtle)] text-accent-gold font-ui text-xs font-semibold cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>{playingAudioId === 'iftar_dua' ? 'Playing...' : 'Pronounce'}</span>
                  </button>
                </div>

                <div className="text-2xl font-arabic text-accent-gold leading-[2.2] text-right" dir="rtl">
                  {fastingEtiquettes.iftar.duaArabic}
                </div>
                <div className="text-sm text-text-muted font-editorial italic">
                  {fastingEtiquettes.iftar.duaTransliteration}
                </div>
                <div className="text-base text-text-primary">
                  “{fastingEtiquettes.iftar.duaTranslation}”
                </div>
              </BorderedSubPanel>
            </OrnamentedCard>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. SUBTAB: DAILY LIFESTYLE & HABITS SUNAN                                 */}
      {/* ========================================================================= */}
      {activeSubTab === 'lifestyle' && (
        <div className="space-y-6">
          <div>
            <h3 className="text-2xl font-display font-semibold text-text-primary">
              Prophetic Lifestyle & Daily Etiquette
            </h3>
            <p className="text-base text-text-secondary mt-1">
              Practical habits from the Prophetic example for speech, rest, meals, and character.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {lifestyleSunan.map((item) => (
              <OrnamentedCard key={item.id} className="p-6 sm:p-7 space-y-4 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-ui text-xs font-medium text-accent-gold">Sunnah Habit</span>
                    {item.arabicSnippet && (
                      <span className="font-arabic text-xl text-accent-gold font-bold">
                        {item.arabicSnippet}
                      </span>
                    )}
                  </div>

                  <h4 className="text-xl font-display font-semibold text-text-primary">
                    {item.title}
                  </h4>

                  <p className="text-base text-text-secondary leading-relaxed">
                    {item.description}
                  </p>

                  <ul className="space-y-2 text-base text-text-primary">
                    {item.practicalSteps.map((step: string, idx: number) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <span className="text-accent-gold shrink-0">•</span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-3 border-t border-[var(--border-subtle)] font-ui text-xs text-text-muted">
                  Reference: {item.hadithCitation}
                </div>
              </OrnamentedCard>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
