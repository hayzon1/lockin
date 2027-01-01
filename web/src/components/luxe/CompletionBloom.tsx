import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

// Shown when the whole day is done: the screen dims, a mint glow blooms and one
// line appears. Quiet on purpose, no confetti. Tap anywhere or wait to close.
const LINES = [
  'Day sealed. Every lock held.',
  'All in. The vault is full today.',
  'Done, quietly and completely.',
  'Every lock clicked. Rest well.',
];

export default function CompletionBloom({ onDone }: { onDone: () => void }) {
  const [leaving, setLeaving] = useState(false);
  const [line] = useState(() => LINES[Math.floor(Math.random() * LINES.length)]);

  useEffect(() => {
    const a = window.setTimeout(() => setLeaving(true), 3400);
    const b = window.setTimeout(onDone, 4300);
    return () => {
      window.clearTimeout(a);
      window.clearTimeout(b);
    };
  }, [onDone]);

  return createPortal(
    <div
      role="status"
      aria-live="polite"
      onClick={() => {
        setLeaving(true);
        window.setTimeout(onDone, 800);
      }}
      className={`lk-bloom ${leaving ? 'is-leaving' : ''}`}
    >
      <div className="lk-bloom-glow" aria-hidden="true" />
      <div className="lk-bloom-text">
        <p className="font-mono text-[10px] font-medium uppercase tracking-[0.3em] text-emerald-200/80">100% today</p>
        <p className="mt-3 font-display text-4xl sm:text-5xl text-white leading-tight">{line}</p>
      </div>
    </div>,
    document.body
  );
}
