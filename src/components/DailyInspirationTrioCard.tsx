import React, { useState } from 'react';
import {
  BookOpen,
  Scroll,
  Sparkles,
  Volume2,
  ChevronRight,
  Copy,
  Check,
  CheckCircle2,
  Compass,
  Wind,
} from 'lucide-react';
import {
  weeklyInspirations,
  getInspirationForDay,
} from '../lib/dailyInspirationData';
import { surahs, type Surah } from '../lib/content';
import { useNoor } from '../context/NoorContext';
import { getSurahAudioUrl } from '../lib/recitationAudio';
import { playUniversalDua } from '../lib/spatialAudio3d';
import type { ActiveAudioState } from './AudioPlayerBar';
import { OrnamentedCard, BorderedSubPanel } from './Ornamentation';

interface DailyInspirationTrioCardProps {
  onOpenSurah?: (surah: Surah) => void;
  onNavigate?: (tab: any, options?: { storyId?: string }) => void;
  onPlayAudio?: (state: ActiveAudioState) => void;
}

export function DailyInspirationTrioCard({
  onOpenSurah,
  onNavigate,
  onPlayAudio,
}: DailyInspirationTrioCardProps) {
  const { reciterId } = useNoor();
  const currentCalendarDay = new Date().getDay();

  const [selectedDayIndex, setSelectedDayIndex] = useState<number>(currentCalendarDay);
  const [activeTab, setActiveTab] = useState<'all' | 'surah' | 'hadith' | 'story'>('all');
  const [copiedHadith, setCopiedHadith] = useState<boolean>(false);
  const [isPlayingHadithAudio, setIsPlayingHadithAudio] = useState<boolean>(false);

  const currentInspiration = getInspirationForDay(selectedDayIndex);
  const fullSurahObj = surahs.find((s) => s.number === currentInspiration.surah.number);

  const handleReadSurah = () => {
    if (fullSurahObj && onOpenSurah) {
      onOpenSurah(fullSurahObj);
    } else if (onNavigate) {
      onNavigate('quran');
    }
  };

  const handlePlaySurahAudio = () => {
    if (!onPlayAudio) return;
    const audioUrl = getSurahAudioUrl(currentInspiration.surah.number, reciterId);
    onPlayAudio({
      title: `Surah ${currentInspiration.surah.name}`,
      subtitle: `${currentInspiration.surah.englishMeaning} · Qari ${reciterId}`,
      url: audioUrl,
      arabicSnippet: currentInspiration.surah.arabicName,
    });
  };

  const handlePlayHadithVoice = () => {
    if (isPlayingHadithAudio) {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      setIsPlayingHadithAudio(false);
    } else {
      setIsPlayingHadithAudio(true);
      playUniversalDua(
        {
          arabic: currentInspiration.hadith.arabic,
          transliteration: currentInspiration.hadith.transliteration,
          translation: currentInspiration.hadith.translation,
          title: currentInspiration.hadith.title,
        },
        (isPlaying) => setIsPlayingHadithAudio(isPlaying)
      );
    }
  };

  const handleCopyHadith = () => {
    const text = `${currentInspiration.hadith.title}\n\n${currentInspiration.hadith.arabic}\n\n"${currentInspiration.hadith.translation}"\n\n— Narrated by: ${currentInspiration.hadith.narrator}\nSource: ${currentInspiration.hadith.source}`;
    navigator.clipboard.writeText(text);
    setCopiedHadith(true);
    setTimeout(() => setCopiedHadith(false), 2000);
  };

  const handleOpenStory = () => {
    if (onNavigate) {
      onNavigate('stories', { storyId: currentInspiration.story.prophetId });
    }
  };

  return (
    <OrnamentedCard className="p-7 sm:p-9 space-y-7">
      {/* Header */}
      <div className="space-y-5 border-b border-[var(--border-subtle)] pb-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2">
            <div className="font-ui text-sm font-medium text-accent-gold flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-accent-gold" />
              <span>Daily Readings · {currentInspiration.badge}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-display font-semibold text-text-primary">
              Surah, Hadith & Story for {currentInspiration.dayName}
            </h2>
            <p className="text-base sm:text-lg text-text-secondary max-w-2xl leading-relaxed">
              {currentInspiration.themeDescription}
            </p>
          </div>

          <span className="font-editorial italic text-base text-accent-gold hidden sm:inline shrink-0">
            “{currentInspiration.theme}”
          </span>
        </div>

        {/* Day of Week Switcher */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          {weeklyInspirations.map((item) => {
            const isToday = item.dayIndex === currentCalendarDay;
            const isSelected = item.dayIndex === selectedDayIndex;

            return (
              <button
                key={item.dayIndex}
                onClick={() => setSelectedDayIndex(item.dayIndex)}
                className={`px-4 py-2 rounded-xl font-ui text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-2 border ${
                  isSelected
                    ? 'bg-accent-gold text-bg-primary border-accent-gold font-semibold'
                    : isToday
                    ? 'bg-bg-inset text-accent-gold border-accent-gold/40 hover:border-accent-gold'
                    : 'bg-bg-inset text-text-secondary hover:text-text-primary border-[var(--border-subtle)]'
                }`}
              >
                <span>{item.dayName}</span>
                {isToday && (
                  <span
                    className={`text-xs font-semibold ${
                      isSelected ? 'text-bg-primary/85' : 'text-accent-gold'
                    }`}
                  >
                    · Today
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Focused Pillar Filter */}
        <div className="flex items-center gap-1.5 bg-bg-inset p-1 rounded-xl border border-[var(--border-subtle)] w-fit font-ui text-sm">
          {(
            [
              { id: 'all', label: 'All Three' },
              { id: 'surah', label: 'Surah' },
              { id: 'hadith', label: 'Hadith' },
              { id: 'story', label: 'Story' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-1.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-accent-gold text-bg-primary font-semibold'
                  : 'text-text-secondary hover:text-text-primary font-medium'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Grid: Surah, Hadith & Story */}
      <div
        className={`grid gap-6 ${
          activeTab === 'all' ? 'grid-cols-1 lg:grid-cols-3' : 'grid-cols-1 max-w-3xl mx-auto'
        }`}
      >
        {/* 1. SURAH OF THE DAY */}
        {(activeTab === 'all' || activeTab === 'surah') && (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-bg-inset/70 p-6 flex flex-col justify-between space-y-6">
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3 font-ui text-sm">
                <span className="font-semibold text-accent-gold flex items-center gap-2">
                  <BookOpen className="w-4 h-4" />
                  <span>Surah of the Day</span>
                </span>
                <span className="text-text-muted tabular-nums">
                  Ch. {currentInspiration.surah.number}
                </span>
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="text-2xl font-display font-semibold text-text-primary">
                    {currentInspiration.surah.name}
                  </h3>
                  <span className="font-arabic text-3xl text-accent-gold" dir="rtl">
                    {currentInspiration.surah.arabicName}
                  </span>
                </div>
                <div className="font-ui text-sm text-text-secondary mt-1">
                  {currentInspiration.surah.englishMeaning} · {currentInspiration.surah.versesCount} verses ·{' '}
                  {currentInspiration.surah.revelation}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="font-ui text-sm font-semibold text-accent-gold">
                  Why read on {currentInspiration.dayName}
                </div>
                <p className="text-base text-text-secondary leading-relaxed">
                  {currentInspiration.surah.whyReadToday}
                </p>
              </div>

              <BorderedSubPanel className="space-y-3 bg-bg-card/80">
                <div className="text-right font-arabic text-2xl sm:text-3xl text-accent-gold leading-[2.2]" dir="rtl">
                  {currentInspiration.surah.featuredAyah.arabic}
                </div>
                <div className="text-sm text-text-muted font-editorial italic">
                  {currentInspiration.surah.featuredAyah.transliteration}
                </div>
                <p className="text-base text-text-primary leading-relaxed">
                  “{currentInspiration.surah.featuredAyah.translation}”
                </p>
                <div className="font-ui text-xs text-text-muted text-right">
                  {currentInspiration.surah.featuredAyah.citation}
                </div>
              </BorderedSubPanel>

              <div className="space-y-2 pt-1">
                <div className="font-ui text-sm font-semibold text-text-primary">
                  Spiritual Virtues
                </div>
                <ul className="space-y-2">
                  {currentInspiration.surah.spiritualBenefits.map((b, i) => (
                    <li key={i} className="text-base text-text-secondary flex items-start gap-2 leading-snug">
                      <CheckCircle2 className="w-4 h-4 text-accent-gold shrink-0 mt-1" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center gap-2.5">
              <button
                onClick={handleReadSurah}
                className="flex-1 py-2.5 px-4 rounded-xl bg-accent-gold hover:bg-accent-gold-dim text-bg-primary font-ui font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <BookOpen className="w-4 h-4" />
                <span>Read Surah</span>
              </button>

              <button
                onClick={handlePlaySurahAudio}
                className="py-2.5 px-4 rounded-xl bg-bg-card hover:bg-bg-primary border border-[var(--border-subtle)] text-text-primary hover:text-accent-gold font-ui text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                title="Listen to chapter recitation"
              >
                <Volume2 className="w-4 h-4 text-accent-gold" />
                <span>Listen</span>
              </button>
            </div>
          </div>
        )}

        {/* 2. RELATABLE HADITH OF THE DAY */}
        {(activeTab === 'all' || activeTab === 'hadith') && (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-bg-inset/70 p-6 flex flex-col justify-between space-y-6">
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3 font-ui text-sm gap-2">
                <span className="font-semibold text-accent-gold flex items-center gap-2 shrink-0">
                  <Scroll className="w-4 h-4" />
                  <span>Hadith of the Day</span>
                </span>
                <span className="text-text-muted truncate">{currentInspiration.hadith.source}</span>
              </div>

              <div>
                <h3 className="text-2xl font-display font-semibold text-text-primary">
                  {currentInspiration.hadith.title}
                </h3>
                <div className="font-ui text-sm text-accent-gold font-medium mt-1">
                  Narrated by {currentInspiration.hadith.narrator}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-bg-card border border-[var(--border-subtle)] text-right">
                <p className="font-arabic text-2xl sm:text-3xl text-accent-gold leading-[2.2]" dir="rtl">
                  {currentInspiration.hadith.arabic}
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="font-ui text-sm font-semibold text-text-muted">Prophetic Words</div>
                <p className="text-base sm:text-lg text-text-primary leading-relaxed italic">
                  “{currentInspiration.hadith.translation}”
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="font-ui text-sm font-semibold text-accent-gold flex items-center gap-1.5">
                  <Compass className="w-4 h-4" />
                  <span>Reflection for Today</span>
                </div>
                <p className="text-base text-text-secondary leading-relaxed">
                  {currentInspiration.hadith.whyRelatableToday}
                </p>
              </div>

              <BorderedSubPanel className="bg-bg-card/80 flex items-start gap-2.5">
                <Check className="w-4 h-4 text-accent-gold shrink-0 mt-1" />
                <div className="text-base text-text-primary leading-snug">
                  <span className="font-semibold text-accent-gold">Practice: </span>
                  {currentInspiration.hadith.actionableTakeaway}
                </div>
              </BorderedSubPanel>
            </div>

            <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center gap-2.5">
              <button
                onClick={handlePlayHadithVoice}
                className={`flex-1 py-2.5 px-4 rounded-xl font-ui text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                  isPlayingHadithAudio
                    ? 'bg-accent-gold text-bg-primary'
                    : 'bg-bg-card hover:bg-bg-primary border border-[var(--border-subtle)] text-text-primary hover:text-accent-gold'
                }`}
              >
                <Volume2 className="w-4 h-4 text-accent-gold" />
                <span>{isPlayingHadithAudio ? 'Listening...' : 'Listen to Hadith'}</span>
              </button>

              <button
                onClick={handleCopyHadith}
                className="py-2.5 px-4 rounded-xl bg-bg-card hover:bg-bg-primary border border-[var(--border-subtle)] text-text-secondary hover:text-accent-gold font-ui text-sm font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
                title="Copy hadith text"
              >
                {copiedHadith ? <Check className="w-4 h-4 text-accent-gold" /> : <Copy className="w-4 h-4" />}
                <span>{copiedHadith ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>
        )}

        {/* 3. RELATABLE PROPHETIC STORY OF THE DAY */}
        {(activeTab === 'all' || activeTab === 'story') && (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-bg-inset/70 p-6 flex flex-col justify-between space-y-6">
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3 font-ui text-sm gap-2">
                <span className="font-semibold text-accent-gold flex items-center gap-2 shrink-0">
                  <Wind className="w-4 h-4" />
                  <span>Story of the Day</span>
                </span>
                <span className="text-text-muted truncate">{currentInspiration.story.historicalEra}</span>
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-2xl font-display font-semibold text-text-primary">
                    {currentInspiration.story.prophetName}
                  </h3>
                  <span className="font-arabic text-2xl text-accent-gold">
                    {currentInspiration.story.arabicName}
                  </span>
                </div>
                <p className="text-base text-accent-gold font-editorial italic mt-1">
                  “{currentInspiration.story.title}”
                </p>
              </div>

              <BorderedSubPanel className="space-y-2 bg-bg-card/80">
                <div className="font-ui text-sm font-semibold text-accent-gold">
                  The Pivotal Moment
                </div>
                <p className="text-base text-text-primary leading-relaxed">
                  {currentInspiration.story.pivotalClimax}
                </p>
              </BorderedSubPanel>

              <div className="space-y-1.5">
                <div className="font-ui text-sm font-semibold text-accent-gold">
                  Timeless Moral Wisdom
                </div>
                <p className="text-base text-text-secondary leading-relaxed">
                  {currentInspiration.story.moralWisdom}
                </p>
              </div>

              <div className="text-base text-text-muted leading-relaxed italic border-l-2 border-accent-gold/40 pl-3.5">
                <span className="font-semibold text-text-primary not-italic">Today’s Lesson: </span>
                {currentInspiration.story.whyRelatableToday}
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center gap-2.5">
              <button
                onClick={handleOpenStory}
                className="flex-1 py-2.5 px-4 rounded-xl bg-accent-gold hover:bg-accent-gold-dim text-bg-primary font-ui font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Read in Chronicles</span>
                <ChevronRight className="w-4 h-4" />
              </button>

              <button
                onClick={handleOpenStory}
                className="py-2.5 px-4 rounded-xl bg-bg-card hover:bg-bg-primary border border-[var(--border-subtle)] text-text-primary hover:text-accent-gold font-ui text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                title="Experience with 3D spatial narration & atmospheric wind"
              >
                <Wind className="w-4 h-4 text-accent-gold" />
                <span>3D Audio</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </OrnamentedCard>
  );
}
