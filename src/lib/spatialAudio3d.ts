/**
 * Noor 3D Spatial Soundscape & Bulletproof Narration Engine
 * Generates realistic procedural 3D physical atmospheres (swirling desert wind gusts, ocean surges, sacred night resonance)
 * and orchestrates robust, gapless speech synthesis with sentence highlighting and transient gesture retention.
 */

export type SoundscapeType = 'desert-wind' | 'sea-storm' | 'sacred-night' | 'oasis-sanctuary';

export interface SoundscapePreset {
  id: SoundscapeType;
  name: string;
  description: string;
  icon: string;
}

export const SOUNDSCAPE_PRESETS: SoundscapePreset[] = [
  {
    id: 'desert-wind',
    name: 'Desert Wind & Swirling Sands',
    description: 'Binaural howling desert winds, swirling gusts, and deep resonant acoustic drone.',
    icon: '🌬️',
  },
  {
    id: 'sea-storm',
    name: 'Cleaved Red Sea & Ocean Swells',
    description: 'Crashing deep sea swells and surging winds for the Ark of Nuh and the parting of the Red Sea.',
    icon: '🌊',
  },
  {
    id: 'sacred-night',
    name: 'Sanctuary Night (Cave of Hira)',
    description: 'Tranquil nighttime mountain breeze, gentle celestial hum, and meditative stillness.',
    icon: '🌌',
  },
  {
    id: 'oasis-sanctuary',
    name: 'Tranquil Oasis Breeze',
    description: 'Gentle warm airflows, peaceful resonance, and serene evening stillness.',
    icon: '🍃',
  },
];

class Spatial3DSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private panner: StereoPannerNode | null = null;
  private activeNodes: Array<{ stop?: () => void; disconnect: () => void }> = [];
  private isPlaying = false;
  private currentPreset: SoundscapeType = 'desert-wind';
  private currentVolume = 0.55;
  private is3dSpatial = true;
  private panLfoTimer: any = null;

  private init() {
    if (typeof window === 'undefined') return;

    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.currentVolume * 0.7, this.ctx.currentTime);

      // Stereo panner for binaural 3D effect
      if (this.ctx.createStereoPanner) {
        this.panner = this.ctx.createStereoPanner();
        this.panner.pan.setValueAtTime(0, this.ctx.currentTime);
        this.masterGain.connect(this.panner);
        this.panner.connect(this.ctx.destination);
      } else {
        this.masterGain.connect(this.ctx.destination);
      }
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  // Create a procedural pink + brown noise buffer (authentic physical wind/ocean acoustics)
  private createNoiseBuffer(): AudioBuffer | null {
    if (!this.ctx) return null;
    const bufferSize = this.ctx.sampleRate * 4; // 4 seconds looping buffer
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);

    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.16;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  start(preset: SoundscapeType = this.currentPreset) {
    if (typeof window === 'undefined') return;
    this.currentPreset = preset;

    try {
      this.init();
      if (!this.ctx || !this.masterGain) return;

      this.stop(); // Clear any previous active nodes
      this.isPlaying = true;
      const ctx = this.ctx;

      // Ensure gain reflects current volume
      this.masterGain.gain.setValueAtTime(this.currentVolume * 0.7, ctx.currentTime);

      // 1. Procedural Wind / Waves Generator
      const noiseBuffer = this.createNoiseBuffer();
      if (noiseBuffer) {
        const noiseSource = ctx.createBufferSource();
        noiseSource.buffer = noiseBuffer;
        noiseSource.loop = true;

        // Bandpass filter for wind howl / ocean roar
        const filter = ctx.createBiquadFilter();
        const noiseGain = ctx.createGain();

        if (preset === 'desert-wind') {
          filter.type = 'bandpass';
          filter.frequency.setValueAtTime(420, ctx.currentTime);
          filter.Q.setValueAtTime(2.6, ctx.currentTime);
          noiseGain.gain.setValueAtTime(0.55, ctx.currentTime);
        } else if (preset === 'sea-storm') {
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(320, ctx.currentTime);
          filter.Q.setValueAtTime(1.8, ctx.currentTime);
          noiseGain.gain.setValueAtTime(0.65, ctx.currentTime);
        } else if (preset === 'sacred-night') {
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(260, ctx.currentTime);
          filter.Q.setValueAtTime(1.1, ctx.currentTime);
          noiseGain.gain.setValueAtTime(0.35, ctx.currentTime);
        } else {
          // oasis-sanctuary
          filter.type = 'bandpass';
          filter.frequency.setValueAtTime(480, ctx.currentTime);
          filter.Q.setValueAtTime(1.4, ctx.currentTime);
          noiseGain.gain.setValueAtTime(0.40, ctx.currentTime);
        }

        // Modulating LFO for dynamic breathing wind gusts & swells
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(preset === 'sea-storm' ? 0.14 : 0.25, ctx.currentTime);
        lfoGain.gain.setValueAtTime(preset === 'desert-wind' ? 240 : 160, ctx.currentTime);

        lfo.connect(filter.frequency);
        lfo.start();

        // Secondary Gust Gain LFO for natural waxing and waning of wind volume
        const gustGainLfo = ctx.createOscillator();
        const gustLfoDepth = ctx.createGain();
        gustGainLfo.type = 'sine';
        gustGainLfo.frequency.setValueAtTime(0.18, ctx.currentTime);
        gustLfoDepth.gain.setValueAtTime(0.20, ctx.currentTime);
        gustGainLfo.connect(gustLfoDepth);
        gustLfoDepth.connect(noiseGain.gain);
        gustGainLfo.start();

        noiseSource.connect(filter);
        filter.connect(noiseGain);
        noiseGain.connect(this.masterGain);

        noiseSource.start();

        this.activeNodes.push(noiseSource, lfo, lfoGain, gustGainLfo, gustLfoDepth, filter, noiseGain);
      }

      // 2. Harmonic Sacred Drone (Cinematic Sub-bass & Fifth)
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const droneFilter = ctx.createBiquadFilter();
      const droneGain = ctx.createGain();

      const rootFreq = preset === 'sea-storm' ? 72 : preset === 'sacred-night' ? 96 : 108;
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(rootFreq, ctx.currentTime); // Low root

      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(rootFreq * 1.5, ctx.currentTime); // Perfect fifth harmonic

      droneFilter.type = 'lowpass';
      droneFilter.frequency.setValueAtTime(240, ctx.currentTime);

      droneGain.gain.setValueAtTime(preset === 'sacred-night' ? 0.12 : 0.08, ctx.currentTime);

      osc1.connect(droneFilter);
      osc2.connect(droneFilter);
      droneFilter.connect(droneGain);
      droneGain.connect(this.masterGain);

      osc1.start();
      osc2.start();

      this.activeNodes.push(osc1, osc2, droneFilter, droneGain);

      // 3. 3D Spatial Binaural Sweeper (Left <-> Right gentle spatial pan)
      if (this.is3dSpatial && this.panner) {
        let angle = 0;
        this.panLfoTimer = setInterval(() => {
          if (!this.isPlaying || !this.panner || !this.ctx) return;
          angle += 0.07;
          // Smoothly pan wind across the stereo field from -0.65 (Left) to +0.65 (Right)
          const panValue = Math.sin(angle) * 0.68;
          try {
            this.panner.pan.setValueAtTime(panValue, this.ctx.currentTime);
          } catch {}
        }, 100);
      }
    } catch (err) {
      console.warn('[Spatial3DSoundEngine] start notice:', err);
    }
  }

  setPreset(preset: SoundscapeType) {
    this.currentPreset = preset;
    if (this.isPlaying) {
      this.start(preset);
    }
  }

  setVolume(volume: number) {
    this.currentVolume = Math.max(0, Math.min(1, volume));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.currentVolume * 0.7, this.ctx.currentTime, 0.15);
    }
  }

  setDucked(ducked: boolean) {
    if (this.masterGain && this.ctx) {
      const target = ducked ? this.currentVolume * 0.42 : this.currentVolume * 0.7;
      try {
        this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.35);
      } catch {}
    }
  }

  set3DSpatial(enabled: boolean) {
    this.is3dSpatial = enabled;
    if (!enabled && this.panner && this.ctx) {
      if (this.panLfoTimer) clearInterval(this.panLfoTimer);
      this.panLfoTimer = null;
      try {
        this.panner.pan.setValueAtTime(0, this.ctx.currentTime);
      } catch {}
    } else if (enabled && this.isPlaying) {
      this.start(this.currentPreset);
    }
  }

  stop() {
    this.isPlaying = false;
    if (this.panLfoTimer) {
      clearInterval(this.panLfoTimer);
      this.panLfoTimer = null;
    }

    for (const node of this.activeNodes) {
      try {
        if ('stop' in node && typeof (node as any).stop === 'function') (node as any).stop();
        if (typeof node.disconnect === 'function') node.disconnect();
      } catch {}
    }
    this.activeNodes = [];

    if (this.panner && this.ctx) {
      try {
        this.panner.pan.setValueAtTime(0, this.ctx.currentTime);
      } catch {}
    }
  }

  getIsPlaying() {
    return this.isPlaying;
  }

  getPreset() {
    return this.currentPreset;
  }

  getVolume() {
    return this.currentVolume;
  }

  getIs3D() {
    return this.is3dSpatial;
  }
}

export const spatial3DSound = new Spatial3DSoundEngine();

/**
 * Web Audio Voice Studio Mastering & Real-Time Resonance Analyser
 * Routes HTMLAudioElement narration through broadcast warmth EQ, gentle dynamics leveling,
 * subtle lantern-room convolution presence, and a 60fps FFT frequency analyser.
 */
class VoiceStudioEngine {
  private ctx: AudioContext | null = null;
  private attachedEl: HTMLAudioElement | null = null;
  private sourceNode: MediaElementAudioSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private lowShelf: BiquadFilterNode | null = null;
  private clarityBell: BiquadFilterNode | null = null;
  private highShelf: BiquadFilterNode | null = null;
  private warmthEnabled = true;

  private buildWarmRoomImpulse(ctx: AudioContext, durationSec = 0.85, decay = 3.2): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * durationSec);
    const impulse = ctx.createBuffer(2, length, sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        const white = (Math.random() * 2 - 1) * env;
        // One-pole lowpass so the room tail feels warm like timber/stone rather than metallic
        lp = lp * 0.72 + white * 0.28;
        data[i] = lp;
      }
    }
    return impulse;
  }

  attachAudioElement(audioEl: HTMLAudioElement) {
    if (typeof window === 'undefined') return;
    if (this.attachedEl === audioEl && this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;

      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }

      const ctx = this.ctx;
      const source = ctx.createMediaElementSource(audioEl);
      this.sourceNode = source;
      this.attachedEl = audioEl;

      // 1. Sub-rumble clean high-pass
      const highPass = ctx.createBiquadFilter();
      highPass.type = 'highpass';
      highPass.frequency.setValueAtTime(75, ctx.currentTime);

      // 2. Warm lantern chest shelf
      const lowShelf = ctx.createBiquadFilter();
      lowShelf.type = 'lowshelf';
      lowShelf.frequency.setValueAtTime(210, ctx.currentTime);
      lowShelf.gain.setValueAtTime(this.warmthEnabled ? 2.4 : 0, ctx.currentTime);
      this.lowShelf = lowShelf;

      // 3. Vocal presence bell
      const clarityBell = ctx.createBiquadFilter();
      clarityBell.type = 'peaking';
      clarityBell.frequency.setValueAtTime(3100, ctx.currentTime);
      clarityBell.Q.setValueAtTime(1.1, ctx.currentTime);
      clarityBell.gain.setValueAtTime(this.warmthEnabled ? 2.0 : 0, ctx.currentTime);
      this.clarityBell = clarityBell;

      // 4. Soft sibilance guard
      const highShelf = ctx.createBiquadFilter();
      highShelf.type = 'highshelf';
      highShelf.frequency.setValueAtTime(7600, ctx.currentTime);
      highShelf.gain.setValueAtTime(this.warmthEnabled ? -1.4 : 0, ctx.currentTime);
      this.highShelf = highShelf;

      // 5. Broadcast dynamics compressor (evens Solo Narrator & Companion levels)
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-19, ctx.currentTime);
      compressor.knee.setValueAtTime(18, ctx.currentTime);
      compressor.ratio.setValueAtTime(3.0, ctx.currentTime);
      compressor.attack.setValueAtTime(0.006, ctx.currentTime);
      compressor.release.setValueAtTime(0.18, ctx.currentTime);

      // 6. Parallel subtle warm room presence + dry path
      const dryGain = ctx.createGain();
      dryGain.gain.setValueAtTime(0.95, ctx.currentTime);
      this.dryGain = dryGain;

      const convolver = ctx.createConvolver();
      convolver.buffer = this.buildWarmRoomImpulse(ctx);

      const wetGain = ctx.createGain();
      wetGain.gain.setValueAtTime(this.warmthEnabled ? 0.11 : 0, ctx.currentTime);
      this.wetGain = wetGain;

      // 7. 60fps FFT Analyser
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.82;
      this.analyser = analyser;

      source.connect(highPass);
      highPass.connect(lowShelf);
      lowShelf.connect(clarityBell);
      clarityBell.connect(highShelf);
      highShelf.connect(compressor);

      compressor.connect(dryGain);
      dryGain.connect(analyser);

      compressor.connect(convolver);
      convolver.connect(wetGain);
      wetGain.connect(analyser);

      analyser.connect(ctx.destination);
    } catch {
      // Safe fallback: HTMLAudioElement continues playing directly if already attached or restricted
    }
  }

  setWarmthEnabled(enabled: boolean) {
    this.warmthEnabled = enabled;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    try {
      this.lowShelf?.gain.setTargetAtTime(enabled ? 2.4 : 0, t, 0.08);
      this.clarityBell?.gain.setTargetAtTime(enabled ? 2.0 : 0, t, 0.08);
      this.highShelf?.gain.setTargetAtTime(enabled ? -1.4 : 0, t, 0.08);
      this.wetGain?.gain.setTargetAtTime(enabled ? 0.11 : 0, t, 0.08);
      this.dryGain?.gain.setTargetAtTime(enabled ? 0.95 : 1.0, t, 0.08);
    } catch {}
  }

  getWarmthEnabled(): boolean {
    return this.warmthEnabled;
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  getFrequencyData(target: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser) return false;
    this.analyser.getByteFrequencyData(target);
    return true;
  }

  getBinCount(): number {
    return this.analyser ? this.analyser.frequencyBinCount : 64;
  }
}

export const voiceStudio = new VoiceStudioEngine();

/**
 * Bulletproof Voice Narration Engine
 * Segments long narrative text into sentence chunks to circumvent Chrome/Safari SpeechSynthesis bugs.
 * Synchronously initiates speech on user tap to retain transient activation in iframes.
 * Features a safety watchdog timer to prevent freezes.
 */
export interface DialogueSpeechBeat {
  speaker: 'Narrator' | 'Companion';
  text: string;
}

class BulletproofSpeechNarrator {
  private items: DialogueSpeechBeat[] = [];
  private currentIndex = 0;
  private isSpeaking = false;
  private rate = 1.0;
  private persona: string = 'chronicler';
  private mood: string = 'chronicle';
  private onProgressCallback?: (index: number, total: number, sentence: string, speaker: 'Narrator' | 'Companion') => void;
  private onWordBoundaryCallback?: (sentenceIndex: number, charIndex: number) => void;
  private onEndCallback?: () => void;
  private currentUtterance: SpeechSynthesisUtterance | null = null;
  private watchdogTimer: any = null;

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = () => {
        window.speechSynthesis.getVoices();
      };
    }
  }

  private cleanForSpeech(text: string): string {
    return text
      .replace(/<breath>/gi, ' ... ')
      .replace(/\|[^|]+\|/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  loadText(fullText: string) {
    const cleaned = this.cleanForSpeech(fullText);
    const rawSentences = cleaned
      .replace(/([.?!…])\s+/g, '$1|')
      .split('|')
      .map((s) => s.trim())
      .filter((s) => s.length > 2);

    this.items = (rawSentences.length > 0 ? rawSentences : [cleaned]).map((text) => ({
      speaker: 'Narrator',
      text,
    }));
    this.currentIndex = 0;
  }

  loadDialogue(beats: DialogueSpeechBeat[]) {
    const expanded: DialogueSpeechBeat[] = [];
    for (const beat of beats) {
      const cleaned = this.cleanForSpeech(beat.text);
      const parts = cleaned
        .replace(/([.?!…])\s+/g, '$1|')
        .split('|')
        .map((s) => s.trim())
        .filter((s) => s.length > 2);
      if (parts.length === 0 && cleaned) {
        expanded.push({ speaker: beat.speaker, text: cleaned });
      } else {
        for (const p of parts) {
          expanded.push({ speaker: beat.speaker, text: p });
        }
      }
    }
    this.items = expanded.length > 0 ? expanded : [{ speaker: 'Narrator', text: '' }];
    this.currentIndex = 0;
  }

  start(
    options: {
      rate?: number;
      persona?: string;
      mood?: string;
      startIndex?: number;
      onProgress?: (index: number, total: number, sentence: string, speaker: 'Narrator' | 'Companion') => void;
      onWordBoundary?: (sentenceIndex: number, charIndex: number) => void;
      onEnd?: () => void;
    } = {}
  ) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }

    this.rate = options.rate || this.rate;
    this.persona = options.persona || this.persona;
    this.mood = options.mood || this.mood;
    this.currentIndex = options.startIndex !== undefined ? options.startIndex : 0;
    this.onProgressCallback = options.onProgress;
    this.onWordBoundaryCallback = options.onWordBoundary;
    this.onEndCallback = options.onEnd;
    this.isSpeaking = true;

    try {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
    } catch {}

    this.speakCurrentItem();
  }

  private clearWatchdog() {
    if (this.watchdogTimer) {
      clearTimeout(this.watchdogTimer);
      this.watchdogTimer = null;
    }
  }

  private rankEnglishVoices(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice[] {
    const english = voices.filter((v) => v.lang && v.lang.toLowerCase().startsWith('en'));
    const pool = english.length > 0 ? english : voices;
    const scoreVoice = (v: SpeechSynthesisVoice): number => {
      const n = v.name.toLowerCase();
      let score = 0;
      if (n.includes('natural')) score += 40;
      if (n.includes('online')) score += 30;
      if (n.includes('enhanced') || n.includes('premium')) score += 25;
      if (n.includes('google')) score += 18;
      if (n.includes('daniel') || n.includes('andrew') || n.includes('brian') || n.includes('aria') || n.includes('jenny') || n.includes('samantha') || n.includes('oliver') || n.includes('serena') || n.includes('arthur')) {
        score += 15;
      }
      if (!v.localService) score += 10;
      return score;
    };
    return [...pool].sort((a, b) => scoreVoice(b) - scoreVoice(a));
  }

  private pickVoiceForSpeaker(speaker: 'Narrator' | 'Companion'): SpeechSynthesisVoice | null {
    const ranked = this.rankEnglishVoices(window.speechSynthesis.getVoices());
    if (ranked.length === 0) return null;

    if (speaker === 'Companion') {
      const primary = this.pickVoiceForSpeaker('Narrator');
      const alt = ranked.find((v) => v.name !== primary?.name);
      return alt || ranked[0];
    }

    if (this.persona === 'chronicler') {
      return (
        ranked.find((v) =>
          /daniel|oliver|arthur|brian|ryan|uk|great britain/i.test(v.name)
        ) || ranked[0]
      );
    }
    if (this.persona === 'traveler') {
      return (
        ranked.find((v) =>
          /andrew|guy|david|christopher|mark|us/i.test(v.name)
        ) || ranked[0]
      );
    }
    return (
      ranked.find((v) =>
        /serena|aria|samantha|jenny|george|libby|sonia/i.test(v.name)
      ) || ranked[0]
    );
  }

  private speakCurrentItem() {
    this.clearWatchdog();

    if (!this.isSpeaking || this.currentIndex >= this.items.length) {
      this.isSpeaking = false;
      if (this.onEndCallback) this.onEndCallback();
      return;
    }

    const item = this.items[this.currentIndex];
    const text = item.text;
    if (!text) {
      this.currentIndex++;
      this.speakCurrentItem();
      return;
    }

    if (this.onProgressCallback) {
      this.onProgressCallback(this.currentIndex, this.items.length, text, item.speaker);
    }

    try {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }

      const utterance = new SpeechSynthesisUtterance(text);
      this.currentUtterance = utterance;
      (window as any).__activeNoorUtterance = utterance;

      const moodRateMult =
        this.mood === 'bedtime'
          ? 0.86
          : this.mood === 'reflective'
          ? 0.91
          : this.mood === 'family'
          ? 0.98
          : 0.96;

      const personaRateMult =
        this.persona === 'sage' ? 0.92 : this.persona === 'traveler' ? 1.03 : 0.95;

      const speakerRateMult = item.speaker === 'Companion' ? 1.02 : 1.0;

      utterance.rate = Math.max(0.65, Math.min(1.6, this.rate * moodRateMult * personaRateMult * speakerRateMult));

      const basePitch =
        this.persona === 'sage' ? 0.94 : this.persona === 'traveler' ? 1.02 : 0.9;
      utterance.pitch = item.speaker === 'Companion' ? Math.min(1.15, basePitch + 0.14) : basePitch;

      const chosenVoice = this.pickVoiceForSpeaker(item.speaker);
      if (chosenVoice) {
        utterance.voice = chosenVoice;
      }

      const pauseMs =
        this.mood === 'bedtime' ? 380 : this.mood === 'reflective' ? 300 : item.speaker === 'Companion' ? 240 : 180;

      const advanceNext = () => {
        this.clearWatchdog();
        if (!this.isSpeaking) return;
        this.currentIndex++;
        setTimeout(() => {
          this.speakCurrentItem();
        }, pauseMs);
      };

      utterance.onboundary = (event: SpeechSynthesisEvent) => {
        if (event.name === 'word' && this.onWordBoundaryCallback) {
          this.onWordBoundaryCallback(this.currentIndex, event.charIndex || 0);
        }
      };

      utterance.onend = () => advanceNext();
      utterance.onerror = () => advanceNext();

      const approxDurationMs = Math.max(4500, text.split(' ').length * 650 + 3000);
      this.watchdogTimer = setTimeout(() => {
        advanceNext();
      }, approxDurationMs);

      window.speechSynthesis.speak(utterance);
    } catch {
      this.isSpeaking = false;
      this.clearWatchdog();
      if (this.onEndCallback) this.onEndCallback();
    }
  }

  speakQuickReply(text: string, persona: string, rate = 1.0, onEnd?: () => void) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      if (onEnd) onEnd();
      return;
    }
    this.pause();
    this.persona = persona;
    this.rate = rate;
    const cleaned = this.cleanForSpeech(text);
    const utterance = new SpeechSynthesisUtterance(cleaned);
    (window as any).__activeNoorUtterance = utterance;
    const voice = this.pickVoiceForSpeaker('Narrator');
    if (voice) utterance.voice = voice;
    utterance.rate = Math.max(0.75, Math.min(1.4, rate * 0.94));
    utterance.pitch = persona === 'chronicler' ? 0.92 : 0.98;
    utterance.onend = () => {
      if (onEnd) onEnd();
    };
    utterance.onerror = () => {
      if (onEnd) onEnd();
    };
    window.speechSynthesis.speak(utterance);
  }

  pause() {
    this.isSpeaking = false;
    this.clearWatchdog();
    try {
      window.speechSynthesis.cancel();
    } catch {}
  }

  resume() {
    if (this.currentIndex < this.items.length) {
      this.start({
        startIndex: this.currentIndex,
        rate: this.rate,
        persona: this.persona,
        mood: this.mood,
        onProgress: this.onProgressCallback,
        onEnd: this.onEndCallback,
      });
    }
  }

  seekSentence(index: number) {
    const wasSpeaking = this.isSpeaking;
    this.pause();
    this.currentIndex = Math.max(0, Math.min(this.items.length - 1, index));
    if (wasSpeaking) {
      this.resume();
    }
  }

  getSentences() {
    return this.items.map((i) => i.text);
  }

  getCurrentIndex() {
    return this.currentIndex;
  }

  getIsSpeaking() {
    return this.isSpeaking;
  }
}

export const bulletproofNarrator = new BulletproofSpeechNarrator();

/**
 * Universal Arabic & English Dua Narrator
 * Plays Duas with tranquil sacred acoustic chimes and synchronized speech recitation.
 * Operates synchronously to maintain user gesture activation across iframes.
 */
export function playUniversalDua(
  dua: {
    arabic: string;
    transliteration?: string;
    translation: string;
    title?: string;
  },
  onStatus?: (isPlaying: boolean) => void
) {
  if (typeof window === 'undefined') return;

  if (onStatus) onStatus(true);

  // 1. Play tranquil Islamic harmonic chime immediately
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (AudioCtx) {
      const ctx = new AudioCtx();
      const notes = [329.63, 392.0, 493.88, 587.33]; // E minor peaceful sanctuary chord
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.12);
        gain.gain.setValueAtTime(0, ctx.currentTime + idx * 0.12);
        gain.gain.linearRampToValueAtTime(0.18, ctx.currentTime + idx * 0.12 + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.12 + 1.6);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + idx * 0.12);
        osc.stop(ctx.currentTime + idx * 0.12 + 1.7);
      });
    }
  } catch {}

  // 2. Play speech using SpeechSynthesis with synchronous execution
  if ('speechSynthesis' in window) {
    try {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }

      const voices = window.speechSynthesis.getVoices();
      const arabicVoice = voices.find((v) => v.lang.startsWith('ar'));

      if (arabicVoice) {
        // Recite Arabic first, then English meaning
        const utteranceAr = new SpeechSynthesisUtterance(dua.arabic);
        utteranceAr.voice = arabicVoice;
        utteranceAr.rate = 0.85;
        (window as any).__activeNoorUtterance = utteranceAr;

        utteranceAr.onend = () => {
          const freshVoices = window.speechSynthesis.getVoices();
          const utteranceEn = new SpeechSynthesisUtterance(dua.translation);
          utteranceEn.rate = 0.92;
          utteranceEn.voice = freshVoices.find((v) => v.lang.startsWith('en')) || null;
          utteranceEn.onend = () => {
            if (onStatus) onStatus(false);
          };
          utteranceEn.onerror = () => {
            if (onStatus) onStatus(false);
          };
          window.speechSynthesis.speak(utteranceEn);
        };

        utteranceAr.onerror = () => {
          // Fallback to English transliteration + translation
          const freshVoices = window.speechSynthesis.getVoices();
          const utteranceEn = new SpeechSynthesisUtterance(
            `${dua.transliteration ? dua.transliteration + '. ' : ''}${dua.translation}`
          );
          utteranceEn.rate = 0.92;
          utteranceEn.voice = freshVoices.find((v) => v.lang.startsWith('en')) || null;
          utteranceEn.onend = () => {
            if (onStatus) onStatus(false);
          };
          utteranceEn.onerror = () => {
            if (onStatus) onStatus(false);
          };
          window.speechSynthesis.speak(utteranceEn);
        };

        window.speechSynthesis.speak(utteranceAr);
      } else {
        // If no Arabic voice installed on the host OS, recite the transliteration reverently followed by translation
        const textToSpeak = dua.transliteration
          ? `${dua.transliteration}. Meaning: ${dua.translation}`
          : dua.translation;

        const utterance = new SpeechSynthesisUtterance(textToSpeak);
        utterance.rate = 0.90;
        utterance.pitch = 0.96;
        utterance.voice = voices.find((v) => v.lang.startsWith('en')) || null;
        (window as any).__activeNoorUtterance = utterance;

        utterance.onend = () => {
          if (onStatus) onStatus(false);
        };
        utterance.onerror = () => {
          if (onStatus) onStatus(false);
        };

        window.speechSynthesis.speak(utterance);
      }
    } catch {
      if (onStatus) onStatus(false);
    }
  } else {
    setTimeout(() => {
      if (onStatus) onStatus(false);
    }, 2500);
  }
}
