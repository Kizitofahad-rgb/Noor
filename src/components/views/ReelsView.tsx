import { useState } from 'react';
import {
  Heart,
  Share2,
  PlusCircle,
  CheckCircle2,
  Clock,
  User,
  ExternalLink,
  ShieldCheck,
  X,
  Play,
  Bookmark,
  BookmarkCheck,
  Search,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';
import { useNoor } from '@/context/NoorContext';
import { useAuth } from '@/context/AuthContext';
import { OrnamentedCard, BorderedSubPanel, SectionDivider } from '../Ornamentation';

export function ReelsView() {
  const { user, openAuthModal, submitUserReel } = useAuth();
  const {
    reels,
    likedReels,
    toggleLikeReel,
    addSubmittedReel,
    pendingReels,
    approveReel,
    savedItems,
    toggleSaved,
    isLoadingReels,
    fetchReels,
    reelsSource,
  } = useNoor();

  const [activeFilter, setActiveFilter] = useState<string>('All');
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [showAdminQueue, setShowAdminQueue] = useState(false);
  const [submissionSuccess, setSubmissionSuccess] = useState(false);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [searchTopic, setSearchTopic] = useState('');
  const [activeSearchPreset, setActiveSearchPreset] = useState<string>('Islamic reminder short');

  const [failedVideos, setFailedVideos] = useState<Record<string, boolean>>({});

  const [formTitle, setFormTitle] = useState('');
  const [formSpeaker, setFormSpeaker] = useState('');
  const [formTopic, setFormTopic] = useState('');
  const [formQuote, setFormQuote] = useState('');
  const [formYoutubeUrl, setFormYoutubeUrl] = useState('');
  const [formCategory, setFormCategory] = useState<
    "Qur'an" | 'Remembrance' | 'Overcoming Grief' | 'Prayer & Peace' | 'Character'
  >("Qur'an");

  const categories = ['All', "Qur'an", 'Remembrance', 'Overcoming Grief', 'Prayer & Peace', 'Character'];

  const searchPresets = [
    { label: 'QURAN is LIFE', query: '@quranislife__' },
    { label: "Qur'an Recitation", query: 'Quran recitation short' },
    { label: 'Islamic Reminders', query: 'Islamic reminder short' },
    { label: 'Tawakkul & Trust', query: 'reliance on Allah short' },
    { label: 'Night Prayer', query: 'Tahajjud reminder short' },
  ];

  const filteredReels = reels.filter(
    (r) => activeFilter === 'All' || r.category === activeFilter
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchTopic.trim()) return;
    setActiveSearchPreset(searchTopic.trim());
    fetchReels(searchTopic.trim());
  };

  const handleSelectPreset = (presetQuery: string) => {
    setActiveSearchPreset(presetQuery);
    setSearchTopic('');
    fetchReels(presetQuery);
  };

  const markVideoFailed = (id: string) => {
    setFailedVideos((prev) => ({ ...prev, [id]: true }));
  };

  const resetVideoFailed = (id: string) => {
    setFailedVideos((prev) => {
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
  };

  const handleSubmitReel = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmissionError(null);
    if (!formTitle.trim() || !formSpeaker.trim() || !formQuote.trim()) return;

    if (!user) {
      openAuthModal('login');
      return;
    }

    let ytId: string | undefined = undefined;
    const rawUrl = formYoutubeUrl.trim();
    if (rawUrl) {
      try {
        const parsed = new URL(rawUrl);
        const host = parsed.hostname.toLowerCase();
        const allowedHosts = new Set([
          'youtube.com',
          'www.youtube.com',
          'm.youtube.com',
          'youtu.be',
          'www.youtube-nocookie.com',
        ]);
        if (parsed.protocol !== 'https:' || !allowedHosts.has(host) || parsed.username || parsed.password) {
          setSubmissionError('Please enter a valid HTTPS YouTube URL (youtube.com or youtu.be).');
          return;
        }
        if (host === 'youtu.be') {
          ytId = parsed.pathname.slice(1).split('/')[0];
        } else {
          ytId = parsed.searchParams.get('v') || undefined;
        }
      } catch {
        setSubmissionError('Please enter a valid HTTPS YouTube URL (e.g. https://www.youtube.com/watch?v=...).');
        return;
      }
    }

    const finalUrl = rawUrl || `https://www.youtube.com/watch?v=${ytId || '_PiLcpSPfmQ'}`;
    const saved = await submitUserReel(
      finalUrl,
      `${formTitle.trim()} (${formSpeaker.trim()}): ${formQuote.trim()}`
    );

    if (!saved) {
      setSubmissionError('Unable to submit reel. Please check your HTTPS YouTube link and try again.');
      return;
    }

    addSubmittedReel({
      title: formTitle.trim(),
      speaker: formSpeaker.trim(),
      topic: formTopic.trim() || 'Faith Reminder',
      quote: formQuote.trim(),
      duration: '2:30',
      category: formCategory,
      youtubeId: ytId,
      featuredAyah: 'Quran 2:186',
    });

    setFormTitle('');
    setFormSpeaker('');
    setFormTopic('');
    setFormQuote('');
    setFormYoutubeUrl('');
    setSubmissionSuccess(true);
    setTimeout(() => {
      setSubmissionSuccess(false);
      setIsSubmitModalOpen(false);
    }, 2000);
  };

  return (
    <div className="space-y-8 max-w-5xl mx-auto pb-16 text-text-primary">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-3xl sm:text-4xl font-display font-semibold text-text-primary">
            Faith Reminders
          </h1>
          <p className="text-text-secondary text-base sm:text-lg max-w-2xl leading-relaxed">
            Short, heart-centered recitations and video reflections curated for quiet contemplation.
          </p>
        </div>

        <div className="flex items-center gap-2.5 font-ui">
          <button
            onClick={() => setShowAdminQueue(!showAdminQueue)}
            className={`px-4 py-2.5 rounded-xl text-sm flex items-center gap-2 transition-colors border font-medium cursor-pointer whitespace-nowrap ${
              showAdminQueue
                ? 'bg-accent-gold/15 text-accent-gold border-accent-gold'
                : 'bg-bg-card text-text-secondary border-[var(--border-subtle)] hover:text-text-primary'
            }`}
          >
            <ShieldCheck className="w-4 h-4 text-accent-gold" />
            <span>Queue ({pendingReels.length})</span>
          </button>

          <button
            onClick={() => {
              if (!user) {
                openAuthModal('login');
              } else {
                setIsSubmitModalOpen(true);
              }
            }}
            className="px-4 py-2.5 rounded-xl bg-accent-gold hover:bg-accent-gold-dim text-bg-primary text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Submit Reminder</span>
          </button>
        </div>
      </div>

      {/* Search & Preset Filters */}
      <OrnamentedCard className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <form onSubmit={handleSearchSubmit} className="relative flex-1 font-ui">
            <Search className="w-5 h-5 text-text-muted absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTopic}
              onChange={(e) => setSearchTopic(e.target.value)}
              placeholder="Search video reflections (e.g. Quran recitation, patience sabr, tahajjud)..."
              className="w-full bg-bg-inset border border-[var(--border-subtle)] rounded-xl pl-12 pr-24 py-3 text-base text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent-gold"
            />
            <button
              type="submit"
              disabled={isLoadingReels}
              className="absolute right-2 top-1/2 -translate-y-1/2 px-4 py-1.5 bg-accent-gold text-bg-primary rounded-lg text-sm font-semibold hover:bg-accent-gold-dim disabled:opacity-50 transition-colors cursor-pointer"
            >
              Search
            </button>
          </form>

          <button
            onClick={() => fetchReels(activeSearchPreset)}
            disabled={isLoadingReels}
            className="px-4 py-3 rounded-xl bg-bg-inset hover:bg-bg-primary text-text-primary border border-[var(--border-subtle)] text-sm font-ui font-medium flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
            title="Refresh video reflections"
          >
            <RefreshCw className={`w-4 h-4 text-accent-gold ${isLoadingReels ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none font-ui text-sm">
          <span className="text-text-muted shrink-0">Topics:</span>
          {searchPresets.map((preset) => {
            const isSelected = activeSearchPreset === preset.query;
            return (
              <button
                key={preset.query}
                onClick={() => handleSelectPreset(preset.query)}
                className={`px-3.5 py-1.5 rounded-lg whitespace-nowrap transition-colors border font-medium cursor-pointer shrink-0 ${
                  isSelected
                    ? 'bg-accent-gold text-bg-primary font-semibold border-accent-gold'
                    : 'bg-bg-inset text-text-secondary border-[var(--border-subtle)] hover:text-text-primary'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between font-ui text-xs text-text-muted">
          <span>
            {isLoadingReels
              ? 'Loading curated reminders...'
              : `${filteredReels.length} reminders available`}
          </span>
          {reelsSource && <span>Source: {reelsSource}</span>}
        </div>
      </OrnamentedCard>

      {/* Admin Moderation Drawer */}
      {showAdminQueue && (
        <OrnamentedCard className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-accent-gold" />
              <h3 className="font-display font-semibold text-text-primary text-xl">
                Moderation Queue ({pendingReels.length} pending)
              </h3>
            </div>
            <span className="font-ui text-xs text-text-muted">Reviewed before publication</span>
          </div>

          {pendingReels.length === 0 ? (
            <BorderedSubPanel className="text-base text-text-secondary text-center py-5">
              All submissions have been reviewed.
            </BorderedSubPanel>
          ) : (
            <div className="space-y-3">
              {pendingReels.map((item) => (
                <div
                  key={item.id}
                  className="bg-bg-inset p-4 rounded-xl border border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="font-display font-semibold text-text-primary text-lg">
                      {item.title}
                    </div>
                    <div className="font-ui text-sm text-text-muted">
                      {item.speaker} · {item.topic} · {item.category}
                    </div>
                    <p className="text-base text-text-secondary italic">“{item.quote}”</p>
                  </div>
                  <button
                    onClick={() => approveReel(item.id)}
                    className="px-4 py-2 rounded-xl bg-accent-gold hover:bg-accent-gold-dim text-bg-primary font-ui text-sm font-semibold flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Approve</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </OrnamentedCard>
      )}

      {/* Category Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none font-ui text-sm">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setActiveFilter(cat)}
            className={`px-4 py-2 rounded-xl font-medium whitespace-nowrap transition-colors border cursor-pointer shrink-0 ${
              activeFilter === cat
                ? 'bg-accent-gold text-bg-primary font-semibold border-accent-gold'
                : 'bg-bg-card border-[var(--border-subtle)] text-text-secondary hover:text-text-primary'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Reels Feed */}
      <div className="space-y-6">
        {filteredReels.map((reel) => {
          const isLiked = likedReels.includes(reel.id);
          const isSaved = savedItems.includes(`reel-${reel.id}`);
          const hasFailed = failedVideos[reel.id];

          return (
            <OrnamentedCard
              key={reel.id}
              className="overflow-hidden flex flex-col md:flex-row p-0"
            >
              <div className="md:w-7/12 bg-black flex items-center justify-center relative min-h-[340px] border-b md:border-b-0 md:border-r border-[var(--border-subtle)]">
                {reel.youtubeId && !hasFailed ? (
                  <iframe
                    className="w-full h-full min-h-[340px] border-0"
                    src={`https://www.youtube.com/embed/${reel.youtubeId}`}
                    title={reel.title}
                    allow="autoplay; encrypted-media"
                    allowFullScreen
                    onError={() => markVideoFailed(reel.id)}
                  />
                ) : (
                  <div className="p-8 text-center bg-bg-inset text-text-primary w-full h-full min-h-[340px] flex flex-col items-center justify-center space-y-4">
                    <AlertCircle className="w-8 h-8 text-accent-gold" />
                    <div className="max-w-xs space-y-1">
                      <h4 className="font-display font-semibold text-text-primary text-lg">
                        Open Directly on YouTube
                      </h4>
                      <p className="text-sm text-text-secondary">
                        This creator restricts embedded playback outside YouTube.
                      </p>
                    </div>
                    <div className="flex items-center gap-3 font-ui">
                      <a
                        href={`https://www.youtube.com/watch?v=${reel.youtubeId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-accent-gold hover:bg-accent-gold-dim text-bg-primary text-sm font-semibold transition-colors"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        <span>Watch on YouTube</span>
                        <ExternalLink className="w-4 h-4" />
                      </a>
                      {hasFailed && (
                        <button
                          onClick={() => resetVideoFailed(reel.id)}
                          className="text-sm text-text-secondary hover:text-accent-gold underline cursor-pointer"
                        >
                          Retry
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="p-6 sm:p-7 md:w-5/12 flex flex-col justify-between space-y-5">
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2 font-ui text-sm">
                    <span className="font-semibold text-accent-gold">{reel.category}</span>
                    <span className="text-text-muted flex items-center gap-1.5 tabular-nums">
                      <Clock className="w-4 h-4 text-accent-gold" />
                      {reel.duration}
                    </span>
                  </div>

                  <h3 className="text-xl sm:text-2xl font-display font-semibold text-text-primary leading-snug">
                    {reel.title}
                  </h3>

                  <div className="flex items-center gap-2 font-ui text-sm text-text-secondary flex-wrap">
                    <User className="w-4 h-4 text-accent-gold" />
                    <span className="font-semibold text-text-primary">{reel.speaker}</span>
                    <span className="text-text-muted">·</span>
                    <span>{reel.topic}</span>
                  </div>

                  <BorderedSubPanel className="text-base italic leading-relaxed text-text-primary">
                    “{reel.quote}”
                  </BorderedSubPanel>

                  {reel.featuredAyah && (
                    <div className="font-ui text-sm text-text-secondary">
                      <span className="font-semibold text-accent-gold mr-1.5">Reference:</span>
                      {reel.featuredAyah}
                    </div>
                  )}

                  {reel.youtubeId && (
                    <a
                      href={`https://www.youtube.com/watch?v=${reel.youtubeId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 font-ui text-sm text-accent-gold hover:underline font-semibold"
                    >
                      <span>Watch full video on YouTube</span>
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}
                </div>

                <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between font-ui">
                  <div className="flex items-center gap-2.5">
                    <button
                      onClick={() => toggleLikeReel(reel.id)}
                      className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium transition-colors border cursor-pointer ${
                        isLiked
                          ? 'bg-accent-gold/15 text-accent-gold border-accent-gold'
                          : 'bg-bg-inset text-text-secondary border-[var(--border-subtle)] hover:text-text-primary'
                      }`}
                    >
                      <Heart className={`w-4 h-4 text-accent-gold ${isLiked ? 'fill-current' : ''}`} />
                      <span className="tabular-nums">{reel.likesCount}</span>
                    </button>

                    <button
                      onClick={() => toggleSaved(`reel-${reel.id}`)}
                      className={`p-2.5 rounded-xl transition-colors border cursor-pointer ${
                        isSaved
                          ? 'text-accent-gold bg-accent-gold/15 border-accent-gold'
                          : 'text-text-muted border-[var(--border-subtle)] hover:text-accent-gold'
                      }`}
                      title="Bookmark"
                    >
                      {isSaved ? (
                        <BookmarkCheck className="w-4 h-4 text-accent-gold" />
                      ) : (
                        <Bookmark className="w-4 h-4" />
                      )}
                    </button>
                  </div>

                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(
                        `"${reel.quote}" — ${reel.speaker} (${
                          reel.youtubeId ? `https://www.youtube.com/watch?v=${reel.youtubeId}` : 'Shared via Noor'
                        })`
                      );
                    }}
                    className="p-2.5 text-text-secondary hover:text-accent-gold rounded-xl hover:bg-bg-inset transition-colors border border-[var(--border-subtle)] cursor-pointer"
                    title="Copy Quote and Link"
                  >
                    <Share2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </OrnamentedCard>
          );
        })}
      </div>

      {/* Submit Faith Reminder Modal */}
      {isSubmitModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-bg-card rounded-2xl max-w-lg w-full p-7 sm:p-8 shadow-2xl border border-[var(--border-subtle)] space-y-5 relative text-text-primary">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
              <div>
                <h3 className="text-xl font-display font-semibold text-text-primary">
                  Submit a Faith Reminder
                </h3>
                <p className="font-ui text-sm text-text-muted mt-0.5">
                  Reviewed by moderators before publication
                </p>
              </div>
              <button
                onClick={() => setIsSubmitModalOpen(false)}
                className="p-2 text-text-secondary hover:text-accent-gold rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {submissionSuccess ? (
              <div className="py-8 text-center space-y-2">
                <CheckCircle2 className="w-12 h-12 text-accent-gold mx-auto" />
                <h4 className="text-xl font-display font-semibold text-text-primary">
                  Submitted for Review
                </h4>
                <p className="text-base text-text-secondary">
                  Thank you for contributing a meaningful reflection.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmitReel} className="space-y-4 font-ui">
                {submissionError && (
                  <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-rose-200 text-sm flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <span>{submissionError}</span>
                  </div>
                )}
                <div>
                  <label className="text-sm font-semibold text-accent-gold block mb-1">
                    Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="e.g. Finding Peace in Night Prayer"
                    className="w-full bg-bg-inset border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-base text-text-primary focus:outline-none focus:border-accent-gold"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-sm font-semibold text-accent-gold block mb-1">
                      Speaker *
                    </label>
                    <input
                      type="text"
                      required
                      value={formSpeaker}
                      onChange={(e) => setFormSpeaker(e.target.value)}
                      placeholder="Speaker name"
                      className="w-full bg-bg-inset border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-base text-text-primary focus:outline-none focus:border-accent-gold"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-semibold text-accent-gold block mb-1">
                      Category
                    </label>
                    <select
                      value={formCategory}
                      onChange={(e) => setFormCategory(e.target.value as any)}
                      className="w-full bg-bg-inset border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-base text-text-primary focus:outline-none focus:border-accent-gold"
                    >
                      <option value="Remembrance">Remembrance</option>
                      <option value="Overcoming Grief">Overcoming Grief</option>
                      <option value="Prayer & Peace">Prayer & Peace</option>
                      <option value="Character">Character</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-sm font-semibold text-accent-gold block mb-1">
                    YouTube URL
                  </label>
                  <input
                    type="text"
                    value={formYoutubeUrl}
                    onChange={(e) => setFormYoutubeUrl(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="w-full bg-bg-inset border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-base text-text-primary focus:outline-none focus:border-accent-gold"
                  />
                </div>

                <div>
                  <label className="text-sm font-semibold text-accent-gold block mb-1">
                    Core Spiritual Quote *
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={formQuote}
                    onChange={(e) => setFormQuote(e.target.value)}
                    placeholder="Enter the key reflection or takeaway..."
                    className="w-full bg-bg-inset border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-base text-text-primary focus:outline-none focus:border-accent-gold"
                  />
                </div>

                <div className="pt-2 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsSubmitModalOpen(false)}
                    className="px-4 py-2 text-sm font-medium text-text-secondary hover:text-text-primary bg-bg-inset rounded-xl border border-[var(--border-subtle)] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-accent-gold hover:bg-accent-gold-dim text-bg-primary rounded-xl text-sm font-semibold cursor-pointer"
                  >
                    Submit
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      <SectionDivider />
    </div>
  );
}
