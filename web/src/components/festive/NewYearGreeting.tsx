import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { celebrate } from './celebrate';
import SantaHat from './SantaHat';
import { readFlag, setFlag } from './season';

interface Props {
  year: number;
  nickname: string;
  userKey: string;
}

const STARS = Array.from({ length: 14 }, (_, i) => ({
  // Keep the stars in the side margins so they never sit on the text.
  top: `${(i * 37) % 88 + 5}%`,
  left: i % 2 ? `${(i * 7) % 12 + 3}%` : `${(i * 7) % 12 + 84}%`,
  size: (i % 3) + 2,
  delay: `${(i * 0.43) % 2.4}s`,
}));

// Shown once per person per year, the first time they open the app in the New Year week.
export default function NewYearGreeting({ year, nickname, userKey }: Props) {
  const key = `lockin:ny:${year}:greeted:${userKey}`;
  const [open, setOpen] = useState(() => !readFlag(key));

  useEffect(() => {
    if (!open) return;
    setFlag(key);
    const t = window.setTimeout(celebrate, 350);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, key]);

  if (!open) return null;

  const close = () => {
    celebrate();
    setOpen(false);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Happy New Year ${year}`}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={() => setOpen(false)}
    >
      <div
        className="ny-pop w-full max-w-sm rounded-3xl bg-gradient-to-br from-amber-300 via-emerald-400 to-amber-500 p-px shadow-2xl shadow-amber-500/20"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative overflow-hidden rounded-[23px] bg-zinc-950 px-7 pb-7 pt-9 text-center">
          <div aria-hidden="true" className="pointer-events-none absolute -top-24 left-1/2 h-56 w-56 -translate-x-1/2 rounded-full bg-amber-400/25 blur-3xl" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 left-1/2 h-48 w-48 -translate-x-1/2 rounded-full bg-emerald-500/20 blur-3xl" />
          {STARS.map((s, i) => (
            <span
              key={i}
              aria-hidden="true"
              className="ny-star pointer-events-none absolute rounded-full bg-amber-100"
              style={{ top: s.top, left: s.left, width: s.size, height: s.size, animationDelay: s.delay }}
            />
          ))}

          <div className="relative">
            <div className="relative mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/30 bg-amber-400/10 text-amber-300">
              <Sparkles className="h-6 w-6" />
              <SantaHat className="absolute -top-5 -right-4 w-9 h-9 rotate-12" />
            </div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-amber-300/90">Happy New Year</p>
            <p className="ny-gold-text mt-1 text-7xl font-black leading-none tracking-tight">{year}</p>
            <p className="mt-5 text-lg font-bold text-white">Cheers, {nickname}.</p>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">
              A fresh 365 days to stack small wins. Thank you for locking in with us. Let's make {year} the
              year the habits stick.
            </p>
            <button
              type="button"
              onClick={close}
              autoFocus
              className="mt-6 w-full rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-zinc-950 shadow-lg shadow-emerald-500/25 transition-colors hover:bg-emerald-400 cursor-pointer"
            >
              Lock in {year}
            </button>
            <p className="mt-4 text-[10px] font-medium uppercase tracking-[0.2em] text-zinc-600">
              TOO TUFF / BULLETPROOF MINDSET
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
