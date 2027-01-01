import { useState } from 'react';
import { PartyPopper, X } from 'lucide-react';
import { celebrate } from './celebrate';
import { readSessionFlag, setSessionFlag } from './season';

interface Props {
  year: number;
  nickname: string;
  userKey: string;
}

const STARS = [
  { top: '18%', left: '62%', size: 3, delay: '0s' },
  { top: '64%', left: '74%', size: 2, delay: '0.6s' },
  { top: '30%', left: '88%', size: 4, delay: '1.1s' },
  { top: '72%', left: '55%', size: 2, delay: '1.6s' },
  { top: '14%', left: '40%', size: 2, delay: '0.9s' },
];

// A festive card at the top of every page for the New Year week. Closing it lasts until the app is reopened.
export default function NewYearBanner({ year, nickname, userKey }: Props) {
  const key = `lockin:ny:${year}:banner:${userKey}`;
  // Closing it hides it until the app is next opened, for the whole festive week.
  const [hidden, setHidden] = useState(() => readSessionFlag(key));
  if (hidden) return null;

  return (
    <div className="relative mb-6 overflow-hidden rounded-2xl bg-gradient-to-br from-amber-300/70 via-emerald-400/60 to-amber-500/70 p-px shadow-lg shadow-amber-500/10">
      <div className="relative overflow-hidden rounded-[15px] bg-zinc-950 px-5 py-4 sm:px-6">
        <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-16 h-40 w-40 rounded-full bg-amber-400/20 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-20 left-1/3 h-40 w-40 rounded-full bg-emerald-500/20 blur-3xl" />
        {STARS.map((s, i) => (
          <span
            key={i}
            aria-hidden="true"
            className="ny-star pointer-events-none absolute rounded-full bg-amber-200"
            style={{ top: s.top, left: s.left, width: s.size, height: s.size, animationDelay: s.delay }}
          />
        ))}

        <div className="relative flex items-center gap-4">
          <div className="hidden sm:flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-400/10 text-amber-300">
            <PartyPopper className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-300/90">Happy New Year</p>
            <p className="mt-0.5 text-base sm:text-lg font-bold text-white">
              Welcome to <span className="ny-gold-text">{year}</span>, {nickname}.
            </p>
            <p className="mt-0.5 text-xs sm:text-sm text-zinc-400">
              New year, same mission. Every check-in this week sets the tone for {year}.
            </p>
          </div>
          <button
            type="button"
            onClick={celebrate}
            className="hidden sm:inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-amber-300 transition-colors cursor-pointer"
          >
            <PartyPopper className="h-3.5 w-3.5" />
            Celebrate
          </button>
          <button
            type="button"
            onClick={() => {
              setSessionFlag(key);
              setHidden(true);
            }}
            title="Hide"
            className="absolute -right-2 -top-2 sm:static p-1.5 rounded-lg text-zinc-500 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <button
          type="button"
          onClick={celebrate}
          className="sm:hidden relative mt-3 inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-semibold text-zinc-950 cursor-pointer"
        >
          <PartyPopper className="h-3.5 w-3.5" />
          Celebrate
        </button>
      </div>
    </div>
  );
}
