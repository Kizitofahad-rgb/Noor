import React, { useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Moon,
  ArrowRight,
  Award,
} from 'lucide-react';
import { OrnamentedCard } from './Ornamentation';
import { getNextSunnahFastInfo } from '@/lib/sunnahData';

interface HomeSunnahReminderCardProps {
  onNavigate: (tab: string) => void;
}

export function HomeSunnahReminderCard({ onNavigate }: HomeSunnahReminderCardProps) {
  const todayKey = new Date().toISOString().slice(0, 10);
  const fastInfo = getNextSunnahFastInfo();

  const [rawatibChecked, setRawatibChecked] = useState<Record<string, boolean>>(() => {
    try {
      const stored = localStorage.getItem(`noor_rawatib_${todayKey}`);
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  });

  const toggleItem = (key: string) => {
    setRawatibChecked((prev) => {
      const updated = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem(`noor_rawatib_${todayKey}`, JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });
  };

  const checklistItems = [
    { id: 'fajr_before', label: 'Fajr · 2 Before Fard', rakahs: 2 },
    { id: 'dhuhr_before_1', label: 'Dhuhr · First 2 Before', rakahs: 2 },
    { id: 'dhuhr_before_2', label: 'Dhuhr · Second 2 Before', rakahs: 2 },
    { id: 'dhuhr_after', label: 'Dhuhr · 2 After Fard', rakahs: 2 },
    { id: 'maghrib_after', label: 'Maghrib · 2 After Fard', rakahs: 2 },
    { id: 'isha_after', label: 'Isha · 2 After Fard', rakahs: 2 },
  ];

  const totalRawatib = checklistItems.reduce((acc, item) => {
    return acc + (rawatibChecked[item.id] ? item.rakahs : 0);
  }, 0);

  const isPalaceBuilt = totalRawatib === 12;

  return (
    <OrnamentedCard className="p-7 sm:p-9 space-y-7">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
        <div className="space-y-1.5">
          <div className="font-ui text-sm text-accent-gold font-medium flex items-center gap-2">
            <Award className="w-4 h-4" />
            <span>Prophetic Sunnah · 12 Confirmed Rawatib</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-display font-semibold text-text-primary">
            Daily Sunnah Prayers & Fasting
          </h2>
          <p className="text-base sm:text-lg text-text-secondary">
            Fulfill the 12 daily voluntary Rak’ahs promised a house in Paradise (Sahih Muslim #728).
          </p>
        </div>

        <button
          onClick={() => onNavigate('sunnah')}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-accent-gold hover:bg-accent-gold-dim text-bg-primary font-ui font-semibold text-sm transition-colors self-start sm:self-auto shrink-0 cursor-pointer whitespace-nowrap"
        >
          <span>Full Sunnah Guide</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Main Split: 12 Rawatib Checklist & Fasting Reminder */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 12 Rawatib Tracker */}
        <div className="lg:col-span-2 space-y-4 bg-bg-inset p-6 rounded-xl border border-[var(--border-subtle)]">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="font-ui text-base font-semibold text-text-primary">
                Today’s 12 Sunan Rawatib
              </div>
              <div className="font-ui text-sm text-text-muted">
                Tap each prayer you have completed today
              </div>
            </div>

            <div className="font-display text-2xl font-bold text-accent-gold tabular-nums">
              {totalRawatib} / 12
            </div>
          </div>

          {/* Progress Bar */}
          <div className="w-full bg-bg-card h-2 rounded-full overflow-hidden">
            <div
              className="bg-accent-gold h-full rounded-full transition-all duration-300"
              style={{ width: `${(totalRawatib / 12) * 100}%` }}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 pt-1">
            {checklistItems.map((item) => {
              const isChecked = !!rawatibChecked[item.id];
              return (
                <button
                  key={item.id}
                  onClick={() => toggleItem(item.id)}
                  className={`flex items-center justify-between p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                    isChecked
                      ? 'bg-accent-gold/15 border-accent-gold text-text-primary'
                      : 'bg-bg-card border-[var(--border-subtle)] hover:border-accent-gold/50 text-text-secondary hover:text-text-primary'
                  }`}
                >
                  <span className="font-ui text-sm font-medium">{item.label}</span>
                  {isChecked ? (
                    <CheckCircle2 className="w-4 h-4 text-accent-gold shrink-0 ml-2" />
                  ) : (
                    <Circle className="w-4 h-4 text-text-muted shrink-0 ml-2" />
                  )}
                </button>
              );
            })}
          </div>

          {isPalaceBuilt && (
            <div className="pt-2 font-ui text-sm text-accent-gold font-semibold">
              All 12 confirmed Sunan completed today — may Allah accept them from you.
            </div>
          )}
        </div>

        {/* Fasting Countdown Panel */}
        <div className="bg-bg-inset p-6 rounded-xl border border-[var(--border-subtle)] flex flex-col justify-between space-y-4">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between font-ui text-sm">
              <span className="text-accent-gold font-medium inline-flex items-center gap-2">
                <Moon className="w-4 h-4" />
                <span>Next Prophetic Fast</span>
              </span>
              <span className="text-text-muted">
                {fastInfo.isTodayFastDay ? 'Today' : 'Upcoming'}
              </span>
            </div>

            <div className="font-display text-2xl font-semibold text-text-primary">
              {fastInfo.fastName}
            </div>

            <p className="text-base text-text-secondary leading-relaxed">
              {fastInfo.reason}
            </p>
          </div>

          <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between font-ui">
            <div>
              <span className="text-xs text-text-muted block">Day</span>
              <span className="text-sm font-semibold text-text-primary">{fastInfo.nextDayName}</span>
            </div>

            <div className="text-right">
              <span className="text-xs text-text-muted block">Countdown</span>
              <span className="text-base font-bold text-accent-gold tabular-nums">
                {fastInfo.isTodayFastDay ? 'Fasting Today' : `${fastInfo.daysRemaining} Days`}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Clean Unboxed Prayer Summary Strip */}
      <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center gap-x-6 gap-y-2 font-ui text-sm text-text-secondary">
        <span className="font-semibold text-accent-gold">Daily Rule:</span>
        <span>
          <strong className="text-text-primary">Fajr</strong> 2 before (none after)
        </span>
        <span>
          <strong className="text-text-primary">Dhuhr</strong> 4 before · 2 after
        </span>
        <span>
          <strong className="text-text-primary">Asr</strong> 4 voluntary before (prohibited after)
        </span>
        <span>
          <strong className="text-text-primary">Maghrib</strong> 2 after
        </span>
        <span>
          <strong className="text-text-primary">Isha</strong> 2 after + Witr
        </span>
      </div>
    </OrnamentedCard>
  );
}
