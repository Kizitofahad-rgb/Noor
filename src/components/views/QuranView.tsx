import { useState } from 'react';
import {
  Search,
  Play,
  CheckCircle2,
  BookOpen,
  Volume2,
  Bookmark,
  BookmarkCheck,
  Download,
  ArrowRight,
} from 'lucide-react';
import { surahs, type Surah } from '@/lib/content';
import { reciters, getSurahAudioUrl } from '@/lib/recitationAudio';
import { useNoor } from '@/context/NoorContext';
import { useOfflineStatus } from '@/hooks/useOfflineStatus';
import { OfflineSanctuaryBanner } from '../OfflineSanctuaryBanner';
import type { ActiveAudioState } from '../AudioPlayerBar';
import { OrnamentedCard, BorderedSubPanel } from '../Ornamentation';
import quranManuscriptArtImg from '@/assets/images/quran_manuscript_art_1794592189419.jpg';

export function QuranView({
  onOpenSurah,
  onPlayAudio,
  onOpenAudioSettings,
}: {
  onOpenSurah: (surah: Surah) => void;
  onPlayAudio: (state: ActiveAudioState) => void;
  onOpenAudioSettings: () => void;
}) {
  const { readSurahs, markSurahRead, reciterId, savedItems, toggleSaved } = useNoor();
  const { isCached, cacheSurah, isCaching, cachedCount } = useOfflineStatus();
  const [searchQuery, setSearchQuery] = useState('');
  const [filterRevelation, setFilterRevelation] = useState<
    'All' | 'Meccan' | 'Medinan' | 'Offline Ready'
  >('All');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const activeReciter = reciters.find((r) => r.id === reciterId) || reciters[0];

  const normalizeText = (text: string) =>
    text
      .toLowerCase()
      .replace(/^(al|an|ar|as|ash|at|az|ad)-/i, '')
      .replace(/[^a-z0-9]/gi, '');

  const filteredSurahs = surahs.filter((s) => {
    if (filterRevelation === 'Offline Ready' && !isCached(s.number)) {
      return false;
    }

    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      return (
        filterRevelation === 'All' ||
        filterRevelation === 'Offline Ready' ||
        s.revelation === filterRevelation
      );
    }

    const normQ = normalizeText(q);
    const normName = normalizeText(s.name);
    const normMeaning = normalizeText(s.meaning);

    const matchesSearch =
      s.name.toLowerCase().includes(q) ||
      s.meaning.toLowerCase().includes(q) ||
      s.arabic.includes(q) ||
      String(s.number) === q ||
      String(s.number).includes(q) ||
      (normQ.length > 1 && (normName.includes(normQ) || normMeaning.includes(normQ))) ||
      s.intro.theme.toLowerCase().includes(q) ||
      s.intro.overview.toLowerCase().includes(q);

    const matchesRev =
      filterRevelation === 'All' ||
      filterRevelation === 'Offline Ready' ||
      s.revelation === filterRevelation;
    return matchesSearch && matchesRev;
  });

  const handlePlaySurahAudio = (e: React.MouseEvent, surah: Surah) => {
    e.stopPropagation();
    markSurahRead(surah.id);
    const url = getSurahAudioUrl(surah.number, reciterId);
    onPlayAudio({
      title: `Surah ${surah.name}`,
      subtitle: `${surah.verses} Verses · Full Chapter`,
      url,
      arabicSnippet: surah.arabic,
    });
  };

  const lastReadSurah =
    readSurahs.length > 0 ? surahs.find((s) => s.id === readSurahs[readSurahs.length - 1]) : null;

  return (
    <div className="space-y-10 max-w-6xl mx-auto pb-16 text-text-primary">
      {/* Editorial 2-Column Hero */}
      <section className="rounded-2xl bg-bg-card border border-[var(--border-subtle)] overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-7 sm:p-10 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="font-ui text-sm font-medium text-accent-gold flex items-center gap-2">
                <BookOpen className="w-4 h-4" />
                <span>Al-Qur’an Al-Karim · 114 Complete Chapters</span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-[2.65rem] font-display font-semibold text-text-primary leading-tight">
                The Noble Quran
              </h1>

              <p className="text-base sm:text-lg text-text-secondary leading-relaxed max-w-2xl">
                Every chapter in Uthmani Arabic calligraphy, continuous Mushaf view, verse-by-verse recitation audio, English translations, and classical Tafsir.
              </p>
            </div>

            <div className="pt-5 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-4">
              <button
                onClick={onOpenAudioSettings}
                className="inline-flex items-center gap-3 px-4 py-2.5 rounded-xl bg-bg-inset hover:bg-bg-primary border border-[var(--border-subtle)] text-sm text-text-primary transition-colors cursor-pointer"
              >
                <Volume2 className="w-4 h-4 text-accent-gold shrink-0" />
                <div className="text-left font-ui">
                  <div className="text-xs text-text-muted">Active Reciter</div>
                  <div className="truncate max-w-[190px] font-semibold text-text-primary">
                    {activeReciter.name}
                  </div>
                </div>
              </button>

              {lastReadSurah && (
                <button
                  onClick={() => onOpenSurah(lastReadSurah)}
                  className="px-5 py-2.5 rounded-xl bg-accent-gold hover:bg-accent-gold-dim text-bg-primary font-ui font-semibold text-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Resume {lastReadSurah.name}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 relative min-h-[220px] bg-bg-inset overflow-hidden">
            {!heroImgFailed ? (
              <img
                src={quranManuscriptArtImg}
                alt="Illuminated Quran manuscript open on a wooden lectern"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-bg-inset via-bg-card to-bg-primary flex items-center justify-center p-8">
                <span className="font-arabic text-5xl text-accent-gold">القرآن الكريم</span>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent pointer-events-none" />
            <div className="absolute bottom-5 left-6 right-6 text-white font-ui text-sm flex items-center justify-between gap-2">
              <span className="text-stone-200 tabular-nums">
                {readSurahs.length} chapters read
              </span>
              <span className="text-amber-200 tabular-nums font-medium">
                {cachedCount} saved offline
              </span>
            </div>
          </div>
        </div>
      </section>

      <OfflineSanctuaryBanner
        onOpenSurahById={(num) => {
          const s = surahs.find((x) => x.number === num);
          if (s) onOpenSurah(s);
        }}
      />

      {/* Search & Filter Row */}
      <div className="space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-5 h-5 text-text-muted absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by surah name, number, or meaning (e.g. Al-Baqarah, 67, Mercy)..."
              className="w-full bg-bg-card border border-[var(--border-subtle)] rounded-xl pl-12 pr-4 py-3 text-base text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent-gold font-ui"
            />
          </div>

          <div className="flex items-center gap-1 bg-bg-card border border-[var(--border-subtle)] p-1 rounded-xl shrink-0 self-start md:self-auto overflow-x-auto max-w-full font-ui text-sm">
            {(['All', 'Meccan', 'Medinan', 'Offline Ready'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setFilterRevelation(tab)}
                className={`px-3.5 py-2 rounded-lg font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filterRevelation === tab
                    ? 'bg-accent-gold text-bg-primary font-semibold'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                {tab === 'Offline Ready' ? `Offline (${cachedCount})` : tab}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between font-ui text-sm text-text-muted px-1">
          <span className="tabular-nums">
            Showing <strong className="text-text-primary">{filteredSurahs.length}</strong> of {surahs.length} chapters
          </span>
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="text-accent-gold hover:underline font-medium cursor-pointer"
            >
              Clear Search
            </button>
          )}
        </div>
      </div>

      {/* Surah Directory Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredSurahs.map((surah) => {
          const isRead = readSurahs.includes(surah.id);
          const isSaved = savedItems.includes(`surah-${surah.id}`);
          const isSurahOffline = isCached(surah.number);

          return (
            <OrnamentedCard
              key={surah.id}
              onClick={() => onOpenSurah(surah)}
              className="p-5 sm:p-6 flex items-center justify-between gap-4 group cursor-pointer"
            >
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-12 h-12 rounded-xl bg-bg-inset border border-[var(--border-subtle)] text-accent-gold flex items-center justify-center font-ui font-bold text-base tabular-nums shrink-0 group-hover:bg-accent-gold group-hover:text-bg-primary group-hover:border-accent-gold transition-colors">
                  {String(surah.number).padStart(2, '0')}
                </div>

                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h3 className="font-display font-semibold text-text-primary text-xl truncate group-hover:text-accent-gold transition-colors">
                      {surah.name}
                    </h3>
                    {isRead && (
                      <CheckCircle2 className="w-4 h-4 text-accent-gold shrink-0" aria-label="Chapter read" />
                    )}
                  </div>

                  <div className="font-ui text-sm text-text-secondary truncate">
                    {surah.meaning} · <span className="tabular-nums">{surah.verses} verses</span> · {surah.revelation}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <div className="text-right">
                  <span className="font-arabic text-accent-gold text-2xl sm:text-3xl font-medium block leading-tight">
                    {surah.arabic}
                  </span>
                  <div className="flex items-center justify-end gap-2 mt-0.5 font-ui text-xs text-text-muted">
                    <span className="tabular-nums">{surah.time}</span>
                    {!isSurahOffline ? (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          cacheSurah(surah.number);
                        }}
                        disabled={isCaching === surah.number}
                        title="Save Surah for offline reading"
                        className="text-text-muted hover:text-accent-gold transition-colors cursor-pointer inline-flex items-center gap-1"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{isCaching === surah.number ? '...' : 'Save'}</span>
                      </button>
                    ) : (
                      <span className="text-accent-gold">· Offline</span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 pl-3 border-l border-[var(--border-subtle)]">
                  <button
                    onClick={(e) => handlePlaySurahAudio(e, surah)}
                    title="Play Recitation"
                    className="p-2.5 rounded-xl bg-bg-inset hover:bg-accent-gold hover:text-bg-primary text-accent-gold border border-[var(--border-subtle)] transition-colors cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                  </button>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleSaved(`surah-${surah.id}`);
                    }}
                    title="Bookmark chapter"
                    className={`p-2.5 rounded-xl border transition-colors cursor-pointer ${
                      isSaved
                        ? 'text-accent-gold bg-accent-gold/15 border-accent-gold/50'
                        : 'text-text-muted border-transparent hover:text-accent-gold hover:border-[var(--border-subtle)]'
                    }`}
                  >
                    {isSaved ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </OrnamentedCard>
          );
        })}
      </div>

      {filteredSurahs.length === 0 && (
        <OrnamentedCard className="text-center py-16 p-6">
          <BookOpen className="w-10 h-10 text-accent-gold/60 mx-auto mb-3" />
          <h4 className="text-text-primary font-display font-semibold text-xl">
            No Surahs match “{searchQuery}”
          </h4>
          <p className="text-base text-text-secondary mt-1">
            Try searching by chapter name, number, or translation meaning.
          </p>
        </OrnamentedCard>
      )}

      {/* Tajweed Legend */}
      <BorderedSubPanel className="p-5 sm:p-6">
        <div className="text-base text-text-secondary leading-relaxed">
          <span className="font-ui text-sm font-semibold text-accent-gold mr-2">
            Color-Coded Tajweed Active:
          </span>
          Madd (Elongation in Gold), Waqf (Pause in Crimson), Wasl (Joining in Green), and Ghunnah (Humming in Teal) appear inside the verse study view.
        </div>
      </BorderedSubPanel>
    </div>
  );
}
