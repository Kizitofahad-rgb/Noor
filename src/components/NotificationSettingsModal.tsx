import React, { useState } from 'react';
import {
  X,
  Bell,
  BellOff,
  CheckCircle2,
  Monitor,
  Smartphone,
  Sparkles,
  Clock,
  Send,
  Loader2,
  Share,
  PlusSquare,
  ShieldCheck,
  Moon,
  Sun,
  Flame,
  BookOpen,
  Download,
} from 'lucide-react';
import { useNotifications, type NotificationPreferences } from '@/context/NotificationContext';
import { usePWAInstall } from '@/hooks/usePWAInstall';
import { CornerFlourishes } from './Ornamentation';

export function NotificationSettingsModal() {
  const {
    permission,
    isSupported,
    isSubscribed,
    isSubscribing,
    preferences,
    isIOS,
    isWindows,
    isDesktop,
    isStandalone,
    enableNotifications,
    disableNotifications,
    updatePreferences,
    sendTestNotification,
    sendWisdomNudge,
    isModalOpen,
    closeModal,
    lastTestStatus,
  } = useNotifications();

  const { isInstallable, isInstalled, install } = usePWAInstall();

  const [isSendingTest, setIsSendingTest] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);

  if (!isModalOpen) return null;

  const isConnected = isSubscribed && permission === 'granted';

  const handleToggleEnable = async () => {
    setTestResult(null);
    if (isSubscribed) {
      await disableNotifications();
    } else {
      await enableNotifications();
    }
  };

  const handleSendTest = async () => {
    setIsSendingTest(true);
    setTestResult(null);
    try {
      const res = await sendTestNotification();
      setTestResult(res.message);
    } finally {
      setIsSendingTest(false);
    }
  };

  const handleSendWisdomNow = async () => {
    setIsSendingTest(true);
    setTestResult(null);
    try {
      const res = await sendWisdomNudge();
      setTestResult(res.message);
    } finally {
      setIsSendingTest(false);
    }
  };

  const toggleChannel = (channel: keyof NotificationPreferences) => {
    updatePreferences({ [channel]: !preferences[channel] });
  };

  const headerTitle = isWindows
    ? 'Windows Desktop Alerts'
    : isDesktop
    ? 'Desktop Notifications'
    : 'Device Push Notifications';

  return (
    <div className="fixed inset-0 z-50 bg-bg-primary/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto animate-fade-in">
      <div className="relative w-full max-w-xl bg-bg-card rounded-2xl border border-[var(--border-subtle)] shadow-2xl p-6 sm:p-8 text-text-primary my-auto max-h-[92vh] flex flex-col">
        <CornerFlourishes size={14} opacity={0.35} />

        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-5 border-b border-[var(--border-subtle)] shrink-0">
          <div className="space-y-1.5">
            <div className="font-ui text-xs font-medium text-accent-gold flex items-center gap-1.5">
              {isDesktop ? <Monitor className="w-3.5 h-3.5" /> : <Smartphone className="w-3.5 h-3.5" />}
              <span>{isWindows ? 'Windows Notification Center' : 'Device Notifications'}</span>
            </div>
            <h2 className="text-2xl font-semibold font-display text-text-primary tracking-tight">
              {headerTitle}
            </h2>
            <p className="text-sm sm:text-base text-text-secondary">
              Gentle words of wisdom, verses, and prayer calls delivered to your screen so life’s noise doesn’t pull you away.
            </p>
          </div>

          <button
            onClick={closeModal}
            className="p-2 rounded-xl text-text-muted hover:text-accent-gold border border-[var(--border-subtle)] bg-bg-inset transition-colors shrink-0 cursor-pointer"
            title="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="py-5 overflow-y-auto space-y-4 flex-1 pr-1">
          {/* Status Indicator Card */}
          <div className="p-4 sm:p-5 rounded-2xl bg-bg-inset border border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center border shrink-0 ${
                  isConnected
                    ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-400'
                    : permission === 'denied'
                    ? 'bg-rose-950/60 border-rose-500/40 text-rose-400'
                    : 'bg-amber-950/60 border-amber-500/40 text-amber-400'
                }`}
              >
                {isConnected ? (
                  <CheckCircle2 className="w-5 h-5" />
                ) : permission === 'denied' ? (
                  <BellOff className="w-5 h-5" />
                ) : (
                  <Bell className="w-5 h-5" />
                )}
              </div>

              <div>
                <div className="font-ui text-base font-semibold text-text-primary flex items-center gap-2 flex-wrap">
                  <span>
                    {isConnected
                      ? isWindows
                        ? 'Connected to Your Windows PC'
                        : 'Connected to Your Device'
                      : permission === 'denied'
                      ? 'Notifications Blocked'
                      : 'Not Yet Connected'}
                  </span>
                  <span
                    className={`font-ui text-xs font-medium ${
                      isConnected ? 'text-emerald-400' : 'text-accent-gold'
                    }`}
                  >
                    · {isConnected ? 'Active' : 'Action Required'}
                  </span>
                </div>
                <p className="text-sm text-text-secondary mt-0.5">
                  {isConnected
                    ? isWindows
                      ? 'Alerts appear in your Windows Notification Center—click any alert to jump straight to that wisdom.'
                      : 'Alerts will be delivered directly to your device even when the app is closed.'
                    : permission === 'denied'
                    ? 'Click the site permissions icon in your browser address bar and set Notifications to Allow.'
                    : 'Enable alerts to receive periodic wisdom reminders while working on your PC.'}
                </p>
              </div>
            </div>

            <button
              onClick={handleToggleEnable}
              disabled={isSubscribing || !isSupported}
              className={`px-4 py-2.5 rounded-xl font-ui font-semibold text-sm transition-colors flex items-center justify-center gap-2 shrink-0 cursor-pointer whitespace-nowrap ${
                isSubscribed
                  ? 'bg-bg-card border border-[var(--border-subtle)] text-text-secondary hover:text-text-primary hover:border-accent-gold/50'
                  : 'bg-accent-gold text-bg-primary hover:bg-accent-gold-dim'
              }`}
            >
              {isSubscribing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Connecting...</span>
                </>
              ) : isSubscribed ? (
                <span>Disable Alerts</span>
              ) : (
                <>
                  <Bell className="w-4 h-4" />
                  <span>Enable Alerts</span>
                </>
              )}
            </button>
          </div>

          {/* Windows Desktop App & Reliability Tip */}
          {isDesktop && (
            <div className="p-4 rounded-2xl bg-bg-inset border border-[var(--border-subtle)] space-y-3 text-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="font-ui font-semibold text-text-primary flex items-center gap-2">
                    <Monitor className="w-4 h-4 text-accent-gold shrink-0" />
                    <span>
                      {isInstalled
                        ? 'Installed as Desktop App'
                        : isWindows
                        ? 'Best Experience on Windows 10 / 11'
                        : 'Desktop App & Background Delivery'}
                    </span>
                  </div>
                  <p className="text-xs text-text-secondary leading-relaxed">
                    {isInstalled
                      ? 'Noor is pinned as a standalone app. Make sure Windows Focus Assist / Do Not Disturb is not muting browser banners.'
                      : 'Pin Noor as a Windows desktop app or keep Edge/Chrome background apps enabled so reminders reach you even when no tab is open.'}
                  </p>
                </div>

                {!isInstalled && isInstallable && (
                  <button
                    onClick={install}
                    className="px-3.5 py-2 rounded-xl bg-accent-gold hover:bg-accent-gold-dim text-bg-primary font-ui text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Install on PC</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Special Guidance for iOS / iPhone users */}
          {isIOS && !isStandalone && (
            <div className="p-4 rounded-2xl bg-amber-950/30 border border-amber-500/30 text-text-primary space-y-2 text-sm">
              <div className="flex items-center gap-2 font-ui font-semibold text-amber-300">
                <Smartphone className="w-4 h-4" />
                <span>Notice for iPhone & iPad Users</span>
              </div>
              <p className="text-text-secondary leading-relaxed">
                Apple requires web apps to be added to the Home Screen to receive lock-screen push notifications.
              </p>
              <div className="flex items-center gap-3 pt-1 font-ui text-xs text-text-primary font-medium flex-wrap">
                <span className="flex items-center gap-1.5 bg-bg-card px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)]">
                  <Share className="w-3.5 h-3.5 text-accent-gold" /> 1. Tap Share
                </span>
                <span>→</span>
                <span className="flex items-center gap-1.5 bg-bg-card px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)]">
                  <PlusSquare className="w-3.5 h-3.5 text-accent-gold" /> 2. Add to Home Screen
                </span>
              </div>
            </div>
          )}

          {/* Test Delivery */}
          <div className="p-4 sm:p-5 rounded-2xl bg-bg-inset border border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <span className="font-ui text-sm font-semibold text-accent-gold flex items-center gap-1.5">
                <Send className="w-4 h-4" />
                <span>Try a Notification Now</span>
              </span>
              <p className="text-xs sm:text-sm text-text-secondary">
                Preview how a Words of Wisdom banner looks in your notification tray.
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={handleSendWisdomNow}
                disabled={isSendingTest}
                className="px-4 py-2 rounded-xl bg-accent-gold hover:bg-accent-gold-dim text-bg-primary font-ui text-xs sm:text-sm font-semibold transition-colors flex items-center justify-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap"
              >
                {isSendingTest ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Sending...</span>
                  </>
                ) : (
                  <>
                    <BookOpen className="w-4 h-4" />
                    <span>Send Wisdom Now</span>
                  </>
                )}
              </button>

              <button
                onClick={handleSendTest}
                disabled={isSendingTest}
                className="px-3.5 py-2 rounded-xl bg-bg-card hover:border-accent-gold text-text-primary border border-[var(--border-subtle)] font-ui text-xs sm:text-sm font-medium transition-colors flex items-center justify-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5 text-accent-gold" />
                <span>Test Alert</span>
              </button>
            </div>
          </div>

          {/* Test Status Banner */}
          {(testResult || lastTestStatus) && (
            <div className="p-3.5 rounded-xl bg-accent-gold/10 border border-accent-gold/30 text-sm text-text-primary flex items-start gap-2.5 animate-in fade-in">
              <Sparkles className="w-4 h-4 text-accent-gold shrink-0 mt-0.5" />
              <span>{testResult || lastTestStatus}</span>
            </div>
          )}

          {/* Devotional Reminder Channels */}
          <div className="space-y-3 pt-2">
            <div className="font-ui text-sm font-semibold text-accent-gold flex items-center justify-between">
              <span>Reminder Channels & Schedule</span>
              <span className="text-xs text-text-muted font-normal">Uses your local PC clock</span>
            </div>

            {/* 0. Periodic Words of Wisdom Nudges (Featured for Distraction-Breaking) */}
            <div className="p-4 rounded-2xl bg-bg-primary/70 border border-accent-gold/35 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-bg-card border border-accent-gold/40 text-accent-gold flex items-center justify-center shrink-0 mt-0.5">
                    <BookOpen className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-sm sm:text-base font-semibold text-text-primary font-display">
                      Periodic Words of Wisdom
                    </h4>
                    <p className="text-xs text-text-secondary leading-relaxed mt-0.5">
                      Gentle daytime nudges (verses, Hadith, and prophetic stories) that pull you back from busyness when you get distracted. Pauses automatically overnight.
                    </p>
                  </div>
                </div>

                <input
                  type="checkbox"
                  checked={preferences.wisdomNudges}
                  onChange={() => toggleChannel('wisdomNudges')}
                  aria-label="Toggle Periodic Words of Wisdom"
                  className="w-4 h-4 mt-1 rounded accent-accent-gold cursor-pointer shrink-0"
                />
              </div>

              {preferences.wisdomNudges && (
                <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 font-ui">
                  <span className="text-xs text-text-muted">Remind me every:</span>
                  <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-bg-inset border border-[var(--border-subtle)]">
                    {([2, 3, 4, 6] as const).map((hrs) => {
                      const active = preferences.wisdomIntervalHours === hrs;
                      return (
                        <button
                          key={hrs}
                          type="button"
                          onClick={() => updatePreferences({ wisdomIntervalHours: hrs })}
                          className={`px-2.5 py-1 rounded-lg text-xs font-semibold tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-accent-gold text-bg-primary'
                              : 'text-text-secondary hover:text-text-primary'
                          }`}
                        >
                          {hrs} hrs
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* 1. Daily Ayah & Morning Reflection */}
            <div className="p-3.5 rounded-2xl bg-bg-primary/70 border border-[var(--border-subtle)] space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-bg-card border border-[var(--border-subtle)] text-accent-gold flex items-center justify-center shrink-0">
                    <Sun className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-text-primary font-display">
                      Daily Ayah & Morning Contemplation
                    </h4>
                    <p className="text-xs text-text-secondary">
                      Begin your day with a calming verse from the Noble Quran.
                    </p>
                  </div>
                </div>

                <input
                  type="checkbox"
                  checked={preferences.dailyAyah}
                  onChange={() => toggleChannel('dailyAyah')}
                  aria-label="Toggle Daily Ayah"
                  className="w-4 h-4 rounded accent-accent-gold cursor-pointer shrink-0"
                />
              </div>

              {preferences.dailyAyah && (
                <div className="pl-11 flex items-center justify-between gap-2 font-ui text-xs">
                  <span className="text-text-muted">Preferred morning time</span>
                  <input
                    type="time"
                    value={preferences.dailyTime || '07:00'}
                    onChange={(e) => updatePreferences({ dailyTime: e.target.value })}
                    className="px-2.5 py-1 rounded-lg bg-bg-inset border border-[var(--border-subtle)] text-text-primary tabular-nums focus:outline-none focus:border-accent-gold"
                  />
                </div>
              )}
            </div>

            {/* 2. Prayer Times & Adhan */}
            <div className="p-3.5 rounded-2xl bg-bg-primary/70 border border-[var(--border-subtle)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-bg-card border border-[var(--border-subtle)] text-accent-gold flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-text-primary font-display">
                    Prayer Times & Adhan Calls
                  </h4>
                  <p className="text-xs text-text-secondary">
                    Alerts at Fajr, Dhuhr, Asr, Maghrib, and Isha for your local city.
                  </p>
                </div>
              </div>

              <input
                type="checkbox"
                checked={preferences.prayerTimes}
                onChange={() => toggleChannel('prayerTimes')}
                aria-label="Toggle Prayer Times"
                className="w-4 h-4 rounded accent-accent-gold cursor-pointer shrink-0"
              />
            </div>

            {/* 3. Evening Adhkar */}
            <div className="p-3.5 rounded-2xl bg-bg-primary/70 border border-[var(--border-subtle)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-bg-card border border-[var(--border-subtle)] text-accent-gold flex items-center justify-center shrink-0">
                  <Moon className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-text-primary font-display">
                    Evening Adhkar & Night Peace
                  </h4>
                  <p className="text-xs text-text-secondary">
                    Nightly 9:00 PM reminder for Ayatul Kursi and peaceful supplications.
                  </p>
                </div>
              </div>

              <input
                type="checkbox"
                checked={preferences.eveningAdhkar}
                onChange={() => toggleChannel('eveningAdhkar')}
                aria-label="Toggle Evening Adhkar"
                className="w-4 h-4 rounded accent-accent-gold cursor-pointer shrink-0"
              />
            </div>

            {/* 4. Friday Surah Al-Kahf */}
            <div className="p-3.5 rounded-2xl bg-bg-primary/70 border border-[var(--border-subtle)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-bg-card border border-[var(--border-subtle)] text-accent-gold flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-text-primary font-display">
                    Friday Surah Al-Kahf Reminder
                  </h4>
                  <p className="text-xs text-text-secondary">
                    Weekly Friday morning reminder for light between the two Fridays.
                  </p>
                </div>
              </div>

              <input
                type="checkbox"
                checked={preferences.fridayKahf}
                onChange={() => toggleChannel('fridayKahf')}
                aria-label="Toggle Friday Surah Al-Kahf"
                className="w-4 h-4 rounded accent-accent-gold cursor-pointer shrink-0"
              />
            </div>

            {/* 5. Weekly Wisdom Streak */}
            <div className="p-3.5 rounded-2xl bg-bg-primary/70 border border-[var(--border-subtle)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-bg-card border border-[var(--border-subtle)] text-accent-gold flex items-center justify-center shrink-0">
                  <Flame className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-text-primary font-display">
                    Daily Wisdom & Streak Nudge
                  </h4>
                  <p className="text-xs text-text-secondary">
                    Evening check-in to keep your weekly activity tracker glowing green.
                  </p>
                </div>
              </div>

              <input
                type="checkbox"
                checked={preferences.quranStreak}
                onChange={() => toggleChannel('quranStreak')}
                aria-label="Toggle Daily Wisdom Streak"
                className="w-4 h-4 rounded accent-accent-gold cursor-pointer shrink-0"
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3 shrink-0 font-ui text-xs">
          <div className="text-text-secondary flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Encrypted Web Push · Zero spam</span>
          </div>

          <button
            onClick={closeModal}
            className="px-5 py-2.5 rounded-xl bg-accent-gold text-bg-primary font-semibold hover:bg-accent-gold-dim transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
