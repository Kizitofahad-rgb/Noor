import { useEffect, useState } from 'react';
import {
  Search,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Sparkles,
  Share2,
  Check,
  WifiOff,
  CheckCircle2,
  Heart,
  Feather,
} from 'lucide-react';
import { libraryItems, type LibraryItem, type Surah } from '@/lib/content';
import { propheticBehaviors, type PropheticBehaviorReflection } from '@/lib/shamailData';
import { useNoor } from '@/context/NoorContext';
import { useOfflineStatus } from '@/hooks/useOfflineStatus';
import { OrnamentedCard, BorderedSubPanel } from '../Ornamentation';
import { LearnView } from './LearnView';
import { SavedView } from './SavedView';

export function LibraryView({
  initialSection = 'hadith',
  onOpenSurah,
  onNavigate,
}: {
  initialSection?: 'hadith' | 'arabic' | 'shamail' | 'saved';
  onOpenSurah?: (surah: Surah) => void;
  onNavigate?: (tab: 'home' | 'quran' | 'stories' | 'library' | 'reels' | 'learn' | 'saved' | 'profile') => void;
}) {
  const { savedItems, toggleSaved } = useNoor();
  const { isOnline } = useOfflineStatus();

  const [activeSection, setActiveSection] = useState<'hadith' | 'arabic' | 'shamail' | 'saved'>(
    initialSection
  );

  useEffect(() => {
    if (initialSection) {
      setActiveSection(initialSection);
    }
  }, [initialSection]);

  const [selectedType, setSelectedType] = useState<'All' | 'Hadith' | 'Tafsir'>('All');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [shamailSearch, setShamailSearch] = useState('');
  const [copiedShamailId, setCopiedShamailId] = useState<string | null>(null);

  const categories = ['All', 'Spiritual', 'Character', 'Resilience'];

  const filteredItems = libraryItems.filter((item) => {
    const matchesType = selectedType === 'All' || item.type === selectedType;
    const matchesCategory = selectedCategory === 'All' || item.category === selectedCategory;
    const matchesSearch =
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.excerpt.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.source.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.explanation.toLowerCase().includes(searchQuery.toLowerCase());

    return matchesType && matchesCategory && matchesSearch;
  });

  const filteredShamail = propheticBehaviors.filter((b) => {
    const q = shamailSearch.toLowerCase();
    return (
      b.themeTitle.toLowerCase().includes(q) ||
      b.propheticBehavior.toLowerCase().includes(q) ||
      b.hadithNarrative.toLowerCase().includes(q) ||
      b.narratorCompanion.toLowerCase().includes(q) ||
      b.dailyActionablePractice.toLowerCase().includes(q)
    );
  });

  const handleShare = (item: LibraryItem) => {
    navigator.clipboard.writeText(`"${item.excerpt}" — ${item.source} (${item.grading || 'Authentic'})`);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleShareShamail = (b: PropheticBehaviorReflection) => {
    navigator.clipboard.writeText(
      `Prophetic Conduct: ${b.themeTitle}\n"${b.hadithNarrative}"\nCitation: ${b.hadithCitation}\nQuranic Anchor: ${b.quranicFoundation.surahCitation}\nDaily Practice: ${b.dailyActionablePractice}`
    );
    setCopiedShamailId(b.id);
    setTimeout(() => setCopiedShamailId(null), 2000);
  };

  return (
    <div className="space-y-9 max-w-6xl mx-auto pb-16 text-text-primary">
      {/* Editorial Header */}
      <div className="space-y-5">
        <div className="space-y-2">
          <div className="font-ui text-sm font-medium text-accent-gold flex items-center gap-2">
            <Sparkles className="w-4 h-4" />
            <span>Scholarly Sanctuary · Available Offline</span>
          </div>
          <h1 className="text-3xl sm:text-4xl lg:text-[2.65rem] font-display font-semibold text-text-primary leading-tight">
            Scholarly Library
          </h1>
          <p className="text-base sm:text-lg text-text-secondary max-w-2xl leading-relaxed">
            Ground your heart in authentic Hadith, classical Tafsir, Quranic Arabic & Tajweed, and the living character of Prophet Muhammad ﷺ.
          </p>
        </div>

        {/* Section Switcher */}
        <div className="flex items-center gap-1.5 bg-bg-card border border-[var(--border-subtle)] p-1.5 rounded-xl overflow-x-auto scrollbar-none font-ui text-sm">
          <button
            onClick={() => setActiveSection('hadith')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeSection === 'hadith'
                ? 'bg-accent-gold text-bg-primary font-semibold'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>Hadith & Tafsir</span>
          </button>

          <button
            onClick={() => setActiveSection('arabic')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeSection === 'arabic'
                ? 'bg-accent-gold text-bg-primary font-semibold'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>Arabic & Tajweed</span>
          </button>

          <button
            onClick={() => setActiveSection('shamail')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeSection === 'shamail'
                ? 'bg-accent-gold text-bg-primary font-semibold'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            <Heart className="w-4 h-4" />
            <span>Prophetic Character</span>
          </button>

          <button
            onClick={() => setActiveSection('saved')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeSection === 'saved'
                ? 'bg-accent-gold text-bg-primary font-semibold'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            <Bookmark className="w-4 h-4" />
            <span>Saved & Journal</span>
            {savedItems.length > 0 && (
              <span className="tabular-nums text-xs font-semibold opacity-80">
                ({savedItems.length})
              </span>
            )}
          </button>
        </div>
      </div>

      {!isOnline && (
        <div className="p-4 rounded-xl bg-amber-950/30 border border-amber-500/35 text-text-primary font-ui text-sm flex items-center gap-3">
          <WifiOff className="w-4 h-4 text-amber-400 shrink-0" />
          <span>Offline reading active — Hadith, Tafsir, Arabic lessons, and Shama’il remain available.</span>
        </div>
      )}

      {/* SECTION 1: HADITH & TAFSIR */}
      {activeSection === 'hadith' && (
        <div className="space-y-6">
          <div className="space-y-3">
            <div className="flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-5 h-5 text-text-muted absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by keyword, book, or topic (e.g. Bukhari, patience, intention)..."
                  className="w-full bg-bg-card border border-[var(--border-subtle)] rounded-xl pl-12 pr-4 py-3 text-base text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent-gold font-ui"
                />
              </div>

              <div className="flex items-center gap-1 bg-bg-card border border-[var(--border-subtle)] p-1 rounded-xl shrink-0 self-start md:self-auto font-ui text-sm">
                {(['All', 'Hadith', 'Tafsir'] as const).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setSelectedType(tab)}
                    className={`px-4 py-2 rounded-lg font-medium transition-colors cursor-pointer ${
                      selectedType === tab
                        ? 'bg-accent-gold text-bg-primary font-semibold'
                        : 'text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none font-ui text-sm">
              <span className="text-text-muted mr-1 shrink-0">Topic:</span>
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-lg font-medium transition-colors whitespace-nowrap border cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-accent-gold text-bg-primary border-accent-gold font-semibold'
                      : 'bg-bg-card text-text-secondary border-[var(--border-subtle)] hover:border-accent-gold/40'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-5">
            {filteredItems.map((item) => {
              const isSaved = savedItems.includes(item.id);
              return (
                <OrnamentedCard key={item.id} className="p-6 sm:p-8 space-y-5">
                  <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
                    <div className="font-ui text-sm font-medium text-accent-gold">
                      {item.type} · {item.category}
                      {item.grading && (
                        <span className="text-text-muted font-normal"> · {item.grading}</span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleShare(item)}
                        className="p-2 text-text-secondary hover:text-accent-gold rounded-lg hover:bg-bg-inset transition-colors border border-[var(--border-subtle)] cursor-pointer"
                        title="Copy text & citation"
                      >
                        {copiedId === item.id ? (
                          <Check className="w-4 h-4 text-accent-gold" />
                        ) : (
                          <Share2 className="w-4 h-4" />
                        )}
                      </button>
                      <button
                        onClick={() => toggleSaved(item.id)}
                        className={`p-2 rounded-lg transition-colors border cursor-pointer ${
                          isSaved
                            ? 'text-accent-gold bg-accent-gold/15 border-accent-gold/50'
                            : 'text-text-secondary hover:text-accent-gold hover:bg-bg-inset border-[var(--border-subtle)]'
                        }`}
                        title={isSaved ? 'Remove from saved' : 'Save item'}
                      >
                        {isSaved ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <h3 className="text-2xl font-display font-semibold text-text-primary">
                    {item.title}
                  </h3>

                  {item.arabicExcerpt && (
                    <div className="text-right text-2xl sm:text-3xl font-arabic text-accent-gold leading-[2.2]" dir="rtl">
                      {item.arabicExcerpt}
                    </div>
                  )}

                  <BorderedSubPanel className="text-lg leading-relaxed text-text-primary italic max-w-3xl">
                    “{item.excerpt}”
                  </BorderedSubPanel>

                  <div className="font-ui text-sm text-text-muted flex items-center justify-between gap-2 flex-wrap">
                    <span>Source: {item.source}</span>
                    {item.bookNumber && <span>{item.bookNumber}</span>}
                  </div>

                  <div className="space-y-2 max-w-3xl">
                    <div className="font-ui text-sm font-semibold text-accent-gold">
                      Meaning & Context
                    </div>
                    <p className="text-base sm:text-lg text-text-secondary leading-relaxed">
                      {item.explanation}
                    </p>
                  </div>

                  {item.practicalReflection && (
                    <BorderedSubPanel className="max-w-3xl space-y-1">
                      <span className="font-ui font-semibold text-accent-gold text-sm block">
                        Practice for Today
                      </span>
                      <p className="text-base text-text-primary leading-relaxed">
                        {item.practicalReflection}
                      </p>
                    </BorderedSubPanel>
                  )}
                </OrnamentedCard>
              );
            })}

            {filteredItems.length === 0 && (
              <div className="text-center py-14 text-text-secondary bg-bg-card rounded-2xl border border-[var(--border-subtle)]">
                <BookOpen className="w-10 h-10 mx-auto text-accent-gold/50 mb-3" />
                <p className="text-xl font-display font-semibold text-text-primary">No matching records found</p>
                <p className="text-base text-text-muted mt-1">Try another keyword or clear the filter.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 2: QURANIC ARABIC & TAJWEED */}
      {activeSection === 'arabic' && <LearnView />}

      {/* SECTION 3: PROPHETIC CHARACTER */}
      {activeSection === 'shamail' && (
        <div className="space-y-7">
          <OrnamentedCard className="p-7 space-y-3">
            <div className="font-ui text-sm font-medium text-accent-gold flex items-center gap-2">
              <Heart className="w-4 h-4" />
              <span>Ash-Shama’il al-Muhammadiyyah · Living Example</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-display font-semibold text-text-primary">
              “His Character Was the Quran” (كَانَ خُلُقُهُ الْقُرْآنَ)
            </h2>
            <p className="text-base sm:text-lg text-text-secondary leading-relaxed max-w-3xl">
              Recorded by Imam at-Tirmidhi, Imam al-Bukhari, and Imam Muslim — every interaction, moment of patience, and family kindness from authentic eyewitness testimony.
            </p>
          </OrnamentedCard>

          <div className="relative">
            <Search className="w-5 h-5 text-text-muted absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={shamailSearch}
              onChange={(e) => setShamailSearch(e.target.value)}
              placeholder="Search prophetic conduct (e.g. listening, anger, children, grief, humility)..."
              className="w-full bg-bg-card border border-[var(--border-subtle)] rounded-xl pl-12 pr-4 py-3 text-base text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent-gold font-ui"
            />
          </div>

          <div className="space-y-6">
            {filteredShamail.map((b) => (
              <OrnamentedCard key={b.id} className="p-7 sm:p-9 space-y-6">
                <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
                  <div className="space-y-1">
                    <span className="font-ui text-sm font-medium text-accent-gold">
                      Prophetic Character
                    </span>
                    <h3 className="text-2xl font-display font-semibold text-text-primary">
                      {b.themeTitle}
                    </h3>
                    <div className="font-arabic text-xl text-accent-gold">{b.arabicTitle}</div>
                  </div>

                  <button
                    onClick={() => handleShareShamail(b)}
                    className="p-2.5 text-text-secondary hover:text-accent-gold rounded-xl hover:bg-bg-inset transition-colors border border-[var(--border-subtle)] shrink-0 cursor-pointer"
                    title="Copy Prophetic Reflection"
                  >
                    {copiedShamailId === b.id ? (
                      <Check className="w-4 h-4 text-accent-gold" />
                    ) : (
                      <Share2 className="w-4 h-4" />
                    )}
                  </button>
                </div>

                <div className="space-y-2 max-w-3xl">
                  <div className="font-ui text-sm font-semibold text-accent-gold flex items-center gap-2">
                    <Feather className="w-4 h-4" />
                    <span>How He ﷺ Conducted Himself</span>
                  </div>
                  <p className="text-lg text-text-primary leading-relaxed">
                    {b.propheticBehavior}
                  </p>
                </div>

                <BorderedSubPanel className="space-y-2 max-w-3xl">
                  <div className="font-ui text-sm text-text-muted flex items-center justify-between flex-wrap gap-2">
                    <span>Companion Testimony · {b.narratorCompanion}</span>
                    <span>{b.hadithCitation}</span>
                  </div>
                  <p className="text-lg leading-relaxed text-text-primary italic">
                    “{b.hadithNarrative}”
                  </p>
                </BorderedSubPanel>

                <div className="p-5 rounded-xl bg-bg-inset border border-[var(--border-subtle)] space-y-2 max-w-3xl">
                  <div className="flex items-center justify-between font-ui text-sm font-semibold text-accent-gold">
                    <span>Quranic Anchor</span>
                    <span>{b.quranicFoundation.surahCitation}</span>
                  </div>
                  <div className="text-right text-2xl font-arabic text-accent-gold leading-[2.2]" dir="rtl">
                    {b.quranicFoundation.verseText}
                  </div>
                  <p className="text-base text-text-secondary italic">
                    “{b.quranicFoundation.translation}”
                  </p>
                </div>

                <div className="space-y-2 max-w-3xl pt-1">
                  <div className="font-ui text-sm font-semibold text-accent-gold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Walk in His Footsteps Today</span>
                  </div>
                  <p className="text-base sm:text-lg text-text-primary leading-relaxed">
                    {b.dailyActionablePractice}
                  </p>
                  <p className="text-base text-text-muted italic pt-1">
                    Contemplation: {b.reflectionQuestion}
                  </p>
                </div>
              </OrnamentedCard>
            ))}

            {filteredShamail.length === 0 && (
              <div className="text-center py-14 text-text-secondary bg-bg-card rounded-2xl border border-[var(--border-subtle)]">
                <Heart className="w-10 h-10 mx-auto text-accent-gold/50 mb-3" />
                <p className="text-xl font-display font-semibold text-text-primary">No results match search</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 4: SAVED ITEMS & JOURNAL */}
      {activeSection === 'saved' && (
        <SavedView
          onOpenSurah={onOpenSurah || (() => {})}
          onNavigate={onNavigate || (() => {})}
        />
      )}
    </div>
  );
}
