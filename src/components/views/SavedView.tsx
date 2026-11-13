import { Bookmark, BookOpen, Trash2, Calendar, Sparkles } from 'lucide-react';
import { useNoor } from '@/context/NoorContext';
import { surahs, verses, libraryItems, type Surah } from '@/lib/content';
import { OrnamentedCard, BorderedSubPanel, SectionDivider } from '../Ornamentation';

export function SavedView({
  onOpenSurah,
  onNavigate,
}: {
  onOpenSurah: (surah: Surah) => void;
  onNavigate: (tab: 'home' | 'quran' | 'library' | 'reels' | 'learn' | 'saved') => void;
}) {
  const { savedItems, toggleSaved, userReflections } = useNoor();

  const savedSurahList = surahs.filter((s) => savedItems.includes(`surah-${s.id}`));
  const savedVerseList = verses.filter((v) =>
    savedItems.includes(`verse-${v.surahId}-${v.number}`)
  );
  const savedHadithList = libraryItems.filter((i) => savedItems.includes(`lib-${i.id}`));

  const hasAnySaved =
    savedSurahList.length > 0 ||
    savedVerseList.length > 0 ||
    savedHadithList.length > 0 ||
    userReflections.length > 0;

  return (
    <div className="space-y-9 max-w-6xl mx-auto pb-14 text-text-primary">
      <div>
        <h2 className="text-2xl sm:text-3xl font-display font-semibold text-text-primary">
          Saved Bookmarks & Contemplation Journal
        </h2>
        <p className="text-text-secondary text-base sm:text-lg mt-1">
          Bookmarked Quranic chapters, individual verses, authentic hadith, and personal reflections.
        </p>
      </div>

      {!hasAnySaved ? (
        <OrnamentedCard className="text-center py-20 p-8 space-y-4">
          <Bookmark className="w-12 h-12 text-accent-gold/50 mx-auto" />
          <h3 className="text-2xl font-display font-semibold text-text-primary">
            Your Saved Shelf is Quiet
          </h3>
          <p className="text-base sm:text-lg text-text-secondary max-w-md mx-auto leading-relaxed">
            Bookmark Surahs or verses while reading the Noble Quran to keep them close at hand.
          </p>
          <div className="pt-2">
            <button
              onClick={() => onNavigate('quran')}
              className="px-6 py-3 bg-accent-gold hover:bg-accent-gold-dim text-bg-primary rounded-xl font-ui text-sm font-semibold transition-colors cursor-pointer"
            >
              Explore the Quran
            </button>
          </div>
        </OrnamentedCard>
      ) : (
        <div className="space-y-9">
          {userReflections.length > 0 && (
            <div className="space-y-4">
              <h2 className="text-xl sm:text-2xl font-display font-semibold text-text-primary flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-accent-gold" />
                <span>Contemplation Journal ({userReflections.length})</span>
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {userReflections.map((ref) => (
                  <OrnamentedCard key={ref.id} className="p-6 space-y-3.5">
                    <div className="flex items-center justify-between font-ui text-sm text-text-secondary pb-2.5 border-b border-[var(--border-subtle)]">
                      <span className="font-semibold text-accent-gold">Mood: {ref.mood}</span>
                      <span className="flex items-center gap-1.5 text-text-muted">
                        <Calendar className="w-3.5 h-3.5 text-accent-gold" />
                        {ref.date}
                      </span>
                    </div>
                    <p className="text-text-primary text-base sm:text-lg italic leading-relaxed">
                      “{ref.text}”
                    </p>
                    {ref.ayahReference && (
                      <BorderedSubPanel className="text-sm text-accent-gold font-medium">
                        Anchor: {ref.ayahReference}
                      </BorderedSubPanel>
                    )}
                  </OrnamentedCard>
                ))}
              </div>
            </div>
          )}

          {savedSurahList.length > 0 && (
            <div className="space-y-4">
              <h2 className="text-xl sm:text-2xl font-display font-semibold text-text-primary">
                Bookmarked Surahs ({savedSurahList.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {savedSurahList.map((surah) => (
                  <OrnamentedCard
                    key={surah.id}
                    onClick={() => onOpenSurah(surah)}
                    className="p-5 flex items-center justify-between cursor-pointer"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-xl bg-bg-inset text-accent-gold border border-[var(--border-subtle)] font-ui font-bold flex items-center justify-center text-base tabular-nums">
                        {String(surah.number).padStart(2, '0')}
                      </div>
                      <div>
                        <div className="flex items-center gap-2.5">
                          <h4 className="font-display font-semibold text-xl text-text-primary">
                            {surah.name}
                          </h4>
                          <span className="font-arabic text-accent-gold text-2xl">
                            {surah.arabic}
                          </span>
                        </div>
                        <p className="text-sm text-text-secondary mt-0.5">{surah.meaning}</p>
                      </div>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleSaved(`surah-${surah.id}`);
                      }}
                      className="p-2 text-text-muted hover:text-accent-gold rounded-lg transition-colors cursor-pointer"
                      title="Remove bookmark"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </OrnamentedCard>
                ))}
              </div>
            </div>
          )}

          {savedVerseList.length > 0 && (
            <div className="space-y-4">
              <h2 className="text-xl sm:text-2xl font-display font-semibold text-text-primary">
                Bookmarked Verses ({savedVerseList.length})
              </h2>
              <div className="space-y-4">
                {savedVerseList.map((verse) => (
                  <OrnamentedCard
                    key={`${verse.surahId}-${verse.number}`}
                    className="p-6 space-y-3"
                  >
                    <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)] font-ui">
                      <span className="text-sm font-semibold text-accent-gold">
                        Surah {verse.surahId} · Ayah {verse.number}
                      </span>
                      <button
                        onClick={() => toggleSaved(`verse-${verse.surahId}-${verse.number}`)}
                        className="text-text-muted hover:text-accent-gold p-1.5 transition-colors cursor-pointer"
                        title="Remove bookmark"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="font-arabic text-3xl text-accent-gold text-right py-2 leading-[2.4] select-text" dir="rtl">
                      {verse.arabic}
                    </div>
                    <p className="text-base sm:text-lg text-text-primary leading-relaxed">
                      “{verse.translation}”
                    </p>
                  </OrnamentedCard>
                ))}
              </div>
            </div>
          )}

          {savedHadithList.length > 0 && (
            <div className="space-y-4">
              <h2 className="text-xl sm:text-2xl font-display font-semibold text-text-primary">
                Bookmarked Hadith & Tafsir ({savedHadithList.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {savedHadithList.map((item) => (
                  <OrnamentedCard key={item.id} className="p-6 space-y-3">
                    <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
                      <span className="text-lg font-display font-semibold text-accent-gold">
                        {item.title}
                      </span>
                      <button
                        onClick={() => toggleSaved(`lib-${item.id}`)}
                        className="text-text-muted hover:text-accent-gold p-1.5 transition-colors cursor-pointer"
                        title="Remove bookmark"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-base sm:text-lg text-text-primary italic leading-relaxed">
                      “{item.excerpt}”
                    </p>
                    <div className="font-ui text-sm font-medium text-accent-gold flex items-center gap-1.5">
                      <BookOpen className="w-4 h-4" />
                      <span>
                        {item.source} ({item.grading || 'Authentic'})
                      </span>
                    </div>
                  </OrnamentedCard>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <SectionDivider />
    </div>
  );
}
