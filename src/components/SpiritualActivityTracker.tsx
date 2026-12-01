import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  Flame,
  BookOpen,
  Sparkles,
  Scroll,
  PenLine,
  Check,
  TrendingUp,
} from 'lucide-react';
import {
  useNoor,
  getLocalDateKey,
  type ActivityCategory,
  type DayActivityEntry,
} from '@/context/NoorContext';
import type { UserProgressItem, UserSubmittedReel } from '@/context/AuthContext';
import { OrnamentedCard } from './Ornamentation';

interface SpiritualActivityTrackerProps {
  userProgress?: UserProgressItem[];
  userReels?: UserSubmittedReel[];
  onNavigate?: (tab: any) => void;
}

const CATEGORY_META: Record<
  ActivityCategory,
  { label: string; shortLabel: string }
> = {
  quran: { label: 'Quran Recitation', shortLabel: 'Quran' },
  wisdom: { label: 'Hadith & Wisdom', shortLabel: 'Wisdom' },
  story: { label: 'Prophetic Stories', shortLabel: 'Stories' },
  reflection: { label: 'Daily Reflections', shortLabel: 'Reflections' },
  study: { label: 'Arabic & Study', shortLabel: 'Study' },
  reminder: { label: 'Faith Reminders', shortLabel: 'Reminders' },
};

const WEEKDAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function getIntensityLevel(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  if (count <= 2) return 1;
  if (count <= 4) return 2;
  if (count <= 7) return 3;
  return 4;
}

function getBoxStyle(
  level: 0 | 1 | 2 | 3 | 4,
  isLightTheme: boolean,
  isFuture: boolean
): React.CSSProperties {
  if (isFuture) {
    return {
      backgroundColor: isLightTheme ? 'rgba(120, 86, 36, 0.04)' : 'rgba(255, 255, 255, 0.02)',
      borderColor: isLightTheme ? 'rgba(120, 86, 36, 0.08)' : 'rgba(255, 255, 255, 0.04)',
      opacity: 0.45,
    };
  }

  if (isLightTheme) {
    switch (level) {
      case 0:
        return {
          backgroundColor: '#E6DFD1',
          borderColor: 'rgba(120, 86, 36, 0.16)',
        };
      case 1:
        return {
          backgroundColor: '#9BE9A8',
          borderColor: 'rgba(33, 110, 57, 0.22)',
        };
      case 2:
        return {
          backgroundColor: '#40C463',
          borderColor: 'rgba(33, 110, 57, 0.28)',
        };
      case 3:
        return {
          backgroundColor: '#30A14E',
          borderColor: 'rgba(20, 83, 45, 0.35)',
        };
      case 4:
        return {
          backgroundColor: '#216E39',
          borderColor: 'rgba(20, 83, 45, 0.5)',
        };
    }
  }

  switch (level) {
    case 0:
      return {
        backgroundColor: 'var(--bg-inset)',
        borderColor: 'var(--border-subtle)',
      };
    case 1:
      return {
        backgroundColor: '#0E4429',
        borderColor: 'rgba(57, 211, 83, 0.22)',
      };
    case 2:
      return {
        backgroundColor: '#006D32',
        borderColor: 'rgba(57, 211, 83, 0.32)',
      };
    case 3:
      return {
        backgroundColor: '#26A641',
        borderColor: 'rgba(110, 231, 135, 0.42)',
      };
    case 4:
      return {
        backgroundColor: '#39D353',
        borderColor: 'rgba(167, 243, 208, 0.65)',
        boxShadow: '0 0 10px rgba(57, 211, 83, 0.22)',
      };
  }
}

export function SpiritualActivityTracker({
  userProgress = [],
  userReels = [],
  onNavigate,
}: SpiritualActivityTrackerProps) {
  const { activityLog, recordActivity, appTheme } = useNoor();
  const isLightTheme = appTheme === 'parchment';

  const [rangeWeeks, setRangeWeeks] = useState<12 | 24>(12);
  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);
  const todayKey = useMemo(() => getLocalDateKey(today), [today]);

  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);
  const [recentLoggedCategory, setRecentLoggedCategory] = useState<ActivityCategory | null>(null);

  // Merge local wisdom activity log with backend account milestones & reels
  const mergedActivity = useMemo<Record<string, DayActivityEntry>>(() => {
    const map: Record<string, DayActivityEntry> = {};

    for (const [key, entry] of Object.entries(activityLog)) {
      map[key] = {
        count: entry.count,
        categories: { ...entry.categories },
        recentLabels: [...(entry.recentLabels || [])],
      };
    }

    for (const prog of userProgress) {
      if (!prog.updatedAt) continue;
      const d = new Date(prog.updatedAt);
      if (Number.isNaN(d.getTime())) continue;
      const key = getLocalDateKey(d);
      const label = prog.surahId ? `Surah ${prog.surahId}` : 'Quran Study';
      const existing = map[key] || { count: 0, categories: {}, recentLabels: [] };
      if (!existing.recentLabels.includes(label)) {
        map[key] = {
          count: existing.count + 1,
          categories: {
            ...existing.categories,
            quran: (existing.categories.quran || 0) + 1,
          },
          recentLabels: [label, ...existing.recentLabels].slice(0, 6),
        };
      }
    }

    for (const reel of userReels) {
      if (!reel.createdAt) continue;
      const d = new Date(reel.createdAt);
      if (Number.isNaN(d.getTime())) continue;
      const key = getLocalDateKey(d);
      const label = 'Submitted Reminder';
      const existing = map[key] || { count: 0, categories: {}, recentLabels: [] };
      if (!existing.recentLabels.includes(label)) {
        map[key] = {
          count: existing.count + 1,
          categories: {
            ...existing.categories,
            reminder: (existing.categories.reminder || 0) + 1,
          },
          recentLabels: [label, ...existing.recentLabels].slice(0, 6),
        };
      }
    }

    return map;
  }, [activityLog, userProgress, userReels]);

  // Build Monday-first weeks grid ending on the current week's Sunday
  const { weeks, monthHeaders, currentWeekDays, stats } = useMemo(() => {
    const dayOfWeekMon0 = (today.getDay() + 6) % 7; // Mon=0 .. Sun=6
    const currentWeekMonday = new Date(today);
    currentWeekMonday.setDate(today.getDate() - dayOfWeekMon0);

    const gridStartMonday = new Date(currentWeekMonday);
    gridStartMonday.setDate(currentWeekMonday.getDate() - (rangeWeeks - 1) * 7);

    const builtWeeks: {
      mondayKey: string;
      days: {
        date: Date;
        key: string;
        count: number;
        entry?: DayActivityEntry;
        isToday: boolean;
        isFuture: boolean;
      }[];
    }[] = [];

    const headers: { weekIndex: number; label: string }[] = [];
    let lastShownMonth = -1;

    for (let w = 0; w < rangeWeeks; w++) {
      const days: (typeof builtWeeks)[number]['days'] = [];
      let weekHasFirstOfMonth = false;
      let firstOfMonthIdx = -1;

      for (let dIdx = 0; dIdx < 7; dIdx++) {
        const cellDate = new Date(gridStartMonday);
        cellDate.setDate(gridStartMonday.getDate() + w * 7 + dIdx);
        cellDate.setHours(0, 0, 0, 0);

        const key = getLocalDateKey(cellDate);
        const isFuture = cellDate.getTime() > today.getTime();
        const entry = !isFuture ? mergedActivity[key] : undefined;

        if (cellDate.getDate() === 1) {
          weekHasFirstOfMonth = true;
          firstOfMonthIdx = cellDate.getMonth();
        }

        days.push({
          date: cellDate,
          key,
          count: entry?.count || 0,
          entry,
          isToday: key === todayKey,
          isFuture,
        });
      }

      const referenceMonth = weekHasFirstOfMonth ? firstOfMonthIdx : days[0].date.getMonth();
      if (w === 0 || (weekHasFirstOfMonth && referenceMonth !== lastShownMonth)) {
        headers.push({
          weekIndex: w,
          label: MONTH_SHORT[referenceMonth],
        });
        lastShownMonth = referenceMonth;
      }

      builtWeeks.push({
        mondayKey: days[0].key,
        days,
      });
    }

    const thisWeek = builtWeeks[builtWeeks.length - 1]?.days || [];

    // Weekly breakdown
    let thisWeekTotal = 0;
    let thisWeekActiveDays = 0;
    const weekCategories: Record<ActivityCategory, number> = {
      quran: 0,
      wisdom: 0,
      story: 0,
      reflection: 0,
      study: 0,
      reminder: 0,
    };

    for (const day of thisWeek) {
      if (day.isFuture) continue;
      thisWeekTotal += day.count;
      if (day.count > 0) thisWeekActiveDays++;
      if (day.entry?.categories) {
        for (const [cat, val] of Object.entries(day.entry.categories)) {
          const typedCat = cat as ActivityCategory;
          if (typedCat in weekCategories) {
            weekCategories[typedCat] += val || 0;
          }
        }
      }
    }

    // Top weekly focus
    let topCategory: ActivityCategory | null = null;
    let topCategoryCount = 0;
    for (const cat of Object.keys(weekCategories) as ActivityCategory[]) {
      if (weekCategories[cat] > topCategoryCount) {
        topCategory = cat;
        topCategoryCount = weekCategories[cat];
      }
    }

    // Window totals & best streak across builtWeeks
    let windowTotal = 0;
    let windowActiveDays = 0;
    let bestStreak = 0;
    let runningStreak = 0;

    for (const week of builtWeeks) {
      for (const day of week.days) {
        if (day.isFuture) continue;
        windowTotal += day.count;
        if (day.count > 0) {
          windowActiveDays++;
          runningStreak++;
          if (runningStreak > bestStreak) bestStreak = runningStreak;
        } else {
          runningStreak = 0;
        }
      }
    }

    // Current active streak ending today or yesterday
    let currentStreak = 0;
    const streakCursor = new Date(today);
    const todayCount = mergedActivity[todayKey]?.count || 0;
    if (todayCount === 0) {
      streakCursor.setDate(streakCursor.getDate() - 1);
    }
    for (let i = 0; i < 365; i++) {
      const k = getLocalDateKey(streakCursor);
      if ((mergedActivity[k]?.count || 0) > 0) {
        currentStreak++;
        streakCursor.setDate(streakCursor.getDate() - 1);
      } else {
        break;
      }
    }

    if (currentStreak > bestStreak) bestStreak = currentStreak;

    return {
      weeks: builtWeeks,
      monthHeaders: headers,
      currentWeekDays: thisWeek,
      stats: {
        thisWeekTotal,
        thisWeekActiveDays,
        windowTotal,
        windowActiveDays,
        currentStreak,
        bestStreak,
        weekCategories,
        topCategory,
        topCategoryCount,
      },
    };
  }, [mergedActivity, rangeWeeks, today, todayKey]);

  const selectedDayInfo = useMemo(() => {
    const entry = mergedActivity[selectedDateKey];
    const [y, m, d] = selectedDateKey.split('-').map(Number);
    const dateObj = y && m && d ? new Date(y, m - 1, d) : new Date();
    const formattedDate = dateObj.toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
    });

    const categoryParts = (Object.entries(entry?.categories || {}) as [ActivityCategory, number][])
      .filter(([, count]) => count > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([cat, count]) => `${CATEGORY_META[cat]?.shortLabel || cat} (${count})`);

    return {
      formattedDate,
      count: entry?.count || 0,
      categoryParts,
      recentLabels: entry?.recentLabels || [],
    };
  }, [mergedActivity, selectedDateKey]);

  const handleQuickLog = (category: ActivityCategory, label: string) => {
    recordActivity(category, label);
    setSelectedDateKey(todayKey);
    setRecentLoggedCategory(category);
    setTimeout(() => {
      setRecentLoggedCategory((current) => (current === category ? null : current));
    }, 1800);
  };

  const maxWeekCategoryVal = Math.max(
    1,
    ...Object.values(stats.weekCategories)
  );

  return (
    <OrnamentedCard className="p-6 sm:p-8 space-y-7">
      {/* Header & Range Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
        <div className="space-y-1.5">
          <div className="font-ui text-sm font-medium text-accent-gold flex items-center gap-2">
            <CalendarDays className="w-4 h-4 shrink-0" />
            <span>Spiritual Consistency & Weekly Rhythm</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-display font-semibold text-text-primary">
            Words of Wisdom Activity
          </h2>
          <p className="text-sm sm:text-base text-text-secondary max-w-2xl">
            Every Quran reading, prophetic story, Hadith bookmark, and reflection brightens your daily square so you can see how you spent each week.
          </p>
        </div>

        {/* Interactive Timeframe Segmented Control */}
        <div
          role="tablist"
          aria-label="Activity history window"
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-bg-inset border border-[var(--border-subtle)] self-start sm:self-auto shrink-0 font-ui"
        >
          <button
            role="tab"
            aria-selected={rangeWeeks === 12}
            onClick={() => setRangeWeeks(12)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              rangeWeeks === 12
                ? 'bg-accent-gold text-bg-primary'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            12 Weeks
          </button>
          <button
            role="tab"
            aria-selected={rangeWeeks === 24}
            onClick={() => setRangeWeeks(24)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              rangeWeeks === 24
                ? 'bg-accent-gold text-bg-primary'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            24 Weeks
          </button>
        </div>
      </div>

      {/* 4-Column Quantitative Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 font-ui">
        <div className="p-4 rounded-xl bg-bg-inset border border-[var(--border-subtle)] space-y-1">
          <span className="text-xs text-text-muted block">This Week</span>
          <div className="text-2xl font-display font-semibold text-text-primary tabular-nums">
            {stats.thisWeekTotal}
            <span className="font-ui text-xs font-normal text-text-muted ml-1.5">
              {stats.thisWeekTotal === 1 ? 'moment' : 'moments'}
            </span>
          </div>
          <div className="text-xs text-emerald-500 font-medium tabular-nums">
            {stats.thisWeekActiveDays} of 7 days active
          </div>
        </div>

        <div className="p-4 rounded-xl bg-bg-inset border border-[var(--border-subtle)] space-y-1">
          <span className="text-xs text-text-muted flex items-center gap-1">
            <Flame className="w-3.5 h-3.5 text-accent-gold" />
            Current Streak
          </span>
          <div className="text-2xl font-display font-semibold text-text-primary tabular-nums">
            {stats.currentStreak}
            <span className="font-ui text-xs font-normal text-text-muted ml-1.5">
              {stats.currentStreak === 1 ? 'day' : 'days'}
            </span>
          </div>
          <div className="text-xs text-text-muted tabular-nums">
            Best in window: {stats.bestStreak}d
          </div>
        </div>

        <div className="p-4 rounded-xl bg-bg-inset border border-[var(--border-subtle)] space-y-1">
          <span className="text-xs text-text-muted block">Weekly Focus</span>
          <div className="text-xl sm:text-2xl font-display font-semibold text-text-primary truncate">
            {stats.topCategory ? CATEGORY_META[stats.topCategory].shortLabel : 'Open'}
          </div>
          <div className="text-xs text-text-muted tabular-nums">
            {stats.topCategory
              ? `${stats.topCategoryCount} ${stats.topCategoryCount === 1 ? 'session' : 'sessions'} this week`
              : 'Explore Quran or Stories'}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-bg-inset border border-[var(--border-subtle)] space-y-1">
          <span className="text-xs text-text-muted flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5 text-accent-gold" />
            {rangeWeeks}-Week Total
          </span>
          <div className="text-2xl font-display font-semibold text-text-primary tabular-nums">
            {stats.windowTotal}
            <span className="font-ui text-xs font-normal text-text-muted ml-1.5">
              total
            </span>
          </div>
          <div className="text-xs text-text-muted tabular-nums">
            Across {stats.windowActiveDays} active days
          </div>
        </div>
      </div>

      {/* This Week at a Glance (Monday - Sunday Ribbon) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 font-ui">
          <h3 className="text-sm font-semibold text-text-primary">
            This Week (Mon – Sun)
          </h3>
          <span className="text-xs text-text-muted">
            Tap any day to inspect activity
          </span>
        </div>

        <div className="grid grid-cols-7 gap-2 sm:gap-3 font-ui">
          {currentWeekDays.map((day, index) => {
            const level = getIntensityLevel(day.count);
            const isSelected = selectedDateKey === day.key;
            const style = getBoxStyle(level, isLightTheme, day.isFuture);

            return (
              <button
                key={day.key}
                type="button"
                disabled={day.isFuture}
                onClick={() => setSelectedDateKey(day.key)}
                aria-label={`${WEEKDAY_SHORT[index]} ${day.date.getDate()}: ${day.count} wisdom interactions`}
                className={`min-h-[76px] p-2 sm:p-2.5 rounded-xl border flex flex-col items-center justify-between gap-1.5 transition-all cursor-pointer disabled:cursor-default ${
                  isSelected
                    ? 'border-accent-gold bg-accent-gold/10'
                    : day.isToday
                    ? 'border-emerald-500/50 bg-bg-inset'
                    : 'border-[var(--border-subtle)] bg-bg-inset/70 hover:border-accent-gold/40'
                }`}
              >
                <div className="flex flex-col items-center leading-tight">
                  <span className="text-[11px] text-text-muted font-medium">
                    {WEEKDAY_SHORT[index]}
                  </span>
                  <span
                    className={`text-xs font-semibold tabular-nums mt-0.5 ${
                      day.isToday ? 'text-accent-gold' : 'text-text-primary'
                    }`}
                  >
                    {day.date.getDate()}
                  </span>
                </div>

                <span
                  className="w-5 h-5 sm:w-6 sm:h-6 rounded-[5px] border transition-transform duration-150"
                  style={style}
                />

                <span className="text-[11px] font-medium tabular-nums text-text-secondary">
                  {day.isFuture ? '—' : day.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* GitHub-Style Contribution Heatmap Grid */}
      <div className="pt-5 border-t border-[var(--border-subtle)] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 font-ui">
          <div className="text-sm font-semibold text-text-primary">
            {rangeWeeks}-Week Contribution Grid
          </div>
          <div className="text-xs text-text-muted">
            Darker green reflects deeper engagement with wisdom each day
          </div>
        </div>

        <div className="overflow-x-auto pb-2">
          <div className="inline-flex flex-col gap-1.5 min-w-max">
            {/* Month Labels Row */}
            <div className="flex items-center pl-8 font-ui text-[11px] text-text-muted">
              {weeks.map((week, wIdx) => {
                const header = monthHeaders.find((m) => m.weekIndex === wIdx);
                return (
                  <div
                    key={week.mondayKey}
                    className="w-[15px] sm:w-[17px] mr-[4px] shrink-0 overflow-visible whitespace-nowrap"
                  >
                    {header ? header.label : ''}
                  </div>
                );
              })}
            </div>

            {/* Matrix: Weekday Labels + Week Columns */}
            <div className="flex items-start gap-2">
              {/* Day-of-week Labels (Mon, Wed, Fri) */}
              <div className="grid grid-rows-7 gap-[4px] font-ui text-[11px] text-text-muted pr-1 select-none">
                {WEEKDAY_SHORT.map((label, idx) => (
                  <div
                    key={label}
                    className="h-[15px] sm:h-[17px] flex items-center leading-none"
                  >
                    {idx === 0 || idx === 2 || idx === 4 ? label : ''}
                  </div>
                ))}
              </div>

              {/* Green Contribution Squares */}
              <div className="flex items-start gap-[4px]">
                {weeks.map((week) => (
                  <div key={week.mondayKey} className="grid grid-rows-7 gap-[4px]">
                    {week.days.map((day) => {
                      const level = getIntensityLevel(day.count);
                      const isSelected = selectedDateKey === day.key;
                      const style = getBoxStyle(level, isLightTheme, day.isFuture);
                      const labelDate = day.date.toLocaleDateString(undefined, {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                      });

                      return (
                        <button
                          key={day.key}
                          type="button"
                          disabled={day.isFuture}
                          onClick={() => setSelectedDateKey(day.key)}
                          title={
                            day.isFuture
                              ? `${labelDate}`
                              : `${labelDate}: ${day.count} ${
                                  day.count === 1 ? 'wisdom moment' : 'wisdom moments'
                                }`
                          }
                          aria-label={`${labelDate}: ${day.count} wisdom interactions`}
                          className={`w-[15px] h-[15px] sm:w-[17px] sm:h-[17px] rounded-[3px] border transition-transform duration-150 cursor-pointer disabled:cursor-default ${
                            !day.isFuture ? 'hover:scale-125' : ''
                          } ${
                            isSelected
                              ? 'ring-2 ring-accent-gold ring-offset-1 ring-offset-bg-card scale-110'
                              : day.isToday
                              ? 'ring-1 ring-text-secondary/50'
                              : ''
                          }`}
                          style={style}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Selected Day Inspector + Scale Legend */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-1 font-ui text-xs">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-text-secondary">
            <span className="font-semibold text-text-primary">
              {selectedDayInfo.formattedDate}
            </span>
            <span aria-hidden="true" className="text-text-muted">·</span>
            <span className="tabular-nums text-emerald-500 font-medium">
              {selectedDayInfo.count}{' '}
              {selectedDayInfo.count === 1 ? 'wisdom moment' : 'wisdom moments'}
            </span>
            {selectedDayInfo.categoryParts.length > 0 && (
              <>
                <span aria-hidden="true" className="text-text-muted">·</span>
                <span className="text-text-muted">
                  {selectedDayInfo.categoryParts.join(' · ')}
                </span>
              </>
            )}
            {selectedDayInfo.recentLabels.length > 0 && (
              <>
                <span aria-hidden="true" className="text-text-muted">·</span>
                <span className="text-text-muted truncate max-w-xs">
                  {selectedDayInfo.recentLabels.slice(0, 2).join(', ')}
                </span>
              </>
            )}
          </div>

          {/* GitHub-style Less .. More Legend */}
          <div className="flex items-center gap-1.5 text-text-muted shrink-0">
            <span>Less</span>
            {([0, 1, 2, 3, 4] as const).map((lvl) => (
              <span
                key={lvl}
                className="w-3.5 h-3.5 rounded-[3px] border"
                style={getBoxStyle(lvl, isLightTheme, false)}
                aria-hidden="true"
              />
            ))}
            <span>More</span>
          </div>
        </div>
      </div>

      {/* How You Spent Your Week + Quick Offline Log */}
      <div className="pt-5 border-t border-[var(--border-subtle)] grid grid-cols-1 lg:grid-cols-12 gap-6 items-start font-ui">
        {/* Category Distribution for This Week */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-text-primary">
              How You Spent This Week
            </h3>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('stories')}
                className="text-xs font-medium text-accent-gold hover:underline cursor-pointer"
              >
                Explore Stories & Wisdom →
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5">
            {(Object.keys(CATEGORY_META) as ActivityCategory[]).map((cat) => {
              const value = stats.weekCategories[cat] || 0;
              const widthPct = value > 0 ? Math.max(8, Math.round((value / maxWeekCategoryVal) * 100)) : 0;

              return (
                <div key={cat} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-text-secondary">{CATEGORY_META[cat].label}</span>
                    <span className="tabular-nums font-semibold text-text-primary">{value}</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-bg-inset overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${widthPct}%`,
                        backgroundColor: isLightTheme ? '#30A14E' : '#26A641',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Quick Check-in for Offline Practice */}
        <div className="lg:col-span-5 space-y-3">
          <div className="space-y-0.5">
            <h3 className="text-sm font-semibold text-text-primary">
              Record Today’s Wisdom Moment
            </h3>
            <p className="text-xs text-text-muted">
              Practiced offline with a physical Mushaf or book? Tap to log it to today’s square.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {[
              {
                category: 'quran' as ActivityCategory,
                label: 'Quran Reading',
                icon: <BookOpen className="w-3.5 h-3.5 shrink-0" />,
              },
              {
                category: 'wisdom' as ActivityCategory,
                label: 'Sunnah & Hadith',
                icon: <Sparkles className="w-3.5 h-3.5 shrink-0" />,
              },
              {
                category: 'story' as ActivityCategory,
                label: 'Prophetic Story',
                icon: <Scroll className="w-3.5 h-3.5 shrink-0" />,
              },
              {
                category: 'reflection' as ActivityCategory,
                label: 'Daily Reflection',
                icon: <PenLine className="w-3.5 h-3.5 shrink-0" />,
              },
            ].map((item) => {
              const justLogged = recentLoggedCategory === item.category;
              return (
                <button
                  key={item.category}
                  type="button"
                  onClick={() => handleQuickLog(item.category, item.label)}
                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                    justLogged
                      ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-400'
                      : 'border-[var(--border-subtle)] bg-bg-inset hover:border-accent-gold/55 text-text-primary'
                  }`}
                >
                  {justLogged ? (
                    <Check className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
                  ) : (
                    <span className="text-accent-gold">{item.icon}</span>
                  )}
                  <span className="truncate">
                    {justLogged ? 'Logged today' : `+ ${item.label}`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </OrnamentedCard>
  );
}
