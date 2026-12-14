import { useState, useEffect, useCallback } from 'react';
import {
  Sun,
  Cloud,
  Heart,
  Compass,
  Sparkles,
  Feather as FeatherIcon,
  ArrowRight,
  BookOpen,
  Bookmark,
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
  Volume2,
  CheckCircle2,
  Scroll,
  RotateCcw,
  Check,
  Copy,
} from 'lucide-react';
import { moods, reflections, surahs, type Surah } from '@/lib/content';
import {
  getContextualGreetings,
  getInitialGreetingIndex,
  type DynamicGreeting,
} from '@/lib/dynamicGreetings';
import { dailyDhikrList, type DailyDhikrItem } from '@/lib/dhikrData';
import { getNextSunnahFastInfo } from '@/lib/sunnahData';
import { getInspirationForDay } from '@/lib/dailyInspirationData';
import { useNoor } from '@/context/NoorContext';
import type { ActiveAudioState } from '../AudioPlayerBar';
import { getSurahAudioUrl } from '@/lib/recitationAudio';
import { OrnamentedCard, SectionDivider, BorderedSubPanel } from '../Ornamentation';
import { DailyInspirationTrioCard } from '../DailyInspirationTrioCard';
import { HomeSunnahReminderCard } from '../HomeSunnahReminderCard';
import { OfflineSanctuaryBanner } from '../OfflineSanctuaryBanner';
import { DailyPropheticConductCard } from '../DailyPropheticConductCard';
import { JumuahSanctuaryCard } from '../JumuahSanctuaryCard';
import { isJumuahBlessedWindow } from '@/lib/jumuahData';
import heroSanctuaryArchImg from '@/assets/images/hero_sanctuary_arch_1794592189675.jpg';

export function HomeView({
  onNavigate,
  onOpenSurah,
  onPlayAudio,
}: {
  onNavigate: (tab: any, options?: { storyId?: string }) => void;
  onOpenSurah: (surah: Surah, verseNumber?: number) => void;
  onPlayAudio: (state: ActiveAudioState) => void;
}) {
  const { mood, setMood, readSurahs, reciterId, lastQuranPosition, surahBookmarks } = useNoor();

  // Dynamic Greeting States
  const [greetingPool, setGreetingPool] = useState<DynamicGreeting[]>(() => getContextualGreetings());
  const [greetingIndex, setGreetingIndex] = useState<number>(() => {
    const pool = getContextualGreetings();
    return getInitialGreetingIndex(pool.length);
  });
  const [isRotatingGreeting, setIsRotatingGreeting] = useState(false);
  const [isAutoCycleGreeting, setIsAutoCycleGreeting] = useState(true);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => {
      setGreetingPool(getContextualGreetings());
    }, 60000);
    return () => clearInterval(interval);
  }, []);

  const handleNextGreeting = useCallback(() => {
    setIsRotatingGreeting(true);
    setTimeout(() => {
      setGreetingIndex((prev) => (prev + 1) % greetingPool.length);
      setIsRotatingGreeting(false);
    }, 160);
  }, [greetingPool.length]);

  const handlePrevGreeting = useCallback(() => {
    setIsRotatingGreeting(true);
    setTimeout(() => {
      setGreetingIndex((prev) => (prev - 1 + greetingPool.length) % greetingPool.length);
      setIsRotatingGreeting(false);
    }, 160);
  }, [greetingPool.length]);

  useEffect(() => {
    if (!isAutoCycleGreeting) return;
    const interval = setInterval(() => {
      handleNextGreeting();
    }, 16000);
    return () => clearInterval(interval);
  }, [isAutoCycleGreeting, handleNextGreeting]);

  const currentGreeting = greetingPool[greetingIndex % greetingPool.length] || greetingPool[0];

  const handlePlayGreetingAyah = (reference?: string) => {
    if (!reference) return;
    const audioUrl = getSurahAudioUrl(1, reciterId);
    onPlayAudio({
      title: 'Ayah of Inspiration',
      subtitle: reference,
      url: audioUrl,
      arabicSnippet: 'الْقُرْآنُ نُورٌ وَشِفَاءٌ',
    });
  };

  // Daily Dhikr Tip State
  const [selectedDhikrCategory, setSelectedDhikrCategory] = useState<string>('All');
  const [dhikrOffset, setDhikrOffset] = useState(0);
  const [isRotatingDhikr, setIsRotatingDhikr] = useState(false);
  const [tasbihCounts, setTasbihCounts] = useState<Record<string, number>>({});
  const [copiedDhikrId, setCopiedDhikrId] = useState<string | null>(null);

  const dhikrCategories = [
    'All',
    'Light on the Tongue',
    'Morning & Evening',
    'Treasures of Paradise',
    'Forgiveness',
    'Protection',
    'Gratitude',
  ];

  const filteredDhikrList =
    selectedDhikrCategory === 'All'
      ? dailyDhikrList
      : dailyDhikrList.filter((d) => d.category === selectedDhikrCategory);

  const currentDhikr =
    filteredDhikrList[dhikrOffset % (filteredDhikrList.length || 1)] || dailyDhikrList[0];
  const currentTasbihCount = tasbihCounts[currentDhikr.id] || 0;

  const handleNextDhikr = useCallback(() => {
    setIsRotatingDhikr(true);
    setTimeout(() => {
      setDhikrOffset((prev) => (prev + 1) % (filteredDhikrList.length || 1));
      setIsRotatingDhikr(false);
    }, 160);
  }, [filteredDhikrList.length]);

  const handlePrevDhikr = useCallback(() => {
    setIsRotatingDhikr(true);
    setTimeout(() => {
      setDhikrOffset(
        (prev) => (prev - 1 + (filteredDhikrList.length || 1)) % (filteredDhikrList.length || 1)
      );
      setIsRotatingDhikr(false);
    }, 160);
  }, [filteredDhikrList.length]);

  const handleIncrementTasbih = (dhikrId: string) => {
    setTasbihCounts((prev) => ({
      ...prev,
      [dhikrId]: (prev[dhikrId] || 0) + 1,
    }));
  };

  const handleResetTasbih = (dhikrId: string) => {
    setTasbihCounts((prev) => ({ ...prev, [dhikrId]: 0 }));
  };

  const handleCopyDhikr = (d: DailyDhikrItem) => {
    navigator.clipboard.writeText(
      `${d.arabic}\n${d.transliteration}\n"${d.translation}"\nVirtue: ${d.virtue} (${d.source})`
    );
    setCopiedDhikrId(d.id);
    setTimeout(() => setCopiedDhikrId(null), 2000);
  };

  const reflection = reflections[mood];
  const firstSurah = surahs[0];
  const activeTrackedSurah = lastQuranPosition
    ? surahs.find((s) => s.number === lastQuranPosition.surahNumber)
    : null;
  const continueSurah = activeTrackedSurah || firstSurah;
  const continueVerse =
    activeTrackedSurah && lastQuranPosition
      ? lastQuranPosition.verseNumber
      : surahBookmarks[continueSurah.number];
  const isContinueSurahRead = readSurahs.includes(continueSurah.id);
  const fastInfo = getNextSunnahFastInfo();
  const todayInspiration = getInspirationForDay(new Date().getDay());
  const isBlessedJumuah = isJumuahBlessedWindow();

  const getMoodIcon = (iconName: string) => {
    switch (iconName) {
      case 'cloud':
        return <Cloud className="w-4 h-4" />;
      case 'sun':
        return <Sun className="w-4 h-4" />;
      case 'heart':
        return <Heart className="w-4 h-4" />;
      case 'compass':
        return <Compass className="w-4 h-4" />;
      case 'sparkles':
        return <Sparkles className="w-4 h-4" />;
      case 'feather':
      default:
        return <FeatherIcon className="w-4 h-4" />;
    }
  };

  const playContinueSurah = (e: React.MouseEvent) => {
    e.stopPropagation();
    const url = getSurahAudioUrl(continueSurah.number, reciterId);
    onPlayAudio({
      title: `Surah ${continueSurah.name}`,
      subtitle: `${continueSurah.meaning} · ${continueSurah.verses} Verses`,
      url,
      arabicSnippet: continueSurah.arabic,
    });
  };

  return (
    <div className="space-y-12 max-w-6xl mx-auto pb-16 text-text-primary">
      <OfflineSanctuaryBanner
        onOpenSurahById={(num) => {
          const s = surahs.find((x) => x.number === num);
          if (s) onOpenSurah(s, surahBookmarks[s.number]);
        }}
      />

      {/* ========================================================================= */}
      {/* 1. EDITORIAL SANCTUARY HERO (Balanced 2-Column Split + Bespoke Artwork)   */}
      {/* ========================================================================= */}
      <section className="rounded-2xl bg-bg-card border border-[var(--border-subtle)] overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          {/* Left Narrative Column */}
          <div className="lg:col-span-7 p-7 sm:p-10 lg:p-12 flex flex-col justify-between space-y-8">
            <div className="space-y-5">
              {/* Quiet Editorial Kicker & Minimal Controls */}
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <div className="font-ui text-sm text-accent-gold font-medium flex items-center gap-2">
                  <span>{currentGreeting.badge}</span>
                  <span aria-hidden="true" className="text-text-muted">·</span>
                  <span className="text-text-muted tabular-nums">
                    Reflection {(greetingIndex % greetingPool.length) + 1} of {greetingPool.length}
                  </span>
                </div>

                <div className="inline-flex items-center gap-1">
                  <button
                    onClick={handlePrevGreeting}
                    title="Previous reflection"
                    className="p-2 text-text-secondary hover:text-accent-gold hover:bg-bg-inset rounded-lg transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setIsAutoCycleGreeting((p) => !p)}
                    title={isAutoCycleGreeting ? 'Pause auto-cycle' : 'Auto-cycle reflections'}
                    className="px-2.5 py-1.5 text-xs font-ui font-medium text-text-secondary hover:text-accent-gold hover:bg-bg-inset rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    {isAutoCycleGreeting ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{isAutoCycleGreeting ? 'Auto' : 'Paused'}</span>
                  </button>
                  <button
                    onClick={handleNextGreeting}
                    title="Next reflection"
                    className="p-2 text-text-secondary hover:text-accent-gold hover:bg-bg-inset rounded-lg transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Commanding Balanced Display Headline */}
              <h1
                className={`text-3xl sm:text-4xl lg:text-[2.75rem] font-display font-semibold text-text-primary leading-[1.15] tracking-tight transition-opacity duration-200 ${
                  isRotatingGreeting ? 'opacity-0' : 'opacity-100'
                }`}
              >
                {currentGreeting.headline}
              </h1>

              {/* Large, Distance-Readable Literary Body */}
              <p
                className={`text-lg sm:text-xl text-text-secondary leading-relaxed max-w-2xl transition-opacity duration-200 ${
                  isRotatingGreeting ? 'opacity-0' : 'opacity-100'
                }`}
              >
                {currentGreeting.subtext}
              </p>
            </div>

            {/* Bottom Citation & Primary Action Row */}
            <div className="pt-6 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              {currentGreeting.ayahReference ? (
                <div className="text-base font-editorial italic text-accent-gold">
                  {currentGreeting.ayahReference}
                </div>
              ) : (
                <div className="text-base font-editorial italic text-text-muted">
                  Peace be upon your heart today
                </div>
              )}

              <div className="flex items-center gap-3">
                {currentGreeting.ayahReference && (
                  <button
                    onClick={() => handlePlayGreetingAyah(currentGreeting.ayahReference)}
                    className="px-4 py-2.5 rounded-xl bg-bg-inset hover:bg-accent-gold/15 border border-[var(--border-subtle)] text-text-primary hover:text-accent-gold font-ui text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4 text-accent-gold" />
                    <span>Listen</span>
                  </button>
                )}
                <button
                  onClick={() => onNavigate('quran')}
                  className="px-5 py-2.5 rounded-xl bg-accent-gold hover:bg-accent-gold-dim text-bg-primary font-ui font-semibold text-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Open Quran</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Right Architectural Artwork Panel */}
          <div className="lg:col-span-5 relative min-h-[260px] lg:min-h-full bg-bg-inset overflow-hidden">
            {!heroImgFailed ? (
              <img
                src={heroSanctuaryArchImg}
                alt="Sunlit sanctuary courtyard archway at dawn"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full object-cover lg:h-full"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-bg-inset via-bg-card to-bg-primary flex items-center justify-center p-8">
                <div className="text-center space-y-2">
                  <div className="font-arabic text-4xl text-accent-gold">نور</div>
                  <div className="font-ui text-sm text-text-muted">Daily Sanctuary</div>
                </div>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent pointer-events-none" />
            <div className="absolute bottom-5 left-6 right-6 text-white">
              <div className="font-arabic text-2xl text-amber-200 leading-snug">
                {isBlessedJumuah
                  ? 'يَوْمُ الجُمُعَة المبارك · نُورٌ عَلَى نُور'
                  : 'أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ'}
              </div>
              <div className="font-ui text-sm text-stone-200 mt-1">
                {isBlessedJumuah
                  ? 'Jumu‘ah Mubarak — The master of days upon which the sun rises'
                  : 'Remembrance brings serenity to the restless heart'}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================================= */}
      {/* JUMU'AH SANCTUARY (Expands automatically on Friday & Thursday Evening)    */}
      {/* ========================================================================= */}
      <JumuahSanctuaryCard
        onNavigate={onNavigate}
        onOpenSurah={onOpenSurah}
        onPlayAudio={onPlayAudio}
      />

      {/* Quiet Editorial Summary Strip Below Hero */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 border-y border-[var(--border-subtle)] py-6">
        <button
          onClick={() => {
            const target = surahs.find((s) => s.number === todayInspiration.surah.number) || firstSurah;
            onOpenSurah(target);
          }}
          className="text-left group cursor-pointer space-y-1"
        >
          <div className="font-ui text-xs text-text-muted">Surah of the Day</div>
          <div className="font-display text-xl font-semibold text-text-primary group-hover:text-accent-gold transition-colors">
            {todayInspiration.surah.name}
          </div>
          <div className="font-ui text-sm text-text-secondary tabular-nums">
            Chapter {todayInspiration.surah.number} · {todayInspiration.surah.versesCount} verses
          </div>
        </button>

        <button
          onClick={() => onNavigate('sunnah')}
          className="text-left group cursor-pointer space-y-1 lg:border-l lg:border-[var(--border-subtle)] lg:pl-6"
        >
          <div className="font-ui text-xs text-text-muted">Next Prophetic Fast</div>
          <div className="font-display text-xl font-semibold text-text-primary group-hover:text-accent-gold transition-colors">
            {fastInfo.fastName}
          </div>
          <div className="font-ui text-sm text-accent-gold tabular-nums font-medium">
            {fastInfo.isTodayFastDay ? 'Today is a Sunnah fast' : `In ${fastInfo.daysRemaining} days · ${fastInfo.nextDayName}`}
          </div>
        </button>

        <button
          onClick={() => onNavigate('quran')}
          className="text-left group cursor-pointer space-y-1 lg:border-l lg:border-[var(--border-subtle)] lg:pl-6"
        >
          <div className="font-ui text-xs text-text-muted">Quran Journey</div>
          <div className="font-display text-xl font-semibold text-text-primary group-hover:text-accent-gold transition-colors tabular-nums">
            {readSurahs.length} of 114 Chapters
          </div>
          <div className="font-ui text-sm text-text-secondary">
            Explore full text & audio
          </div>
        </button>

        <button
          onClick={() => onNavigate('stories', { storyId: todayInspiration.story.prophetId })}
          className="text-left group cursor-pointer space-y-1 lg:border-l lg:border-[var(--border-subtle)] lg:pl-6"
        >
          <div className="font-ui text-xs text-text-muted">Daily Prophetic Story</div>
          <div className="font-display text-xl font-semibold text-text-primary group-hover:text-accent-gold transition-colors">
            {todayInspiration.story.prophetName}
          </div>
          <div className="font-ui text-sm text-text-secondary truncate">
            {todayInspiration.story.title}
          </div>
        </button>
      </section>

      {/* ========================================================================= */}
      {/* 2. HEART STATE & ANCHORED QURANIC REFLECTION                              */}
      {/* ========================================================================= */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-display font-semibold text-text-primary">
              How are you arriving today?
            </h2>
            <p className="text-base sm:text-lg text-text-secondary mt-1">
              Select what rests on your heart to receive an anchored Quranic verse.
            </p>
          </div>
        </div>

        {/* Clean Segmented Mood Selector */}
        <div className="flex items-center gap-2.5 overflow-x-auto pb-2 scrollbar-none">
          {moods.map((m) => {
            const isSelected = m.id === mood;
            return (
              <button
                key={m.id}
                onClick={() => setMood(m.id)}
                className={`inline-flex items-center gap-2.5 px-4 py-2.5 rounded-xl font-ui text-sm sm:text-base whitespace-nowrap shrink-0 transition-colors border cursor-pointer ${
                  isSelected
                    ? 'bg-accent-gold text-bg-primary border-accent-gold font-semibold'
                    : 'bg-bg-card text-text-secondary border-[var(--border-subtle)] hover:border-accent-gold/50 hover:text-text-primary font-medium'
                }`}
              >
                {getMoodIcon(m.icon)}
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>

        {/* Centered Editorial Verse Display */}
        <OrnamentedCard className="p-7 sm:p-10 space-y-7">
          <div className="flex items-center justify-between gap-4 pb-5 border-b border-[var(--border-subtle)] flex-wrap">
            <div className="font-ui text-sm font-medium text-accent-gold">
              Anchored Verse · {moods.find((m) => m.id === mood)?.label}
            </div>
            <div className="font-ui text-sm font-semibold text-text-secondary">
              {reflection.reference}
            </div>
          </div>

          <div className="py-4 text-center font-arabic text-3xl sm:text-5xl text-accent-gold leading-[2.4] select-text">
            {reflection.arabic}
          </div>

          <p className="text-center text-text-primary font-display text-2xl sm:text-3xl max-w-3xl mx-auto leading-snug">
            “{reflection.translation}”
          </p>

          <div className="pt-6 border-t border-[var(--border-subtle)] max-w-3xl mx-auto space-y-5">
            <p className="text-lg text-text-secondary leading-relaxed text-center">
              {reflection.note}
            </p>
            {reflection.tafsirExcerpt && (
              <BorderedSubPanel className="text-left space-y-1.5">
                <div className="font-ui text-sm font-semibold text-accent-gold">
                  Classical Tafsir Context
                </div>
                <p className="text-base sm:text-lg text-text-secondary leading-relaxed">
                  {reflection.tafsirExcerpt}
                </p>
              </BorderedSubPanel>
            )}
          </div>
        </OrnamentedCard>
      </section>

      {/* ========================================================================= */}
      {/* 3. DAILY INSPIRATION TRIO (Surah, Hadith & Story)                         */}
      {/* ========================================================================= */}
      <DailyInspirationTrioCard
        onOpenSurah={onOpenSurah}
        onNavigate={onNavigate}
        onPlayAudio={onPlayAudio}
      />

      {/* ========================================================================= */}
      {/* 4. DAILY PROPHETIC SUNNAH PRAYERS & FASTING REMINDERS                     */}
      {/* ========================================================================= */}
      <HomeSunnahReminderCard onNavigate={onNavigate} />

      {/* ========================================================================= */}
      {/* 5. DAILY DHIKR & INTERACTIVE TASBIH                                       */}
      {/* ========================================================================= */}
      <OrnamentedCard className="p-7 sm:p-9 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
          <div>
            <div className="font-ui text-sm text-accent-gold font-medium mb-1">
              Daily Remembrance · {currentDhikr.category}
            </div>
            <h2 className="text-2xl sm:text-3xl font-display font-semibold text-text-primary">
              Dhikr & Interactive Tasbih
            </h2>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              onClick={() => handleCopyDhikr(currentDhikr)}
              className="p-2.5 text-text-secondary hover:text-accent-gold rounded-xl bg-bg-inset border border-[var(--border-subtle)] transition-colors cursor-pointer"
              title="Copy dhikr"
            >
              {copiedDhikrId === currentDhikr.id ? (
                <Check className="w-4 h-4 text-accent-gold" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
            </button>

            <div className="inline-flex items-center bg-bg-inset border border-[var(--border-subtle)] rounded-xl p-0.5">
              <button
                onClick={handlePrevDhikr}
                className="p-2 text-text-secondary hover:text-accent-gold rounded-lg transition-colors cursor-pointer"
                title="Previous dhikr"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={handleNextDhikr}
                className="p-2 text-text-secondary hover:text-accent-gold rounded-lg transition-colors cursor-pointer"
                title="Next dhikr"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Clean Category Filter Buttons */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          {dhikrCategories.map((cat) => (
            <button
              key={cat}
              onClick={() => {
                setSelectedDhikrCategory(cat);
                setDhikrOffset(0);
              }}
              className={`px-3.5 py-2 rounded-xl font-ui text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                selectedDhikrCategory === cat
                  ? 'bg-accent-gold text-bg-primary font-semibold'
                  : 'bg-bg-inset text-text-secondary hover:text-text-primary border border-[var(--border-subtle)]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Large Readable Calligraphy */}
        <div
          className={`space-y-4 text-center py-3 transition-opacity duration-200 ${
            isRotatingDhikr ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <div className="font-arabic text-3xl sm:text-5xl text-accent-gold leading-[2.2]">
            {currentDhikr.arabic}
          </div>
          <div className="text-lg sm:text-xl font-editorial italic text-text-primary">
            {currentDhikr.transliteration}
          </div>
          <p className="text-base sm:text-lg text-text-secondary max-w-2xl mx-auto">
            “{currentDhikr.translation}”
          </p>
        </div>

        {/* Prophetic Virtue */}
        <BorderedSubPanel className="space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap font-ui text-sm">
            <span className="font-semibold text-accent-gold">Prophetic Virtue</span>
            <span className="text-text-muted">{currentDhikr.source}</span>
          </div>
          <p className="text-base sm:text-lg text-text-secondary italic leading-relaxed">
            “{currentDhikr.virtue}”
          </p>
          <div className="pt-3 border-t border-[var(--border-subtle)] text-base text-text-primary">
            <span className="font-ui text-sm font-semibold text-accent-gold mr-2">Practice:</span>
            <span>{currentDhikr.practicalTip}</span>
          </div>
        </BorderedSubPanel>

        {/* Tactile Tasbih Counter */}
        <div className="p-5 rounded-xl bg-bg-inset border border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="font-ui text-base font-semibold text-text-primary">
              Tasbih Counter
              {currentTasbihCount >= currentDhikr.countGoal && (
                <span className="ml-2.5 text-sm text-accent-gold font-medium">· Goal Reached</span>
              )}
            </div>
            <div className="font-ui text-sm text-text-muted tabular-nums">
              Recommended daily target: {currentDhikr.countGoal} repetitions
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => handleIncrementTasbih(currentDhikr.id)}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-4 px-6 py-3 rounded-xl bg-accent-gold hover:bg-accent-gold-dim text-bg-primary font-ui font-semibold text-base transition-transform active:scale-95 cursor-pointer select-none whitespace-nowrap"
            >
              <span>Tap to Count</span>
              <span className="font-bold tabular-nums bg-bg-primary/15 px-3 py-0.5 rounded-lg">
                {currentTasbihCount} / {currentDhikr.countGoal}
              </span>
            </button>

            <button
              onClick={() => handleResetTasbih(currentDhikr.id)}
              title="Reset counter"
              className="p-3.5 text-text-secondary hover:text-text-primary rounded-xl bg-bg-card hover:bg-bg-primary transition-colors border border-[var(--border-subtle)] shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </OrnamentedCard>

      {/* ========================================================================= */}
      {/* 6. PROPHETIC CONDUCT & REMEDY                                             */}
      {/* ========================================================================= */}
      <DailyPropheticConductCard onPlayAudio={onPlayAudio} />

      <SectionDivider />

      {/* ========================================================================= */}
      {/* 7. CONTINUE YOUR JOURNEY & EXPLORE GRID                                   */}
      {/* ========================================================================= */}
      <section className="space-y-5">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-2xl sm:text-3xl font-display font-semibold text-text-primary">
            Continue Your Reading
          </h2>
          <button
            onClick={() => onNavigate('quran')}
            className="font-ui text-sm text-accent-gold font-semibold hover:underline inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <span>All 114 Surahs</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <OrnamentedCard
          onClick={() => onOpenSurah(continueSurah, continueVerse)}
          className="p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5 cursor-pointer"
        >
          <div className="flex items-center gap-5 min-w-0">
            <div className="w-14 h-14 rounded-xl bg-bg-inset border border-[var(--border-subtle)] flex items-center justify-center font-display font-bold text-accent-gold text-2xl tabular-nums shrink-0">
              {String(continueSurah.number).padStart(2, '0')}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-3 flex-wrap">
                <h3 className="font-display font-semibold text-2xl text-text-primary">
                  {continueSurah.name}
                </h3>
                <span className="font-arabic text-accent-gold text-3xl">{continueSurah.arabic}</span>
                {isContinueSurahRead && (
                  <span className="font-ui text-sm text-accent-gold inline-flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4" /> Read
                  </span>
                )}
              </div>
              <p className="font-ui text-sm sm:text-base text-text-secondary mt-1 tabular-nums">
                {continueSurah.meaning} · {continueSurah.verses} Verses · {continueSurah.revelation}
                {continueVerse && continueVerse > 0 && (
                  <span className="text-accent-gold font-semibold">
                    {' '}· At Ayah {continueVerse} of {continueSurah.verses}
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={playContinueSurah}
              className="px-4 py-2.5 rounded-xl bg-bg-inset hover:bg-bg-primary text-text-primary border border-[var(--border-subtle)] font-ui text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-4 h-4 text-accent-gold fill-accent-gold" />
              <span>Listen</span>
            </button>
            <span className="px-5 py-2.5 rounded-xl bg-accent-gold text-bg-primary font-ui text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0">
              <span>
                {continueVerse && continueVerse > 1
                  ? `Resume Ayah ${continueVerse}`
                  : 'Read Chapter'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </span>
          </div>
        </OrnamentedCard>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
          <OrnamentedCard onClick={() => onNavigate('quran')} className="p-6 text-left group">
            <BookOpen className="w-6 h-6 text-accent-gold mb-4" />
            <div className="font-display font-semibold text-xl text-text-primary group-hover:text-accent-gold transition-colors">
              Quran Hub
            </div>
            <p className="font-ui text-sm text-text-secondary mt-1.5 leading-relaxed">
              Full 114 surahs with Tajweed & Tafsir
            </p>
          </OrnamentedCard>

          <OrnamentedCard onClick={() => onNavigate('stories')} className="p-6 text-left group">
            <Scroll className="w-6 h-6 text-accent-gold mb-4" />
            <div className="font-display font-semibold text-xl text-text-primary group-hover:text-accent-gold transition-colors">
              Prophet Stories
            </div>
            <p className="font-ui text-sm text-text-secondary mt-1.5 leading-relaxed">
              Historical chronicles & 3D narration
            </p>
          </OrnamentedCard>

          <OrnamentedCard onClick={() => onNavigate('library')} className="p-6 text-left group">
            <Bookmark className="w-6 h-6 text-accent-gold mb-4" />
            <div className="font-display font-semibold text-xl text-text-primary group-hover:text-accent-gold transition-colors">
              Scholarly Library
            </div>
            <p className="font-ui text-sm text-text-secondary mt-1.5 leading-relaxed">
              Hadith, Arabic grammar & Shama’il
            </p>
          </OrnamentedCard>

          <OrnamentedCard onClick={() => onNavigate('reels')} className="p-6 text-left group">
            <Play className="w-6 h-6 text-accent-gold mb-4" />
            <div className="font-display font-semibold text-xl text-text-primary group-hover:text-accent-gold transition-colors">
              Faith Reminders
            </div>
            <p className="font-ui text-sm text-text-secondary mt-1.5 leading-relaxed">
              Curated video reflections
            </p>
          </OrnamentedCard>
        </div>
      </section>
    </div>
  );
}
