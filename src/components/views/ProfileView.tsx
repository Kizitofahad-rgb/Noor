import React, { useState } from 'react';
import {
  User,
  Mail,
  Calendar,
  BookOpen,
  Video,
  LogOut,
  Edit2,
  Check,
  X,
  Sparkles,
  ExternalLink,
  Clock,
  CheckCircle2,
  AlertCircle,
  Play,
  Trash2,
  Share2,
  Download,
  Palette,
  Bell,
  Smartphone,
  Type,
} from 'lucide-react';
import { useAuth, getAuthHeaders } from '@/context/AuthContext';
import { useNoor, type TextScaleId } from '@/context/NoorContext';
import { useNotifications } from '@/context/NotificationContext';
import { usePWAInstall } from '@/hooks/usePWAInstall';
import { OrnamentedCard, BorderedSubPanel } from '../Ornamentation';
import { SpiritualActivityTracker } from '../SpiritualActivityTracker';
import { surahs, type Surah } from '@/lib/content';

function getSafeHttpsUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

interface ProfileViewProps {
  onOpenSurah?: (surah: Surah) => void;
  onNavigate?: (tab: any) => void;
  onOpenShareModal?: () => void;
}

export function ProfileView({ onOpenSurah, onNavigate, onOpenShareModal }: ProfileViewProps) {
  const { appTheme, setAppTheme, textScale, setTextScale } = useNoor();
  const { isSubscribed, permission, openModal: openNotificationModal, preferences } = useNotifications();
  const {
    user,
    logout,
    updateProfile,
    userProgress,
    userReels,
    openAuthModal,
    refreshProgress,
  } = useAuth();

  const { isInstallable, isInstalled, install } = usePWAInstall();

  const [isEditingName, setIsEditingName] = useState(false);
  const [editedName, setEditedName] = useState('');
  const [isSavingName, setIsSavingName] = useState(false);
  const [nameSaveSuccess, setNameSaveSuccess] = useState(false);

  if (!user) {
    return (
      <div className="max-w-6xl mx-auto space-y-8 pb-16 text-text-primary">
        <OrnamentedCard className="max-w-3xl mx-auto p-8 sm:p-12 text-center space-y-6">
          <div className="w-16 h-16 rounded-2xl bg-bg-inset border border-[var(--border-subtle)] flex items-center justify-center text-accent-gold mx-auto">
            <User className="w-8 h-8" />
          </div>

          <div className="space-y-3">
            <div className="font-ui text-sm font-medium text-accent-gold">
              Personal Sanctuary Account
            </div>

            <h1 className="text-3xl sm:text-4xl font-display font-semibold text-text-primary">
              Sign In to Your Profile
            </h1>

            <p className="text-lg text-text-secondary max-w-lg mx-auto leading-relaxed">
              Sign in or create an account to sync your Quran milestones, saved reflections, and submitted reminders.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2 font-ui">
            <button
              onClick={() => openAuthModal('login')}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-accent-gold hover:bg-accent-gold-dim text-bg-primary font-semibold text-sm transition-colors cursor-pointer"
            >
              Sign In
            </button>
            <button
              onClick={() => openAuthModal('signup')}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-bg-inset hover:bg-bg-primary border border-[var(--border-subtle)] text-accent-gold font-semibold text-sm transition-colors cursor-pointer"
            >
              Create Account
            </button>
          </div>
        </OrnamentedCard>

        <SpiritualActivityTracker onNavigate={onNavigate} />
      </div>
    );
  }

  const handleStartEdit = () => {
    setEditedName(user.displayName);
    setIsEditingName(true);
    setNameSaveSuccess(false);
  };

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editedName.trim() || editedName.trim() === user.displayName) {
      setIsEditingName(false);
      return;
    }

    setIsSavingName(true);
    const success = await updateProfile(editedName.trim());
    setIsSavingName(false);
    if (success) {
      setIsEditingName(false);
      setNameSaveSuccess(true);
      setTimeout(() => setNameSaveSuccess(false), 3000);
    }
  };

  const formattedJoinDate = (() => {
    try {
      return new Date(user.createdAt).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
    } catch {
      return 'Recently';
    }
  })();

  const userInitials = user.displayName
    ? user.displayName
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : 'N';

  const handleOpenSurahById = (surahId?: string | null) => {
    if (!surahId || !onOpenSurah) return;
    const num = parseInt(surahId, 10);
    const found = surahs.find((s) => s.number === num || s.id === surahId);
    if (found) {
      onOpenSurah(found);
    }
  };

  const handleDeleteProgress = async (id: string) => {
    try {
      const res = await fetch(`/api/progress/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
        credentials: 'include',
      });
      if (res.ok) {
        await refreshProgress();
      }
    } catch (e) {
      console.error('Failed to remove progress:', e);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-9 pb-16 text-text-primary">
      {/* Profile Header Card */}
      <OrnamentedCard className="p-7 sm:p-9">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-bg-inset border border-[var(--border-subtle)] flex items-center justify-center font-display font-bold text-accent-gold text-2xl sm:text-3xl shrink-0">
              {userInitials}
            </div>

            <div className="space-y-1.5">
              {!isEditingName ? (
                <div className="flex items-center gap-3">
                  <h1 className="text-2xl sm:text-3xl font-display font-semibold text-text-primary">
                    {user.displayName}
                  </h1>
                  <button
                    onClick={handleStartEdit}
                    title="Edit display name"
                    className="p-1.5 text-text-muted hover:text-accent-gold rounded-lg hover:bg-bg-inset transition-colors cursor-pointer"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSaveName} className="flex items-center gap-2 font-ui">
                  <input
                    type="text"
                    required
                    value={editedName}
                    onChange={(e) => setEditedName(e.target.value)}
                    className="bg-bg-inset border border-accent-gold rounded-xl px-3.5 py-1.5 text-base text-text-primary focus:outline-none"
                    autoFocus
                  />
                  <button
                    type="submit"
                    disabled={isSavingName}
                    className="p-2 bg-accent-gold text-bg-primary rounded-xl hover:bg-accent-gold-dim transition-colors cursor-pointer"
                    title="Save name"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditingName(false)}
                    className="p-2 bg-bg-inset text-text-muted hover:text-text-primary rounded-xl border border-[var(--border-subtle)] transition-colors cursor-pointer"
                    title="Cancel"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </form>
              )}

              {nameSaveSuccess && (
                <span className="font-ui text-sm text-accent-gold font-medium flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" /> Display name updated
                </span>
              )}

              <div className="flex items-center gap-4 font-ui text-sm text-text-secondary flex-wrap">
                <span className="flex items-center gap-1.5">
                  <Mail className="w-4 h-4 text-accent-gold" />
                  {user.email}
                </span>
                <span className="text-text-muted">·</span>
                <span className="flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-accent-gold" />
                  Member since {formattedJoinDate}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap font-ui">
            {onOpenShareModal && (
              <button
                onClick={onOpenShareModal}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-accent-gold hover:bg-accent-gold-dim text-bg-primary text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <Share2 className="w-4 h-4" />
                <span>Share Noor</span>
              </button>
            )}

            <button
              onClick={openNotificationModal}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-bg-inset hover:bg-bg-primary border border-[var(--border-subtle)] text-accent-gold text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              <Bell className="w-4 h-4" />
              <span>{isSubscribed && permission === 'granted' ? 'Alerts ON' : 'Desktop Alerts'}</span>
            </button>

            {!isInstalled && isInstallable && (
              <button
                onClick={install}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-bg-inset hover:bg-bg-primary border border-[var(--border-subtle)] text-accent-gold text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                <span>Install App</span>
              </button>
            )}

            <button
              onClick={logout}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-bg-inset hover:bg-rose-950/30 text-text-secondary hover:text-rose-300 border border-[var(--border-subtle)] hover:border-rose-500/40 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </OrnamentedCard>

      {/* GitHub-Style Spiritual Activity & Weekly Wisdom Tracker */}
      <SpiritualActivityTracker
        userProgress={userProgress}
        userReels={userReels}
        onNavigate={onNavigate}
      />

      {/* Global Typography Scale & Sanctuary Appearance */}
      <OrnamentedCard className="p-7 sm:p-8 space-y-6">
        <div className="pb-4 border-b border-[var(--border-subtle)] space-y-1">
          <div className="font-ui text-sm font-medium text-accent-gold flex items-center gap-2">
            <Palette className="w-4 h-4" />
            <span>Reading Comfort & Atmosphere</span>
          </div>
          <h3 className="text-2xl font-display font-semibold text-text-primary">
            Typography Size & Color Theme
          </h3>
          <p className="text-base text-text-secondary">
            Choose a comfortable reading scale and surface palette across the entire sanctuary.
          </p>
        </div>

        {/* Reading Scale Switcher */}
        <div className="space-y-3">
          <div className="font-ui text-sm font-semibold text-text-primary flex items-center gap-2">
            <Type className="w-4 h-4 text-accent-gold" />
            <span>Reading Distance Scale</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-ui">
            {(
              [
                { id: 'comfortable' as TextScaleId, label: 'Standard', desc: '16.5px crisp editorial scale' },
                { id: 'large' as TextScaleId, label: 'Large (Default)', desc: '18px effortless armchair reading' },
                { id: 'cinema' as TextScaleId, label: 'Far-Distance', desc: '20px high-legibility across room' },
              ]
            ).map((opt) => {
              const active = textScale === opt.id;
              return (
                <button
                  key={opt.id}
                  onClick={() => setTextScale(opt.id)}
                  className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-accent-gold/15 border-accent-gold text-text-primary'
                      : 'bg-bg-inset border-[var(--border-subtle)] text-text-secondary hover:text-text-primary'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-base text-text-primary">{opt.label}</span>
                    {active && <Check className="w-4 h-4 text-accent-gold" />}
                  </div>
                  <div className="text-xs text-text-muted mt-1">{opt.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Color Theme Picker */}
        <div className="space-y-3 pt-2 border-t border-[var(--border-subtle)]">
          <div className="font-ui text-sm font-semibold text-text-primary">Color Theme</div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 font-ui">
            {[
              { id: 'obsidian' as const, label: 'Warm Obsidian', sub: 'Editorial dark', color: '#D9A95B' },
              { id: 'parchment' as const, label: 'Warm Paper', sub: 'Calm light mode', color: '#FAF8F3' },
              { id: 'dynamic' as const, label: 'Adaptive Aura', sub: 'Shifts by section', color: '#E5C365' },
              { id: 'emerald' as const, label: 'Sacred Emerald', sub: 'Deep forest', color: '#10B981' },
              { id: 'ochre' as const, label: 'Desert Ochre', sub: 'Warm sandstone', color: '#E08736' },
              { id: 'sapphire' as const, label: 'Midnight Navy', sub: 'Deep sapphire', color: '#38BDF8' },
              { id: 'jade' as const, label: 'Persian Jade', sub: 'Quiet teal', color: '#2DD4BF' },
              { id: 'amethyst' as const, label: 'Velvet Plume', sub: 'Evening violet', color: '#C084FC' },
              { id: 'rosewood' as const, label: 'Rosewood', sub: 'Warm burgundy', color: '#FB7185' },
              { id: 'gold' as const, label: 'Amber Bronze', sub: 'Classic gold', color: '#EAB308' },
            ].map((theme) => {
              const isSelected = appTheme === theme.id;
              return (
                <button
                  key={theme.id}
                  onClick={() => setAppTheme(theme.id)}
                  className={`p-3.5 rounded-xl border text-left transition-colors flex flex-col justify-between gap-2 cursor-pointer ${
                    isSelected
                      ? 'border-accent-gold bg-accent-gold/15'
                      : 'border-[var(--border-subtle)] bg-bg-inset hover:border-accent-gold/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className="w-4 h-4 rounded-full border border-black/30"
                      style={{ backgroundColor: theme.color }}
                    />
                    {isSelected && <Check className="w-4 h-4 text-accent-gold" />}
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-text-primary leading-tight">
                      {theme.label}
                    </div>
                    <div className="text-xs text-text-muted mt-0.5">{theme.sub}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </OrnamentedCard>

      {/* Desktop & Device Alerts Summary */}
      <OrnamentedCard className="p-7 sm:p-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
          <div className="space-y-1">
            <div className="font-ui text-sm font-medium text-accent-gold flex items-center gap-2">
              <Smartphone className="w-4 h-4" />
              <span>Desktop & Device Notifications</span>
            </div>
            <h3 className="text-2xl font-display font-semibold text-text-primary">
              Words of Wisdom & Prayer Alerts
            </h3>
            <p className="text-base text-text-secondary">
              Receive calming wisdom nudges throughout your day, prayer calls, and daily Quran reminders.
            </p>
          </div>

          <button
            onClick={openNotificationModal}
            className="px-4 py-2.5 rounded-xl bg-accent-gold hover:bg-accent-gold-dim text-bg-primary font-ui text-sm font-semibold transition-colors flex items-center gap-2 shrink-0 cursor-pointer whitespace-nowrap"
          >
            <Bell className="w-4 h-4" />
            <span>
              {isSubscribed && permission === 'granted' ? 'Configure Alerts' : 'Enable Alerts'}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-ui text-sm">
          <div className="p-4 rounded-xl bg-bg-inset border border-[var(--border-subtle)] space-y-1">
            <span className="text-text-muted text-xs block">Status</span>
            <span className="font-semibold text-text-primary">
              {isSubscribed && permission === 'granted' ? 'Connected' : 'Not Connected'}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-bg-inset border border-[var(--border-subtle)] space-y-1">
            <span className="text-text-muted text-xs block">Wisdom Nudges</span>
            <span className="font-semibold text-text-primary tabular-nums">
              {preferences.wisdomNudges ? `Every ${preferences.wisdomIntervalHours || 3}h` : 'Paused'}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-bg-inset border border-[var(--border-subtle)] space-y-1">
            <span className="text-text-muted text-xs block">Daily Ayah</span>
            <span className="font-semibold text-text-primary tabular-nums">
              {preferences.dailyAyah ? `Active (${preferences.dailyTime})` : 'Paused'}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-bg-inset border border-[var(--border-subtle)] space-y-1">
            <span className="text-text-muted text-xs block">Five Prayers</span>
            <span className="font-semibold text-text-primary">
              {preferences.prayerTimes ? 'Active' : 'Paused'}
            </span>
          </div>
        </div>
      </OrnamentedCard>

      {/* Recitation Progress */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="font-ui text-sm font-medium text-accent-gold flex items-center gap-2">
              <BookOpen className="w-4 h-4" />
              <span>Recitation Progress</span>
            </div>
            <h2 className="text-2xl font-display font-semibold text-text-primary tabular-nums">
              Practiced Surahs & Verses ({userProgress.length})
            </h2>
          </div>

          {onNavigate && (
            <button
              onClick={() => onNavigate('quran')}
              className="font-ui text-sm text-accent-gold font-semibold hover:underline cursor-pointer"
            >
              Explore Quran →
            </button>
          )}
        </div>

        {userProgress.length === 0 ? (
          <BorderedSubPanel className="p-8 text-center space-y-3">
            <BookOpen className="w-10 h-10 text-accent-gold/50 mx-auto" />
            <h3 className="text-xl font-display font-semibold text-text-primary">
              No Recitation Progress Recorded Yet
            </h3>
            <p className="text-base text-text-secondary max-w-md mx-auto">
              Chapters and verses you mark as practiced in the Quran reader will appear here.
            </p>
          </BorderedSubPanel>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {userProgress.map((item) => {
              const surahNum = item.surahId ? parseInt(item.surahId, 10) : null;
              const surahObj = surahNum ? surahs.find((s) => s.number === surahNum) : null;

              return (
                <OrnamentedCard key={item.id} className="p-5 flex items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 font-ui text-xs text-accent-gold font-medium">
                      <span className="capitalize">{item.status}</span>
                      {surahObj && (
                        <span className="font-arabic text-accent-gold text-xl truncate">
                          {surahObj.arabic}
                        </span>
                      )}
                    </div>

                    <h4 className="font-display font-semibold text-xl text-text-primary truncate">
                      {surahObj ? `${surahObj.number}. ${surahObj.name}` : `Surah ${item.surahId}`}
                      {item.verseId ? ` · Ayah ${item.verseId}` : ' · Full Chapter'}
                    </h4>

                    <div className="font-ui text-xs text-text-muted flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-accent-gold" />
                      <span>Updated {new Date(item.updatedAt).toLocaleDateString()}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {surahObj && onOpenSurah && (
                      <button
                        onClick={() => handleOpenSurahById(item.surahId)}
                        title="Open chapter"
                        className="p-2.5 rounded-xl bg-bg-inset hover:bg-accent-gold hover:text-bg-primary border border-[var(--border-subtle)] text-accent-gold transition-colors cursor-pointer"
                      >
                        <Play className="w-4 h-4 fill-current" />
                      </button>
                    )}
                    <button
                      onClick={() => handleDeleteProgress(item.id)}
                      title="Remove record"
                      className="p-2.5 rounded-xl text-text-muted hover:text-accent-gold transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </OrnamentedCard>
              );
            })}
          </div>
        )}
      </div>

      {/* Submitted Reels */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="font-ui text-sm font-medium text-accent-gold flex items-center gap-2">
              <Video className="w-4 h-4" />
              <span>Faith Reminders</span>
            </div>
            <h2 className="text-2xl font-display font-semibold text-text-primary tabular-nums">
              Submitted Reels ({userReels.length})
            </h2>
          </div>

          {onNavigate && (
            <button
              onClick={() => onNavigate('reels')}
              className="font-ui text-sm text-accent-gold font-semibold hover:underline cursor-pointer"
            >
              Submit Reminder →
            </button>
          )}
        </div>

        {userReels.length === 0 ? (
          <BorderedSubPanel className="p-8 text-center space-y-3">
            <Video className="w-10 h-10 text-accent-gold/50 mx-auto" />
            <h3 className="text-xl font-display font-semibold text-text-primary">
              No Video Reminders Submitted Yet
            </h3>
            <p className="text-base text-text-secondary max-w-md mx-auto">
              You can submit meaningful Quran recitations or reminders from the Reminders section.
            </p>
          </BorderedSubPanel>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {userReels.map((reel) => {
              const isPending = reel.status === 'pending';
              const isApproved = reel.status === 'approved';

              return (
                <OrnamentedCard key={reel.id} className="p-6 space-y-3">
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)] font-ui text-sm">
                    <span className="font-semibold flex items-center gap-1.5 text-accent-gold capitalize">
                      {isApproved && <CheckCircle2 className="w-4 h-4" />}
                      {isPending && <Clock className="w-4 h-4" />}
                      {!isApproved && !isPending && <AlertCircle className="w-4 h-4" />}
                      <span>{reel.status}</span>
                    </span>

                    <span className="text-text-muted">
                      {new Date(reel.createdAt).toLocaleDateString()}
                    </span>
                  </div>

                  <p className="text-base sm:text-lg text-text-primary leading-relaxed italic">
                    “{reel.caption}”
                  </p>

                  <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between font-ui text-xs">
                    {(() => {
                      const safeUrl = getSafeHttpsUrl(reel.videoUrl);
                      if (!safeUrl) {
                        return (
                          <span className="text-text-muted truncate max-w-[240px]">
                            Unverified video link
                          </span>
                        );
                      }
                      return (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-accent-gold hover:underline flex items-center gap-1.5 font-medium truncate max-w-[240px]"
                        >
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{safeUrl}</span>
                        </a>
                      );
                    })()}

                    <span className="text-text-muted">
                      {isPending ? 'Pending review' : 'Reviewed'}
                    </span>
                  </div>
                </OrnamentedCard>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
