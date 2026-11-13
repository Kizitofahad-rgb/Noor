import React from 'react';
import { X, Check, Palette, Type } from 'lucide-react';
import { useNoor, type AppThemeId, type TextScaleId } from '@/context/NoorContext';

interface ThemeOption {
  id: AppThemeId;
  name: string;
  arabicName: string;
  description: string;
  paletteColors: string[];
}

const themeOptions: ThemeOption[] = [
  {
    id: 'dynamic',
    name: 'Sanctuary Obsidian & Gold',
    arabicName: 'المعتم الهادئ والذهب',
    description: 'Claude-inspired warm charcoal canvas with high-contrast ivory ink and restrained gold accents that adapt gently per section.',
    paletteColors: ['#121513', '#1A1E1B', '#D6A84E', '#D8D1C4', '#F5F2EB'],
  },
  {
    id: 'parchment',
    name: 'Warm Paper Light Mode',
    arabicName: 'الورق الدافئ المريح للعين',
    description: 'Crisp warm alabaster paper with deep espresso ink and bronze accents, engineered for effortless daytime and bright-room reading.',
    paletteColors: ['#FAF8F3', '#F2EDE3', '#9A6B2F', '#48443C', '#1D1C19'],
  },
  {
    id: 'emerald',
    name: 'Quiet Forest Emerald',
    arabicName: 'الزمرد الهادئ',
    description: 'Deep botanical slate-emerald with soft Medina brass tones for serene Quranic recitation and contemplation.',
    paletteColors: ['#0D1713', '#14221C', '#E0BE66', '#DDD6C8', '#F7F4EC'],
  },
  {
    id: 'obsidian',
    name: 'Midnight OLED Black',
    arabicName: 'السواد الليلي العميق',
    description: 'Ultra-dark pitch surface with warm amber highlights for zero-glare night study and Tahajjud reflections.',
    paletteColors: ['#080909', '#121414', '#E0B050', '#D4D4D1', '#F5F5F4'],
  },
  {
    id: 'ochre',
    name: 'Desert Sandstone & Umber',
    arabicName: 'الرمال الدافئة',
    description: 'Grounded warm umber and sandstone clay inspired by historical prophetic chronicles.',
    paletteColors: ['#16120F', '#201A16', '#D99256', '#DED2C6', '#F7F2EC'],
  },
  {
    id: 'sapphire',
    name: 'Midnight Lapis Slate',
    arabicName: 'اللازورد الليلي',
    description: 'Cool architectural navy slate paired with soft sky-blue accents for Hadith and scholarly study.',
    paletteColors: ['#10141B', '#171D27', '#93C5FD', '#CFD8E3', '#F3F6FA'],
  },
];

const textScaleOptions: { id: TextScaleId; label: string; sizeDesc: string; hint: string }[] = [
  { id: 'comfortable', label: 'Standard', sizeDesc: '16.5px', hint: 'Compact editorial density' },
  { id: 'large', label: 'Large (Default)', sizeDesc: '18px', hint: 'Generous reading comfort' },
  { id: 'cinema', label: 'Far-Distance', sizeDesc: '20px', hint: 'Crisp visibility from afar' },
];

export function ThemeSelectorModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const { appTheme, setAppTheme, textScale, setTextScale } = useNoor();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-bg-card rounded-2xl border border-[var(--border-subtle)] shadow-2xl p-6 sm:p-8 text-text-primary my-auto max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-5 border-b border-[var(--border-subtle)] shrink-0">
          <div>
            <div className="flex items-center gap-2 text-sm font-ui font-medium text-accent-gold mb-1">
              <Palette className="w-4 h-4" />
              <span>Appearance & Distance Legibility</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold font-display text-text-primary tracking-tight">
              Reading Atmosphere & Type Scale
            </h2>
          </div>

          <button
            onClick={onClose}
            className="p-2.5 rounded-xl text-text-muted hover:text-text-primary hover:bg-bg-inset transition-colors shrink-0 cursor-pointer"
            aria-label="Close appearance settings"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="py-5 overflow-y-auto space-y-6 flex-1 pr-1">
          {/* Distance Readability / Type Scale Selector */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-ui font-semibold text-text-primary">
              <Type className="w-4 h-4 text-accent-gold" />
              <span>Global Reading Size</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {textScaleOptions.map((opt) => {
                const isActive = textScale === opt.id;
                return (
                  <button
                    key={opt.id}
                    onClick={() => setTextScale(opt.id)}
                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                      isActive
                        ? 'bg-accent-gold/15 border-accent-gold text-text-primary'
                        : 'bg-bg-inset/60 border-[var(--border-subtle)] text-text-secondary hover:border-accent-gold/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-ui font-semibold text-sm">{opt.label}</span>
                      <span className="font-ui text-xs tabular-nums text-accent-gold font-semibold">
                        {opt.sizeDesc}
                      </span>
                    </div>
                    <p className="text-xs font-ui text-text-muted mt-1 leading-snug">{opt.hint}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Color Palette Grid */}
          <div className="space-y-3">
            <div className="text-sm font-ui font-semibold text-text-primary">
              Sanctuary Surface Theme
            </div>
            <div className="space-y-2.5">
              {themeOptions.map((opt) => {
                const isSelected = appTheme === opt.id;
                return (
                  <button
                    key={opt.id}
                    onClick={() => setAppTheme(opt.id)}
                    className={`w-full p-4 rounded-xl border text-left transition-all cursor-pointer flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${
                      isSelected
                        ? 'border-accent-gold bg-accent-gold/10'
                        : 'border-[var(--border-subtle)] bg-bg-inset/50 hover:border-accent-gold/45'
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-3 flex-wrap">
                        <span className="font-display font-semibold text-lg text-text-primary">
                          {opt.name}
                        </span>
                        <span className="font-arabic text-accent-gold text-base">
                          {opt.arabicName}
                        </span>
                      </div>
                      <p className="text-sm font-editorial text-text-secondary leading-relaxed">
                        {opt.description}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                      <div className="flex items-center -space-x-1.5 p-1 bg-bg-primary rounded-lg border border-[var(--border-subtle)]">
                        {opt.paletteColors.map((col, idx) => (
                          <span
                            key={idx}
                            className="w-4 h-4 rounded-full border border-black/25"
                            style={{ backgroundColor: col }}
                          />
                        ))}
                      </div>

                      <div
                        className={`w-6 h-6 rounded-full border flex items-center justify-center transition-colors ${
                          isSelected
                            ? 'bg-accent-gold border-accent-gold text-bg-primary'
                            : 'border-[var(--border-subtle)] bg-bg-primary'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5" />}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3 shrink-0">
          <span className="text-sm font-ui text-text-muted">
            Preferences saved automatically
          </span>

          <button
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-accent-gold text-bg-primary font-ui font-semibold text-sm hover:bg-accent-gold-dim transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
