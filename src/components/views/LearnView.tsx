import { useState } from 'react';
import {
  Volume2,
  BookOpen,
  Sparkles,
  Search,
  Check,
} from 'lucide-react';
import {
  lessons,
  arabicAlphabet,
  arabicVowels,
  glossary,
  dailyDuas,
} from '@/lib/content';
import { tajweedStyles, tajweedOrder } from '@/lib/tajweed';
import { useNoor } from '@/context/NoorContext';
import { OrnamentedCard, BorderedSubPanel, SectionDivider } from '../Ornamentation';
import { LessonDetailModal } from '../LessonDetailModal';
import { playUniversalDua } from '../../lib/spatialAudio3d';

export function LearnView() {
  const { completedLessons, toggleLesson, isLessonCompleted } = useNoor();
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'alphabet' | 'vowels' | 'tajweed' | 'glossary' | 'duas'>('alphabet');
  const [glossarySearch, setGlossarySearch] = useState('');
  const [letterSearch, setLetterSearch] = useState('');
  const [duaCategory, setDuaCategory] = useState<string>('All');
  const [playingAudioKey, setPlayingAudioKey] = useState<string | null>(null);

  const playArabicAudio = (key: string, arabicText: string) => {
    setPlayingAudioKey(key);
    try {
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(523.25, ctx.currentTime);
          gain.gain.setValueAtTime(0.12, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start();
          osc.stop(ctx.currentTime + 0.28);
        }
      } catch {}

      if ('speechSynthesis' in window) {
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }
        const utterance = new SpeechSynthesisUtterance(arabicText);
        const voices = window.speechSynthesis.getVoices();
        const arabicVoice = voices.find((v) => v.lang.startsWith('ar'));
        if (arabicVoice) {
          utterance.voice = arabicVoice;
          utterance.rate = 0.85;
        } else {
          utterance.rate = 0.82;
        }
        (window as any).__activeNoorUtterance = utterance;
        utterance.onend = () => setPlayingAudioKey(null);
        utterance.onerror = () => setPlayingAudioKey(null);
        window.speechSynthesis.speak(utterance);
      } else {
        setTimeout(() => setPlayingAudioKey(null), 1000);
      }
    } catch {
      setTimeout(() => setPlayingAudioKey(null), 1000);
    }
  };

  const filteredAlphabet = arabicAlphabet.filter((l) => {
    const q = letterSearch.toLowerCase();
    return (
      l.name.toLowerCase().includes(q) ||
      l.transliteration.toLowerCase().includes(q) ||
      l.arabic.includes(q) ||
      l.exampleWord.includes(q) ||
      l.exampleMeaning.toLowerCase().includes(q) ||
      (l.makhraj && l.makhraj.toLowerCase().includes(q))
    );
  });

  const filteredGlossary = glossary.filter((item) => {
    const q = glossarySearch.toLowerCase();
    return (
      item.transliteration.toLowerCase().includes(q) ||
      item.arabic.includes(q) ||
      item.meaning.toLowerCase().includes(q) ||
      item.deepExplanation.toLowerCase().includes(q) ||
      item.root.toLowerCase().includes(q)
    );
  });

  const filteredDuas = dailyDuas.filter((d) => {
    return duaCategory === 'All' || d.category === duaCategory;
  });

  return (
    <div className="space-y-9 max-w-6xl mx-auto pb-14 text-text-primary">
      <div>
        <h2 className="text-2xl sm:text-3xl font-display font-semibold text-text-primary">
          Arabic Learning Track (مسار لغة القرآن)
        </h2>
        <p className="text-text-secondary text-base sm:text-lg mt-1">
          A clear progression from all 28 Arabic letters and vowels to Tajweed rules, spiritual roots, and daily Du’as.
        </p>
      </div>

      {/* Curriculum Lessons */}
      <div className="space-y-4">
        <div className="flex items-center justify-between font-ui text-sm">
          <span className="font-semibold text-accent-gold tabular-nums">
            Curriculum Lessons ({completedLessons.length}/{lessons.length} completed)
          </span>
          <span className="font-semibold text-accent-gold tabular-nums">
            {Math.round((completedLessons.length / lessons.length) * 100)}%
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {lessons.map((lesson) => {
            const isDone = isLessonCompleted(lesson.id);
            return (
              <OrnamentedCard
                key={lesson.id}
                onClick={() => setSelectedLessonId(lesson.id)}
                className={`p-5 sm:p-6 flex items-center justify-between gap-4 cursor-pointer ${
                  isDone ? 'border-accent-gold bg-accent-gold/10' : ''
                }`}
              >
                <div className="flex items-center gap-4">
                  <div
                    className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border ${
                      isDone
                        ? 'bg-accent-gold text-bg-primary border-accent-gold'
                        : 'bg-bg-inset text-accent-gold border-[var(--border-subtle)]'
                    }`}
                  >
                    {isDone ? <Check className="w-5 h-5" /> : <BookOpen className="w-5 h-5" />}
                  </div>
                  <div>
                    <h3 className="font-display font-semibold text-xl text-text-primary">
                      {lesson.title}
                    </h3>
                    <p className="text-base text-text-secondary mt-0.5">{lesson.subtitle}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0 font-ui">
                  <span className="text-sm text-text-muted tabular-nums">{lesson.duration}</span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleLesson(lesson.id);
                    }}
                    title={isDone ? 'Mark as incomplete' : 'Mark as complete'}
                    className={`w-7 h-7 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                      isDone
                        ? 'bg-accent-gold border-accent-gold text-bg-primary'
                        : 'border-[var(--border-subtle)] bg-bg-inset hover:border-accent-gold'
                    }`}
                  >
                    {isDone && <Check className="w-4 h-4" />}
                  </button>
                </div>
              </OrnamentedCard>
            );
          })}
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="space-y-6 pt-4 border-t border-[var(--border-subtle)]">
        <div className="flex flex-wrap items-center gap-1.5 bg-bg-card border border-[var(--border-subtle)] p-1.5 rounded-xl font-ui text-sm">
          {(
            [
              { id: 'alphabet', label: `28 Letters (${arabicAlphabet.length})` },
              { id: 'vowels', label: `Vowels (${arabicVowels.length})` },
              { id: 'tajweed', label: 'Tajweed Essentials' },
              { id: 'glossary', label: `Root Glossary (${glossary.length})` },
              { id: 'duas', label: `Daily Du’as (${dailyDuas.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`px-4 py-2 rounded-lg font-medium transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === t.id
                  ? 'bg-accent-gold text-bg-primary font-semibold'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Alphabet */}
        {activeTab === 'alphabet' && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-2xl font-display font-semibold text-text-primary">
                  Arabic Alphabet (حروف الهجاء)
                </h3>
                <p className="text-base text-text-secondary mt-0.5">
                  Tap any letter to hear pronunciation and inspect articulation points (Makhārij).
                </p>
              </div>

              <div className="relative w-full sm:w-64 font-ui">
                <Search className="w-4 h-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={letterSearch}
                  onChange={(e) => setLetterSearch(e.target.value)}
                  placeholder="Filter letters..."
                  className="w-full bg-bg-card border border-[var(--border-subtle)] rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent-gold"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {filteredAlphabet.map((letter) => {
                const isPlaying = playingAudioKey === `letter-${letter.name}`;
                return (
                  <OrnamentedCard
                    key={letter.name}
                    onClick={() => playArabicAudio(`letter-${letter.name}`, letter.arabic)}
                    className={`p-5 text-center cursor-pointer ${
                      isPlaying ? 'border-accent-gold bg-accent-gold/10' : ''
                    }`}
                  >
                    <div className="font-arabic text-5xl text-accent-gold mb-2 font-bold select-none leading-tight">
                      {letter.arabic}
                    </div>
                    <div className="flex items-center justify-center gap-2 text-lg font-display font-semibold text-text-primary">
                      <span>{letter.name}</span>
                      <Volume2 className="w-4 h-4 text-accent-gold" />
                    </div>
                    <div className="font-ui text-sm text-text-secondary mt-0.5">
                      /{letter.transliteration}/
                    </div>
                    {letter.makhraj && (
                      <div className="mt-1 font-ui text-xs text-accent-gold truncate">
                        {letter.makhraj}
                      </div>
                    )}
                    <div className="mt-3 pt-3 border-t border-[var(--border-subtle)]">
                      <div className="font-arabic text-2xl text-accent-gold font-bold">
                        {letter.exampleWord}
                      </div>
                      <div className="text-sm text-text-secondary mt-0.5">
                        “{letter.exampleMeaning}”
                      </div>
                    </div>
                  </OrnamentedCard>
                );
              })}
            </div>
          </div>
        )}

        {/* Vowels */}
        {activeTab === 'vowels' && (
          <div className="space-y-5">
            <div>
              <h3 className="text-2xl font-display font-semibold text-text-primary">
                Harakāt & Short Vowels
              </h3>
              <p className="text-base text-text-secondary mt-0.5">
                Vowel markings that guide accurate Quranic reading and grammar.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              {arabicVowels.map((vowel) => {
                const isPlaying = playingAudioKey === `vowel-${vowel.name}`;
                return (
                  <OrnamentedCard
                    key={vowel.name}
                    onClick={() => playArabicAudio(`vowel-${vowel.name}`, vowel.example)}
                    className={`p-5 text-center cursor-pointer ${
                      isPlaying ? 'border-accent-gold bg-accent-gold/10' : ''
                    }`}
                  >
                    <div className="font-arabic text-5xl text-accent-gold mb-2 font-bold select-none">
                      {vowel.arabicSymbol}
                    </div>
                    <div className="flex items-center justify-center gap-2 text-lg font-display font-semibold text-text-primary">
                      <span>{vowel.name}</span>
                      <Volume2 className="w-4 h-4 text-accent-gold" />
                    </div>
                    <div className="font-ui text-sm text-accent-gold font-medium mt-1">
                      {vowel.sound}
                    </div>
                    <p className="text-sm text-text-secondary mt-2 leading-relaxed">
                      {vowel.description}
                    </p>
                    <div className="mt-4 pt-3 border-t border-[var(--border-subtle)]">
                      <div className="font-arabic text-2xl text-accent-gold font-bold">
                        {vowel.example}
                      </div>
                      <div className="text-sm text-text-secondary mt-0.5">
                        “{vowel.exampleMeaning}”
                      </div>
                    </div>
                  </OrnamentedCard>
                );
              })}
            </div>
          </div>
        )}

        {/* Tajweed */}
        {activeTab === 'tajweed' && (
          <div className="space-y-6">
            <OrnamentedCard className="p-7 space-y-3">
              <span className="font-ui text-sm font-medium text-accent-gold block">
                Science of Tajweed (علم التجويد)
              </span>
              <h3 className="text-2xl font-display font-semibold text-text-primary">
                Reciting Every Letter with Precision
              </h3>
              <p className="text-base sm:text-lg text-text-secondary leading-relaxed max-w-3xl">
                Tajweed ensures every letter of revelation is articulated from its proper origin with clarity, calm rhythm, and beauty.
              </p>
            </OrnamentedCard>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {tajweedOrder.map((ruleKey) => {
                const style = tajweedStyles[ruleKey];
                return (
                  <OrnamentedCard key={ruleKey} className="p-6 space-y-4">
                    <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
                      <div className="flex items-center gap-3">
                        <span
                          className="w-4 h-4 rounded-full"
                          style={{ backgroundColor: style.color }}
                        />
                        <h4 className="font-display font-semibold text-text-primary text-xl">
                          {style.label}
                        </h4>
                      </div>
                      <span className="font-arabic text-2xl font-bold" style={{ color: style.color }}>
                        {style.arabicName}
                      </span>
                    </div>

                    <BorderedSubPanel className="text-base font-medium text-text-primary">
                      Rule: {style.ruleTip}
                    </BorderedSubPanel>

                    <p className="text-base text-text-secondary leading-relaxed">
                      {style.description}
                    </p>
                  </OrnamentedCard>
                );
              })}
            </div>
          </div>
        )}

        {/* Glossary */}
        {activeTab === 'glossary' && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-2xl font-display font-semibold text-text-primary">
                  Quranic Words That Carry Worlds ({filteredGlossary.length})
                </h3>
                <p className="text-base text-text-secondary mt-0.5">
                  Core Quranic terms and three-letter Arabic roots.
                </p>
              </div>

              <div className="relative w-full sm:w-72 font-ui">
                <Search className="w-5 h-5 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={glossarySearch}
                  onChange={(e) => setGlossarySearch(e.target.value)}
                  placeholder="Filter glossary..."
                  className="w-full bg-bg-card border border-[var(--border-subtle)] rounded-xl pl-11 pr-3.5 py-2.5 text-base text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent-gold"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredGlossary.map((word) => {
                const isPlaying = playingAudioKey === `glossary-${word.transliteration}`;
                return (
                  <OrnamentedCard
                    key={word.transliteration}
                    className={`p-6 space-y-4 cursor-pointer ${
                      isPlaying ? 'border-accent-gold bg-accent-gold/10' : ''
                    }`}
                    onClick={() => playArabicAudio(`glossary-${word.transliteration}`, word.arabic)}
                  >
                    <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-display font-semibold text-text-primary text-2xl">
                            {word.transliteration}
                          </h4>
                          <Volume2 className="w-4 h-4 text-accent-gold" />
                        </div>
                        <div className="font-ui text-sm text-accent-gold font-medium mt-0.5">
                          Root: {word.root}
                        </div>
                      </div>
                      <span className="font-arabic text-4xl text-accent-gold font-bold">
                        {word.arabic}
                      </span>
                    </div>

                    <div>
                      <span className="font-ui text-sm font-semibold text-accent-gold block mb-1">
                        Direct Meaning
                      </span>
                      <p className="text-lg font-medium text-text-primary">{word.meaning}</p>
                    </div>

                    <div>
                      <span className="font-ui text-sm font-semibold text-accent-gold block mb-1">
                        Spiritual Essence
                      </span>
                      <p className="text-base text-text-secondary leading-relaxed">
                        {word.deepExplanation}
                      </p>
                    </div>

                    <BorderedSubPanel className="text-sm text-text-secondary flex items-start gap-2">
                      <Sparkles className="w-4 h-4 text-accent-gold shrink-0 mt-0.5" />
                      <span>{word.quranicOccurrence}</span>
                    </BorderedSubPanel>
                  </OrnamentedCard>
                );
              })}
            </div>
          </div>
        )}

        {/* Daily Duas */}
        {activeTab === 'duas' && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-2xl font-display font-semibold text-text-primary">
                  Prophetic & Quranic Du’as
                </h3>
                <p className="text-base text-text-secondary mt-0.5">
                  Authentic supplications with clear Arabic, transliteration, and spoken narration.
                </p>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 font-ui text-sm">
                {(
                  [
                    'All',
                    'Peace & Forgiveness',
                    'Guidance & Knowledge',
                    'Protection & Ease',
                    'Morning & Evening',
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setDuaCategory(cat)}
                    className={`px-3.5 py-1.5 rounded-lg font-medium whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                      duaCategory === cat
                        ? 'bg-accent-gold text-bg-primary font-semibold'
                        : 'bg-bg-card border border-[var(--border-subtle)] text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredDuas.map((dua) => {
                const isPlaying = playingAudioKey === `dua-${dua.id}`;
                return (
                  <OrnamentedCard key={dua.id} className="p-6 space-y-4">
                    <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)] gap-3">
                      <div>
                        <span className="font-ui text-xs text-accent-gold font-medium block">
                          {dua.category}
                        </span>
                        <h4 className="font-display font-semibold text-text-primary text-xl mt-0.5">
                          {dua.title}
                        </h4>
                      </div>
                      <button
                        onClick={() => {
                          const key = `dua-${dua.id}`;
                          if (playingAudioKey === key) {
                            if ('speechSynthesis' in window) window.speechSynthesis.cancel();
                            setPlayingAudioKey(null);
                          } else {
                            setPlayingAudioKey(key);
                            playUniversalDua(
                              {
                                arabic: dua.arabic,
                                transliteration: dua.transliteration,
                                translation: dua.translation,
                                title: dua.title,
                              },
                              (playing) => {
                                if (!playing) setPlayingAudioKey(null);
                              }
                            );
                          }
                        }}
                        className={`p-3 rounded-xl border transition-colors cursor-pointer shrink-0 ${
                          isPlaying
                            ? 'bg-accent-gold text-bg-primary border-accent-gold'
                            : 'bg-bg-inset text-accent-gold border-[var(--border-subtle)] hover:border-accent-gold'
                        }`}
                        title="Listen to Du'a narration"
                      >
                        <Volume2 className="w-5 h-5" />
                      </button>
                    </div>

                    <div className="p-4 rounded-xl bg-bg-inset border border-[var(--border-subtle)] text-right">
                      <p className="font-arabic text-2xl sm:text-3xl text-accent-gold font-bold leading-[2.2]" dir="rtl">
                        {dua.arabic}
                      </p>
                    </div>

                    <div className="space-y-2">
                      <div className="text-base text-accent-gold font-editorial italic">
                        {dua.transliteration}
                      </div>
                      <div className="text-base sm:text-lg text-text-primary leading-relaxed">
                        “{dua.translation}”
                      </div>
                    </div>

                    <BorderedSubPanel className="text-sm text-text-secondary space-y-1">
                      <div className="font-ui text-accent-gold font-semibold">Source: {dua.source}</div>
                      <div>{dua.benefit}</div>
                    </BorderedSubPanel>
                  </OrnamentedCard>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <SectionDivider />

      {selectedLessonId && (
        <LessonDetailModal
          lessonId={selectedLessonId}
          onClose={() => setSelectedLessonId(null)}
          isCompleted={isLessonCompleted(selectedLessonId)}
          onToggleComplete={() => toggleLesson(selectedLessonId)}
        />
      )}
    </div>
  );
}
