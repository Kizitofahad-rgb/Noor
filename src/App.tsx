import { useState, useEffect } from 'react';
import { NoorProvider } from './context/NoorContext';
import { AuthProvider } from './context/AuthContext';
import { Navbar, type TabKey } from './components/Navbar';
import { HomeView } from './components/views/HomeView';
import { SunnahView } from './components/views/SunnahView';
import { QuranView } from './components/views/QuranView';
import { StoriesView } from './components/views/StoriesView';
import { LibraryView } from './components/views/LibraryView';
import { ReelsView } from './components/views/ReelsView';
import { LearnView } from './components/views/LearnView';
import { SavedView } from './components/views/SavedView';
import { ProfileView } from './components/views/ProfileView';
import { AuthModal } from './components/AuthModal';
import { ShareNoorModal } from './components/ShareNoorModal';
import { AudioPlayerBar, type ActiveAudioState } from './components/AudioPlayerBar';
import { ReciterSelector } from './components/ReciterSelector';
import { SurahDeepDiveModal } from './components/SurahDeepDiveModal';
import { ThemeSelectorModal } from './components/ThemeSelectorModal';
import { NotificationSettingsModal } from './components/NotificationSettingsModal';
import { useNoor } from './context/NoorContext';
import { NotificationProvider, useNotifications } from './context/NotificationContext';
import { startDevotionalScheduler, stopDevotionalScheduler } from './lib/devotionalScheduler';
import { surahs, type Surah } from './lib/content';

const VALID_TABS: TabKey[] = ['home', 'sunnah', 'quran', 'stories', 'library', 'reels', 'learn', 'saved', 'profile'];

function parseDeepLinkFromUrl(urlStr?: string): {
  tab?: TabKey;
  surahNum?: number;
  verseNum?: number;
  storyId?: string;
} {
  try {
    const parsed = urlStr
      ? new URL(urlStr, window.location.origin)
      : new URL(window.location.href);
    const rawTab = parsed.searchParams.get('tab') as TabKey | null;
    const rawSurah = parsed.searchParams.get('surah');
    const rawVerse = parsed.searchParams.get('verse');
    const rawStory = parsed.searchParams.get('story');
    const surahNum = rawSurah ? parseInt(rawSurah, 10) : undefined;
    const verseNum = rawVerse ? parseInt(rawVerse, 10) : undefined;
    return {
      tab: rawTab && VALID_TABS.includes(rawTab) ? rawTab : undefined,
      surahNum: surahNum && !Number.isNaN(surahNum) ? surahNum : undefined,
      verseNum: verseNum && !Number.isNaN(verseNum) && verseNum > 0 ? verseNum : undefined,
      storyId: rawStory ? rawStory.trim() : undefined,
    };
  } catch {
    return {};
  }
}

function NoorApp() {
  const { appTheme, recordSectionVisit } = useNoor();
  const { openModal: openNotificationModal } = useNotifications();
  const [activeTab, setActiveTab] = useState<TabKey>(() => {
    const { tab } = parseDeepLinkFromUrl();
    if (tab === 'saved' || tab === 'learn') return 'library';
    return tab || 'home';
  });
  const [activeAudio, setActiveAudio] = useState<ActiveAudioState | null>(null);
  const [isAudioSettingsOpen, setIsAudioSettingsOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isThemeModalOpen, setIsThemeModalOpen] = useState(false);
  const [selectedSurahForDive, setSelectedSurahForDive] = useState<Surah | null>(() => {
    const { surahNum } = parseDeepLinkFromUrl();
    return surahNum ? surahs.find((s) => s.number === surahNum) || null : null;
  });
  const [selectedSurahInitialVerse, setSelectedSurahInitialVerse] = useState<number | undefined>(() => {
    const { verseNum } = parseDeepLinkFromUrl();
    return verseNum;
  });
  const [selectedStoryId, setSelectedStoryId] = useState<string | undefined>(() => {
    const { storyId } = parseDeepLinkFromUrl();
    return storyId;
  });
  const [libraryInitialSection, setLibraryInitialSection] = useState<'hadith' | 'arabic' | 'shamail' | 'saved'>(() => {
    const { tab } = parseDeepLinkFromUrl();
    if (tab === 'saved') return 'saved';
    if (tab === 'learn') return 'arabic';
    return 'hadith';
  });

  // Listen for Service Worker notification clicks & browser history navigation
  useEffect(() => {
    const applyDeepLink = (urlStr?: string) => {
      const { tab, surahNum, verseNum, storyId } = parseDeepLinkFromUrl(urlStr);
      if (tab === 'saved') {
        setLibraryInitialSection('saved');
        setActiveTab('library');
      } else if (tab === 'learn') {
        setLibraryInitialSection('arabic');
        setActiveTab('library');
      } else if (tab) {
        setActiveTab(tab);
      }
      if (surahNum) {
        const found = surahs.find((s) => s.number === surahNum);
        if (found) {
          setSelectedSurahForDive(found);
          setSelectedSurahInitialVerse(verseNum);
        }
      }
      if (storyId) {
        setSelectedStoryId(storyId);
      }
    };

    const handleSwMessage = (event: MessageEvent) => {
      if (event.data && event.data.type === 'NOOR_NAVIGATE' && event.data.url) {
        applyDeepLink(event.data.url);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };

    const handlePopState = () => applyDeepLink();

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handleSwMessage);
    }
    window.addEventListener('popstate', handlePopState);

    return () => {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleSwMessage);
      }
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  // Record meaningful wisdom exploration once per section per day
  useEffect(() => {
    const sectionMap: Partial<Record<TabKey, { category: 'quran' | 'wisdom' | 'story' | 'study' | 'reminder'; label: string }>> = {
      home: { category: 'wisdom', label: 'Daily Inspiration' },
      sunnah: { category: 'wisdom', label: 'Prophetic Sunnah' },
      quran: { category: 'quran', label: 'Quran Sanctuary' },
      stories: { category: 'story', label: 'Prophetic Stories' },
      library: { category: 'study', label: 'Hadith & Arabic Library' },
      learn: { category: 'study', label: 'Arabic Study' },
      reels: { category: 'reminder', label: 'Faith Reminders' },
    };
    const info = sectionMap[activeTab];
    if (info) {
      recordSectionVisit(activeTab, info.category, info.label);
    }
  }, [activeTab, recordSectionVisit]);

  // Start background prayer and devotional notifications scheduler
  useEffect(() => {
    startDevotionalScheduler();
    return () => {
      stopDevotionalScheduler();
    };
  }, []);

  const handlePlayAudio = (state: ActiveAudioState) => {
    setActiveAudio(state);
  };

  const handleOpenSurah = (surah: Surah, verseNumber?: number) => {
    setSelectedSurahInitialVerse(verseNumber);
    setSelectedSurahForDive(surah);
  };

  const handleNavigate = (tab: any, options?: { storyId?: string }) => {
    if (options?.storyId) {
      setSelectedStoryId(options.storyId);
    }
    if (tab === 'saved') {
      setLibraryInitialSection('saved');
      setActiveTab('library');
    } else if (tab === 'learn') {
      setLibraryInitialSection('arabic');
      setActiveTab('library');
    } else {
      setActiveTab(tab);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const activeThemeSection =
    appTheme === 'dynamic'
      ? activeTab
      : appTheme === 'emerald'
      ? 'quran'
      : appTheme === 'ochre'
      ? 'stories'
      : appTheme === 'sapphire'
      ? 'library'
      : appTheme === 'jade'
      ? 'learn'
      : appTheme === 'amethyst'
      ? 'reels'
      : appTheme === 'rosewood'
      ? 'saved'
      : appTheme === 'gold'
      ? 'profile'
      : appTheme;

  useEffect(() => {
    document.documentElement.setAttribute('data-section', activeThemeSection);
    document.body.setAttribute('data-section', activeThemeSection);
  }, [activeThemeSection]);

  return (
    <div
      data-section={activeThemeSection}
      className="min-h-screen bg-bg-primary text-text-primary flex flex-col font-editorial selection:bg-accent-gold/25 selection:text-text-primary pb-24 md:pb-20 transition-colors duration-300"
    >
      {/* Top Navigation */}
      <Navbar
        activeTab={activeTab}
        onSelectTab={handleNavigate}
        onOpenAudioSettings={() => setIsAudioSettingsOpen(true)}
        onOpenShareModal={() => setIsShareModalOpen(true)}
        onOpenThemeModal={() => setIsThemeModalOpen(true)}
        onOpenNotificationModal={openNotificationModal}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-5 sm:px-8 pt-8 sm:pt-10">
        {activeTab === 'home' && (
          <HomeView
            onNavigate={handleNavigate}
            onOpenSurah={handleOpenSurah}
            onPlayAudio={handlePlayAudio}
          />
        )}

        {activeTab === 'sunnah' && (
          <SunnahView
            onNavigate={handleNavigate}
            onOpenSurah={handleOpenSurah}
          />
        )}

        {activeTab === 'quran' && (
          <QuranView
            onOpenSurah={handleOpenSurah}
            onPlayAudio={handlePlayAudio}
            onOpenAudioSettings={() => setIsAudioSettingsOpen(true)}
          />
        )}

        {activeTab === 'stories' && (
          <StoriesView
            initialStoryId={selectedStoryId}
            onOpenSurah={handleOpenSurah}
            onNavigate={handleNavigate}
            onOpenShareModal={() => setIsShareModalOpen(true)}
          />
        )}

        {activeTab === 'library' && (
          <LibraryView
            initialSection={libraryInitialSection}
            onOpenSurah={handleOpenSurah}
            onNavigate={handleNavigate}
          />
        )}

        {activeTab === 'reels' && <ReelsView />}

        {activeTab === 'learn' && (
          <LibraryView
            initialSection="arabic"
            onOpenSurah={handleOpenSurah}
            onNavigate={handleNavigate}
          />
        )}

        {activeTab === 'saved' && (
          <LibraryView
            initialSection="saved"
            onOpenSurah={handleOpenSurah}
            onNavigate={handleNavigate}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileView
            onOpenSurah={handleOpenSurah}
            onNavigate={handleNavigate}
            onOpenShareModal={() => setIsShareModalOpen(true)}
          />
        )}
      </main>

      {/* Floating Recitation Audio Player Bar */}
      <AudioPlayerBar
        audioState={activeAudio}
        onClose={() => setActiveAudio(null)}
        onOpenSettings={() => setIsAudioSettingsOpen(true)}
      />

      {/* Surah Deep Dive Study Guide Modal */}
      {selectedSurahForDive && (
        <SurahDeepDiveModal
          surah={selectedSurahForDive}
          initialVerseNumber={selectedSurahInitialVerse}
          onClose={() => {
            setSelectedSurahForDive(null);
            setSelectedSurahInitialVerse(undefined);
          }}
          onPlayAudio={handlePlayAudio}
        />
      )}

      {/* Audio Settings & Reciter Selector Modal */}
      {isAudioSettingsOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-bg-card rounded-2xl max-w-md w-full shadow-2xl border border-accent-gold overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <ReciterSelector onClose={() => setIsAudioSettingsOpen(false)} />
          </div>
        </div>
      )}

      {/* Authentication Modal (Sign In & Sign Up) */}
      <AuthModal />

      {/* Share Noor Dialog (Web Share & PWA Install) */}
      <ShareNoorModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
      />

      {/* Global Theme Selector Modal */}
      <ThemeSelectorModal
        isOpen={isThemeModalOpen}
        onClose={() => setIsThemeModalOpen(false)}
      />

      {/* Phone Push Notifications Modal */}
      <NotificationSettingsModal />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <NoorProvider>
        <NotificationProvider>
          <NoorApp />
        </NotificationProvider>
      </NoorProvider>
    </AuthProvider>
  );
}
