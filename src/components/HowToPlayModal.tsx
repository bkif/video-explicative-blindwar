import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { renderFrame } from '../../explainer-video/renderer';
import {
  ResolvedTimeline,
  buildDefaultActionTimeline,
} from '../../explainer-video/storyboard';
import { AspectMode, RenderContext2D, getDimensions } from '../../explainer-video/theme';

export interface HowToPlayModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function isResolvedTimeline(data: unknown): data is ResolvedTimeline {
  if (!data || typeof data !== 'object') return false;
  const candidate = data as Partial<ResolvedTimeline>;
  return (
    typeof candidate.fps === 'number' &&
    typeof candidate.totalFrames === 'number' &&
    Array.isArray(candidate.beats) &&
    candidate.beats.length > 0
  );
}

/**
 * Clean, borderless modal player synced to the <=20s mixed audio track.
 * Strictly NO bottom chapter bar.
 */
export function HowToPlayModal({ isOpen, onClose }: HowToPlayModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const defaultTimeline = useMemo(() => buildDefaultActionTimeline(), []);
  const [timeline, setTimeline] = useState<ResolvedTimeline>(defaultTimeline);
  const [hasAudioTrack, setHasAudioTrack] = useState<boolean>(false);

  const [aspectRatio, setAspectRatio] = useState<AspectMode>('16:9');
  const [showSubtitles, setShowSubtitles] = useState<boolean>(true);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [currentTimeSec, setCurrentTimeSec] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return true;
    }
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  const timeRef = useRef<number>(currentTimeSec);
  timeRef.current = currentTimeSec;

  const totalDurationSec = timeline.durationSec;

  useEffect(() => {
    let active = true;
    fetch('/blind-war-promo-timeline.json')
      .then(async (res) => {
        const contentType = res.headers.get('content-type') ?? '';
        if (!res.ok || !contentType.includes('application/json')) return null;
        return (await res.json()) as unknown;
      })
      .then((json) => {
        if (!active || !isResolvedTimeline(json)) return;
        setTimeline(json);
        setHasAudioTrack(true);
      })
      .catch(() => {
        // Fallback smoothly to default timeline
      });

    return () => {
      active = false;
    };
  }, []);

  const drawAtTime = useCallback(
    (timeSec: number, aspect: AspectMode, subtitlesOn: boolean, tl: ResolvedTimeline) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const { width, height } = getDimensions(aspect);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const framePos = Math.min(tl.totalFrames - 0.001, Math.max(0, timeSec * tl.fps));
      renderFrame(ctx as unknown as RenderContext2D, framePos, tl, aspect, {
        showSubtitles: subtitlesOn,
      });
    },
    [],
  );

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.muted = isMuted;
  }, [isMuted, hasAudioTrack]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!isOpen) {
      if (audio) audio.pause();
      return;
    }
    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setIsPlaying(!prefersReduced);
  }, [isOpen]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!isOpen || !hasAudioTrack || !audio) return;
    if (isPlaying) {
      if (Math.abs(audio.currentTime - timeRef.current) > 0.15) {
        audio.currentTime = timeRef.current;
      }
      void audio.play().catch(() => {
        // Autoplay fallback
      });
    } else {
      audio.pause();
    }
  }, [isOpen, isPlaying, hasAudioTrack]);

  useEffect(() => {
    if (!isOpen) return;
    drawAtTime(currentTimeSec, aspectRatio, showSubtitles, timeline);
  }, [isOpen, currentTimeSec, aspectRatio, showSubtitles, timeline, drawAtTime]);

  useEffect(() => {
    if (!isOpen || !isPlaying) return;
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dtSec = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;

      const audio = audioRef.current;
      let nextTime: number;
      if (hasAudioTrack && audio && !audio.paused && Number.isFinite(audio.currentTime)) {
        nextTime = audio.currentTime;
      } else {
        nextTime = (timeRef.current + dtSec) % totalDurationSec;
      }

      if (nextTime >= totalDurationSec) {
        nextTime = 0;
        if (audio) audio.currentTime = 0;
      }

      timeRef.current = nextTime;
      setCurrentTimeSec(nextTime);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isOpen, isPlaying, hasAudioTrack, totalDurationSec]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      } else if (event.key === ' ') {
        event.preventDefault();
        setIsPlaying((prev) => !prev);
      } else if (event.key === 'm' || event.key === 'M') {
        event.preventDefault();
        setIsMuted((prev) => !prev);
      } else if (event.key === 'c' || event.key === 'C') {
        event.preventDefault();
        setShowSubtitles((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="bw-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bw-modal-heading"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bw-modal-panel">
        {hasAudioTrack ? (
          <audio
            ref={audioRef}
            src="/blind-war-promo-audio.mp3"
            preload="auto"
            onEnded={() => {
              timeRef.current = 0;
              setCurrentTimeSec(0);
            }}
          />
        ) : null}

        <div className="bw-modal-top">
          <h2 id="bw-modal-heading" className="bw-modal-title">
            BLIND WAR — Trailer 20s (MHLGames)
          </h2>
          <div className="bw-control-group">
            <button
              type="button"
              className="bw-ctrl-btn"
              aria-label={isPlaying ? 'Mettre en pause' : 'Lire la vidéo'}
              aria-pressed={isPlaying}
              onClick={() => setIsPlaying((prev) => !prev)}
            >
              {isPlaying ? 'Pause' : 'Lecture'}
            </button>
            <button
              type="button"
              className="bw-ctrl-btn"
              aria-label={isMuted ? 'Activer le son' : 'Couper le son'}
              aria-pressed={isMuted}
              onClick={() => setIsMuted((prev) => !prev)}
            >
              {isMuted ? 'Muet' : 'Son'}
            </button>
            <button
              type="button"
              className="bw-ctrl-btn"
              aria-label={showSubtitles ? 'Masquer les sous-titres' : 'Afficher les sous-titres'}
              aria-pressed={showSubtitles}
              onClick={() => setShowSubtitles((prev) => !prev)}
            >
              CC
            </button>
            <button
              type="button"
              className="bw-ctrl-btn"
              aria-label="Basculer entre 16:9 et 9:16"
              onClick={() => setAspectRatio((prev) => (prev === '16:9' ? '9:16' : '16:9'))}
            >
              {aspectRatio}
            </button>
            <button
              type="button"
              className="bw-ctrl-btn"
              aria-label="Fermer le trailer"
              onClick={onClose}
            >
              Fermer
            </button>
          </div>
        </div>

        <div className="bw-stage">
          <canvas
            ref={canvasRef}
            className="bw-canvas"
            aria-label="Lecteur trailer 20s BLIND WAR"
          />
        </div>
      </div>
    </div>
  );
}
