import React, { useState, useEffect } from 'react';
import {
  Heart,
  CheckCircle2,
  Circle,
  Copy,
  Check,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  Sparkles,
  ShieldCheck,
  Clock,
  ArrowRight,
  X,
  Compass,
  Volume2,
} from 'lucide-react';
import { OrnamentedCard, BorderedSubPanel } from './Ornamentation';
import {
  weeklyPropheticConduct,
  DailyPropheticConduct,
  tawbahRemedySteps,
} from '../lib/dailyPropheticConductData';
import { playUniversalDua } from '../lib/spatialAudio3d';

interface DailyPropheticConductCardProps {
  onPlayAudio?: (audio: { title: string; subtitle: string; url: string; arabicSnippet?: string }) => void;
}

export const DailyPropheticConductCard: React.FC<DailyPropheticConductCardProps> = () => {
  const currentDayOfWeek = new Date().getDay();
  const [selectedDayIndex, setSelectedDayIndex] = useState<number>(currentDayOfWeek);
  const [showTawbahSanctuaryModal, setShowTawbahSanctuaryModal] = useState<boolean>(false);
  const [copiedTextType, setCopiedTextType] = useState<string | null>(null);
  const [isPlayingDua, setIsPlayingDua] = useState<boolean>(false);

  const [checkedSunan, setCheckedSunan] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('noor_checked_day_sunan');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('noor_checked_day_sunan', JSON.stringify(checkedSunan));
    } catch {
      // ignore storage errors
    }
  }, [checkedSunan]);

  const toggleSunnahCheck = (sunnahId: string) => {
    setCheckedSunan((prev) => ({
      ...prev,
      [sunnahId]: !prev[sunnahId],
    }));
  };

  const selectedDayData: DailyPropheticConduct =
    weeklyPropheticConduct.find((d) => d.dayIndex === selectedDayIndex) ||
    weeklyPropheticConduct[0];

  const handleCopyText = (type: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedTextType(type);
    setTimeout(() => setCopiedTextType(null), 2200);
  };

  const handlePrevDay = () => {
    setSelectedDayIndex((prev) => (prev === 0 ? 6 : prev - 1));
  };

  const handleNextDay = () => {
    setSelectedDayIndex((prev) => (prev === 6 ? 0 : prev + 1));
  };

  const completedCountForDay = selectedDayData.daySunanChecklist.filter(
    (item) => !!checkedSunan[item.id]
  ).length;
  const totalSunanCount = selectedDayData.daySunanChecklist.length;

  return (
    <>
      <OrnamentedCard className="p-7 sm:p-9 space-y-7">
        {/* Section Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 border-b border-[var(--border-subtle)] pb-6">
          <div className="space-y-2 max-w-2xl">
            <div className="font-ui text-sm font-medium text-accent-gold flex items-center gap-2">
              <Compass className="w-4 h-4" />
              <span>Prophetic Conduct & Divine Mercy · Authentic Hadith</span>
            </div>

            <h2 className="text-2xl sm:text-3xl font-display font-semibold text-text-primary">
              Living with Excellence & Turning Back to Allah
            </h2>
            <p className="text-base sm:text-lg text-text-secondary leading-relaxed">
              How Prophet Muhammad ﷺ walked through each day of the week, and the clear path of repentance and mercy when you have fallen short.
            </p>
          </div>

          <button
            onClick={() => setShowTawbahSanctuaryModal(true)}
            className="self-start lg:self-center inline-flex items-center gap-3 px-5 py-3 rounded-xl bg-bg-inset hover:bg-rose-950/30 border border-rose-500/35 hover:border-rose-400/60 text-text-primary font-ui text-sm font-semibold transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Heart className="w-4 h-4 text-rose-400 shrink-0" />
            <span>Door of Tawbah & Mercy</span>
            <ArrowRight className="w-4 h-4 text-rose-300 shrink-0" />
          </button>
        </div>

        {/* Day Selector Strip */}
        <div className="flex items-center justify-between gap-3 overflow-x-auto pb-1 scrollbar-none">
          <div className="flex items-center gap-2">
            {weeklyPropheticConduct.map((day) => {
              const isToday = day.dayIndex === currentDayOfWeek;
              const isSelected = day.dayIndex === selectedDayIndex;

              return (
                <button
                  key={day.dayIndex}
                  onClick={() => setSelectedDayIndex(day.dayIndex)}
                  className={`px-4 py-2 rounded-xl font-ui text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-2 border ${
                    isSelected
                      ? 'bg-accent-gold text-bg-primary border-accent-gold font-semibold'
                      : isToday
                      ? 'bg-bg-inset text-accent-gold border-accent-gold/40 hover:border-accent-gold'
                      : 'bg-bg-inset text-text-secondary hover:text-text-primary border-[var(--border-subtle)]'
                  }`}
                >
                  <span>{day.englishDay}</span>
                  {isToday && (
                    <span className={`text-xs font-semibold ${isSelected ? 'text-bg-primary/85' : 'text-accent-gold'}`}>
                      · Today
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={handlePrevDay}
              className="p-2 text-text-secondary hover:text-accent-gold bg-bg-inset rounded-lg border border-[var(--border-subtle)] transition-colors cursor-pointer"
              title="Previous Day"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={handleNextDay}
              className="p-2 text-text-secondary hover:text-accent-gold bg-bg-inset rounded-lg border border-[var(--border-subtle)] transition-colors cursor-pointer"
              title="Next Day"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Selected Day Reading Canvas */}
        <div className="rounded-xl bg-bg-inset/70 border border-[var(--border-subtle)] p-6 sm:p-7 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
            <div className="space-y-1.5">
              <div className="flex items-baseline gap-3 flex-wrap">
                <span className="font-arabic text-2xl sm:text-3xl text-accent-gold font-bold">
                  {selectedDayData.arabicDay}
                </span>
                <span className="font-ui text-sm text-text-muted">
                  ({selectedDayData.transliterationDay})
                </span>
                {selectedDayData.dayIndex === currentDayOfWeek && (
                  <span className="font-ui text-sm font-medium text-accent-gold">
                    · Today’s Reading
                  </span>
                )}
              </div>
              <h3 className="text-xl sm:text-2xl font-display font-semibold text-text-primary">
                {selectedDayData.propheticTitle}
              </h3>
              <div className="font-ui text-sm text-text-secondary">
                Theme: <span className="text-accent-gold font-medium">{selectedDayData.spiritualTheme}</span>
              </div>
            </div>

            <div className="sm:text-right shrink-0">
              <div className="font-ui text-xs text-text-muted">Daily Sunan Completed</div>
              <div className="font-ui text-lg font-semibold text-accent-gold tabular-nums mt-0.5">
                {completedCountForDay} / {totalSunanCount}
              </div>
            </div>
          </div>

          {/* Prophetic Conduct Summary */}
          <div className="space-y-2">
            <div className="font-ui text-sm font-semibold text-accent-gold flex items-center gap-2">
              <Sparkles className="w-4 h-4" />
              <span>Prophetic Practice on {selectedDayData.englishDay}s</span>
            </div>
            <p className="text-base sm:text-lg text-text-primary leading-relaxed">
              {selectedDayData.propheticConductSummary}
            </p>
          </div>

          {/* Primary Hadith Citation */}
          <BorderedSubPanel className="space-y-4 bg-bg-card/85">
            <div className="flex items-center justify-between flex-wrap gap-2 font-ui text-sm">
              <span className="font-semibold text-accent-gold flex items-center gap-2">
                <BookOpen className="w-4 h-4" />
                <span>Primary Authentic Hadith</span>
              </span>
              <span className="text-text-muted">{selectedDayData.primaryHadith.citation}</span>
            </div>

            {selectedDayData.primaryHadith.arabicSnippet && (
              <div className="font-arabic text-2xl sm:text-3xl text-accent-gold leading-[2.2] text-right pb-2 border-b border-[var(--border-subtle)]" dir="rtl">
                {selectedDayData.primaryHadith.arabicSnippet}
              </div>
            )}

            <p className="text-base sm:text-lg text-text-primary leading-relaxed italic">
              “{selectedDayData.primaryHadith.englishNarrative}”
            </p>

            <div className="font-ui text-sm text-text-muted flex items-center justify-between flex-wrap gap-2">
              <span>Narrated by {selectedDayData.primaryHadith.narrator}</span>
              {selectedDayData.secondaryHadith && (
                <span>Also in {selectedDayData.secondaryHadith.citation}</span>
              )}
            </div>
          </BorderedSubPanel>

          {/* What Allah Expects Today */}
          <div className="space-y-2">
            <div className="font-ui text-sm font-semibold text-accent-gold flex items-center gap-2">
              <Clock className="w-4 h-4" />
              <span>Spiritual Expectation for {selectedDayData.englishDay}</span>
            </div>
            <p className="text-base sm:text-lg text-text-secondary leading-relaxed">
              {selectedDayData.whatAllahExpectsToday}
            </p>
          </div>

          {/* Tawbah Remedy Callout */}
          <div className="p-5 sm:p-6 rounded-xl bg-rose-950/20 border border-rose-500/30 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="inline-flex items-center gap-2 text-rose-300 font-ui font-semibold text-sm">
                <Heart className="w-4 h-4 text-rose-400" />
                <span>Remedy & Repentance (بَابُ التَّوْبَة)</span>
              </div>
              <span className="font-ui text-xs text-rose-300/80">
                {selectedDayData.ifYouHaveWrongedYourLord.quranicRemedy.citation}
              </span>
            </div>

            <div className="text-lg sm:text-xl font-display font-semibold text-text-primary">
              {selectedDayData.ifYouHaveWrongedYourLord.headline}
            </div>

            <p className="text-base text-text-secondary leading-relaxed">
              {selectedDayData.ifYouHaveWrongedYourLord.explanation}
            </p>

            <div className="p-4 rounded-xl bg-bg-card border border-[var(--border-subtle)] space-y-2">
              <div className="font-arabic text-2xl sm:text-3xl text-accent-gold leading-[2.2] text-right" dir="rtl">
                {selectedDayData.ifYouHaveWrongedYourLord.quranicRemedy.verseArabic}
              </div>
              <p className="text-base text-text-primary italic leading-relaxed">
                “{selectedDayData.ifYouHaveWrongedYourLord.quranicRemedy.verseTranslation}”
              </p>
            </div>

            <div className="flex items-start gap-2.5 text-base text-text-primary pt-1">
              <CheckCircle2 className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-rose-300">Prescription: </span>
                <span className="text-text-secondary">
                  {selectedDayData.ifYouHaveWrongedYourLord.actionableSpiritualPrescription}
                </span>
              </div>
            </div>
          </div>

          {/* Interactive Daily Sunan Checklist */}
          <div className="space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2 font-ui text-sm">
              <span className="font-semibold text-accent-gold flex items-center gap-2">
                <ShieldCheck className="w-4 h-4" />
                <span>{selectedDayData.englishDay} Sunan Checklist</span>
              </span>
              <span className="text-text-muted">Saved automatically</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {selectedDayData.daySunanChecklist.map((item) => {
                const isChecked = !!checkedSunan[item.id];
                return (
                  <button
                    key={item.id}
                    onClick={() => toggleSunnahCheck(item.id)}
                    className={`p-4 rounded-xl text-left border transition-colors cursor-pointer flex items-start gap-3 select-none ${
                      isChecked
                        ? 'bg-accent-gold/10 border-accent-gold/50 text-text-primary'
                        : 'bg-bg-card border-[var(--border-subtle)] hover:border-accent-gold/40 text-text-primary'
                    }`}
                  >
                    {isChecked ? (
                      <CheckCircle2 className="w-5 h-5 text-accent-gold shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-5 h-5 text-text-muted shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-1">
                      <div
                        className={`text-base font-medium leading-snug ${
                          isChecked ? 'line-through text-text-muted' : 'text-text-primary'
                        }`}
                      >
                        {item.label}
                      </div>
                      <div className="font-ui text-xs text-text-muted">{item.source}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Today's Special Supplication */}
          <BorderedSubPanel className="space-y-4 bg-bg-card/85">
            <div className="flex items-center justify-between flex-wrap gap-3 font-ui text-sm">
              <span className="font-semibold text-accent-gold">
                {selectedDayData.specialDuaOfToday.title}
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    if (isPlayingDua) {
                      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
                      setIsPlayingDua(false);
                    } else {
                      setIsPlayingDua(true);
                      playUniversalDua(
                        {
                          arabic: selectedDayData.specialDuaOfToday.arabic,
                          transliteration: selectedDayData.specialDuaOfToday.transliteration,
                          translation: selectedDayData.specialDuaOfToday.translation,
                          title: selectedDayData.specialDuaOfToday.title,
                        },
                        (playing) => setIsPlayingDua(playing)
                      );
                    }
                  }}
                  className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg border text-sm font-medium transition-colors cursor-pointer ${
                    isPlayingDua
                      ? 'bg-accent-gold text-bg-primary border-accent-gold'
                      : 'bg-bg-inset text-text-primary hover:text-accent-gold border-[var(--border-subtle)]'
                  }`}
                >
                  <Volume2 className="w-4 h-4" />
                  <span>{isPlayingDua ? 'Playing...' : 'Listen'}</span>
                </button>

                <button
                  onClick={() =>
                    handleCopyText(
                      `dua-${selectedDayData.dayIndex}`,
                      `${selectedDayData.specialDuaOfToday.arabic}\n${selectedDayData.specialDuaOfToday.transliteration}\n"${selectedDayData.specialDuaOfToday.translation}" (${selectedDayData.specialDuaOfToday.source})`
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-bg-inset text-text-secondary hover:text-accent-gold border border-[var(--border-subtle)] text-sm font-medium transition-colors cursor-pointer"
                >
                  {copiedTextType === `dua-${selectedDayData.dayIndex}` ? (
                    <>
                      <Check className="w-4 h-4 text-accent-gold" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="font-arabic text-2xl sm:text-3xl text-accent-gold leading-[2.2] text-center py-2">
              {selectedDayData.specialDuaOfToday.arabic}
            </div>

            <div className="text-base font-editorial italic text-text-primary text-center">
              {selectedDayData.specialDuaOfToday.transliteration}
            </div>

            <div className="text-base text-text-secondary text-center max-w-2xl mx-auto leading-relaxed">
              “{selectedDayData.specialDuaOfToday.translation}”
            </div>

            <div className="font-ui text-xs text-text-muted text-center pt-2 border-t border-[var(--border-subtle)]">
              Source: {selectedDayData.specialDuaOfToday.source}
            </div>
          </BorderedSubPanel>
        </div>
      </OrnamentedCard>

      {/* TAWBAH SANCTUARY MODAL */}
      {showTawbahSanctuaryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-bg-primary/85 backdrop-blur-md">
          <div className="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl bg-bg-card border border-[var(--border-subtle)] shadow-2xl p-7 sm:p-9 space-y-7 text-text-primary">
            <button
              onClick={() => setShowTawbahSanctuaryModal(false)}
              className="absolute top-6 right-6 p-2 rounded-lg bg-bg-inset text-text-secondary hover:text-accent-gold border border-[var(--border-subtle)] transition-colors cursor-pointer"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="space-y-2 border-b border-[var(--border-subtle)] pb-5 pr-12">
              <div className="font-ui text-sm font-medium text-rose-400 flex items-center gap-2">
                <Heart className="w-4 h-4" />
                <span>The Door of Tawbah is Never Closed</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-display font-semibold text-text-primary">
                Returning to Your Lord with Hope
              </h2>
              <p className="text-base text-text-secondary leading-relaxed">
                Do not let guilt turn into despair. The Quran and authentic Sunnah teach that the moment a servant turns back in sincere remorse, Allah’s mercy embraces them.
              </p>
            </div>

            <div className="p-5 sm:p-6 rounded-xl bg-bg-inset border border-[var(--border-subtle)] space-y-3">
              <div className="font-ui text-sm font-semibold text-accent-gold">
                Surah Az-Zumar (39:53) · The Master Verse of Hope
              </div>
              <div className="font-arabic text-2xl sm:text-3xl text-accent-gold leading-[2.3] text-right" dir="rtl">
                قُلْ يَا عِبَادِيَ الَّذِينَ أَسْرَفُوا عَلَىٰ أَنفُسِهِمْ لَا تَقْنَطُوا مِن رَّحْمَةِ اللَّهِ ۚ إِنَّ اللَّهَ يَغْفِرُ الذُّنُوبَ جَمِيعًا ۚ إِنَّهُ هُوَ الْغَفُورُ الرَّحِيمُ
              </div>
              <p className="text-lg text-text-primary italic leading-relaxed">
                “Say: ‘O My servants who have transgressed against themselves, do not despair of the mercy of Allah. Indeed, Allah forgives all sins. Indeed, it is He who is the Forgiving, the Merciful.’”
              </p>
            </div>

            <div className="space-y-4">
              <h3 className="text-xl font-display font-semibold text-text-primary flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-accent-gold" />
                <span>Five Steps of Sincere Repentance</span>
              </h3>

              <div className="space-y-3">
                {tawbahRemedySteps.map((step) => (
                  <div
                    key={step.stepNumber}
                    className="p-5 rounded-xl bg-bg-inset border border-[var(--border-subtle)] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <span className="w-7 h-7 rounded-full bg-accent-gold text-bg-primary font-ui font-bold text-sm flex items-center justify-center shrink-0 tabular-nums">
                          {step.stepNumber}
                        </span>
                        <span className="font-display font-semibold text-lg text-text-primary">
                          {step.title}
                        </span>
                      </div>
                      <span className="font-arabic text-lg text-accent-gold">{step.arabicTitle}</span>
                    </div>

                    <p className="text-base text-text-secondary leading-relaxed pl-10">
                      {step.propheticCondition}
                    </p>

                    <div className="pl-10 text-base text-accent-gold flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-1" />
                      <span>{step.actionableStep}</span>
                    </div>

                    <div className="pl-10 font-ui text-xs text-text-muted">
                      {step.hadithOrQuranCitation}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <BorderedSubPanel className="space-y-3">
              <div className="font-ui text-sm font-semibold text-accent-gold flex items-center gap-2">
                <Compass className="w-4 h-4" />
                <span>Salat al-Tawbah · Two Quiet Rak’ahs (Abu Dawud #1521)</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-base text-text-secondary">
                <div className="p-4 rounded-xl bg-bg-card border border-[var(--border-subtle)] space-y-1">
                  <div className="font-ui font-semibold text-text-primary">1. Mindful Wudu</div>
                  <div className="text-sm leading-relaxed">
                    Perform ablution gently with the intention of renewal.
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-bg-card border border-[var(--border-subtle)] space-y-1">
                  <div className="font-ui font-semibold text-text-primary">2. Two Quiet Rak’ahs</div>
                  <div className="text-sm leading-relaxed">
                    Pray two private rak’ahs with calm presence of heart.
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-bg-card border border-[var(--border-subtle)] space-y-1">
                  <div className="font-ui font-semibold text-text-primary">3. Humble Istighfar</div>
                  <div className="text-sm leading-relaxed">
                    Ask Allah sincerely for pardon after completing prayer.
                  </div>
                </div>
              </div>
            </BorderedSubPanel>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setShowTawbahSanctuaryModal(false)}
                className="px-6 py-2.5 rounded-xl bg-accent-gold hover:bg-accent-gold-dim text-bg-primary font-ui font-semibold text-sm transition-colors cursor-pointer"
              >
                Close & Return
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
