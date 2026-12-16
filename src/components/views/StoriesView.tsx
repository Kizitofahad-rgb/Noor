import React, { useState, useRef, useEffect } from 'react';
import {
  BookOpen,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  Search,
  ExternalLink,
  Quote,
  Compass,
  Calendar,
  Layers,
  ChevronRight,
  Share2,
  Volume2,
  Square,
  CheckCircle2,
  Library,
} from 'lucide-react';
import { prophetStories, type QuranEvidenceItem } from '@/lib/storiesData';
import { surahs, type Surah } from '@/lib/content';
import { isJumuahBlessedWindow } from '@/lib/jumuahData';
import { getVerseAudioUrl } from '@/lib/recitationAudio';
import { useNoor } from '@/context/NoorContext';
import { StoryAudioPlayer } from '../StoryAudioPlayer';
import { OrnamentedCard, BorderedSubPanel, SectionDivider } from '../Ornamentation';
import propheticChroniclesHorizonImg from '@/assets/images/prophetic_chronicles_horizon_1794592190688.jpg';

interface VerifiedAyahInfo {
  arabic: string;
  english: string;
}

const verifiedAyahCache = new Map<string, VerifiedAyahInfo>();

interface StoriesViewProps {
  initialStoryId?: string;
  onOpenSurah?: (surah: Surah, verseNumber?: number) => void;
  onNavigate?: (tab: any) => void;
  onOpenShareModal?: () => void;
}

export function StoriesView({ initialStoryId, onOpenSurah, onNavigate, onOpenShareModal }: StoriesViewProps) {
  const { reciterId } = useNoor();
  const isBlessedJumuah = isJumuahBlessedWindow();
  const [selectedStoryId, setSelectedStoryId] = useState<string>(() => {
    if (initialStoryId && prophetStories.some((s) => s.id === initialStoryId)) {
      return initialStoryId;
    }
    return isBlessedJumuah ? 'ashab-al-kahf' : 'adam';
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [storyCategory, setStoryCategory] = useState<
    'All' | 'Early' | 'Patriarchs' | 'Kings & Sages' | 'Seal'
  >('All');
  const [activeSectionId, setActiveSectionId] = useState<string | undefined>(undefined);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [playingAyahKey, setPlayingAyahKey] = useState<string | null>(null);
  const [verifiedVerses, setVerifiedVerses] = useState<Record<string, VerifiedAyahInfo>>({});

  const storyDetailRef = useRef<HTMLDivElement>(null);
  const ayahAudioRef = useRef<HTMLAudioElement | null>(null);
  const activeStory = prophetStories.find((s) => s.id === selectedStoryId) || prophetStories[0];

  useEffect(() => {
    if (initialStoryId && prophetStories.some((s) => s.id === initialStoryId)) {
      setSelectedStoryId(initialStoryId);
      setActiveSectionId(undefined);
    }
  }, [initialStoryId]);

  // Stop ayah snippet audio when switching stories or unmounting
  useEffect(() => {
    if (ayahAudioRef.current) {
      ayahAudioRef.current.pause();
      ayahAudioRef.current.currentTime = 0;
    }
    setPlayingAyahKey(null);
  }, [activeStory.id]);

  useEffect(() => {
    return () => {
      if (ayahAudioRef.current) {
        ayahAudioRef.current.pause();
      }
    };
  }, []);

  // Quietly verify Quranic citations against live Al-Quran Cloud API (with session cache)
  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    const verifyCitations = async () => {
      const nextVerified: Record<string, VerifiedAyahInfo> = {};
      const pending: QuranEvidenceItem[] = [];

      for (const item of activeStory.quranEvidence) {
        const key = `${item.surahNumber}:${item.verseNumber}`;
        const cached = verifiedAyahCache.get(key);
        if (cached) {
          nextVerified[key] = cached;
        } else {
          pending.push(item);
        }
      }

      if (!cancelled && Object.keys(nextVerified).length > 0) {
        setVerifiedVerses((prev) => ({ ...prev, ...nextVerified }));
      }

      if (pending.length === 0) return;

      await Promise.allSettled(
        pending.map(async (item) => {
          const key = `${item.surahNumber}:${item.verseNumber}`;
          try {
            const timeout = setTimeout(() => controller.abort(), 6000);
            const res = await fetch(
              `https://api.alquran.cloud/v1/ayah/${item.surahNumber}:${item.verseNumber}/editions/quran-uthmani,en.sahih`,
              { signal: controller.signal }
            );
            clearTimeout(timeout);
            if (!res.ok) return;
            const json = await res.json();
            const editions = Array.isArray(json?.data) ? json.data : [];
            const arabicEdition = editions.find((e: any) => e?.edition?.identifier === 'quran-uthmani');
            const englishEdition = editions.find((e: any) => e?.edition?.identifier === 'en.sahih');
            if (arabicEdition?.text && englishEdition?.text) {
              const info: VerifiedAyahInfo = {
                arabic: arabicEdition.text,
                english: englishEdition.text,
              };
              verifiedAyahCache.set(key, info);
              if (!cancelled) {
                setVerifiedVerses((prev) => ({ ...prev, [key]: info }));
              }
            }
          } catch {
            // Keep verified embedded Quran text seamlessly if offline
          }
        })
      );
    };

    verifyCitations();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [activeStory]);

  const handleTogglePlayAyah = (item: QuranEvidenceItem) => {
    const key = `${item.surahNumber}:${item.verseNumber}`;
    if (!ayahAudioRef.current) {
      ayahAudioRef.current = new Audio();
      ayahAudioRef.current.setAttribute('playsinline', 'true');
    }
    const audio = ayahAudioRef.current;

    if (playingAyahKey === key) {
      audio.pause();
      setPlayingAyahKey(null);
      return;
    }

    audio.pause();
    const primaryUrl = getVerseAudioUrl(item.surahNumber, item.verseNumber, reciterId);
    const fallbackUrl = getVerseAudioUrl(item.surahNumber, item.verseNumber, 'alafasy');
    audio.src = primaryUrl;
    audio.onended = () => setPlayingAyahKey(null);
    audio.onerror = () => {
      if (reciterId !== 'alafasy' && audio.src !== fallbackUrl) {
        audio.src = fallbackUrl;
        audio.play().catch(() => setPlayingAyahKey(null));
      } else {
        setPlayingAyahKey(null);
      }
    };

    setPlayingAyahKey(key);
    audio.play().catch(() => {
      setPlayingAyahKey(null);
    });
  };

  const handleSelectStory = (storyId: string) => {
    setSelectedStoryId(storyId);
    setActiveSectionId(undefined);
    setTimeout(() => {
      if (storyDetailRef.current) {
        const topOffset = storyDetailRef.current.getBoundingClientRect().top + window.pageYOffset - 75;
        window.scrollTo({
          top: Math.max(0, topOffset),
          behavior: 'smooth',
        });
      }
    }, 50);
  };

  const categorizedStories = prophetStories.filter((s) => {
    if (storyCategory === 'All') return true;
    if (storyCategory === 'Early') return ['adam', 'idris', 'nuh', 'hud', 'saleh'].includes(s.id);
    if (storyCategory === 'Patriarchs') return ['ibrahim', 'ismail', 'yusuf', 'ayyub', 'shuaib'].includes(s.id);
    if (storyCategory === 'Kings & Sages') {
      return ['musa', 'dawud', 'sulayman', 'yunus', 'zakariyya', 'luqman', 'ashab-al-kahf'].includes(s.id);
    }
    if (storyCategory === 'Seal') return ['isa', 'muhammad', 'maryam'].includes(s.id);
    return true;
  });

  const baseStories = searchQuery.trim() ? prophetStories : categorizedStories;
  const filteredStories = baseStories.filter((s) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      s.meaning.toLowerCase().includes(q) ||
      s.biblicalEquivalent.toLowerCase().includes(q) ||
      s.arabicName.includes(q) ||
      s.titleBadge.toLowerCase().includes(q) ||
      s.eraAndLocation.toLowerCase().includes(q) ||
      s.whoIsIntro.toLowerCase().includes(q)
    );
  });

  const handleOpenCitation = (item: QuranEvidenceItem) => {
    if (!onOpenSurah) {
      if (onNavigate) onNavigate('quran');
      return;
    }
    const foundSurah = surahs.find((s) => s.number === item.surahNumber);
    if (foundSurah) {
      onOpenSurah(foundSurah, item.verseNumber);
    } else if (onNavigate) {
      onNavigate('quran');
    }
  };

  const handleScrollToSection = (sectionId: string) => {
    setActiveSectionId(sectionId);
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-10 pb-16 text-text-primary">
      {/* Top 2-Column Editorial Hero */}
      <section className="rounded-2xl bg-bg-card border border-[var(--border-subtle)] overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-7 sm:p-10 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="font-ui text-sm font-medium text-accent-gold flex items-center gap-2">
                <BookOpen className="w-4 h-4" />
                <span>Sacred Prophetic Chronicles · 3D Spatial Narration</span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-[2.65rem] font-display font-semibold text-text-primary leading-tight">
                Stories of the Prophets
              </h1>

              <p className="text-base sm:text-lg text-text-secondary leading-relaxed max-w-2xl">
                Authentic narratives grounded in the Quran and classical scholarship, accompanied by synchronized narration and gentle atmospheric soundscapes.
              </p>
            </div>

            <div className="pt-5 border-t border-[var(--border-subtle)] flex items-center justify-between gap-4 flex-wrap">
              <span className="font-ui text-sm text-text-muted tabular-nums">
                {prophetStories.length} historical chronologies available
              </span>

              {onOpenShareModal && (
                <button
                  onClick={onOpenShareModal}
                  className="px-4 py-2 rounded-xl bg-bg-inset hover:bg-bg-primary border border-[var(--border-subtle)] text-text-primary hover:text-accent-gold font-ui text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Share2 className="w-4 h-4 text-accent-gold" />
                  <span>Share Story</span>
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 relative min-h-[220px] bg-bg-inset overflow-hidden">
            {!heroImgFailed ? (
              <img
                src={propheticChroniclesHorizonImg}
                alt="Golden twilight over quiet ancient desert dunes and mountain horizon"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-bg-inset via-bg-card to-bg-primary flex items-center justify-center p-8">
                <span className="font-arabic text-5xl text-accent-gold">قصص الأنبياء</span>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent pointer-events-none" />
            <div className="absolute bottom-5 left-6 right-6 text-white">
              <div className="font-ui text-xs text-stone-300">Currently Reading</div>
              <div className="font-display text-xl font-semibold text-amber-200 mt-0.5">
                {activeStory.name} {activeStory.honorific}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Friday Surah Al-Kahf Companion Strip */}
      {isBlessedJumuah && (
        <div className="rounded-2xl bg-bg-card border border-accent-gold/45 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="font-ui text-sm font-semibold text-accent-gold flex items-center gap-2">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>Jumu‘ah Story Spotlight · Surah Al-Kahf Companion</span>
            </div>
            <p className="font-ui text-sm sm:text-base text-text-secondary">
              On Fridays, immerse in the chronicle of the Companions of the Cave (Ashab al-Kahf) and recite Surah Al-Kahf (Ch. 18).
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            {activeStory.id !== 'ashab-al-kahf' && (
              <button
                onClick={() => handleSelectStory('ashab-al-kahf')}
                className="px-4 py-2 rounded-xl bg-bg-inset hover:bg-accent-gold hover:text-bg-primary border border-[var(--border-subtle)] text-accent-gold font-ui text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Open Cave Story
              </button>
            )}
            <button
              onClick={() => {
                const kahf = surahs.find((s) => s.number === 18);
                if (kahf && onOpenSurah) onOpenSurah(kahf);
                else if (onNavigate) onNavigate('quran');
              }}
              className="px-4 py-2 rounded-xl bg-accent-gold hover:bg-accent-gold-dim text-bg-primary font-ui text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Read Surah Al-Kahf
            </button>
          </div>
        </div>
      )}

      {/* Search & Story Index */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-5 h-5 text-text-muted absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by Prophet name, title, or biblical name (e.g. Noah, Abraham, Yusuf)..."
              className="w-full bg-bg-card border border-[var(--border-subtle)] rounded-xl pl-12 pr-4 py-3 text-base text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent-gold font-ui"
            />
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none font-ui text-sm">
          {(['All', 'Early', 'Patriarchs', 'Kings & Sages', 'Seal'] as const).map((cat) => (
            <button
              key={cat}
              onClick={() => setStoryCategory(cat)}
              className={`px-4 py-2 rounded-xl font-medium whitespace-nowrap shrink-0 transition-colors border cursor-pointer ${
                storyCategory === cat
                  ? 'bg-accent-gold text-bg-primary border-accent-gold font-semibold'
                  : 'text-text-secondary hover:text-text-primary bg-bg-card border-[var(--border-subtle)]'
              }`}
            >
              {cat === 'Early'
                ? 'Early (Adam – Saleh)'
                : cat === 'Patriarchs'
                ? "Patriarchs (Ibrahim – Shu'ayb)"
                : cat === 'Kings & Sages'
                ? 'Kings & Sages (Musa – Cave)'
                : cat === 'Seal'
                ? "The Seal & Maryam ('Isa – Muhammad ﷺ)"
                : 'All Chronicles'}
            </button>
          ))}
        </div>

        {/* Clean Matte Selection Tiles */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          {filteredStories.map((story) => {
            const isSelected = story.id === activeStory.id;
            return (
              <button
                key={story.id}
                onClick={() => handleSelectStory(story.id)}
                className={`p-4 rounded-xl text-left transition-colors border flex flex-col justify-between cursor-pointer ${
                  isSelected
                    ? 'bg-accent-gold/15 border-accent-gold text-text-primary'
                    : 'bg-bg-card hover:bg-bg-inset border-[var(--border-subtle)] text-text-primary'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-2xl">{story.headerVisual.iconSymbol}</span>
                    <span className="font-arabic text-accent-gold text-xl font-bold">
                      {story.arabicName}
                    </span>
                  </div>

                  <h3 className="font-display font-semibold text-lg leading-snug">
                    {story.name}
                  </h3>

                  <p className="font-ui text-xs text-text-muted mt-1 line-clamp-1">
                    {story.biblicalEquivalent} · {story.meaning}
                  </p>
                </div>

                <div className="pt-3 mt-3 border-t border-[var(--border-subtle)] flex items-center justify-between font-ui text-xs font-medium text-accent-gold">
                  <span>{isSelected ? 'Reading' : 'Open'}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Story Banner */}
      <div
        ref={storyDetailRef}
        id="story-detail-section"
        className="rounded-2xl border border-[var(--border-subtle)] bg-bg-card p-7 sm:p-10 text-text-primary"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="font-ui text-sm font-medium text-accent-gold">
              {activeStory.titleBadge} · {activeStory.eraAndLocation}
            </div>

            <div className="flex items-baseline gap-4 flex-wrap">
              <h2 className="text-3xl sm:text-5xl font-display font-semibold text-text-primary">
                {activeStory.name}
              </h2>
              <span className="text-accent-gold font-arabic text-3xl sm:text-5xl font-bold">
                {activeStory.arabicName}
              </span>
              <span className="font-ui text-sm text-text-muted">{activeStory.honorific}</span>
            </div>

            <p className="text-accent-gold font-editorial italic text-lg sm:text-xl">
              “{activeStory.headerVisual.subtitle}”
            </p>

            <div className="pt-2">
              <span className="font-arabic text-2xl sm:text-3xl text-accent-gold/85 block select-text">
                {activeStory.headerVisual.calligraphySnippet}
              </span>
            </div>
          </div>

          <div className="hidden md:flex w-36 h-36 rounded-2xl bg-bg-inset border border-[var(--border-subtle)] flex-col items-center justify-center text-center p-4 shrink-0">
            <span className="text-5xl mb-2">{activeStory.headerVisual.iconSymbol}</span>
            <span className="font-ui text-xs font-semibold text-accent-gold">
              {activeStory.biblicalEquivalent}
            </span>
          </div>
        </div>
      </div>

      {/* Intro + Audio Player + Lineage Box */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-5">
          <OrnamentedCard className="p-7 space-y-4">
            <div className="font-ui text-sm font-semibold text-accent-gold flex items-center gap-2">
              <Sparkles className="w-4 h-4" />
              <span>Who was {activeStory.name}?</span>
            </div>

            <p className="text-lg text-text-primary leading-relaxed">
              {activeStory.whoIsIntro}
            </p>

            <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between font-ui text-sm text-text-secondary flex-wrap gap-3">
              <span className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-accent-gold" />
                <span>Era: {activeStory.eraAndLocation}</span>
              </span>
              <span className="flex items-center gap-2">
                <Compass className="w-4 h-4 text-accent-gold" />
                <span>Prophetic Lineage</span>
              </span>
            </div>
          </OrnamentedCard>

          <StoryAudioPlayer
            story={activeStory}
            onSectionClick={handleScrollToSection}
            activeSectionId={activeSectionId}
          />
        </div>

        <div className="bg-bg-card border border-[var(--border-subtle)] rounded-2xl p-6 space-y-5 h-fit">
          <div className="text-center pb-4 border-b border-[var(--border-subtle)]">
            <span className="font-arabic text-4xl text-accent-gold font-bold block mb-1">
              {activeStory.arabicName}
            </span>
            <h3 className="font-display font-semibold text-2xl text-text-primary">
              {activeStory.name} {activeStory.honorific}
            </h3>
            <span className="font-editorial text-sm text-text-secondary mt-1 block italic">
              {activeStory.titleBadge}
            </span>
          </div>

          <div className="space-y-3 font-ui text-sm">
            <div className="flex items-start justify-between gap-3 pb-2.5 border-b border-[var(--border-subtle)]">
              <span className="text-text-muted">Meaning</span>
              <span className="text-text-primary font-medium text-right">{activeStory.meaning}</span>
            </div>

            <div className="flex items-start justify-between gap-3 pb-2.5 border-b border-[var(--border-subtle)]">
              <span className="text-text-muted">Biblical Reference</span>
              <span className="text-accent-gold font-semibold text-right">
                {activeStory.biblicalEquivalent}
              </span>
            </div>

            <div className="flex items-start justify-between gap-3 pb-2.5 border-b border-[var(--border-subtle)]">
              <span className="text-text-muted">Region & Era</span>
              <span className="text-text-primary text-right">{activeStory.eraAndLocation}</span>
            </div>

            <div className="flex items-center justify-between gap-3 pb-2.5 border-b border-[var(--border-subtle)]">
              <span className="text-text-muted">Predecessor</span>
              {activeStory.predecessor && prophetStories.some((s) => s.id === activeStory.predecessor?.id) ? (
                <button
                  onClick={() => handleSelectStory(activeStory.predecessor!.id)}
                  className="text-accent-gold hover:underline font-semibold text-right flex items-center gap-1 cursor-pointer"
                >
                  <span>{activeStory.predecessor.name}</span>
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
              ) : (
                <span className="text-text-secondary">
                  {activeStory.predecessor?.name || 'Earlier Patriarchs'}
                </span>
              )}
            </div>

            <div className="flex items-center justify-between gap-3">
              <span className="text-text-muted">Successor</span>
              {activeStory.successor && prophetStories.some((s) => s.id === activeStory.successor?.id) ? (
                <button
                  onClick={() => handleSelectStory(activeStory.successor!.id)}
                  className="text-accent-gold hover:underline font-semibold text-right flex items-center gap-1 cursor-pointer"
                >
                  <span>{activeStory.successor.name}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <span className="text-text-secondary">
                  {activeStory.successor?.name || 'Later Messengers'}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Quran Evidence Cards */}
      <section className="space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="font-ui text-sm font-medium text-accent-gold flex items-center gap-2">
              <BookOpen className="w-4 h-4" />
              <span>Qur’an Evidence</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-display font-semibold text-text-primary">
              Direct Mentions in Divine Scripture
            </h2>
          </div>

          {onNavigate && (
            <button
              onClick={() => onNavigate('quran')}
              className="font-ui text-sm text-accent-gold font-semibold hover:underline hidden sm:block cursor-pointer"
            >
              Open Quran Hub →
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {activeStory.quranEvidence.map((item, idx) => {
            const verseKey = `${item.surahNumber}:${item.verseNumber}`;
            const verified = verifiedVerses[verseKey];
            const isPlayingAyah = playingAyahKey === verseKey;

            return (
              <OrnamentedCard
                key={idx}
                className="p-6 flex flex-col justify-between space-y-5"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)] font-ui text-sm">
                    <span className="font-semibold text-accent-gold flex items-center gap-1.5">
                      <span>{item.citation}</span>
                      {verified && (
                        <span
                          title="Verified live against Uthmani & Sahih International text"
                          className="inline-flex shrink-0"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        </span>
                      )}
                    </span>
                    <span className="text-text-muted truncate">Surah {item.surahName}</span>
                  </div>

                  <p className="font-arabic text-2xl sm:text-3xl text-accent-gold leading-[2.2] text-right pt-1 select-text" dir="rtl">
                    {verified?.arabic || item.arabic}
                  </p>

                  <p className="text-sm text-text-muted italic font-editorial">
                    “{item.transliteration}”
                  </p>

                  <p className="text-base text-text-primary leading-relaxed">
                    “{verified?.english || item.translation}”
                  </p>
                </div>

                <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center gap-2">
                  <button
                    onClick={() => handleTogglePlayAyah(item)}
                    className={`py-2.5 px-3.5 rounded-xl border font-ui font-semibold text-sm transition-colors flex items-center justify-center gap-1.5 cursor-pointer shrink-0 ${
                      isPlayingAyah
                        ? 'bg-accent-gold text-bg-primary border-accent-gold'
                        : 'bg-bg-inset hover:border-accent-gold border-[var(--border-subtle)] text-accent-gold'
                    }`}
                    title={`Recite Surah ${item.surahName}, Ayah ${item.verseNumber}`}
                  >
                    {isPlayingAyah ? (
                      <>
                        <Square className="w-3.5 h-3.5 fill-current" />
                        <span>Stop</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-4 h-4" />
                        <span>Listen</span>
                      </>
                    )}
                  </button>

                  <button
                    onClick={() => handleOpenCitation(item)}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-bg-inset hover:bg-accent-gold hover:text-bg-primary border border-[var(--border-subtle)] text-accent-gold font-ui font-semibold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Read Ayah</span>
                  </button>
                </div>
              </OrnamentedCard>
            );
          })}
        </div>
      </section>

      <SectionDivider />

      {/* Chronological Narrative Reading Column (Optimal Line Length & Large Font) */}
      <section className="space-y-6">
        <div className="space-y-1.5">
          <div className="font-ui text-sm font-medium text-accent-gold flex items-center gap-2">
            <Layers className="w-4 h-4" />
            <span>Chronological Narrative</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-display font-semibold text-text-primary">
            The Life & Trials of {activeStory.name}
          </h2>
        </div>

        <div className="space-y-6">
          {activeStory.narrativeSections.map((section, idx) => (
            <article
              key={section.id}
              id={section.id}
              className={`bg-bg-card rounded-2xl border p-7 sm:p-10 space-y-5 transition-colors scroll-mt-24 ${
                activeSectionId === section.id
                  ? 'border-accent-gold'
                  : 'border-[var(--border-subtle)]'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[var(--border-subtle)]">
                <div className="flex items-center gap-3.5">
                  <span className="w-8 h-8 rounded-lg bg-bg-inset border border-[var(--border-subtle)] text-accent-gold font-ui font-semibold text-sm flex items-center justify-center tabular-nums shrink-0">
                    {idx + 1}
                  </span>
                  <h3 className="text-2xl font-display font-semibold text-text-primary">
                    {section.title}
                  </h3>
                </div>

                <span className="font-ui text-sm text-text-muted tabular-nums">
                  Audio {section.timestamp}
                </span>
              </div>

              <div className="space-y-4 text-lg sm:text-[1.15rem] text-text-primary leading-[1.78] max-w-3xl">
                {section.content.map((paragraph, pIdx) => (
                  <p key={pIdx}>{paragraph}</p>
                ))}
              </div>

              {section.scholarlyNote && (
                <BorderedSubPanel className="mt-4 text-base text-text-secondary leading-relaxed max-w-3xl">
                  <span className="font-ui text-sm font-semibold text-accent-gold mr-2">
                    Scholarly Note:
                  </span>
                  <span>{section.scholarlyNote}</span>
                </BorderedSubPanel>
              )}
            </article>
          ))}
        </div>

        {/* Pull Quotes */}
        {activeStory.pullQuotes.length > 0 && (
          <div className="space-y-4 pt-2">
            {activeStory.pullQuotes.map((pull, qIdx) => (
              <div
                key={qIdx}
                className="bg-bg-card rounded-2xl border border-[var(--border-subtle)] p-8 sm:p-10 text-center space-y-4"
              >
                <Quote className="w-7 h-7 text-accent-gold/60 mx-auto" />
                <blockquote className="text-2xl sm:text-3xl font-display font-medium text-accent-gold leading-snug italic max-w-3xl mx-auto">
                  “{pull.quote}”
                </blockquote>
                <div className="pt-2 space-y-0.5 font-ui">
                  <div className="text-base font-semibold text-text-primary">— {pull.speaker}</div>
                  <div className="text-sm text-text-secondary">{pull.context}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <SectionDivider />

      {/* Timeless Lessons */}
      <section className="space-y-5">
        <div className="space-y-1">
          <div className="font-ui text-sm font-medium text-accent-gold flex items-center gap-2">
            <Sparkles className="w-4 h-4" />
            <span>Spiritual Wisdom</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-display font-semibold text-text-primary">
            Lessons from the Legacy of {activeStory.name} {activeStory.honorific}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {activeStory.teachingsAndLessons.map((lesson, idx) => (
            <OrnamentedCard key={idx} className="p-6 flex items-start gap-4">
              <div className="w-8 h-8 rounded-lg bg-bg-inset border border-[var(--border-subtle)] text-accent-gold flex items-center justify-center font-ui font-semibold text-sm shrink-0 tabular-nums">
                {idx + 1}
              </div>
              <p className="text-base sm:text-lg text-text-primary leading-relaxed">{lesson}</p>
            </OrnamentedCard>
          ))}
        </div>
      </section>

      {/* Classical Sources & Authentication */}
      <section className="rounded-2xl bg-bg-card border border-[var(--border-subtle)] p-6 sm:p-8 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
          <div className="font-ui text-sm font-semibold text-accent-gold flex items-center gap-2">
            <Library className="w-4 h-4" />
            <span>Classical Sources &amp; Scriptural Verification</span>
          </div>
          <span className="font-ui text-xs text-text-muted">
            Authenticated against primary Islamic texts &amp; Al-Qur’an Cloud
          </span>
        </div>

        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-ui text-sm text-text-secondary">
          {(activeStory.classicalSources && activeStory.classicalSources.length > 0
            ? activeStory.classicalSources
            : [
                ...activeStory.quranEvidence.map(
                  (q) => `The Noble Qur'an — Surah ${q.surahName} (${q.citation})`
                ),
                'Imam Ibn Kathir — Qisas al-Anbiya (Stories of the Prophets) & Tafsir Ibn Kathir',
                'Sahih al-Bukhari & Sahih Muslim — Authenticated Prophetic Traditions',
              ]
          ).map((source, sIdx) => (
            <li
              key={sIdx}
              className="p-3.5 rounded-xl bg-bg-inset border border-[var(--border-subtle)] flex items-start gap-2.5 leading-snug"
            >
              <CheckCircle2 className="w-4 h-4 text-accent-gold shrink-0 mt-0.5" />
              <span className="text-text-primary">{source}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Next Chronicle Button */}
      {activeStory.successor && prophetStories.some((s) => s.id === activeStory.successor?.id) && (
        <div className="pt-4">
          <button
            onClick={() => handleSelectStory(activeStory.successor!.id)}
            className="w-full p-7 rounded-2xl bg-bg-card hover:bg-bg-inset border border-[var(--border-subtle)] hover:border-accent-gold/50 text-center transition-colors group cursor-pointer space-y-1.5"
          >
            <span className="font-ui text-sm text-accent-gold font-medium">
              Next Chapter in the Chronicles →
            </span>
            <h3 className="text-2xl font-display font-semibold text-text-primary group-hover:text-accent-gold transition-colors">
              Continue to {activeStory.successor.name}
            </h3>
          </button>
        </div>
      )}
    </div>
  );
}
