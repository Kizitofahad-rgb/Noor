import { useState, useRef, useEffect } from 'react';
import { Play, Pause, Volume2, X, RotateCcw } from 'lucide-react';
import { reciters } from '@/lib/recitationAudio';
import { useNoor } from '@/context/NoorContext';

export type ActiveAudioState = {
  title: string;
  subtitle: string;
  url: string;
  arabicSnippet?: string;
};

export function AudioPlayerBar({
  audioState,
  onClose,
  onOpenSettings,
}: {
  audioState: ActiveAudioState | null;
  onClose: () => void;
  onOpenSettings: () => void;
}) {
  const { reciterId, audioRate } = useNoor();
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [loading, setLoading] = useState(false);
  const [hasError, setHasError] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const activeReciter = reciters.find((r) => r.id === reciterId) || reciters[0];

  useEffect(() => {
    if (!audioState?.url) {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      setIsPlaying(false);
      return;
    }

    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.setAttribute('playsinline', 'true');
    }

    const audio = audioRef.current;
    audio.src = audioState.url;
    audio.playbackRate = audioRate;
    setLoading(true);
    setIsPlaying(true);
    setHasError(false);

    // Register MediaSession for phone background and lock screen audio
    if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: audioState.title,
          artist: `${audioState.subtitle} · Qari ${activeReciter.name}`,
          album: 'The Noble Quran · Noor',
          artwork: [
            { src: '/icon.svg', sizes: '192x192', type: 'image/svg+xml' },
            { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          ],
        });

        navigator.mediaSession.setActionHandler('play', () => {
          audio.play().catch(() => {});
          setIsPlaying(true);
        });
        navigator.mediaSession.setActionHandler('pause', () => {
          audio.pause();
          setIsPlaying(false);
        });
        navigator.mediaSession.setActionHandler('seekbackward', () => {
          audio.currentTime = Math.max(0, audio.currentTime - 10);
        });
        navigator.mediaSession.setActionHandler('seekforward', () => {
          audio.currentTime = Math.min(audio.duration || 0, audio.currentTime + 10);
        });
      } catch (e) {
        // MediaSession optional
      }
    }

    const onCanPlay = () => {
      setLoading(false);
      audio.play().catch(() => setIsPlaying(false));
    };

    const onTimeUpdate = () => {
      if (audio.duration) {
        setCurrentTime(audio.currentTime);
        setDuration(audio.duration);
        setProgress((audio.currentTime / audio.duration) * 100);
      }
    };

    const onEnded = () => {
      setIsPlaying(false);
      setProgress(100);
    };

    const onError = () => {
      setLoading(false);
      setIsPlaying(false);
      setHasError(true);
    };

    audio.addEventListener('canplay', onCanPlay);
    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);

    return () => {
      audio.removeEventListener('canplay', onCanPlay);
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
      audio.pause();
    };
  }, [audioState?.url]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = audioRate;
    }
  }, [audioRate]);

  if (!audioState) return null;

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play().catch(() => {});
      setIsPlaying(true);
    }
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!audioRef.current || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pos = (e.clientX - rect.left) / rect.width;
    audioRef.current.currentTime = pos * duration;
  };

  const restart = () => {
    if (!audioRef.current) return;
    audioRef.current.currentTime = 0;
    audioRef.current.play().catch(() => {});
    setIsPlaying(true);
  };

  const formatSec = (sec: number) => {
    if (!sec || isNaN(sec)) return '0:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 bg-bg-primary/95 backdrop-blur-md text-text-primary border-t border-[var(--border-subtle)] shadow-2xl px-4 py-3.5 sm:px-6 font-ui">
      {/* Progress scrubber bar */}
      <div
        onClick={handleSeek}
        className="absolute top-0 left-0 right-0 h-1.5 bg-bg-card cursor-pointer group"
      >
        <div
          className="h-full bg-accent-gold transition-all relative"
          style={{ width: `${progress}%` }}
        >
          <div className="absolute right-0 top-1/2 -translate-y-1/2 w-3 h-3 bg-accent-gold rounded-full shadow-md opacity-0 group-hover:opacity-100 transition-opacity" />
        </div>
      </div>

      <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
        {/* Track info */}
        <div className="flex items-center gap-3.5 min-w-0">
          <button
            onClick={restart}
            title="Restart"
            className="p-2 text-accent-gold/80 hover:text-accent-gold rounded-xl hover:bg-bg-card transition-colors hidden sm:block border border-[var(--border-subtle)] cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <div className="truncate">
            <div className="flex items-center gap-2.5">
              <span className="font-display font-semibold text-base text-text-primary truncate">{audioState.title}</span>
              {audioState.arabicSnippet && (
                <span className="font-arabic text-accent-gold text-xl hidden md:inline truncate">
                  {audioState.arabicSnippet}
                </span>
              )}
            </div>
            <div className="text-sm text-text-secondary truncate mt-0.5">
              {hasError ? (
                <span className="text-amber-400 font-semibold">Audio not cached offline · Reconnect to play</span>
              ) : (
                <>
                  {audioState.subtitle} · <span className="text-accent-gold font-medium">{activeReciter.name}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="text-sm tabular-nums text-text-secondary hidden sm:block font-medium">
            {formatSec(currentTime)} / {formatSec(duration)}
          </div>

          <button
            onClick={togglePlay}
            disabled={loading}
            className="w-11 h-11 rounded-full bg-accent-gold hover:bg-accent-gold-dim text-bg-primary flex items-center justify-center transition-transform active:scale-95 shrink-0 cursor-pointer"
          >
            {loading ? (
              <div className="w-4 h-4 border-2 border-bg-primary border-t-transparent rounded-full animate-spin" />
            ) : isPlaying ? (
              <Pause className="w-5 h-5 fill-current" />
            ) : (
              <Play className="w-5 h-5 ml-0.5 fill-current" />
            )}
          </button>

          <button
            onClick={onOpenSettings}
            className="px-3.5 py-2 text-text-primary hover:text-accent-gold hover:bg-bg-card rounded-xl text-sm flex items-center gap-2 transition-colors border border-[var(--border-subtle)] cursor-pointer"
          >
            <Volume2 className="w-4 h-4 text-accent-gold" />
            <span className="hidden md:inline font-medium">Reciter</span>
            <span className="px-2 py-0.5 bg-bg-inset rounded text-xs text-accent-gold font-semibold tabular-nums">
              {audioRate}x
            </span>
          </button>

          <button
            onClick={onClose}
            className="p-2 text-text-secondary hover:text-accent-gold rounded-xl hover:bg-bg-card transition-colors border border-[var(--border-subtle)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
