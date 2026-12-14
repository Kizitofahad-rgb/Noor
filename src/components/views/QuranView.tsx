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
  MapPin,
  HardDriveDownload,
  Smartphone,
  X,
} from 'lucide-react';
import { surahs, type Surah } from '@/lib/content';
import { reciters, getSurahAudioUrl } from '@/lib/recitationAudio';
import { useNoor } from '@/context/NoorContext';
import { useOfflineStatus } from '@/hooks/useOfflineStatus';
import { usePWAInstall } from '@/hooks/usePWAInstall';
import { OfflineSanctuaryBanner } from '../OfflineSanctuaryBanner';
import type { ActiveAudioState } from '../AudioPlayerBar';
import { OrnamentedCard, BorderedSubPanel } from '../Ornamentation';
import quranManuscriptArtImg from '@/assets/images/quran_manuscript_art_1794592189419.jpg';

export function QuranView({
  onOpenSurah,
  onPlayAudio,
  onOpenAudioSettings,
}: {
  onOpenSurah: (surah: Surah, verseNumber?: number) => void;
  onPlayAudio: (state: ActiveAudioState) => void;
  onOpenAudioSettings: () => void;
}) {
  const {
    readSurahs,
    markSurahRead,
    reciterId,
    savedItems,
    toggleSaved,
    lastQuranPosition,
    surahBookmarks,
  } = useNoor();
  const {
    isOnline,
    isCached,
    cacheSurah,
    isCaching,
    cachedCount,
    batchProgress,
    downloadAllQuran,
    downloadEssentialSurahs,
    cancelBatchDownload,
    clearOfflineCache,
  } = useOfflineStatus();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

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

  const trackedSurah = lastQuranPosition
    ? surahs.find((s) => s.number === lastQuranPosition.surahNumber)
    : null;
  const fallbackReadSurah =
    readSurahs.length > 0 ? surahs.find((s) => s.id === readSurahs[readSurahs.length - 1]) : null;
  const resumeSurah = trackedSurah || fallbackReadSurah;
  const resumeVerse =
    trackedSurah && lastQuranPosition
      ? lastQuranPosition.verseNumber
      : resumeSurah
      ? surahBookmarks[resumeSurah.number]
      : undefined;

  const offlinePercentage = Math.round((cachedCount / 114) * 100);
  const batchPercentage =
    batchProgress.total > 0
      ? Math.round((batchProgress.completed / batchProgress.total) * 100)
      : 0;

  return (
    <div className="space-y-8 max-w-6xl mx-auto pb-16 text-text-primary">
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
                Every chapter in Uthmani calligraphy with Word-by-Word analysis, Key Spiritual Insights, English Tafsir Ibn Kathir, and offline reading support.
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

              {resumeSurah && (
                <button
                  onClick={() => onOpenSurah(resumeSurah, resumeVerse)}
                  className="px-5 py-2.5 rounded-xl bg-accent-gold hover:bg-accent-gold-dim text-bg-primary font-ui font-semibold text-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>
                    Resume {resumeSurah.name}
                    {resumeVerse && resumeVerse > 1 ? ` · Ayah ${resumeVerse}` : ''}
                  </span>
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
                {cachedCount} / 114 offline
              </span>
            </div>
          </div>
        </div>
      </section>

      <OfflineSanctuaryBanner
        onOpenSurahById={(num) => {
          const s = surahs.find((x) => x.number === num);
          if (s) onOpenSurah(s, surahBookmarks[s.number]);
        }}
      />

      {/* Active Reading Spot & Offline Sanctuary Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Reading Position Card */}
        <OrnamentedCard className="lg:col-span-6 p-6 flex flex-col justify-between gap-4">
          {lastQuranPosition && trackedSurah ? (
            <>
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1.5 min-w-0">
                  <div className="font-ui text-xs font-semibold uppercase tracking-wider text-accent-gold flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>Where You Left Off</span>
                  </div>
                  <div className="flex items-baseline gap-3 flex-wrap">
                    <h2 className="font-display text-2xl font-semibold text-text-primary">
                      Surah {trackedSurah.name}
                    </h2>
                    <span className="font-arabic text-2xl text-accent-gold">
                      {trackedSurah.arabic}
                    </span>
                  </div>
                  <p className="font-ui text-sm text-text-secondary tabular-nums">
                    Ayah <strong className="text-text-primary">{lastQuranPosition.verseNumber}</strong> of{' '}
                    {trackedSurah.verses} · {Math.round((lastQuranPosition.verseNumber / trackedSurah.verses) * 100)}% through chapter
                  </p>
                </div>

                <div className="w-12 h-12 rounded-xl bg-bg-inset border border-[var(--border-subtle)] flex items-center justify-center font-ui font-bold text-accent-gold text-base tabular-nums shrink-0">
                  {String(trackedSurah.number).padStart(2, '0')}
                </div>
              </div>

              <div className="space-y-3">
                <div className="h-2 rounded-full bg-bg-inset overflow-hidden border border-[var(--border-subtle)]">
                  <div
                    className="h-full bg-accent-gold transition-all duration-300"
                    style={{
                      width: `${Math.max(4, Math.min(100, Math.round((lastQuranPosition.verseNumber / trackedSurah.verses) * 100)))}%`,
                    }}
                  />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="font-ui text-xs text-text-muted">
                    {surahBookmarks && Object.keys(surahBookmarks).length > 1
                      ? `${Object.keys(surahBookmarks).length} chapters bookmarked by verse`
                      : 'Progress updates automatically as you read'}
                  </span>
                  <button
                    onClick={() => onOpenSurah(trackedSurah, lastQuranPosition.verseNumber)}
                    className="px-4 py-2 rounded-xl bg-accent-gold hover:bg-accent-gold-dim text-bg-primary font-ui font-semibold text-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Resume Ayah {lastQuranPosition.verseNumber}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="flex flex-col justify-between h-full gap-4">
              <div className="space-y-1.5">
                <div className="font-ui text-xs font-semibold uppercase tracking-wider text-accent-gold flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>Verse Position Tracker</span>
                </div>
                <h2 className="font-display text-2xl font-semibold text-text-primary">
                  Never Lose Your Place
                </h2>
                <p className="font-ui text-sm text-text-secondary leading-relaxed">
                  Open any Surah below. Your exact Ayah scrolls into view automatically whenever you return.
                </p>
              </div>
              <div className="flex justify-end">
                <button
                  onClick={() => onOpenSurah(surahs[0], 1)}
                  className="px-4 py-2 rounded-xl bg-accent-gold hover:bg-accent-gold-dim text-bg-primary font-ui font-semibold text-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Begin at Al-Fatihah</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </OrnamentedCard>

        {/* Full Offline Library & App Install Card */}
        <OrnamentedCard className="lg:col-span-6 p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div className="font-ui text-xs font-semibold uppercase tracking-wider text-accent-gold flex items-center gap-1.5">
                <HardDriveDownload className="w-3.5 h-3.5" />
                <span>Offline Sanctuary</span>
              </div>
              <span className="font-ui text-xs font-semibold text-text-secondary tabular-nums">
                {cachedCount} / 114 Surahs Saved ({offlinePercentage}%)
              </span>
            </div>

            <p className="font-ui text-sm text-text-secondary leading-relaxed">
              Save complete Arabic text, Word-by-Word meanings, Spiritual Insights, and English Tafsir Ibn Kathir to this device for reading without internet.
            </p>

            <div className="h-2 rounded-full bg-bg-inset overflow-hidden border border-[var(--border-subtle)]">
              <div
                className="h-full bg-accent-gold transition-all duration-300"
                style={{ width: `${batchProgress.active ? batchPercentage : offlinePercentage}%` }}
              />
            </div>

            {batchProgress.active && (
              <div className="font-ui text-xs text-accent-gold flex items-center justify-between gap-2 pt-1 tabular-nums">
                <span>
                  Downloading {batchProgress.label} · {batchProgress.completed} / {batchProgress.total}
                  {batchProgress.currentSurah ? ` (Surah ${batchProgress.currentSurah})` : ''}
                </span>
                <button
                  onClick={cancelBatchDownload}
                  className="inline-flex items-center gap-1 text-text-secondary hover:text-text-primary underline cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Stop</span>
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={downloadAllQuran}
                disabled={batchProgress.active || !isOnline}
                className="px-4 py-2 rounded-xl bg-accent-gold hover:bg-accent-gold-dim disabled:opacity-50 text-bg-primary font-ui font-semibold text-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{cachedCount >= 114 ? 'All 114 Saved Offline' : 'Download All 114 Surahs'}</span>
              </button>

              {cachedCount < 114 && (
                <button
                  onClick={downloadEssentialSurahs}
                  disabled={batchProgress.active || !isOnline}
                  className="px-3.5 py-2 rounded-xl bg-bg-inset hover:bg-bg-primary disabled:opacity-50 border border-[var(--border-subtle)] text-text-primary font-ui text-sm font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Save 18 Essentials</span>
                </button>
              )}

              {isInstallable && !isInstalled && (
                <button
                  onClick={install}
                  className="px-3.5 py-2 rounded-xl bg-bg-inset hover:bg-bg-primary border border-accent-gold/45 text-accent-gold font-ui text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Smartphone className="w-4 h-4" />
                  <span>Install App</span>
                </button>
              )}
            </div>

            {cachedCount > 0 && !batchProgress.active && (
              <button
                onClick={clearOfflineCache}
                className="font-ui text-xs text-text-muted hover:text-text-primary underline cursor-pointer"
              >
                Clear cache
              </button>
            )}
          </div>

          {isIOS && !isInstalled && (
            <p className="font-ui text-xs text-text-muted">
              On iPhone/iPad: tap Share and choose “Add to Home Screen” to launch Noor offline.
            </p>
          )}
        </OrnamentedCard>
      </div>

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
          const bookmarkedAyah = surahBookmarks[surah.number];

          return (
            <OrnamentedCard
              key={surah.id}
              onClick={() => onOpenSurah(surah, bookmarkedAyah)}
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
                    {bookmarkedAyah && bookmarkedAyah > 1 && (
                      <span className="text-accent-gold font-medium tabular-nums">
                        {' '}· At Ayah {bookmarkedAyah}
                      </span>
                    )}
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
          Madd (Elongation in Gold), Waqf (Pause in Crimson), Wasl (Joining in Green), and Ghunnah (Humming in Teal) appear inside every chapter’s Word-by-Word study view.
        </div>
      </BorderedSubPanel>
    </div>
  );
}
