import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { Pause, Play } from 'lucide-react';

/** The story scrolls this many screen heights every second. Slow enough to read. */
const SCREENS_PER_SECOND = 0.22;
/** First wait before it starts, and the wait after the visitor touches the page. */
const START_DELAY_MS = 2500;
const RESUME_DELAY_MS = 2000;

/**
 * Lets the landing story move on its own. Any scroll, touch or key from the visitor
 * pauses it for a few seconds, then it carries on from where they are.
 * A small button turns it off. It stops at the bottom and never runs with reduced motion.
 */
export default function AutoPlay() {
  const reduce = useReducedMotion();
  const [playing, setPlaying] = useState(!reduce);
  const playingRef = useRef(playing);
  const holdUntil = useRef(performance.now() + START_DELAY_MS);

  useEffect(() => {
    playingRef.current = playing;
    if (playing) holdUntil.current = performance.now() + 600;
  }, [playing]);

  useEffect(() => {
    if (reduce) return;
    const hold = () => {
      holdUntil.current = performance.now() + RESUME_DELAY_MS;
    };
    const keys = ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '];
    const onKey = (e: KeyboardEvent) => {
      if (keys.includes(e.key)) hold();
    };
    window.addEventListener('wheel', hold, { passive: true });
    window.addEventListener('touchstart', hold, { passive: true });
    window.addEventListener('touchmove', hold, { passive: true });
    window.addEventListener('pointerdown', hold, { passive: true });
    window.addEventListener('keydown', onKey);

    let raf = 0;
    let last = performance.now();
    let carry = 0;
    const tick = (now: number) => {
      const dt = Math.min(now - last, 100) / 1000;
      last = now;
      if (playingRef.current && now >= holdUntil.current && !document.hidden) {
        const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
        if (atEnd) {
          setPlaying(false);
        } else {
          // Browsers round small scrolls away, so collect them until they add up to a whole pixel.
          carry += window.innerHeight * SCREENS_PER_SECOND * dt;
          const whole = Math.floor(carry);
          if (whole >= 1) {
            window.scrollBy(0, whole);
            carry -= whole;
          }
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('wheel', hold);
      window.removeEventListener('touchstart', hold);
      window.removeEventListener('touchmove', hold);
      window.removeEventListener('pointerdown', hold);
      window.removeEventListener('keydown', onKey);
    };
  }, [reduce]);

  if (reduce) return null;

  return (
    <button
      type="button"
      onClick={() => setPlaying((p) => !p)}
      aria-label={playing ? 'Pause the story' : 'Play the story'}
      className="fixed bottom-4 right-4 z-30 inline-flex items-center gap-1.5 rounded-full border border-zinc-300 bg-white/90 px-3.5 py-2 text-xs font-medium text-zinc-700 shadow-sm backdrop-blur hover:border-emerald-500/50 dark:border-zinc-700 dark:bg-zinc-900/90 dark:text-zinc-200"
    >
      {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
      <span>{playing ? 'Pause story' : 'Play story'}</span>
    </button>
  );
}
