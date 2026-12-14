import React, { useState, useRef, useEffect } from 'react';
import {
  BookOpen,
  Bookmark,
  Volume2,
  Home,
  Sparkles,
  Film,
  Compass,
  User,
  Share2,
  Scroll,
  Palette,
  Bell,
  SlidersHorizontal,
  ChevronDown,
  Type,
  Download,
} from 'lucide-react';
import { useNoor, type TextScaleId } from '@/context/NoorContext';
import { useAuth } from '@/context/AuthContext';
import { useNotifications } from '@/context/NotificationContext';
import { usePWAInstall } from '@/hooks/usePWAInstall';
import { isJumuahBlessedWindow } from '@/lib/jumuahData';

export type TabKey = 'home' | 'sunnah' | 'quran' | 'stories' | 'library' | 'reels' | 'learn' | 'saved' | 'profile';

export function Navbar({
  activeTab,
  onSelectTab,
  onOpenAudioSettings,
  onOpenShareModal,
  onOpenThemeModal,
  onOpenNotificationModal,
}: {
  activeTab: TabKey;
  onSelectTab: (tab: TabKey) => void;
  onOpenAudioSettings: () => void;
  onOpenShareModal?: () => void;
  onOpenThemeModal?: () => void;
  onOpenNotificationModal?: () => void;
}) {
  const { savedItems, appTheme, textScale, setTextScale } = useNoor();
  const { user } = useAuth();
  const { isSubscribed, permission } = useNotifications();
  const { isInstallable, isInstalled, install } = usePWAInstall();

  const [isToolsOpen, setIsToolsOpen] = useState(false);
  const toolsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (toolsRef.current && !toolsRef.current.contains(e.target as Node)) {
        setIsToolsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsToolsOpen(false);
    };
    if (isToolsOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isToolsOpen]);

  const cycleTextScale = () => {
    const order: TextScaleId[] = ['comfortable', 'large', 'cinema'];
    const next = order[(order.indexOf(textScale) + 1) % order.length];
    setTextScale(next);
  };

  const textScaleLabel =
    textScale === 'cinema' ? 'Far-Distance (20px)' : textScale === 'large' ? 'Large (18px)' : 'Standard (16.5px)';

  const navItems: { key: TabKey; label: string; icon: React.ReactNode }[] = [
    { key: 'home', label: 'Today', icon: <Home className="w-4 h-4" /> },
    { key: 'sunnah', label: 'Sunnah', icon: <Sparkles className="w-4 h-4" /> },
    { key: 'quran', label: 'Quran', icon: <BookOpen className="w-4 h-4" /> },
    { key: 'stories', label: 'Stories', icon: <Scroll className="w-4 h-4" /> },
    { key: 'library', label: 'Library', icon: <Compass className="w-4 h-4" /> },
    { key: 'reels', label: 'Reels', icon: <Film className="w-4 h-4" /> },
    { key: 'profile', label: 'Profile', icon: <User className="w-4 h-4" /> },
  ];

  const desktopNavItems = navItems.filter((item) => item.key !== 'profile');

  return (
    <>
      {/* Clean Three-Zone Editorial Top Header */}
      <header className="sticky top-0 z-30 bg-bg-primary/95 backdrop-blur-md border-b border-[var(--border-subtle)] transition-colors duration-300">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Clean Brand Lockup */}
          <button
            onClick={() => onSelectTab('home')}
            className="flex items-center gap-3 cursor-pointer select-none group whitespace-nowrap shrink-0"
          >
            <div className="w-9 h-9 rounded-xl overflow-hidden border border-[var(--border-subtle)] bg-bg-card shrink-0">
              <img
                src="/noor_logo.jpg"
                alt="Noor"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
              />
            </div>
            <span className="font-display font-semibold text-text-primary text-2xl tracking-tight">
              Noor
            </span>
            {isJumuahBlessedWindow() && (
              <span className="hidden sm:inline font-ui text-xs font-medium text-accent-gold">
                · Jumu‘ah
              </span>
            )}
          </button>

          {/* Zone 2: Clean Typographic Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 lg:gap-7">
            {desktopNavItems.map((item) => {
              const isActive = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => onSelectTab(item.key)}
                  className={`relative py-2 font-ui text-sm lg:text-[15px] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? 'text-accent-gold font-semibold'
                      : 'text-text-secondary hover:text-text-primary font-medium'
                  }`}
                >
                  <span>{item.label}</span>
                  {isActive && (
                    <span className="absolute left-0 right-0 -bottom-[1px] h-[2px] bg-accent-gold rounded-full" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Compact Tools & Profile */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Instant Text Size Cycle Button */}
            <button
              onClick={cycleTextScale}
              title={`Reading text size: ${textScaleLabel} (Click to adjust)`}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-bg-card hover:bg-bg-inset border border-[var(--border-subtle)] text-text-secondary hover:text-text-primary font-ui text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              aria-label="Adjust reading text size"
            >
              <Type className="w-3.5 h-3.5 text-accent-gold" />
              <span className="tabular-nums">
                {textScale === 'cinema' ? 'Aa+' : textScale === 'large' ? 'Aa' : 'Aa-'}
              </span>
            </button>

            {/* Sanctuary Controls Menu */}
            <div className="relative" ref={toolsRef}>
              <button
                onClick={() => setIsToolsOpen(!isToolsOpen)}
                title="Sanctuary Preferences, Audio & Saved"
                className={`px-3 py-1.5 rounded-xl transition-colors flex items-center gap-1.5 border font-ui text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  isToolsOpen
                    ? 'bg-accent-gold/15 border-accent-gold text-accent-gold'
                    : 'bg-bg-card border-[var(--border-subtle)] hover:border-accent-gold/45 text-text-secondary hover:text-text-primary'
                }`}
                aria-expanded={isToolsOpen}
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-accent-gold" />
                <span className="hidden sm:inline">Menu</span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isToolsOpen ? 'rotate-180' : ''}`} />
              </button>

              {isToolsOpen && (
                <div className="absolute right-0 top-full mt-2 w-72 p-2 bg-bg-card border border-[var(--border-subtle)] rounded-2xl shadow-2xl z-50">
                  <div className="px-3 py-2 border-b border-[var(--border-subtle)] mb-1 flex items-center justify-between">
                    <span className="font-ui text-xs font-semibold text-text-primary">Sanctuary Settings</span>
                    <span className="font-ui text-xs text-text-muted capitalize">{appTheme}</span>
                  </div>

                  {onOpenThemeModal && (
                    <button
                      onClick={() => {
                        setIsToolsOpen(false);
                        onOpenThemeModal();
                      }}
                      className="w-full px-3 py-2.5 text-left rounded-xl hover:bg-bg-inset text-text-primary transition-colors flex items-center justify-between cursor-pointer"
                    >
                      <div className="flex items-center gap-3">
                        <Palette className="w-4 h-4 text-accent-gold shrink-0" />
                        <div>
                          <div className="font-ui text-sm font-medium">Theme & Text Size</div>
                          <div className="font-ui text-xs text-text-muted">{textScaleLabel}</div>
                        </div>
                      </div>
                      <span className="font-ui text-xs text-accent-gold font-medium">Edit</span>
                    </button>
                  )}

                  <button
                    onClick={() => {
                      setIsToolsOpen(false);
                      onOpenAudioSettings();
                    }}
                    className="w-full px-3 py-2.5 text-left rounded-xl hover:bg-bg-inset text-text-primary transition-colors flex items-center justify-between cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <Volume2 className="w-4 h-4 text-accent-gold shrink-0" />
                      <div>
                        <div className="font-ui text-sm font-medium">Recitation Audio</div>
                        <div className="font-ui text-xs text-text-muted">Qari & playback speed</div>
                      </div>
                    </div>
                  </button>

                  <button
                    onClick={() => {
                      setIsToolsOpen(false);
                      onSelectTab('saved');
                    }}
                    className="w-full px-3 py-2.5 text-left rounded-xl hover:bg-bg-inset text-text-primary transition-colors flex items-center justify-between cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <Bookmark className="w-4 h-4 text-accent-gold shrink-0" />
                      <div>
                        <div className="font-ui text-sm font-medium">Saved Journal</div>
                        <div className="font-ui text-xs text-text-muted tabular-nums">{savedItems.length} bookmarked</div>
                      </div>
                    </div>
                  </button>

                  {onOpenNotificationModal && (
                    <button
                      onClick={() => {
                        setIsToolsOpen(false);
                        onOpenNotificationModal();
                      }}
                      className="w-full px-3 py-2.5 text-left rounded-xl hover:bg-bg-inset text-text-primary transition-colors flex items-center justify-between cursor-pointer"
                    >
                      <div className="flex items-center gap-3">
                        <Bell className="w-4 h-4 text-accent-gold shrink-0" />
                        <div>
                          <div className="font-ui text-sm font-medium">Wisdom & Prayer Alerts</div>
                          <div className="font-ui text-xs text-text-muted">
                            {isSubscribed && permission === 'granted' ? 'Connected on this device' : 'Set desktop & wisdom nudges'}
                          </div>
                        </div>
                      </div>
                    </button>
                  )}

                  {isInstallable && !isInstalled && (
                    <button
                      onClick={async () => {
                        setIsToolsOpen(false);
                        await install();
                      }}
                      className="w-full px-3 py-2.5 text-left rounded-xl hover:bg-bg-inset text-text-primary transition-colors flex items-center justify-between cursor-pointer"
                    >
                      <div className="flex items-center gap-3">
                        <Download className="w-4 h-4 text-accent-gold shrink-0" />
                        <div>
                          <div className="font-ui text-sm font-medium">Install Noor App</div>
                          <div className="font-ui text-xs text-text-muted">Offline desktop & mobile access</div>
                        </div>
                      </div>
                      <span className="font-ui text-xs text-accent-gold font-medium">Install</span>
                    </button>
                  )}

                  {onOpenShareModal && (
                    <button
                      onClick={() => {
                        setIsToolsOpen(false);
                        onOpenShareModal();
                      }}
                      className="w-full px-3 py-2.5 text-left rounded-xl hover:bg-bg-inset text-text-primary transition-colors flex items-center justify-between cursor-pointer"
                    >
                      <div className="flex items-center gap-3">
                        <Share2 className="w-4 h-4 text-accent-gold shrink-0" />
                        <div>
                          <div className="font-ui text-sm font-medium">Share Noor</div>
                          <div className="font-ui text-xs text-text-muted">Invite family & friends</div>
                        </div>
                      </div>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Primary Profile Action */}
            <button
              onClick={() => onSelectTab('profile')}
              title={user ? 'View your profile & progress' : 'Account & profile'}
              className={`px-3 py-1.5 rounded-xl transition-colors flex items-center gap-2 border font-ui text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'profile'
                  ? 'bg-accent-gold text-bg-primary border-accent-gold font-semibold'
                  : 'bg-bg-card border-[var(--border-subtle)] hover:border-accent-gold/55 text-text-primary'
              }`}
            >
              {user ? (
                <>
                  <span className="w-5 h-5 rounded-md bg-bg-primary/20 flex items-center justify-center font-bold text-xs">
                    {user.displayName ? user.displayName[0].toUpperCase() : 'U'}
                  </span>
                  <span className="max-w-[90px] truncate hidden sm:inline">
                    {user.displayName.split(' ')[0]}
                  </span>
                </>
              ) : (
                <>
                  <User className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Profile</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Compact Mobile Bottom Tab Bar */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-bg-primary/95 backdrop-blur-md border-t border-[var(--border-subtle)] px-2 py-1.5 flex items-center justify-around">
        {navItems.map((item) => {
          const isActive = activeTab === item.key;
          return (
            <button
              key={item.key}
              onClick={() => onSelectTab(item.key)}
              className={`flex flex-col items-center justify-center py-1 px-2 rounded-lg transition-colors font-ui cursor-pointer ${
                isActive ? 'text-accent-gold font-semibold' : 'text-text-muted hover:text-text-primary'
              }`}
            >
              {item.icon}
              <span className="text-[11px] mt-0.5 leading-none">{item.label}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}
