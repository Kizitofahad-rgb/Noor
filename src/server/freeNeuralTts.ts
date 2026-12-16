import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

export type StoryBeatEmotion = 'calm' | 'awe' | 'dramatic' | 'tender' | 'reflective';

export interface WordTiming {
  index: number;
  text: string;
  startSec: number;
  endSec: number;
}

export interface FreeVoicePersonaConfig {
  voice: string;
  fallbackVoice: string;
  companionVoice: string;
  companionFallback: string;
  baseRate: number;
  basePitchHz: number;
}

// Upgraded to Microsoft's flagship Multilingual Neural HD voices for organic human warmth
const FREE_PERSONA_MAP: Record<string, FreeVoicePersonaConfig> = {
  chronicler: {
    voice: 'en-US-AndrewMultilingualNeural',
    fallbackVoice: 'en-US-ChristopherNeural',
    companionVoice: 'en-US-AvaMultilingualNeural',
    companionFallback: 'en-GB-SoniaNeural',
    baseRate: 0.94,
    basePitchHz: -2,
  },
  traveler: {
    voice: 'en-GB-RyanNeural',
    fallbackVoice: 'en-US-AndrewMultilingualNeural',
    companionVoice: 'en-GB-SoniaNeural',
    companionFallback: 'en-US-AvaMultilingualNeural',
    baseRate: 0.97,
    basePitchHz: -1,
  },
  sage: {
    voice: 'en-US-BrianMultilingualNeural',
    fallbackVoice: 'en-US-AndrewMultilingualNeural',
    companionVoice: 'en-US-AvaMultilingualNeural',
    companionFallback: 'en-GB-SoniaNeural',
    baseRate: 0.91,
    basePitchHz: -3,
  },
};

export function sanitizeTextForNeuralSpeech(raw: string): string {
  return raw
    .replace(/ﷺ/g, ' peace and blessings be upon him ')
    .replace(/عليه السلام/g, ' peace be upon him ')
    .replace(/عليها السلام/g, ' peace be upon her ')
    .replace(/عليهم السلام/g, ' peace be upon them ')
    .replace(/رحمه الله/g, ' may Allah have mercy on him ')
    .replace(/<breath>/gi, ' ... ')
    .replace(/<gasp>/gi, ' ... ')
    .replace(/<sigh>/gi, ' ... ')
    .replace(/\|([^|]+)\|/g, ' $1, ')
    .replace(/&/g, ' and ')
    .replace(/[<>]/g, ' ')
    .replace(/—/g, ', ... ')
    .replace(/\bIdris\b/g, 'Idrees')
    .replace(/\bShu'ayb\b/g, 'Shu-ayb')
    .replace(/\bAl-Isra wal-Mi'raj\b/g, 'Al-Israa wal Mi-raaj')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeSsmlText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function getMoodAdjustments(storyStyle: string): { rateMult: number; pitchOffsetHz: number } {
  switch (storyStyle) {
    case 'bedtime':
      return { rateMult: 0.91, pitchOffsetHz: -3 };
    case 'reflective':
      return { rateMult: 0.94, pitchOffsetHz: -2 };
    case 'family':
      return { rateMult: 1.01, pitchOffsetHz: 1 };
    case 'chronicle':
    default:
      return { rateMult: 0.98, pitchOffsetHz: 0 };
  }
}

function getEmotionAdjustments(emotion?: StoryBeatEmotion): { rateMult: number; pitchOffsetHz: number } {
  switch (emotion) {
    case 'dramatic':
      return { rateMult: 1.02, pitchOffsetHz: 1 };
    case 'awe':
      return { rateMult: 0.93, pitchOffsetHz: -3 };
    case 'tender':
      return { rateMult: 0.94, pitchOffsetHz: 1 };
    case 'calm':
      return { rateMult: 0.92, pitchOffsetHz: -3 };
    case 'reflective':
    default:
      return { rateMult: 0.97, pitchOffsetHz: -1 };
  }
}

export function buildEstimatedWordTimings(text: string, totalDurationSec: number): WordTiming[] {
  const words = text
    .replace(/<breath>/gi, ' ')
    .replace(/\|([^|]+)\|/g, '($1)')
    .replace(/\s+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0);
  if (words.length === 0) return [];

  const safeDuration = Math.max(1.2, totalDurationSec);
  const weights = words.map((w) => {
    const base = Math.max(2, w.replace(/[^a-zA-Z0-9]/g, '').length);
    const pauseBonus = /[.?!…]$/.test(w) ? 4 : /[,;:]$/.test(w) ? 2 : 0;
    return base + pauseBonus;
  });
  const totalWeight = weights.reduce((acc, v) => acc + v, 0) || words.length;

  let cursor = 0;
  return words.map((word, index) => {
    const dur = (weights[index] / totalWeight) * safeDuration;
    const startSec = Number(cursor.toFixed(3));
    const endSec = Number((cursor + dur).toFixed(3));
    cursor += dur;
    return { index, text: word, startSec, endSec };
  });
}

async function synthesizeClipWithVoice(
  voiceName: string,
  rawDisplayText: string,
  rate: number,
  pitchHz: number
): Promise<{ buffer: Buffer; wordTimings: WordTiming[]; durationSec: number }> {
  const cleanText = sanitizeTextForNeuralSpeech(rawDisplayText);
  if (!cleanText) {
    return { buffer: Buffer.alloc(0), wordTimings: [], durationSec: 0 };
  }

  const tts = new MsEdgeTTS({
    connectionTimeoutMs: 10000,
    synthesisTimeoutMs: 30000,
  });

  try {
    await tts.setMetadata(voiceName, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3, {
      wordBoundaryEnabled: true,
      sentenceBoundaryEnabled: false,
    });

    const clampedRate = Math.max(0.75, Math.min(1.3, Number(rate.toFixed(2))));
    const pitchStr = `${pitchHz >= 0 ? '+' : ''}${Math.round(pitchHz)}Hz`;

    const { audioStream, metadataStream } = tts.toStream(escapeSsmlText(cleanText), {
      rate: clampedRate,
      pitch: pitchStr,
    });

    const wordTimings: WordTiming[] = [];
    if (metadataStream) {
      metadataStream.on('data', (chunk: Buffer | string) => {
        try {
          const parsed = JSON.parse(chunk.toString());
          const items = Array.isArray(parsed?.Metadata) ? parsed.Metadata : [];
          for (const item of items) {
            if (item?.Type === 'WordBoundary' && item?.Data) {
              const offsetTicks = Number(item.Data.Offset || 0);
              const durationTicks = Number(item.Data.Duration || 0);
              const wordText = String(item.Data.text?.Text || '').trim();
              if (!wordText) continue;
              const startSec = Number((offsetTicks / 10_000_000).toFixed(3));
              const endSec = Number(((offsetTicks + Math.max(durationTicks, 800_000)) / 10_000_000).toFixed(3));
              wordTimings.push({
                index: wordTimings.length,
                text: wordText,
                startSec,
                endSec,
              });
            }
          }
        } catch {
          // Ignore malformed metadata frame
        }
      });
      metadataStream.on('error', () => {
        // Ignore non-fatal metadata stream error
      });
    }

    const chunks: Buffer[] = [];
    for await (const chunk of audioStream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }

    const buffer = Buffer.concat(chunks);
    const bitrateDuration = buffer.length / 12000;
    const lastWordEnd = wordTimings.length > 0 ? wordTimings[wordTimings.length - 1].endSec : 0;
    const durationSec = Number(Math.max(bitrateDuration, lastWordEnd, 0.8).toFixed(2));

    return {
      buffer,
      wordTimings:
        wordTimings.length > 0 ? wordTimings : buildEstimatedWordTimings(rawDisplayText, durationSec),
      durationSec,
    };
  } finally {
    try {
      tts.close();
    } catch {
      // ignore close errors
    }
  }
}

async function synthesizeWithFallback(
  primaryVoice: string,
  fallbackVoice: string,
  text: string,
  rate: number,
  pitchHz: number
): Promise<{ buffer: Buffer; usedVoice: string; wordTimings: WordTiming[]; durationSec: number }> {
  try {
    const res = await synthesizeClipWithVoice(primaryVoice, text, rate, pitchHz);
    if (res.buffer.length > 0) {
      return { ...res, usedVoice: primaryVoice };
    }
  } catch {
    // Fall through to secondary voice
  }

  const fallbackRes = await synthesizeClipWithVoice(fallbackVoice, text, rate, pitchHz);
  return { ...fallbackRes, usedVoice: fallbackVoice };
}

export async function generateFreeNeuralBeatAudio(params: {
  text: string;
  speaker?: 'Narrator' | 'Companion';
  emotion?: StoryBeatEmotion;
  persona?: string;
  storyStyle?: string;
}): Promise<{
  audioBase64: string;
  format: 'audio/mpeg';
  voice: string;
  model: string;
  wordTimings: WordTiming[];
  estimatedDurationSec: number;
}> {
  const {
    text,
    speaker = 'Narrator',
    emotion = 'reflective',
    persona = 'chronicler',
    storyStyle = 'chronicle',
  } = params;

  const profile = FREE_PERSONA_MAP[persona] || FREE_PERSONA_MAP.chronicler;
  const mood = getMoodAdjustments(storyStyle);
  const emo = getEmotionAdjustments(emotion);

  const isCompanion = speaker === 'Companion';
  const voice = isCompanion ? profile.companionVoice : profile.voice;
  const fallback = isCompanion ? profile.companionFallback : profile.fallbackVoice;
  const baseRate = isCompanion ? 0.98 : profile.baseRate;
  const basePitch = isCompanion ? 1 : profile.basePitchHz;

  const rate = baseRate * mood.rateMult * emo.rateMult;
  const pitchHz = basePitch + mood.pitchOffsetHz + emo.pitchOffsetHz;

  const clip = await synthesizeWithFallback(voice, fallback, text.slice(0, 1400), rate, pitchHz);

  if (clip.buffer.length === 0) {
    throw new Error('Neural voice stream returned empty audio.');
  }

  return {
    audioBase64: clip.buffer.toString('base64'),
    format: 'audio/mpeg',
    voice: clip.usedVoice,
    model: isCompanion ? 'noor-neural-companion' : 'noor-neural-voice',
    wordTimings: clip.wordTimings,
    estimatedDurationSec: clip.durationSec,
  };
}

export async function generateFreeNeuralStoryAudio(params: {
  text: string;
  dialogueLines?: Array<{ speaker?: string; text?: string; emotion?: StoryBeatEmotion }>;
  persona?: string;
  storyStyle?: string;
  mode?: string;
}): Promise<{
  audioBase64: string;
  format: 'audio/mpeg';
  voice: string;
  model: string;
  wordTimings: WordTiming[];
  estimatedDurationSec: number;
}> {
  const {
    text,
    dialogueLines,
    persona = 'chronicler',
    storyStyle = 'chronicle',
    mode = 'solo',
  } = params;

  const profile = FREE_PERSONA_MAP[persona] || FREE_PERSONA_MAP.chronicler;
  const mood = getMoodAdjustments(storyStyle);

  const useDialogueMode =
    mode === 'dialogue' && Array.isArray(dialogueLines) && dialogueLines.length >= 2;

  if (useDialogueMode) {
    const buffers: Buffer[] = [];
    const combinedTimings: WordTiming[] = [];
    let timeOffsetSec = 0;
    let primaryUsedVoice = profile.voice;

    for (const line of dialogueLines.slice(0, 6)) {
      const lineText = (line.text || '').trim();
      if (!lineText) continue;

      const isCompanion = line.speaker === 'Companion';
      const emo = getEmotionAdjustments(line.emotion);
      const voice = isCompanion ? profile.companionVoice : profile.voice;
      const fallback = isCompanion ? profile.companionFallback : profile.fallbackVoice;
      const rate = (isCompanion ? 0.98 : profile.baseRate) * mood.rateMult * emo.rateMult;
      const pitchHz = (isCompanion ? 1 : profile.basePitchHz) + mood.pitchOffsetHz + emo.pitchOffsetHz;

      const clip = await synthesizeWithFallback(
        voice,
        fallback,
        lineText.slice(0, 600),
        rate,
        pitchHz
      );
      if (!isCompanion) {
        primaryUsedVoice = clip.usedVoice;
      }
      if (clip.buffer.length > 0) {
        buffers.push(clip.buffer);
        for (const wt of clip.wordTimings) {
          combinedTimings.push({
            index: combinedTimings.length,
            text: wt.text,
            startSec: Number((wt.startSec + timeOffsetSec).toFixed(3)),
            endSec: Number((wt.endSec + timeOffsetSec).toFixed(3)),
          });
        }
        timeOffsetSec += clip.durationSec;
      }
    }

    const combined = Buffer.concat(buffers);
    if (combined.length === 0) {
      throw new Error('Neural voice stream returned empty audio.');
    }

    return {
      audioBase64: combined.toString('base64'),
      format: 'audio/mpeg',
      voice: primaryUsedVoice,
      model: 'noor-neural-voice-duo',
      wordTimings: combinedTimings,
      estimatedDurationSec: Number(timeOffsetSec.toFixed(2)),
    };
  }

  const rate = profile.baseRate * mood.rateMult;
  const pitchHz = profile.basePitchHz + mood.pitchOffsetHz;
  const clip = await synthesizeWithFallback(
    profile.voice,
    profile.fallbackVoice,
    text.slice(0, 2200),
    rate,
    pitchHz
  );

  if (clip.buffer.length === 0) {
    throw new Error('Neural voice stream returned empty audio.');
  }

  return {
    audioBase64: clip.buffer.toString('base64'),
    format: 'audio/mpeg',
    voice: clip.usedVoice,
    model: 'noor-neural-voice',
    wordTimings: clip.wordTimings,
    estimatedDurationSec: clip.durationSec,
  };
}
