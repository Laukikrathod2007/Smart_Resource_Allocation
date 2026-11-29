import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion as Motion } from 'framer-motion';

const INTRO_VIDEO_SRC = '/assets/aistudio/WhatsApp_Video_2026-11-29_at_3.37.22_PM_93117510.mp4';
const PLAY_DURATION_MS = 4200;
const FALLBACK_MAX_MS = 6500;

export default function IntroVideoSplash({ visible, onComplete }) {
  const videoRef = useRef(null);
  const completedRef = useRef(false);
  const playTimerStartedRef = useRef(false);
  const timersRef = useRef({ tick: null, end: null, fallback: null });
  const [progress, setProgress] = useState(0);

  const clearAllTimers = () => {
    if (timersRef.current.tick) window.clearInterval(timersRef.current.tick);
    if (timersRef.current.end) window.clearTimeout(timersRef.current.end);
    if (timersRef.current.fallback) window.clearTimeout(timersRef.current.fallback);
    timersRef.current = { tick: null, end: null, fallback: null };
  };

  const finish = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    clearAllTimers();
    onComplete?.();
  };

  const startPlaybackCountdown = () => {
    if (playTimerStartedRef.current || completedRef.current) return;
    playTimerStartedRef.current = true;

    const start = performance.now();
    timersRef.current.tick = window.setInterval(() => {
      const elapsed = performance.now() - start;
      setProgress(Math.min(100, (elapsed / PLAY_DURATION_MS) * 100));
    }, 50);

    timersRef.current.end = window.setTimeout(() => {
      finish();
    }, PLAY_DURATION_MS);
  };

  useEffect(() => {
    if (!visible) return undefined;

    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    ) {
      finish();
      return undefined;
    }

    const vid = videoRef.current;
    if (vid) {
      vid.playbackRate = 1.35;
      const playPromise = vid.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          startPlaybackCountdown();
        });
      }
    }

    timersRef.current.fallback = window.setTimeout(() => {
      finish();
    }, FALLBACK_MAX_MS);

    const onKey = (e) => {
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
        finish();
      }
    };
    window.addEventListener('keydown', onKey);

    return () => {
      clearAllTimers();
      window.removeEventListener('keydown', onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  return (
    <AnimatePresence>
      {visible && (
        <Motion.div
          key="intro-splash"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-[90] flex flex-col items-center justify-center arch-grid-canvas bg-[#f6f7f5] overflow-hidden select-none px-4"
          aria-label="Loading Smart Resource"
        >
          {/* Ambient radial glow matching landing page mineral-sage lighting */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 68% 60% at 50% 46%, rgba(255, 255, 255, 0.9) 0%, rgba(220, 230, 223, 0.28) 52%, transparent 85%)',
            }}
          />

          {/* Seamless blended video stage: white-lifted + multiply-blended + radially masked into #f6f7f5 grid */}
          <div
            className="relative w-[min(92vw,820px)] aspect-[864/496] flex items-center justify-center pointer-events-none"
            style={{
              WebkitMaskImage:
                'radial-gradient(ellipse 70% 68% at 50% 48%, #000 40%, rgba(0,0,0,0.68) 64%, transparent 92%)',
              maskImage:
                'radial-gradient(ellipse 70% 68% at 50% 48%, #000 40%, rgba(0,0,0,0.68) 64%, transparent 92%)',
            }}
          >
            <video
              ref={videoRef}
              src={INTRO_VIDEO_SRC}
              autoPlay
              muted
              playsInline
              preload="auto"
              onPlaying={startPlaybackCountdown}
              onEnded={finish}
              onError={finish}
              className="w-full h-full object-contain mix-blend-multiply"
              style={{
                filter: 'brightness(1.12) contrast(1.12) saturate(0.72)',
              }}
            />
          </div>

          {/* Minimal wordmark & hairline progress bar matching the site's typography */}
          <div className="relative z-10 -mt-2 flex flex-col items-center gap-3">
            <p className="text-[11px] font-mono tracking-[0.14em] uppercase text-[#565e68]">
              Smart Resource · Living Dispatch Network
            </p>
            <div className="w-36 sm:w-44 h-[2px] rounded-full bg-[#14171a]/10 overflow-hidden">
              <div
                className="h-full bg-[#2a5c45] transition-[width] duration-75 ease-linear"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={finish}
            className="absolute bottom-5 right-5 sm:bottom-7 sm:right-7 px-3.5 py-1.5 rounded-lg border border-[#e0e2dd] bg-white/85 backdrop-blur-md text-[11px] font-mono font-medium text-[#14171a] hover:bg-white hover:border-[#c8cdc6] transition-colors cursor-pointer"
          >
            Skip intro
          </button>
        </Motion.div>
      )}
    </AnimatePresence>
  );
}
