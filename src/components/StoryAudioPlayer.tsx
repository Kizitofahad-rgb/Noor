import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward,
  Music,
  Headphones,
  Compass,
  Wind,
  Radio,
  Loader2,
  Volume1,
  Waves,
  Moon,
  Download,
  MessageSquare,
  Send,
  Users,
  User,
  BookOpen,
  Sparkles,
  Sun,
  AlertCircle,
  Check,
  Mic,
  MicOff,
  Bookmark,
  Sliders,
} from 'lucide-react';
import type { ProphetStory } from '@/lib/storiesData';
import { getSurahAudioUrl } from '@/lib/recitationAudio';
import { useNoor } from '@/context/NoorContext';
import { CornerFlourishes } from './Ornamentation';
import { generateAdventuristicScript } from '@/lib/storyNarrationEngine';
import {
  spatial3DSound,
  voiceStudio,
  bulletproofNarrator,
  SOUNDSCAPE_PRESETS,
  type SoundscapeType,
} from '@/lib/spatialAudio3d';

interface StoryAudioPlayerProps {
  story: ProphetStory;
  onSectionClick?: (sectionId: string) => void;
  activeSectionId?: string;
}

export type NarratorPersona = 'chronicler' | 'traveler' | 'sage';
export type StorytellingMood = 'chronicle' | 'bedtime' | 'family' | 'reflective';
export type CastFormat = 'solo' | 'dialogue';
export type PlaylistMode = 'epic' | 'chapters';
export type BeatEmotion = 'calm' | 'awe' | 'dramatic' | 'tender' | 'reflective';

interface StorySceneItem {
  id: string;
  sectionId?: string;
  title: string;
  subtitle: string;
  rawText: string;
  icon: string;
}

interface WordTiming {
  index: number;
  text: string;
  startSec: number;
  endSec: number;
}

interface StoryBeat {
  speaker: 'Narrator' | 'Companion';
  text: string;
  emotion?: BeatEmotion;
  pauseAfterMs?: number;
}

interface DramatizedPayload {
  spokenText: string;
  dialogueLines: StoryBeat[];
  soloBeats: StoryBeat[];
}

interface CachedBeatAudio {
  url: string;
  blob: Blob;
  format: string;
  wordTimings: WordTiming[];
  durationSec: number;
}

interface QaTurn {
  id: string;
  question: string;
  answer: string;
  hasAudio: boolean;
  wordTimings: WordTiming[];
  audioBase64?: string;
  format?: string;
}

const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

function base64ToBlob(base64: string, mimeType = 'audio/mpeg'): Blob {
  const byteChars = atob(base64);
  const byteNumbers = new Array(byteChars.length);
  for (let i = 0; i < byteChars.length; i++) {
    byteNumbers[i] = byteChars.charCodeAt(i);
  }
  return new Blob([new Uint8Array(byteNumbers)], { type: mimeType });
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function mergeWavBlobs(blobs: Blob[]): Promise<Blob | null> {
  if (blobs.length === 0) return null;
  if (blobs.length === 1) return blobs[0];

  try {
    const buffers = await Promise.all(blobs.map((b) => b.arrayBuffer()));
    let fmtHeader: Uint8Array | null = null;
    const pcmChunks: Uint8Array[] = [];
    let totalDataLen = 0;

    for (const buf of buffers) {
      if (buf.byteLength < 44) return null;
      const view = new DataView(buf);
      const bytes = new Uint8Array(buf);
      const riff = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
      const wave = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
      if (riff !== 'RIFF' || wave !== 'WAVE') return null;

      let offset = 12;
      let chunkFmt: Uint8Array | null = null;
      let chunkData: Uint8Array | null = null;

      while (offset + 8 <= buf.byteLength) {
        const id = String.fromCharCode(
          bytes[offset],
          bytes[offset + 1],
          bytes[offset + 2],
          bytes[offset + 3]
        );
        const size = view.getUint32(offset + 4, true);
        const payloadStart = offset + 8;
        const payloadEnd = Math.min(buf.byteLength, payloadStart + size);

        if (id === 'fmt ' && size >= 16) {
          chunkFmt = bytes.slice(payloadStart, payloadStart + 16);
        } else if (id === 'data') {
          chunkData = bytes.slice(payloadStart, payloadEnd);
        }
        offset = payloadStart + size + (size % 2);
      }

      if (!chunkFmt || !chunkData) return null;
      if (!fmtHeader) {
        fmtHeader = chunkFmt;
      } else {
        // Ensure compatible sample rate / channels / bit depth
        for (let i = 0; i < 16; i++) {
          if (fmtHeader[i] !== chunkFmt[i]) return null;
        }
      }
      pcmChunks.push(chunkData);
      totalDataLen += chunkData.byteLength;
    }

    if (!fmtHeader || totalDataLen === 0) return null;
    const out = new Uint8Array(44 + totalDataLen);
    const outView = new DataView(out.buffer);
    out.set([0x52, 0x49, 0x46, 0x46], 0); // "RIFF"
    outView.setUint32(4, 36 + totalDataLen, true);
    out.set([0x57, 0x41, 0x56, 0x45], 8); // "WAVE"
    out.set([0x66, 0x6d, 0x74, 0x20], 12); // "fmt "
    outView.setUint32(16, 16, true);
    out.set(fmtHeader, 20);
    out.set([0x64, 0x61, 0x74, 0x61], 36); // "data"
    outView.setUint32(40, totalDataLen, true);

    let writeOffset = 44;
    for (const chunk of pcmChunks) {
      out.set(chunk, writeOffset);
      writeOffset += chunk.byteLength;
    }
    return new Blob([out], { type: 'audio/wav' });
  } catch {
    return null;
  }
}

function cleanDisplayScriptText(raw: string): string {
  return raw
    .replace(/<(?:breath|sigh|gasp|chuckle|pause)>/gi, ' ')
    .replace(/\|([^|]+)\|/g, '($1)')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildLocalEstimatedTimings(text: string, durationSec: number): WordTiming[] {
  const words = cleanDisplayScriptText(text)
    .split(/\s+/)
    .filter((w) => w.length > 0);
  if (words.length === 0) return [];
  const safeDur = Math.max(1.2, durationSec);
  const weights = words.map((w) => Math.max(2, w.replace(/[^a-zA-Z0-9]/g, '').length) + (/[.?!…]$/.test(w) ? 3 : 0));
  const totalW = weights.reduce((a, b) => a + b, 0) || words.length;
  let cursor = 0;
  return words.map((w, i) => {
    const d = (weights[i] / totalW) * safeDur;
    const item = {
      index: i,
      text: w,
      startSec: Number(cursor.toFixed(3)),
      endSec: Number((cursor + d).toFixed(3)),
    };
    cursor += d;
    return item;
  });
}

function buildFallbackBeats(
  rawText: string,
  storyName: string,
  sceneTitle: string,
  storyStyle: StorytellingMood,
  mode: CastFormat
): DramatizedPayload {
  const cleaned = rawText.replace(/\s+/g, ' ').trim();
  const sentences = cleaned
    .replace(/([.?!…])\s+/g, '$1|')
    .split('|')
    .map((s) => s.trim())
    .filter((s) => s.length > 4);

  const count = Math.min(3, Math.max(1, sentences.length));
  const per = Math.ceil(sentences.length / count);
  const soloBeats: StoryBeat[] = [];
  for (let i = 0; i < sentences.length; i += per) {
    soloBeats.push({
      speaker: 'Narrator',
      text: sentences.slice(i, i + per).join(' '),
      emotion: storyStyle === 'bedtime' ? 'calm' : i === 0 ? 'awe' : 'reflective',
      pauseAfterMs: storyStyle === 'bedtime' ? 450 : 260,
    });
  }
  if (soloBeats.length === 0) {
    soloBeats.push({ speaker: 'Narrator', text: cleaned, emotion: 'reflective', pauseAfterMs: 300 });
  }

  const mid = Math.ceil(sentences.length / 2);
  const dialogueLines: StoryBeat[] =
    sentences.length <= 2 || mode === 'solo'
      ? [
          { speaker: 'Narrator', text: cleaned, emotion: 'awe', pauseAfterMs: 320 },
          {
            speaker: 'Companion',
            text: `SubhanAllah — what a lasting reminder of steadfast faith in ${storyName}'s journey.`,
            emotion: 'tender',
            pauseAfterMs: 300,
          },
        ]
      : [
          {
            speaker: 'Narrator',
            text: sentences.slice(0, mid).join(' '),
            emotion: 'calm',
            pauseAfterMs: 280,
          },
          {
            speaker: 'Companion',
            text: `In "${sceneTitle}", what kept ${storyName}'s heart so anchored despite every hardship?`,
            emotion: 'reflective',
            pauseAfterMs: 260,
          },
          {
            speaker: 'Narrator',
            text: sentences.slice(mid).join(' '),
            emotion: 'dramatic',
            pauseAfterMs: 320,
          },
          {
            speaker: 'Companion',
            text: `Indeed, reliance upon Allah transforms every trial into enduring light.`,
            emotion: 'tender',
            pauseAfterMs: 300,
          },
        ];

  return {
    spokenText: cleaned,
    soloBeats,
    dialogueLines,
  };
}

export function StoryAudioPlayer({ story, onSectionClick }: StoryAudioPlayerProps) {
  const { reciterId, recordActivity, addUserReflection } = useNoor();

  // Primary Mode: 'narration' vs 'quran'
  const [audioSource, setAudioSource] = useState<'narration' | 'quran'>('narration');
  const [narratorPersona, setNarratorPersona] = useState<NarratorPersona>('chronicler');
  const [storyStyle, setStoryStyle] = useState<StorytellingMood>('chronicle');
  const [castFormat, setCastFormat] = useState<CastFormat>('solo');
  const [playlistMode, setPlaylistMode] = useState<PlaylistMode>('epic');

  // Playback State
  const [isPlaying, setIsPlaying] = useState(false);
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [synthesisStage, setSynthesisStage] = useState<string>('');
  const [usingFallbackVoice, setUsingFallbackVoice] = useState(false);
  const [audioNotice, setAudioNotice] = useState<string | null>(null);

  const [currentTime, setCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(60);
  const [playbackRate, setPlaybackRate] = useState<number>(1.0);
  const [activeSceneIndex, setActiveSceneIndex] = useState(0);
  const [showScenes, setShowScenes] = useState(true);
  const [showStudioControls, setShowStudioControls] = useState(true);

  // Beat-level streaming & Word-sync state
  const [activeSpokenScript, setActiveSpokenScript] = useState<DramatizedPayload | null>(null);
  const [activeBeatIndex, setActiveBeatIndex] = useState<number>(0);
  const [beatCurrentTime, setBeatCurrentTime] = useState<number>(0);
  const [beatTimingsMap, setBeatTimingsMap] = useState<Record<number, WordTiming[]>>({});
  const [beatDurationsMap, setBeatDurationsMap] = useState<Record<number, number>>({});
  const [autoFollowTranscript, setAutoFollowTranscript] = useState<boolean>(true);
  const [savedBeatKey, setSavedBeatKey] = useState<string | null>(null);
  const [hasLoadedAudioForScene, setHasLoadedAudioForScene] = useState(false);
  const [isDownloadingAudio, setIsDownloadingAudio] = useState(false);

  // Fallback SpeechSynthesis tracking
  const [currentFallbackSentence, setCurrentFallbackSentence] = useState<string>('');
  const [fallbackCharIndex, setFallbackCharIndex] = useState<number>(0);

  // Web Audio Studio DSP + Visualizer
  const [studioWarmthEnabled, setStudioWarmthEnabled] = useState<boolean>(() => voiceStudio.getWarmthEnabled());

  // 3D Soundscape & WakeLock State
  const defaultSoundscape: SoundscapeType =
    story.id === 'nuh' || story.id === 'musa'
      ? 'sea-storm'
      : story.id === 'muhammad' || story.id === 'adam'
      ? 'sacred-night'
      : 'desert-wind';

  const [soundscapePreset, setSoundscapePreset] = useState<SoundscapeType>(defaultSoundscape);
  const [is3dSpatial, setIs3dSpatial] = useState<boolean>(true);
  const [isAmbientEnabled, setIsAmbientEnabled] = useState(true);
  const [soundscapeVolume, setSoundscapeVolume] = useState<number>(0.36);
  const [isPreviewingAtmosphere, setIsPreviewingAtmosphere] = useState(false);
  const [isWakeLockActive, setIsWakeLockActive] = useState(false);

  // Sleep Timer
  const [sleepTimerOption, setSleepTimerOption] = useState<number | 'scene' | null>(null);
  const [sleepSecondsLeft, setSleepSecondsLeft] = useState<number | null>(null);

  // Interactive Voice + Multi-Turn "Ask the Storyteller" State
  const [questionInput, setQuestionInput] = useState('');
  const [isAskingStoryteller, setIsAskingStoryteller] = useState(false);
  const [qaHistory, setQaHistory] = useState<QaTurn[]>([]);
  const [activeReplyId, setActiveReplyId] = useState<string | null>(null);
  const [replyWordTime, setReplyWordTime] = useState<number>(0);
  const [isPlayingReplyAudio, setIsPlayingReplyAudio] = useState(false);
  const [isListeningVoice, setIsListeningVoice] = useState(false);

  // Audio Element & Cache Refs
  const quranAudioRef = useRef<HTMLAudioElement | null>(null);
  const humanAudioRef = useRef<HTMLAudioElement | null>(null);
  const replyAudioRef = useRef<HTMLAudioElement | null>(null);
  const wakeLockRef = useRef<any>(null);
  const playbackRunIdRef = useRef<number>(0);
  const beatGapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeWordElRef = useRef<HTMLButtonElement | null>(null);
  const recognitionRef = useRef<any>(null);

  // Client-side caches for zero-latency rewinds & beat prefetching
  const scriptCacheRef = useRef<Map<string, DramatizedPayload>>(new Map());
  const beatAudioCacheRef = useRef<Map<string, CachedBeatAudio>>(new Map());
  const beatInFlightRef = useRef<Map<string, Promise<CachedBeatAudio>>>(new Map());

  const evidence = story.quranEvidence[0];
  const primarySurahNumber = evidence ? evidence.surahNumber : 1;
  const quranAudioUrl = getSurahAudioUrl(primarySurahNumber, reciterId);

  const speechRecognitionAvailable = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
  }, []);

  // Build scene playlist depending on playlistMode
  const scenes: StorySceneItem[] = useMemo(() => {
    if (playlistMode === 'chapters' && story.narrativeSections.length > 0) {
      return story.narrativeSections.map((sec, i) => ({
        id: sec.id,
        sectionId: sec.id,
        title: sec.title,
        subtitle: `Chapter ${i + 1} · Historical Account`,
        rawText: sec.content.join(' '),
        icon: i === 0 ? '🌅' : i === story.narrativeSections.length - 1 ? '🌟' : '📜',
      }));
    }

    const epic = generateAdventuristicScript(story);
    return [
      {
        id: 'epic-opening',
        sectionId: story.narrativeSections[0]?.id,
        title: 'The Awakening & Setting',
        subtitle: 'Act I · Fireside Opening',
        rawText: epic.opening,
        icon: '🌅',
      },
      {
        id: 'epic-chronicle',
        sectionId: story.narrativeSections[1]?.id || story.narrativeSections[0]?.id,
        title: 'The Journey & Steadfastness',
        subtitle: 'Act II · Prophetic Trials',
        rawText: epic.epicChronicle,
        icon: '🏜️',
      },
      {
        id: 'epic-climax',
        sectionId: story.narrativeSections[Math.min(2, story.narrativeSections.length - 1)]?.id,
        title: 'The Crucial Moment & Miracle',
        subtitle: 'Act III · Divine Help',
        rawText: epic.climacticMoment,
        icon: '🌊',
      },
      {
        id: 'epic-wisdom',
        sectionId: story.narrativeSections[story.narrativeSections.length - 1]?.id,
        title: 'Living Legacy & Reflection',
        subtitle: 'Act IV · Enduring Wisdom',
        rawText: epic.wisdomLegacy,
        icon: '🌟',
      },
    ];
  }, [story, playlistMode]);

  const activeScene = scenes[activeSceneIndex] || scenes[0];

  const activeBeats: StoryBeat[] = useMemo(() => {
    if (!activeSpokenScript) return [];
    return castFormat === 'dialogue'
      ? activeSpokenScript.dialogueLines
      : activeSpokenScript.soloBeats;
  }, [activeSpokenScript, castFormat]);

  const getBeatCacheKey = (sceneIdx: number, beatIdx: number, beat: StoryBeat) => {
    const sc = scenes[sceneIdx];
    return `${story.id}|${playlistMode}|${sc?.id || sceneIdx}|${narratorPersona}|${storyStyle}|${castFormat}|${beatIdx}|${beat.speaker}|${beat.text.slice(0, 60)}`;
  };

  const formatTime = (secs: number) => {
    const safe = Math.max(0, Math.floor(secs || 0));
    const mins = Math.floor(safe / 60);
    const remainingSecs = safe % 60;
    return `${mins}:${remainingSecs < 10 ? '0' : ''}${remainingSecs}`;
  };

  // Compute cumulative timeline across beats so scrubber spans the whole scene accurately
  const beatOffsets = useMemo(() => {
    const offsets: number[] = [];
    let acc = 0;
    for (let i = 0; i < activeBeats.length; i++) {
      offsets.push(acc);
      const est =
        beatDurationsMap[i] ||
        Math.max(2.5, Math.round(activeBeats[i].text.split(/\s+/).length / 2.35));
      acc += est;
    }
    return { offsets, total: Math.max(10, Math.ceil(acc)) };
  }, [activeBeats, beatDurationsMap]);

  useEffect(() => {
    if (audioSource === 'narration' && activeBeats.length > 0 && !usingFallbackVoice) {
      setAudioDuration(beatOffsets.total);
    }
  }, [beatOffsets.total, activeBeats.length, audioSource, usingFallbackVoice]);

  // Wake Lock management
  const requestWakeLock = async () => {
    if (typeof navigator !== 'undefined' && 'wakeLock' in navigator && !wakeLockRef.current) {
      try {
        wakeLockRef.current = await (navigator as any).wakeLock.request('screen');
        setIsWakeLockActive(true);
      } catch {
        setIsWakeLockActive(false);
      }
    }
  };

  const releaseWakeLock = async () => {
    if (wakeLockRef.current) {
      try {
        await wakeLockRef.current.release();
        wakeLockRef.current = null;
        setIsWakeLockActive(false);
      } catch {}
    }
  };

  const updateMediaSession = () => {
    if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
      const personaLabel =
        narratorPersona === 'chronicler'
          ? 'The Desert Chronicler'
          : narratorPersona === 'traveler'
          ? 'The Eyewitness Traveler'
          : 'The Spiritual Sage';

      navigator.mediaSession.metadata = new MediaMetadata({
        title:
          audioSource === 'quran'
            ? `Surah ${evidence?.surahName || story.name} · Tilawah`
            : `${story.name} — ${activeScene?.title || 'Chronicle'}`,
        artist: audioSource === 'quran' ? `Qari ${reciterId}` : `${personaLabel} · Noor`,
        album: 'Stories of the Prophets · Noor',
        artwork: [
          { src: '/icon.svg', sizes: '192x192', type: 'image/svg+xml' },
          { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
        ],
      });

      navigator.mediaSession.setActionHandler('play', () => handlePlay());
      navigator.mediaSession.setActionHandler('pause', () => handlePause());
      navigator.mediaSession.setActionHandler('seekbackward', () => handleSkip(-10));
      navigator.mediaSession.setActionHandler('seekforward', () => handleSkip(10));
      navigator.mediaSession.setActionHandler('previoustrack', () => handlePrevScene());
      navigator.mediaSession.setActionHandler('nexttrack', () => handleNextScene());
    }
  };

  // Ensure persistent human <audio> element + Web Audio DSP Mastering attachment
  const ensureHumanAudioElement = useCallback((): HTMLAudioElement => {
    if (!humanAudioRef.current) {
      const audio = new Audio();
      audio.setAttribute('playsinline', 'true');
      audio.preload = 'auto';
      humanAudioRef.current = audio;
    }
    voiceStudio.attachAudioElement(humanAudioRef.current);
    return humanAudioRef.current;
  }, []);

  // Synchronously prime HTMLAudioElement inside user gestures so Chrome/Safari keep autoplay permission across async fetches
  const unlockAudioElementForGesture = useCallback((el: HTMLAudioElement) => {
    try {
      el.pause();
      el.src = SILENT_WAV_DATA_URI;
      const p = el.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          el.pause();
          el.currentTime = 0;
        }).catch(() => {});
      }
    } catch {}
  }, []);

  // 1. Fetch or construct dramatized multi-beat script
  const fetchSceneScript = async (sceneIdx: number, silent = false): Promise<DramatizedPayload> => {
    const sc = scenes[sceneIdx];
    const scriptKey = `${story.id}|${playlistMode}|${sc.id}|${storyStyle}|${castFormat}`;
    const existing = scriptCacheRef.current.get(scriptKey);
    if (existing) return existing;

    if (!silent) {
      setSynthesisStage('Adapting passage into living narrative beats...');
    }

    try {
      const res = await fetchWithTimeout(
        '/api/stories/dramatize',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            storyName: story.name,
            honorific: story.honorific,
            meaning: story.meaning,
            sceneTitle: sc.title,
            rawText: sc.rawText,
            storyStyle,
            mode: castFormat,
            quranEvidence: story.quranEvidence.slice(0, 2).map((q) => ({
              citation: q.citation,
              translation: q.translation,
            })),
            teachingsAndLessons: story.teachingsAndLessons.slice(0, 3),
          }),
        },
        8500
      );
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.spokenText) {
          const fallback = buildFallbackBeats(sc.rawText, story.name, sc.title, storyStyle, castFormat);
          const payload: DramatizedPayload = {
            spokenText: data.spokenText,
            dialogueLines: Array.isArray(data.dialogueLines) && data.dialogueLines.length > 0 ? data.dialogueLines : fallback.dialogueLines,
            soloBeats: Array.isArray(data.soloBeats) && data.soloBeats.length > 0 ? data.soloBeats : fallback.soloBeats,
          };
          scriptCacheRef.current.set(scriptKey, payload);
          return payload;
        }
      }
    } catch {
      // Fall back locally if network fails or times out
    }

    const fallback = buildFallbackBeats(sc.rawText, story.name, sc.title, storyStyle, castFormat);
    scriptCacheRef.current.set(scriptKey, fallback);
    return fallback;
  };

  // 2. Synthesize or retrieve cached single beat audio + exact word timings
  const fetchBeatAudio = async (
    sceneIdx: number,
    beatIdx: number,
    beat: StoryBeat
  ): Promise<CachedBeatAudio> => {
    const key = getBeatCacheKey(sceneIdx, beatIdx, beat);
    const cached = beatAudioCacheRef.current.get(key);
    if (cached) return cached;

    const inFlight = beatInFlightRef.current.get(key);
    if (inFlight) return inFlight;

    const task = (async () => {
      const res = await fetchWithTimeout(
        '/api/stories/narrate-beat',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: beat.text,
            speaker: beat.speaker,
            emotion: beat.emotion || 'reflective',
            persona: narratorPersona,
            storyStyle,
          }),
        },
        18500
      );
      const data = await res.json();
      if (!res.ok || !data.success || !data.audioBase64) {
        throw new Error(data.error || 'Neural voice beat unavailable');
      }

      const format = data.format || 'audio/mpeg';
      const blob = base64ToBlob(data.audioBase64, format);
      const url = URL.createObjectURL(blob);
      const estDuration = Number(data.estimatedDurationSec || Math.max(2, beat.text.split(/\s+/).length / 2.4));
      const wordTimings: WordTiming[] =
        Array.isArray(data.wordTimings) && data.wordTimings.length > 0
          ? data.wordTimings
          : buildLocalEstimatedTimings(beat.text, estDuration);

      const result: CachedBeatAudio = {
        url,
        blob,
        format,
        wordTimings,
        durationSec: estDuration,
      };
      beatAudioCacheRef.current.set(key, result);
      return result;
    })().finally(() => {
      beatInFlightRef.current.delete(key);
    });

    beatInFlightRef.current.set(key, task);
    return task;
  };

  // Prefetch next beats in current scene + Beat 0 of next scene
  const prefetchUpcomingBeats = (sceneIdx: number, currentBeatIdx: number, beats: StoryBeat[]) => {
    for (let nextB = currentBeatIdx + 1; nextB <= Math.min(beats.length - 1, currentBeatIdx + 2); nextB++) {
      fetchBeatAudio(sceneIdx, nextB, beats[nextB]).catch(() => {});
    }
    if (currentBeatIdx >= beats.length - 1 && sceneIdx + 1 < scenes.length) {
      fetchSceneScript(sceneIdx + 1, true)
        .then((nextScript) => {
          const nextBeats = castFormat === 'dialogue' ? nextScript.dialogueLines : nextScript.soloBeats;
          if (nextBeats[0]) {
            fetchBeatAudio(sceneIdx + 1, 0, nextBeats[0]).catch(() => {});
          }
        })
        .catch(() => {});
    }
  };

  // Fallback to enhanced multi-voice device narrator when offline
  const startLocalFallbackSpeech = (sceneIdx: number, noticeReason?: string) => {
    const sc = scenes[sceneIdx];
    setUsingFallbackVoice(true);
    setAudioNotice(noticeReason || null);
    setHasLoadedAudioForScene(false);

    const localPayload = buildFallbackBeats(sc.rawText, story.name, sc.title, storyStyle, castFormat);
    setActiveSpokenScript(localPayload);

    if (isAmbientEnabled) {
      spatial3DSound.setVolume(soundscapeVolume);
      spatial3DSound.set3DSpatial(is3dSpatial);
      spatial3DSound.start(soundscapePreset);
      spatial3DSound.setDucked(true);
    }

    if (castFormat === 'dialogue') {
      bulletproofNarrator.loadDialogue(localPayload.dialogueLines);
    } else {
      bulletproofNarrator.loadText(sc.rawText);
    }

    const estTotalSecs = Math.max(20, Math.round(sc.rawText.split(' ').length / 2.35));
    setAudioDuration(estTotalSecs);

    bulletproofNarrator.start({
      rate: playbackRate,
      persona: narratorPersona,
      mood: storyStyle,
      startIndex: 0,
      onProgress: (idx, total, sentence) => {
        setCurrentFallbackSentence(sentence);
        setFallbackCharIndex(0);
        setCurrentTime(Math.round((idx / Math.max(1, total)) * estTotalSecs));
      },
      onWordBoundary: (_sentIdx, charIdx) => {
        setFallbackCharIndex(charIdx);
      },
      onEnd: () => {
        setCurrentFallbackSentence('');
        handleSceneFinished(sceneIdx);
      },
    });
  };

  const handleSceneFinished = (finishedIdx: number) => {
    if (sleepTimerOption === 'scene') {
      handlePause();
      setSleepTimerOption(null);
      return;
    }

    if (finishedIdx + 1 < scenes.length) {
      const nextIdx = finishedIdx + 1;
      setActiveSceneIndex(nextIdx);
      setActiveBeatIndex(0);
      setCurrentTime(0);
      setBeatCurrentTime(0);
      setTimeout(() => {
        playHumanScene(nextIdx, 0, 0);
      }, 550);
    } else {
      handlePause();
      setCurrentTime(0);
      setBeatCurrentTime(0);
      setActiveBeatIndex(0);
    }
  };

  // Play a specific beat within a scene seamlessly
  const playBeatAt = async (
    sceneIdx: number,
    beatIdx: number,
    beats: StoryBeat[],
    runId: number,
    offsetInBeatSec = 0
  ) => {
    if (runId !== playbackRunIdRef.current) return;
    if (beatIdx >= beats.length) {
      spatial3DSound.setDucked(false);
      handleSceneFinished(sceneIdx);
      return;
    }

    const beat = beats[beatIdx];
    const key = getBeatCacheKey(sceneIdx, beatIdx, beat);
    const isCached = beatAudioCacheRef.current.has(key);

    if (!isCached) {
      setIsSynthesizing(true);
      setSynthesisStage(
        beatIdx === 0
          ? castFormat === 'dialogue'
            ? 'Opening two-voice fireside narration...'
            : 'Opening studio neural voice...'
          : 'Buffering next narrative turn...'
      );
    }

    const beatAudio = await fetchBeatAudio(sceneIdx, beatIdx, beat);
    if (runId !== playbackRunIdRef.current) return;

    setIsSynthesizing(false);
    setSynthesisStage('');
    setHasLoadedAudioForScene(true);
    setActiveBeatIndex(beatIdx);
    setBeatTimingsMap((prev) => ({ ...prev, [beatIdx]: beatAudio.wordTimings }));
    setBeatDurationsMap((prev) => ({ ...prev, [beatIdx]: beatAudio.durationSec }));

    const audio = ensureHumanAudioElement();
    voiceStudio.resume();

    audio.onloadedmetadata = () => {
      if (audio.duration && !isNaN(audio.duration)) {
        setBeatDurationsMap((prev) => ({ ...prev, [beatIdx]: audio.duration }));
        if (offsetInBeatSec > 0) {
          audio.currentTime = Math.min(offsetInBeatSec, Math.max(0, audio.duration - 0.15));
        }
      }
    };

    audio.onerror = () => {
      if (runId !== playbackRunIdRef.current) return;
      startLocalFallbackSpeech(sceneIdx, 'Switched to offline device voice for uninterrupted playback.');
    };

    audio.src = beatAudio.url;
    audio.playbackRate = playbackRate;

    audio.onended = () => {
      if (runId !== playbackRunIdRef.current) return;
      const pauseMs = beat.pauseAfterMs ?? 280;
      if (beatIdx + 1 < beats.length) {
        if (beatGapTimerRef.current) clearTimeout(beatGapTimerRef.current);
        beatGapTimerRef.current = setTimeout(() => {
          if (runId !== playbackRunIdRef.current) return;
          playBeatAt(sceneIdx, beatIdx + 1, beats, runId, 0).catch((err) => {
            if (runId !== playbackRunIdRef.current) return;
            if (err?.name === 'NotAllowedError') {
              handlePause();
              setAudioNotice('Tap Play once more to continue voice narration in your browser.');
            } else {
              startLocalFallbackSpeech(sceneIdx);
            }
          });
        }, pauseMs / playbackRate);
      } else {
        spatial3DSound.setDucked(false);
        handleSceneFinished(sceneIdx);
      }
    };

    if (isAmbientEnabled) {
      spatial3DSound.setDucked(true);
    }

    await audio.play();
    prefetchUpcomingBeats(sceneIdx, beatIdx, beats);
  };

  // Core Human Storyteller Scene Player (starts Beat 0 smoothly!)
  const playHumanScene = async (
    sceneIdx: number,
    startBeatIdx = 0,
    offsetInBeatSec = 0,
    fromUserGesture = false
  ) => {
    const runId = ++playbackRunIdRef.current;
    if (beatGapTimerRef.current) {
      clearTimeout(beatGapTimerRef.current);
      beatGapTimerRef.current = null;
    }

    setIsPlaying(true);
    setIsPreviewingAtmosphere(false);
    setAudioNotice(null);
    setUsingFallbackVoice(false);
    setCurrentFallbackSentence('');
    setBeatTimingsMap({});
    setBeatDurationsMap({});
    requestWakeLock().catch(() => {});
    updateMediaSession();

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.getVoices();
        if (window.speechSynthesis.paused) window.speechSynthesis.resume();
      } catch {}
    }

    bulletproofNarrator.pause();
    if (quranAudioRef.current) quranAudioRef.current.pause();
    if (replyAudioRef.current) {
      replyAudioRef.current.pause();
      setIsPlayingReplyAudio(false);
    }

    if (isAmbientEnabled) {
      spatial3DSound.setVolume(soundscapeVolume);
      spatial3DSound.set3DSpatial(is3dSpatial);
      spatial3DSound.start(soundscapePreset);
      spatial3DSound.setDucked(false);
    } else {
      spatial3DSound.stop();
    }

    const humanAudio = ensureHumanAudioElement();
    voiceStudio.resume();
    if (fromUserGesture) {
      unlockAudioElementForGesture(humanAudio);
    }

    try {
      setIsSynthesizing(true);
      const script = await fetchSceneScript(sceneIdx);
      if (runId !== playbackRunIdRef.current) return;

      setActiveSpokenScript(script);
      const beats = castFormat === 'dialogue' ? script.dialogueLines : script.soloBeats;
      await playBeatAt(sceneIdx, startBeatIdx, beats, runId, offsetInBeatSec);
    } catch (err: any) {
      if (runId !== playbackRunIdRef.current) return;
      setIsSynthesizing(false);
      setSynthesisStage('');
      if (err?.name === 'NotAllowedError') {
        setIsPlaying(false);
        spatial3DSound.stop();
        releaseWakeLock();
        setAudioNotice('Tap Play once more to start voice narration.');
        return;
      }
      startLocalFallbackSpeech(sceneIdx);
    }
  };

  // 60fps Word Sync + Canvas Resonance Visualizer Loop
  useEffect(() => {
    let rafId = 0;
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const freqBuffer = new Uint8Array(voiceStudio.getBinCount());

    const drawCanvas = (active: boolean) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const accent =
        getComputedStyle(canvas).getPropertyValue('--accent-gold').trim() || '#D6A84E';
      ctx.fillStyle = accent;

      const bars = 24;
      const barWidth = 3;
      const gap = (w - bars * barWidth) / Math.max(1, bars - 1);

      const hasFreq = active && !reducedMotion && voiceStudio.getFrequencyData(freqBuffer);

      for (let i = 0; i < bars; i++) {
        // Mirror around center for calm symmetrical acoustic lantern bar look
        const mirrorIdx = Math.abs(i - bars / 2) / (bars / 2);
        const bin = Math.min(freqBuffer.length - 1, Math.floor(mirrorIdx * 24));
        const val = hasFreq ? freqBuffer[bin] / 255 : active ? 0.35 : 0.12;
        const barH = Math.max(3, Math.round(val * (h - 4) + (active ? 3 : 0)));
        const x = Math.round(i * (barWidth + gap));
        const y = Math.round((h - barH) / 2);
        ctx.globalAlpha = active ? 0.45 + val * 0.55 : 0.3;
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barH, 1.5);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const tick = () => {
      if (
        isPlaying &&
        audioSource === 'narration' &&
        !usingFallbackVoice &&
        humanAudioRef.current
      ) {
        const t = humanAudioRef.current.currentTime || 0;
        setBeatCurrentTime(t);
        const baseOffset = beatOffsets.offsets[activeBeatIndex] || 0;
        setCurrentTime(Math.floor(baseOffset + t));
      }
      drawCanvas(isPlaying && !isSynthesizing);
      if (isPlaying) {
        rafId = requestAnimationFrame(tick);
      }
    };

    drawCanvas(isPlaying && !isSynthesizing);
    if (isPlaying) {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [isPlaying, isSynthesizing, audioSource, usingFallbackVoice, activeBeatIndex, beatOffsets.offsets]);

  // Reply audio time sync loop for spoken Q&A highlighting
  useEffect(() => {
    if (!isPlayingReplyAudio || !replyAudioRef.current) return;
    let rafId = 0;
    const poll = () => {
      if (replyAudioRef.current) {
        setReplyWordTime(replyAudioRef.current.currentTime || 0);
      }
      rafId = requestAnimationFrame(poll);
    };
    rafId = requestAnimationFrame(poll);
    return () => cancelAnimationFrame(rafId);
  }, [isPlayingReplyAudio]);

  // Active word index for current beat
  const activeWordIndex = useMemo(() => {
    const timings = beatTimingsMap[activeBeatIndex];
    if (!timings || timings.length === 0 || !isPlaying) return -1;
    let found = -1;
    for (let i = 0; i < timings.length; i++) {
      if (beatCurrentTime + 0.04 >= timings[i].startSec) {
        found = i;
      } else {
        break;
      }
    }
    return found;
  }, [beatTimingsMap, activeBeatIndex, beatCurrentTime, isPlaying]);

  // Smooth auto-follow active word in scrollable transcript box
  useEffect(() => {
    if (autoFollowTranscript && activeWordIndex >= 0 && activeWordElRef.current) {
      activeWordElRef.current.scrollIntoView({
        block: 'nearest',
        inline: 'nearest',
        behavior: 'smooth',
      });
    }
  }, [activeWordIndex, activeBeatIndex, autoFollowTranscript]);

  // Setup Quran Tilawah Audio Element
  useEffect(() => {
    if (!quranAudioRef.current) {
      quranAudioRef.current = new Audio();
      quranAudioRef.current.setAttribute('playsinline', 'true');
      quranAudioRef.current.preload = 'auto';
    }

    const audio = quranAudioRef.current;
    audio.src = quranAudioUrl;
    audio.playbackRate = playbackRate;

    const onLoadedMetadata = () => {
      if (audioSource === 'quran' && audio.duration && !isNaN(audio.duration)) {
        setAudioDuration(Math.floor(audio.duration));
      }
    };

    const onTimeUpdate = () => {
      if (audioSource === 'quran') {
        setCurrentTime(Math.floor(audio.currentTime));
      }
    };

    const onEnded = () => {
      setIsPlaying(false);
      setCurrentTime(0);
      releaseWakeLock();
      spatial3DSound.stop();
    };

    const onError = () => {
      const fallbackUrl = getSurahAudioUrl(primarySurahNumber, 'alafasy');
      if (reciterId !== 'alafasy' && audio.src !== fallbackUrl) {
        audio.src = fallbackUrl;
        audio.load();
        audio.play().catch(() => {
          setIsPlaying(false);
          setAudioNotice('Sacred recitation stream is temporarily unavailable. Please try again.');
        });
      } else {
        setIsPlaying(false);
        setAudioNotice('Sacred recitation stream is temporarily unavailable right now.');
      }
    };

    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);

    return () => {
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
      audio.pause();
    };
  }, [quranAudioUrl, audioSource, primarySurahNumber, reciterId]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      playbackRunIdRef.current++;
      if (beatGapTimerRef.current) clearTimeout(beatGapTimerRef.current);
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }
      spatial3DSound.stop();
      bulletproofNarrator.pause();
      if (humanAudioRef.current) humanAudioRef.current.pause();
      if (quranAudioRef.current) quranAudioRef.current.pause();
      if (replyAudioRef.current) replyAudioRef.current.pause();
      releaseWakeLock();
      beatAudioCacheRef.current.forEach((b) => URL.revokeObjectURL(b.url));
      beatAudioCacheRef.current.clear();
    };
  }, []);

  // Reset cleanly when switching stories
  useEffect(() => {
    handlePause();
    if (humanAudioRef.current) {
      humanAudioRef.current.pause();
      humanAudioRef.current.removeAttribute('src');
      humanAudioRef.current.load();
    }
    if (replyAudioRef.current) {
      replyAudioRef.current.pause();
      setIsPlayingReplyAudio(false);
    }
    setActiveSceneIndex(0);
    setActiveBeatIndex(0);
    setCurrentTime(0);
    setBeatCurrentTime(0);
    setActiveSpokenScript(null);
    setBeatTimingsMap({});
    setBeatDurationsMap({});
    setHasLoadedAudioForScene(false);
    setUsingFallbackVoice(false);
    setCurrentFallbackSentence('');
    setFallbackCharIndex(0);
    setIsAskingStoryteller(false);
    setQaHistory([]);
    setActiveReplyId(null);
    setAudioNotice(null);
    setSoundscapePreset(defaultSoundscape);
  }, [story.id]);

  // Desktop keyboard shortcuts (Space play/pause, Left/Right seek 10s when not typing)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.code === 'Space' && (isPlaying || hasLoadedAudioForScene)) {
        e.preventDefault();
        togglePlay();
      } else if (e.code === 'ArrowLeft' && isPlaying) {
        e.preventDefault();
        handleSkip(-10);
      } else if (e.code === 'ArrowRight' && isPlaying) {
        e.preventDefault();
        handleSkip(10);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleChangeSpeed = (newRate: number) => {
    setPlaybackRate(newRate);
    if (humanAudioRef.current) humanAudioRef.current.playbackRate = newRate;
    if (quranAudioRef.current) quranAudioRef.current.playbackRate = newRate;
    if (usingFallbackVoice && isPlaying) {
      bulletproofNarrator.pause();
      startLocalFallbackSpeech(activeSceneIndex, audioNotice || undefined);
    }
  };

  // Sleep Timer countdown effect
  useEffect(() => {
    if (typeof sleepTimerOption === 'number' && isPlaying) {
      if (sleepSecondsLeft === null) {
        setSleepSecondsLeft(sleepTimerOption * 60);
      }
      const interval = setInterval(() => {
        setSleepSecondsLeft((prev) => {
          if (prev === null) return null;
          if (prev <= 1) {
            handlePause();
            setSleepTimerOption(null);
            return null;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(interval);
    } else if (sleepTimerOption === null) {
      setSleepSecondsLeft(null);
    }
  }, [sleepTimerOption, isPlaying]);

  const handlePlay = () => {
    recordActivity('story', story.name);
    if (audioSource === 'quran') {
      playbackRunIdRef.current++;
      setIsPlaying(true);
      setIsPreviewingAtmosphere(false);
      requestWakeLock().catch(() => {});
      updateMediaSession();

      if (humanAudioRef.current) humanAudioRef.current.pause();
      bulletproofNarrator.pause();

      if (isAmbientEnabled) {
        spatial3DSound.setVolume(soundscapeVolume);
        spatial3DSound.set3DSpatial(is3dSpatial);
        spatial3DSound.start(soundscapePreset);
        spatial3DSound.setDucked(true);
      } else {
        spatial3DSound.stop();
      }

      if (quranAudioRef.current) {
        quranAudioRef.current.playbackRate = playbackRate;
        quranAudioRef.current.play().catch((err) => {
          setAudioNotice('Unable to stream Surah audio right now: ' + (err?.message || 'Network error'));
          setIsPlaying(false);
        });
      }
      return;
    }

    // Resume paused beat cleanly
    if (
      humanAudioRef.current &&
      hasLoadedAudioForScene &&
      humanAudioRef.current.src &&
      humanAudioRef.current.currentTime > 0 &&
      !humanAudioRef.current.ended
    ) {
      setIsPlaying(true);
      setIsPreviewingAtmosphere(false);
      requestWakeLock().catch(() => {});
      voiceStudio.resume();
      if (isAmbientEnabled) {
        spatial3DSound.setVolume(soundscapeVolume);
        spatial3DSound.set3DSpatial(is3dSpatial);
        spatial3DSound.start(soundscapePreset);
        spatial3DSound.setDucked(true);
      }
      humanAudioRef.current.playbackRate = playbackRate;
      humanAudioRef.current.play().catch(() => playHumanScene(activeSceneIndex, activeBeatIndex, 0, true));
      return;
    }

    playHumanScene(activeSceneIndex, 0, 0, true);
  };

  const handlePause = () => {
    playbackRunIdRef.current++;
    if (beatGapTimerRef.current) {
      clearTimeout(beatGapTimerRef.current);
      beatGapTimerRef.current = null;
    }
    setIsPlaying(false);
    setIsSynthesizing(false);
    setSynthesisStage('');
    setIsPreviewingAtmosphere(false);
    releaseWakeLock();
    spatial3DSound.stop();
    bulletproofNarrator.pause();
    if (humanAudioRef.current) humanAudioRef.current.pause();
    if (quranAudioRef.current) quranAudioRef.current.pause();
  };

  const togglePlay = () => {
    if (isPlaying || isSynthesizing) {
      handlePause();
    } else {
      handlePlay();
    }
  };

  // Seek across unified multi-beat timeline
  const handleSeek = (targetSecond: number) => {
    const clamped = Math.max(0, Math.min(audioDuration, targetSecond));
    setCurrentTime(clamped);

    if (audioSource === 'quran' && quranAudioRef.current) {
      quranAudioRef.current.currentTime = clamped;
      return;
    }

    if (audioSource === 'narration' && activeBeats.length > 0 && !usingFallbackVoice) {
      let targetBeat = 0;
      let offsetInBeat = clamped;
      for (let i = 0; i < beatOffsets.offsets.length; i++) {
        const start = beatOffsets.offsets[i];
        const nextStart =
          i + 1 < beatOffsets.offsets.length ? beatOffsets.offsets[i + 1] : beatOffsets.total;
        if (clamped >= start && clamped <= nextStart) {
          targetBeat = i;
          offsetInBeat = Math.max(0, clamped - start);
          break;
        }
      }

      if (targetBeat === activeBeatIndex && humanAudioRef.current && hasLoadedAudioForScene) {
        humanAudioRef.current.currentTime = offsetInBeat;
        setBeatCurrentTime(offsetInBeat);
      } else if (isPlaying) {
        playHumanScene(activeSceneIndex, targetBeat, offsetInBeat, true);
      } else {
        setActiveBeatIndex(targetBeat);
        setBeatCurrentTime(offsetInBeat);
      }
    }
  };

  const handleSkip = (deltaSeconds: number) => {
    handleSeek(currentTime + deltaSeconds);
  };

  // Click any word inside any beat to jump straight to that word!
  const handleWordClick = (beatIdx: number, startSec: number) => {
    if (audioSource !== 'narration' || usingFallbackVoice) return;
    if (beatIdx === activeBeatIndex && humanAudioRef.current && hasLoadedAudioForScene) {
      humanAudioRef.current.currentTime = startSec;
      setBeatCurrentTime(startSec);
      if (!isPlaying) {
        setIsPlaying(true);
        voiceStudio.resume();
        if (isAmbientEnabled) {
          spatial3DSound.setVolume(soundscapeVolume);
          spatial3DSound.set3DSpatial(is3dSpatial);
          spatial3DSound.start(soundscapePreset);
          spatial3DSound.setDucked(true);
        }
        humanAudioRef.current.play().catch(() => {});
      }
    } else {
      playHumanScene(activeSceneIndex, beatIdx, startSec, true);
    }
  };

  const handleSelectScene = (idx: number) => {
    setActiveSceneIndex(idx);
    setActiveBeatIndex(0);
    setCurrentTime(0);
    setBeatCurrentTime(0);
    setHasLoadedAudioForScene(false);
    const sc = scenes[idx];
    if (sc?.sectionId && onSectionClick) {
      onSectionClick(sc.sectionId);
    }
    playHumanScene(idx, 0, 0, true);
  };

  const handlePrevScene = () => {
    const prevIdx = Math.max(0, activeSceneIndex - 1);
    handleSelectScene(prevIdx);
  };

  const handleNextScene = () => {
    const nextIdx = Math.min(scenes.length - 1, activeSceneIndex + 1);
    handleSelectScene(nextIdx);
  };

  const handleSwitchAudioSource = (newSource: 'narration' | 'quran') => {
    handlePause();
    setAudioSource(newSource);
    setCurrentTime(0);
    setAudioNotice(null);
    if (newSource === 'quran') {
      setAudioDuration(quranAudioRef.current?.duration || 320);
    }
  };

  const applyVoiceSettingChange = (updater: () => void) => {
    const wasActive = isPlaying || isSynthesizing;
    handlePause();
    setHasLoadedAudioForScene(false);
    updater();
    if (wasActive && audioSource === 'narration') {
      setTimeout(() => {
        playHumanScene(activeSceneIndex, 0, 0);
      }, 60);
    }
  };

  const toggleAtmospherePreview = () => {
    if (isPreviewingAtmosphere) {
      spatial3DSound.stop();
      setIsPreviewingAtmosphere(false);
    } else {
      spatial3DSound.setVolume(soundscapeVolume);
      spatial3DSound.set3DSpatial(is3dSpatial);
      spatial3DSound.start(soundscapePreset);
      spatial3DSound.setDucked(false);
      setIsPreviewingAtmosphere(true);
    }
  };

  // Download complete narrated scene audio (concatenating cached WAV/MP3 beats or fetching full file)
  const handleDownloadSceneAudio = async () => {
    if (activeBeats.length === 0 || isDownloadingAudio) return;
    setIsDownloadingAudio(true);

    try {
      const allCached: CachedBeatAudio[] = [];
      for (let i = 0; i < activeBeats.length; i++) {
        const key = getBeatCacheKey(activeSceneIndex, i, activeBeats[i]);
        const item = beatAudioCacheRef.current.get(key);
        if (item) allCached.push(item);
      }

      const triggerDownload = (blob: Blob, ext: string) => {
        const dlUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = dlUrl;
        link.download = `${story.id}-${activeScene?.id || 'scene'}-${narratorPersona}.${ext}`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(dlUrl), 1500);
      };

      if (allCached.length === activeBeats.length) {
        if (allCached.every((c) => c.format.includes('mpeg'))) {
          triggerDownload(new Blob(allCached.map((c) => c.blob), { type: 'audio/mpeg' }), 'mp3');
          return;
        }
        if (allCached.every((c) => c.format.includes('wav'))) {
          const mergedWav = await mergeWavBlobs(allCached.map((c) => c.blob));
          if (mergedWav) {
            triggerDownload(mergedWav, 'wav');
            return;
          }
        }
      }

      // Fallback to full single-file synthesis for download
      const res = await fetchWithTimeout(
        '/api/stories/narrate',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: activeSpokenScript?.spokenText || activeScene?.rawText || '',
            dialogueLines: castFormat === 'dialogue' ? activeBeats : undefined,
            persona: narratorPersona,
            storyStyle,
            mode: castFormat,
          }),
        },
        22000
      );
      const data = await res.json();
      if (res.ok && data.success && data.audioBase64) {
        const mime = data.format || 'audio/mpeg';
        const ext = mime.includes('mpeg') ? 'mp3' : 'wav';
        triggerDownload(base64ToBlob(data.audioBase64, mime), ext);
      }
    } catch {
      // Ignore transient download error
    } finally {
      setIsDownloadingAudio(false);
    }
  };

  // Save a passage beat directly into Noor's Saved Reflections Journal
  const handleSaveBeatQuote = (beatIdx: number, rawBeatText: string) => {
    const clean = cleanDisplayScriptText(rawBeatText);
    const key = `${activeSceneIndex}-${beatIdx}`;
    addUserReflection('guidance', clean, `${story.name} · ${activeScene?.title || 'Chronicle'}`);
    setSavedBeatKey(key);
    setTimeout(() => {
      setSavedBeatKey((cur) => (cur === key ? null : cur));
    }, 2400);
  };

  const buildLocalGroundedAnswer = (q: string): string => {
    const lower = q.toLowerCase();
    const lesson = story.teachingsAndLessons[0];
    const secondLesson = story.teachingsAndLessons[1];
    const ayah = story.quranEvidence[0];

    if (lower.includes('strength') || lower.includes('hardship') || lower.includes('trial') || lower.includes('patience')) {
      return `${story.name} (${story.honorific}) drew unwavering inner strength from complete trust in Allah. ${lesson ? lesson : story.whoIsIntro}${ayah ? ` As the Quran reminds us in Surah ${ayah.surahName} (${ayah.verseNumber}): "${ayah.translation}"` : ''}`;
    }
    if (lower.includes('apply') || lower.includes('today') || lower.includes('lesson')) {
      return `From the life of ${story.name} (${story.honorific}), a timeless takeaway for daily life is: ${secondLesson || lesson || story.whoIsIntro}`;
    }
    return `In "${activeScene?.title || story.name}'s chapter", ${activeScene?.rawText.split('.').slice(0, 2).join('. ')}. ${lesson ? `Its core wisdom reminds us: ${lesson}` : ''}`;
  };

  const playQaReply = (turn: QaTurn) => {
    if (isPlaying) handlePause();
    if (replyAudioRef.current) {
      replyAudioRef.current.pause();
    }
    bulletproofNarrator.pause();
    setActiveReplyId(turn.id);
    setReplyWordTime(0);

    if (turn.audioBase64) {
      const blob = base64ToBlob(turn.audioBase64, turn.format || 'audio/mpeg');
      const url = URL.createObjectURL(blob);
      if (!replyAudioRef.current) replyAudioRef.current = new Audio();
      replyAudioRef.current.src = url;
      replyAudioRef.current.playbackRate = playbackRate;
      setIsPlayingReplyAudio(true);
      replyAudioRef.current.onended = () => {
        setIsPlayingReplyAudio(false);
        URL.revokeObjectURL(url);
      };
      replyAudioRef.current.play().catch(() => setIsPlayingReplyAudio(false));
    } else {
      setIsPlayingReplyAudio(true);
      bulletproofNarrator.speakQuickReply(turn.answer, narratorPersona, playbackRate, () => {
        setIsPlayingReplyAudio(false);
      });
    }
  };

  // Interactive multi-turn "Ask the Storyteller" handler
  const handleAskQuestion = async (customQ?: string) => {
    const q = (customQ ?? questionInput).trim();
    if (!q || isAskingStoryteller) return;

    setIsAskingStoryteller(true);
    setAudioNotice(null);

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.getVoices();
      } catch {}
    }

    if (!replyAudioRef.current) {
      const replyEl = new Audio();
      replyEl.setAttribute('playsinline', 'true');
      replyAudioRef.current = replyEl;
    }
    unlockAudioElementForGesture(replyAudioRef.current);

    const historyPayload = qaHistory.slice(-3).flatMap((turn) => [
      { role: 'user', text: turn.question },
      { role: 'storyteller', text: turn.answer },
    ]);

    try {
      const storySummary = `${story.whoIsIntro} ${story.narrativeSections
        .map((s) => `${s.title}: ${s.content[0] || ''}`)
        .join(' ')}`;

      const res = await fetchWithTimeout(
        '/api/stories/ask',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            storyName: `${story.name} (${story.honorific})`,
            storyContext: storySummary,
            question: q,
            persona: narratorPersona,
            includeAudio: true,
            quranEvidence: story.quranEvidence.slice(0, 3).map((e) => ({
              citation: e.citation,
              translation: e.translation,
            })),
            lessons: story.teachingsAndLessons.slice(0, 4),
            history: historyPayload,
          }),
        },
        15500
      );

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'use-local-answer');
      }

      const replyId = `qa-${Date.now()}`;
      const timings: WordTiming[] =
        Array.isArray(data.wordTimings) && data.wordTimings.length > 0
          ? data.wordTimings
          : buildLocalEstimatedTimings(data.answer, Math.max(3, data.answer.split(/\s+/).length / 2.3));

      const newTurn: QaTurn = {
        id: replyId,
        question: q,
        answer: data.answer,
        hasAudio: Boolean(data.audioBase64),
        wordTimings: timings,
        audioBase64: data.audioBase64,
        format: data.format,
      };

      setQuestionInput('');
      setQaHistory((prev) => [...prev.slice(-3), newTurn]);
      recordActivity('wisdom', `${story.name} Q&A`);
      playQaReply(newTurn);
    } catch {
      const localAnswer = buildLocalGroundedAnswer(q);
      const replyId = `qa-${Date.now()}`;
      const newTurn: QaTurn = {
        id: replyId,
        question: q,
        answer: localAnswer,
        hasAudio: false,
        wordTimings: buildLocalEstimatedTimings(localAnswer, 6),
      };
      setQuestionInput('');
      setQaHistory((prev) => [...prev.slice(-3), newTurn]);
      playQaReply(newTurn);
    } finally {
      setIsAskingStoryteller(false);
    }
  };

  // Hands-free Push-to-Talk microphone handler
  const handleToggleVoiceInput = () => {
    if (!speechRecognitionAvailable) return;

    if (isListeningVoice && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      setIsListeningVoice(false);
      return;
    }

    try {
      const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      const rec = new SpeechRec();
      rec.lang = 'en-US';
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      recognitionRef.current = rec;

      let finalTranscript = '';
      setIsListeningVoice(true);

      rec.onresult = (event: any) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const chunk = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) {
            finalTranscript += chunk + ' ';
          } else {
            interim += chunk;
          }
        }
        setQuestionInput((finalTranscript + interim).trim());
      };

      rec.onerror = () => {
        setIsListeningVoice(false);
      };

      rec.onend = () => {
        setIsListeningVoice(false);
        const submitted = finalTranscript.trim();
        if (submitted.length >= 3) {
          handleAskQuestion(submitted);
        }
      };

      rec.start();
    } catch {
      setIsListeningVoice(false);
    }
  };

  const suggestedQuestions = [
    `What inner strength carried ${story.name} through hardship?`,
    `What can I apply from ${story.name}’s story today?`,
    `Explain the turning point of ${activeScene?.title || 'this chapter'}.`,
  ];

  const personaDisplay =
    narratorPersona === 'chronicler'
      ? 'The Desert Chronicler'
      : narratorPersona === 'traveler'
      ? 'The Eyewitness Traveler'
      : 'The Spiritual Sage';

  return (
    <div className="relative bg-bg-card border border-[var(--border-subtle)] rounded-2xl p-6 sm:p-8 text-text-primary space-y-6">
      <CornerFlourishes size={14} opacity={0.35} />

      {/* Top Strip: Mode Switcher + Screen Wake Lock */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
        <div className="space-y-1">
          <div className="font-ui text-xs font-semibold text-accent-gold flex items-center gap-2">
            <Compass className="w-4 h-4" />
            <span>Studio Audio Storyteller</span>
          </div>
          <p className="text-sm sm:text-base text-text-secondary">
            {audioSource === 'quran'
              ? `Surah ${evidence?.surahName || story.name} (#${primarySurahNumber}) recited by Qari ${reciterId}`
              : `Voiced by ${personaDisplay} · Word-synced read-along & 3D sanctuary soundscape`}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center bg-bg-inset p-1 rounded-xl border border-[var(--border-subtle)] font-ui text-sm">
            <button
              onClick={() => handleSwitchAudioSource('narration')}
              className={`px-3.5 py-2 rounded-lg flex items-center gap-2 font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                audioSource === 'narration'
                  ? 'bg-accent-gold text-bg-primary font-semibold'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              <Headphones className="w-4 h-4" />
              <span>Human Storyteller</span>
            </button>

            <button
              onClick={() => handleSwitchAudioSource('quran')}
              className={`px-3.5 py-2 rounded-lg flex items-center gap-2 font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                audioSource === 'quran'
                  ? 'bg-accent-gold text-bg-primary font-semibold'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              <Music className="w-4 h-4" />
              <span>Sacred Tilawah (#{primarySurahNumber})</span>
            </button>
          </div>

          <button
            onClick={() => (isWakeLockActive ? releaseWakeLock() : requestWakeLock())}
            className={`px-3 py-2 rounded-xl border font-ui text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              isWakeLockActive
                ? 'bg-accent-gold/15 border-accent-gold/50 text-accent-gold'
                : 'bg-bg-inset border-[var(--border-subtle)] text-text-secondary hover:text-text-primary'
            }`}
            title="Prevent screen from dimming while reading and listening"
          >
            <Sun className="w-3.5 h-3.5" />
            <span>{isWakeLockActive ? 'Screen Awake' : 'Keep Awake'}</span>
          </button>
        </div>
      </div>

      {/* Main Transport + Live Canvas Resonance Visualizer + Scrubber */}
      <div className="p-5 sm:p-6 rounded-2xl bg-bg-inset border border-[var(--border-subtle)] space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="font-ui text-xs font-medium text-accent-gold flex items-center gap-2 flex-wrap">
              <span>
                {audioSource === 'quran'
                  ? 'Quranic Recitation'
                  : `${activeScene?.subtitle || 'Narrative Scene'}`}
              </span>
              {castFormat === 'dialogue' && audioSource === 'narration' && (
                <span className="text-text-muted">· Dual-Voice Fireside Duo</span>
              )}
              {usingFallbackVoice && (
                <span className="text-amber-300">· Offline Device Voice</span>
              )}
            </div>

            <h3 className="text-xl sm:text-2xl font-display font-semibold text-text-primary truncate">
              {audioSource === 'quran'
                ? `Surah ${evidence?.surahName || story.name}`
                : activeScene?.title || `Chronicle of ${story.name}`}
            </h3>
          </div>

          {/* Live 60fps Canvas Resonance Visualizer + Warmth Toggle + Save Audio */}
          <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
            {audioSource === 'narration' && (
              <button
                onClick={() => {
                  const next = !studioWarmthEnabled;
                  setStudioWarmthEnabled(next);
                  voiceStudio.setWarmthEnabled(next);
                }}
                className={`px-3 py-1.5 rounded-xl border font-ui text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  studioWarmthEnabled
                    ? 'bg-accent-gold/15 border-accent-gold/50 text-accent-gold'
                    : 'bg-bg-card border-[var(--border-subtle)] text-text-muted hover:text-text-primary'
                }`}
                title="Studio vocal warmth EQ, broadcast dynamics leveling, and subtle room presence"
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>{studioWarmthEnabled ? 'Studio Warmth ON' : 'Dry Voice'}</span>
              </button>
            )}

            {audioSource === 'narration' && hasLoadedAudioForScene && (
              <button
                onClick={handleDownloadSceneAudio}
                disabled={isDownloadingAudio}
                className="px-3 py-1.5 rounded-xl bg-bg-card hover:border-accent-gold border border-[var(--border-subtle)] text-text-secondary hover:text-accent-gold font-ui text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
                title="Save narrated scene audio for offline listening"
              >
                {isDownloadingAudio ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>{isDownloadingAudio ? 'Saving...' : 'Save Audio'}</span>
              </button>
            )}

            <div
              className="px-2.5 py-1 rounded-xl bg-bg-card border border-[var(--border-subtle)] flex items-center"
              aria-hidden="true"
            >
              <canvas
                ref={canvasRef}
                width={126}
                height={26}
                className="block"
              />
            </div>
          </div>
        </div>

        {/* Loading / Synthesis Progress Status */}
        {isSynthesizing && (
          <div className="p-3.5 rounded-xl bg-bg-card border border-accent-gold/40 flex items-center gap-3 font-ui text-sm text-accent-gold">
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            <span>{synthesisStage || 'Preparing natural human narration...'}</span>
          </div>
        )}

        {/* Notice Banner */}
        {audioNotice && (
          <div className="p-3.5 rounded-xl bg-bg-card border border-amber-500/35 flex items-start gap-2.5 font-ui text-sm text-amber-200">
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span className="leading-snug">{audioNotice}</span>
          </div>
        )}

        {/* Unified Multi-Beat Scrubber Bar */}
        <div className="space-y-2">
          <div
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const pos = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
              handleSeek(pos * audioDuration);
            }}
            className="relative h-2.5 bg-bg-card rounded-full overflow-hidden cursor-pointer border border-[var(--border-subtle)]"
            role="slider"
            aria-label="Audio progress scrubber"
            aria-valuemin={0}
            aria-valuemax={audioDuration}
            aria-valuenow={currentTime}
          >
            <div
              className="h-full bg-accent-gold transition-all"
              style={{
                width: `${Math.min(100, (currentTime / (audioDuration || 1)) * 100)}%`,
              }}
            />
          </div>

          <div className="flex items-center justify-between font-ui text-xs text-text-muted tabular-nums">
            <span>{formatTime(currentTime)}</span>
            {sleepSecondsLeft !== null && (
              <span className="text-accent-gold font-medium flex items-center gap-1">
                <Moon className="w-3.5 h-3.5" />
                Sleep in {formatTime(sleepSecondsLeft)}
              </span>
            )}
            <span>{formatTime(audioDuration)}</span>
          </div>
        </div>

        {/* Main Playback Controls */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-1">
          <div className="flex items-center gap-3 sm:gap-4">
            {audioSource === 'narration' && (
              <button
                onClick={handlePrevScene}
                disabled={activeSceneIndex === 0}
                title="Previous Scene"
                aria-label="Previous Scene"
                className="p-2.5 rounded-xl bg-bg-card border border-[var(--border-subtle)] text-text-secondary hover:text-accent-gold disabled:opacity-40 transition-colors cursor-pointer"
              >
                <SkipBack className="w-4 h-4" />
              </button>
            )}

            <button
              onClick={() => handleSkip(-10)}
              title="Back 10 seconds"
              aria-label="Back 10 seconds"
              className="p-2.5 rounded-xl bg-bg-card border border-[var(--border-subtle)] text-text-secondary hover:text-accent-gold transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              onClick={togglePlay}
              disabled={isSynthesizing}
              title={isPlaying ? 'Pause (Space)' : 'Play Story (Space)'}
              aria-label={isPlaying ? 'Pause story narration' : 'Play story narration'}
              className="w-14 h-14 rounded-full bg-accent-gold hover:bg-accent-gold-dim text-bg-primary flex items-center justify-center shadow-md transition-transform active:scale-95 cursor-pointer disabled:opacity-70"
            >
              {isSynthesizing ? (
                <Loader2 className="w-6 h-6 animate-spin" />
              ) : isPlaying ? (
                <Pause className="w-6 h-6 fill-current" />
              ) : (
                <Play className="w-6 h-6 fill-current ml-0.5" />
              )}
            </button>

            <button
              onClick={() => handleSkip(10)}
              title="Forward 10 seconds"
              aria-label="Forward 10 seconds"
              className="p-2.5 rounded-xl bg-bg-card border border-[var(--border-subtle)] text-text-secondary hover:text-accent-gold transition-colors cursor-pointer"
            >
              <RotateCw className="w-4 h-4" />
            </button>

            {audioSource === 'narration' && (
              <button
                onClick={handleNextScene}
                disabled={activeSceneIndex >= scenes.length - 1}
                title="Next Scene"
                aria-label="Next Scene"
                className="p-2.5 rounded-xl bg-bg-card border border-[var(--border-subtle)] text-text-secondary hover:text-accent-gold disabled:opacity-40 transition-colors cursor-pointer"
              >
                <SkipForward className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Speed & Sleep Controls */}
          <div className="flex items-center gap-2 flex-wrap justify-center">
            <div className="flex items-center bg-bg-card rounded-xl border border-[var(--border-subtle)] p-1 font-ui text-xs">
              {[0.75, 1.0, 1.15, 1.25, 1.5].map((rate) => (
                <button
                  key={rate}
                  onClick={() => handleChangeSpeed(rate)}
                  className={`px-2 py-1 rounded-lg transition-colors cursor-pointer tabular-nums whitespace-nowrap shrink-0 ${
                    playbackRate === rate
                      ? 'bg-accent-gold text-bg-primary font-semibold'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {rate}x
                </button>
              ))}
            </div>

            <div className="relative flex items-center">
              <select
                value={sleepTimerOption === null ? '' : String(sleepTimerOption)}
                onChange={(e) => {
                  const val = e.target.value;
                  if (!val) {
                    setSleepTimerOption(null);
                    setSleepSecondsLeft(null);
                  } else if (val === 'scene') {
                    setSleepTimerOption('scene');
                    setSleepSecondsLeft(null);
                  } else {
                    const mins = parseInt(val, 10);
                    setSleepTimerOption(mins);
                    setSleepSecondsLeft(mins * 60);
                  }
                }}
                aria-label="Sleep Timer"
                className="bg-bg-card border border-[var(--border-subtle)] rounded-xl px-3 py-1.5 font-ui text-xs text-text-primary focus:outline-none focus:border-accent-gold cursor-pointer"
              >
                <option value="">Sleep: Off</option>
                <option value="scene">Sleep: End of Scene</option>
                <option value="10">Sleep: 10 min</option>
                <option value="20">Sleep: 20 min</option>
                <option value="30">Sleep: 30 min</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Word-Synced Read-Along Script */}
      {audioSource === 'narration' && (activeSpokenScript || currentFallbackSentence) && (
        <div className="p-5 sm:p-6 rounded-2xl bg-bg-inset border border-[var(--border-subtle)] space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 font-ui text-xs">
            <div className="flex items-center gap-2 text-accent-gold font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {usingFallbackVoice
                  ? 'Live Device Narration'
                  : castFormat === 'dialogue'
                  ? 'Synced Fireside Dialogue'
                  : 'Word-Synced Read-Along'}
              </span>
              {!usingFallbackVoice && (
                <span className="text-text-muted font-normal">· Click any word to jump</span>
              )}
            </div>

            <div className="flex items-center gap-3 text-text-muted">
              {!usingFallbackVoice && (
                <button
                  onClick={() => setAutoFollowTranscript((v) => !v)}
                  className={`font-ui text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    autoFollowTranscript ? 'text-accent-gold font-medium' : 'text-text-muted hover:text-text-primary'
                  }`}
                >
                  {autoFollowTranscript ? 'Auto-Follow ON' : 'Auto-Follow OFF'}
                </button>
              )}
              <span className="tabular-nums">
                Scene {activeSceneIndex + 1} of {scenes.length}
              </span>
            </div>
          </div>

          {usingFallbackVoice && currentFallbackSentence ? (
            <p className="text-base sm:text-lg font-editorial italic text-text-primary leading-relaxed">
              {currentFallbackSentence.split(/\s+/).map((word, wIdx, arr) => {
                const startOffset = arr.slice(0, wIdx).join(' ').length;
                const isLit =
                  fallbackCharIndex >= startOffset &&
                  fallbackCharIndex < startOffset + word.length + 2;
                return (
                  <span
                    key={wIdx}
                    className={
                      isLit
                        ? 'bg-accent-gold/25 text-accent-gold font-semibold rounded px-0.5'
                        : ''
                    }
                  >
                    {word}{' '}
                  </span>
                );
              })}
            </p>
          ) : (
            <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
              {activeBeats.map((beat, bIdx) => {
                const isBeatActive = bIdx === activeBeatIndex;
                const timings = beatTimingsMap[bIdx];
                const wordsToRender =
                  timings && timings.length > 0
                    ? timings.map((wt) => ({ text: wt.text, startSec: wt.startSec }))
                    : cleanDisplayScriptText(beat.text)
                        .split(/\s+/)
                        .filter(Boolean)
                        .map((w, idx, arr) => ({
                          text: w,
                          startSec: (idx / Math.max(1, arr.length)) * (beatDurationsMap[bIdx] || 8),
                        }));

                const beatSaveId = `${activeSceneIndex}-${bIdx}`;
                const isSavedBeat = savedBeatKey === beatSaveId;

                return (
                  <div
                    key={bIdx}
                    className={`p-3.5 rounded-xl border text-sm sm:text-base leading-relaxed transition-colors ${
                      isBeatActive
                        ? 'bg-bg-card border-accent-gold/45 text-text-primary'
                        : 'bg-bg-card/55 border-[var(--border-subtle)] text-text-secondary'
                    } ${beat.speaker === 'Companion' ? 'ml-4 sm:ml-8' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5 font-ui text-xs">
                      <span className="font-semibold text-accent-gold">
                        {beat.speaker === 'Companion' ? 'Companion' : personaDisplay}
                        {beat.emotion && (
                          <span className="text-text-muted font-normal"> · {beat.emotion}</span>
                        )}
                      </span>
                      <button
                        onClick={() => handleSaveBeatQuote(bIdx, beat.text)}
                        className="text-text-muted hover:text-accent-gold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        title="Save this reflection to your Journal"
                      >
                        {isSavedBeat ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                            <span className="text-emerald-400">Saved</span>
                          </>
                        ) : (
                          <>
                            <Bookmark className="w-3.5 h-3.5" />
                            <span>Save Quote</span>
                          </>
                        )}
                      </button>
                    </div>

                    <p className="leading-[1.75]">
                      {wordsToRender.map((w, wIdx) => {
                        const isWordLit = isBeatActive && wIdx === activeWordIndex;
                        const isPastWord =
                          isBeatActive && activeWordIndex >= 0 && wIdx < activeWordIndex;
                        return (
                          <button
                            key={wIdx}
                            ref={isWordLit ? activeWordElRef : undefined}
                            type="button"
                            onClick={() => handleWordClick(bIdx, w.startSec)}
                            className={`inline text-left rounded px-0.5 transition-colors cursor-pointer ${
                              isWordLit
                                ? 'bg-accent-gold/25 text-accent-gold font-semibold'
                                : isPastWord
                                ? 'text-text-secondary hover:text-accent-gold'
                                : 'text-text-primary hover:text-accent-gold'
                            }`}
                          >
                            {w.text}{' '}
                          </button>
                        );
                      })}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Storyteller Voice Studio Controls */}
      {audioSource === 'narration' && (
        <div className="border-t border-[var(--border-subtle)] pt-5 space-y-5">
          <div className="flex items-center justify-between">
            <span className="font-ui text-sm font-semibold text-text-primary flex items-center gap-2">
              <Headphones className="w-4 h-4 text-accent-gold" />
              <span>Voice, Mood & 3D Environment</span>
            </span>
            <button
              onClick={() => setShowStudioControls(!showStudioControls)}
              className="font-ui text-xs text-accent-gold hover:underline cursor-pointer"
            >
              {showStudioControls ? 'Hide Controls' : 'Customize Storyteller'}
            </button>
          </div>

          {showStudioControls && (
            <div className="space-y-5">
              {/* Row 1: Cast Format & Mood */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-bg-inset border border-[var(--border-subtle)] space-y-2.5">
                  <div className="font-ui text-xs font-semibold text-text-muted">
                    Delivery Format
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => applyVoiceSettingChange(() => setCastFormat('solo'))}
                      className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                        castFormat === 'solo'
                          ? 'bg-accent-gold/15 border-accent-gold text-text-primary'
                          : 'bg-bg-card border-[var(--border-subtle)] text-text-secondary hover:text-text-primary'
                      }`}
                    >
                      <div className="font-ui text-sm font-semibold flex items-center gap-1.5">
                        <User className="w-4 h-4 text-accent-gold" />
                        <span>Solo Master</span>
                      </div>
                      <div className="font-ui text-xs text-text-muted mt-0.5">
                        Intimate single voice
                      </div>
                    </button>

                    <button
                      onClick={() => applyVoiceSettingChange(() => setCastFormat('dialogue'))}
                      className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                        castFormat === 'dialogue'
                          ? 'bg-accent-gold/15 border-accent-gold text-text-primary'
                          : 'bg-bg-card border-[var(--border-subtle)] text-text-secondary hover:text-text-primary'
                      }`}
                    >
                      <div className="font-ui text-sm font-semibold flex items-center gap-1.5">
                        <Users className="w-4 h-4 text-accent-gold" />
                        <span>Fireside Duo</span>
                      </div>
                      <div className="font-ui text-xs text-text-muted mt-0.5">
                        Two-voice conversation
                      </div>
                    </button>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-bg-inset border border-[var(--border-subtle)] space-y-2.5">
                  <div className="font-ui text-xs font-semibold text-text-muted">
                    Storytelling Style
                  </div>
                  <div className="grid grid-cols-2 gap-2 font-ui text-xs">
                    {[
                      { id: 'chronicle' as const, label: 'Living Chronicle' },
                      { id: 'bedtime' as const, label: 'Bedtime Calm' },
                      { id: 'family' as const, label: 'Family & Youth' },
                      { id: 'reflective' as const, label: 'Deep Reflection' },
                    ].map((m) => (
                      <button
                        key={m.id}
                        onClick={() => applyVoiceSettingChange(() => setStoryStyle(m.id))}
                        className={`px-3 py-2 rounded-xl border font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          storyStyle === m.id
                            ? 'bg-accent-gold text-bg-primary border-accent-gold font-semibold'
                            : 'bg-bg-card border-[var(--border-subtle)] text-text-secondary hover:text-text-primary'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Row 2: Voice Personas */}
              <div className="space-y-2">
                <div className="font-ui text-xs font-semibold text-text-muted">
                  Choose Human Voice Persona
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {[
                    {
                      id: 'chronicler' as const,
                      label: 'Desert Chronicler',
                      role: 'Warm elder baritone · Deep awe',
                      icon: '🎙️',
                    },
                    {
                      id: 'traveler' as const,
                      label: 'Eyewitness Traveler',
                      role: 'Expressive & vivid pacing',
                      icon: '🦅',
                    },
                    {
                      id: 'sage' as const,
                      label: 'Spiritual Sage',
                      role: 'Tender, clear & meditative',
                      icon: '🌿',
                    },
                  ].map((p) => (
                    <button
                      key={p.id}
                      onClick={() => applyVoiceSettingChange(() => setNarratorPersona(p.id))}
                      className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        narratorPersona === p.id
                          ? 'bg-accent-gold/15 border-accent-gold text-text-primary'
                          : 'bg-bg-inset border-[var(--border-subtle)] text-text-secondary hover:text-text-primary'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-ui text-sm font-semibold text-text-primary flex items-center gap-2">
                          <span>{p.icon}</span>
                          <span>{p.label}</span>
                        </span>
                        {narratorPersona === p.id && <Check className="w-4 h-4 text-accent-gold shrink-0" />}
                      </div>
                      <div className="font-ui text-xs text-text-muted mt-1">{p.role}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Row 3: 3D Atmospheric Soundscape */}
              <div className="p-4 sm:p-5 rounded-xl bg-bg-inset border border-[var(--border-subtle)] space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="font-ui text-sm font-semibold text-text-primary flex items-center gap-2">
                      <Wind className="w-4 h-4 text-accent-gold" />
                      <span>3D Spatial Background Ambience</span>
                    </div>
                    <p className="font-ui text-xs text-text-muted mt-0.5">
                      Softly ducks under the narrator’s voice and swirls cleanly in 3D space.
                    </p>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap font-ui text-xs">
                    <button
                      onClick={toggleAtmospherePreview}
                      className={`px-3 py-1.5 rounded-lg border font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        isPreviewingAtmosphere
                          ? 'bg-accent-gold text-bg-primary border-accent-gold'
                          : 'bg-bg-card border-[var(--border-subtle)] text-accent-gold hover:border-accent-gold'
                      }`}
                    >
                      <Radio className="w-3.5 h-3.5" />
                      <span>{isPreviewingAtmosphere ? 'Stop Preview' : 'Preview'}</span>
                    </button>

                    <button
                      onClick={() => {
                        const next = !is3dSpatial;
                        setIs3dSpatial(next);
                        spatial3DSound.set3DSpatial(next);
                      }}
                      className={`px-3 py-1.5 rounded-lg border font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        is3dSpatial
                          ? 'bg-accent-gold/15 border-accent-gold/50 text-accent-gold'
                          : 'bg-bg-card border-[var(--border-subtle)] text-text-muted'
                      }`}
                    >
                      <Waves className="w-3.5 h-3.5" />
                      <span>{is3dSpatial ? '3D Binaural ON' : 'Stereo'}</span>
                    </button>

                    <button
                      onClick={() => {
                        const next = !isAmbientEnabled;
                        setIsAmbientEnabled(next);
                        if (!next) {
                          spatial3DSound.stop();
                          setIsPreviewingAtmosphere(false);
                        } else if (isPlaying) {
                          spatial3DSound.setVolume(soundscapeVolume);
                          spatial3DSound.set3DSpatial(is3dSpatial);
                          spatial3DSound.start(soundscapePreset);
                          spatial3DSound.setDucked(true);
                        }
                      }}
                      className={`px-3 py-1.5 rounded-lg border font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        isAmbientEnabled
                          ? 'bg-emerald-950/50 text-emerald-300 border-emerald-500/40'
                          : 'bg-bg-card border-[var(--border-subtle)] text-text-muted'
                      }`}
                    >
                      {isAmbientEnabled ? 'Ambience ON' : 'Muted'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {SOUNDSCAPE_PRESETS.map((preset) => {
                    const isSelected = soundscapePreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        onClick={() => {
                          setSoundscapePreset(preset.id);
                          spatial3DSound.setPreset(preset.id);
                        }}
                        className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-accent-gold/15 border-accent-gold text-text-primary'
                            : 'bg-bg-card border-[var(--border-subtle)] text-text-secondary hover:text-text-primary'
                        }`}
                      >
                        <div className="font-ui text-xs font-semibold text-text-primary flex items-center gap-1.5">
                          <span>{preset.icon}</span>
                          <span className="truncate">{preset.name}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {isAmbientEnabled && (
                  <div className="flex items-center gap-3 font-ui text-xs">
                    <span className="text-text-muted flex items-center gap-1.5 shrink-0">
                      <Volume1 className="w-4 h-4 text-accent-gold" />
                      <span>Ambience Mix</span>
                    </span>
                    <input
                      type="range"
                      min="0.05"
                      max="1.0"
                      step="0.05"
                      value={soundscapeVolume}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        setSoundscapeVolume(v);
                        spatial3DSound.setVolume(v);
                      }}
                      className="flex-1 accent-accent-gold cursor-pointer"
                    />
                    <span className="text-accent-gold font-medium tabular-nums shrink-0">
                      {Math.round(soundscapeVolume * 100)}%
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Scene / Chapter Playlist */}
      {audioSource === 'narration' && (
        <div className="border-t border-[var(--border-subtle)] pt-5 space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-ui text-sm font-semibold text-text-primary">
              <BookOpen className="w-4 h-4 text-accent-gold" />
              <span>Story Playlist ({scenes.length} Parts)</span>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center bg-bg-inset p-1 rounded-lg border border-[var(--border-subtle)] font-ui text-xs">
                <button
                  onClick={() => {
                    handlePause();
                    setPlaylistMode('epic');
                    setActiveSceneIndex(0);
                    setActiveBeatIndex(0);
                    setCurrentTime(0);
                    setBeatCurrentTime(0);
                  }}
                  className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    playlistMode === 'epic'
                      ? 'bg-accent-gold text-bg-primary font-semibold'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  Epic Retelling (4 Acts)
                </button>
                <button
                  onClick={() => {
                    handlePause();
                    setPlaylistMode('chapters');
                    setActiveSceneIndex(0);
                    setActiveBeatIndex(0);
                    setCurrentTime(0);
                    setBeatCurrentTime(0);
                  }}
                  className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    playlistMode === 'chapters'
                      ? 'bg-accent-gold text-bg-primary font-semibold'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  Full Chapters ({story.narrativeSections.length})
                </button>
              </div>

              <button
                onClick={() => setShowScenes(!showScenes)}
                className="font-ui text-xs text-text-muted hover:text-accent-gold cursor-pointer px-2 whitespace-nowrap shrink-0"
              >
                {showScenes ? 'Collapse' : 'Expand'}
              </button>
            </div>
          </div>

          {showScenes && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {scenes.map((scene, idx) => {
                const isActive = activeSceneIndex === idx;
                return (
                  <button
                    key={scene.id}
                    onClick={() => handleSelectScene(idx)}
                    className={`p-4 rounded-xl border text-left transition-colors cursor-pointer space-y-1.5 ${
                      isActive
                        ? 'bg-accent-gold/15 border-accent-gold'
                        : 'bg-bg-inset border-[var(--border-subtle)] hover:border-accent-gold/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span>{scene.icon}</span>
                        <span className="font-display font-semibold text-base text-text-primary truncate">
                          {idx + 1}. {scene.title}
                        </span>
                      </div>
                      {isActive && isPlaying && (
                        <span className="font-ui text-xs font-semibold text-accent-gold shrink-0">
                          Playing
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-text-secondary line-clamp-2 leading-snug">
                      {scene.rawText}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Interactive Hands-Free "Ask the Storyteller" Dialogue */}
      <div className="border-t border-[var(--border-subtle)] pt-5 space-y-3.5">
        <div className="space-y-1">
          <div className="font-ui text-sm font-semibold text-accent-gold flex items-center gap-2">
            <MessageSquare className="w-4 h-4" />
            <span>Ask the Storyteller About {story.name}</span>
          </div>
          <p className="text-sm text-text-secondary">
            {speechRecognitionAvailable
              ? 'Type or speak into your microphone to discuss verses, trials, and lessons aloud.'
              : 'Ask a question about this story and hear a spoken reflection in the narrator’s voice.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {suggestedQuestions.map((sq, idx) => (
            <button
              key={idx}
              onClick={() => handleAskQuestion(sq)}
              disabled={isAskingStoryteller}
              className="px-3 py-1.5 rounded-lg bg-bg-inset hover:border-accent-gold border border-[var(--border-subtle)] font-ui text-xs text-text-secondary hover:text-text-primary transition-colors cursor-pointer text-left"
            >
              “{sq}”
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAskQuestion();
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            value={questionInput}
            onChange={(e) => setQuestionInput(e.target.value)}
            placeholder={
              isListeningVoice
                ? 'Listening to your question...'
                : `Ask about ${story.name}'s trials, wisdom, or lessons...`
            }
            className="flex-1 bg-bg-inset border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-sm sm:text-base text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent-gold font-ui"
          />

          {speechRecognitionAvailable && (
            <button
              type="button"
              onClick={handleToggleVoiceInput}
              disabled={isAskingStoryteller}
              title={isListeningVoice ? 'Stop listening' : 'Speak your question aloud'}
              aria-label={isListeningVoice ? 'Stop voice input' : 'Speak question with microphone'}
              className={`p-2.5 rounded-xl border transition-colors cursor-pointer shrink-0 ${
                isListeningVoice
                  ? 'bg-rose-500/20 border-rose-400 text-rose-300'
                  : 'bg-bg-inset border-[var(--border-subtle)] text-accent-gold hover:border-accent-gold'
              }`}
            >
              {isListeningVoice ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
          )}

          <button
            type="submit"
            disabled={isAskingStoryteller || !questionInput.trim()}
            className="px-4 py-2.5 rounded-xl bg-accent-gold hover:bg-accent-gold-dim text-bg-primary font-ui text-sm font-semibold flex items-center gap-2 transition-colors disabled:opacity-50 cursor-pointer shrink-0 whitespace-nowrap"
          >
            {isAskingStoryteller ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            <span>Ask</span>
          </button>
        </form>

        {qaHistory.length > 0 && (
          <div className="space-y-3">
            {qaHistory.map((turn) => {
              const isThisActive = activeReplyId === turn.id;
              return (
                <div
                  key={turn.id}
                  className="p-4 sm:p-5 rounded-xl bg-bg-inset border border-accent-gold/35 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 font-ui text-xs">
                    <span className="font-semibold text-accent-gold">
                      {personaDisplay} Replies
                    </span>
                    <div className="flex items-center gap-3">
                      {isThisActive && isPlayingReplyAudio ? (
                        <button
                          onClick={() => {
                            if (replyAudioRef.current) replyAudioRef.current.pause();
                            bulletproofNarrator.pause();
                            setIsPlayingReplyAudio(false);
                          }}
                          className="text-accent-gold hover:underline cursor-pointer"
                        >
                          Stop Reply
                        </button>
                      ) : (
                        <button
                          onClick={() => playQaReply(turn)}
                          className="text-text-muted hover:text-accent-gold cursor-pointer"
                        >
                          Replay Voice
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="font-ui text-xs text-text-muted italic">
                    Asked: “{turn.question}”
                  </div>
                  <p className="text-base text-text-primary leading-relaxed">
                    {turn.wordTimings.map((wt, wIdx) => {
                      const isLit =
                        isThisActive &&
                        isPlayingReplyAudio &&
                        replyWordTime + 0.04 >= wt.startSec &&
                        replyWordTime <= wt.endSec + 0.12;
                      return (
                        <span
                          key={wIdx}
                          className={
                            isLit
                              ? 'bg-accent-gold/25 text-accent-gold font-semibold rounded px-0.5'
                              : ''
                          }
                        >
                          {wt.text}{' '}
                        </span>
                      );
                    })}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
