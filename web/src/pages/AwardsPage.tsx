import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Trophy } from 'lucide-react';
import * as api from '../services/api';
import { useAuth } from '../context/AuthContext';
import Award, { TIERS, tierFor, trophySvg } from '../components/luxe/Award';
import type { RunAward } from '../types';
import RankCard from '../components/RankCard';
import { RANKS, rankEmblemSvg } from '../lib/ranks';

// The trophy cabinet: one trophy per habit run. The run's length picks the trophy, and it is
// earned when the run ends with at least 50% overall. Ongoing runs show their trophy greyed out.

const PASS = 50;
const fmt = (iso: string, opts: Intl.DateTimeFormatOptions) => new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, opts);
const range = (r: RunAward) =>
  `${fmt(r.startDate, { day: 'numeric', month: 'short' })} – ${fmt(r.endDate, { day: 'numeric', month: 'short', year: 'numeric' })}`;
const pct = (n: number | null) => (n == null ? '–' : `${Math.round(n)}%`);
const dayAfter = (iso: string) => {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function state(r: RunAward): 'earned' | 'ongoing' | 'missed' | 'short' {
  if (!r.tier) return 'short';
  if (r.earned) return 'earned';
  return r.over ? 'missed' : 'ongoing';
}

export default function AwardsPage() {
  const { user } = useAuth();
  const name = user?.fullName?.trim().split(/\s+/)[0] ?? '';
  const [open, setOpen] = useState<RunAward | null>(null);

  const { data: runs = [], isLoading } = useQuery({ queryKey: ['awards'], queryFn: api.getAwards });
  const { data: rank } = useQuery({ queryKey: ['rank'], queryFn: api.getRank, meta: { silent: true } });
  const [ladderSvgs] = useState(() => RANKS.map((_, i) => rankEmblemSvg(i)));

  const earned = runs.filter((r) => r.earned);
  const best = earned.reduce((m, r) => Math.max(m, r.tier ?? 0), 0);
  const bestTier = TIERS.find((t) => t.days === best);
  const ongoing = runs.filter((r) => state(r) === 'ongoing');
  const past = runs.filter((r) => state(r) !== 'ongoing');

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500" />
      </div>
    );
  }

  const card = 'bg-white dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-2xl';

  const Run = ({ r }: { r: RunAward }) => {
    const s = state(r);
    const tier = r.tier ? tierFor(r.tier) : null;
    const lit = s === 'earned';
    return (
      <button
        type="button"
        disabled={!lit}
        onClick={() => lit && setOpen(r)}
        className={`${card} group w-full p-4 sm:p-5 flex items-center gap-4 sm:gap-5 text-left ${lit ? 'cursor-pointer' : 'cursor-default'}`}
      >
        <div
          className={`w-16 sm:w-20 shrink-0 aspect-[4/5] transition-transform duration-300 ${
            lit ? 'group-hover:-translate-y-1 group-active:scale-95' : 'opacity-[0.2] grayscale brightness-50 dark:brightness-75'
          }`}
          style={lit && tier ? { filter: `drop-shadow(0 6px 14px ${tier.glow}66)` } : undefined}
          aria-hidden="true"
          dangerouslySetInnerHTML={{ __html: trophySvg(tier ?? TIERS[0], tier ? `${tier.days}` : '') }}
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-sm sm:text-base font-bold text-zinc-900 dark:text-white">{r.periodName}</h3>
          </div>
          <p className="text-[11px] text-zinc-500 mt-0.5">
            {range(r)} · {r.totalDays} days
          </p>
          {tier && (
            <p className={`mt-2 text-xs font-semibold ${lit ? 'text-zinc-800 dark:text-zinc-100' : 'text-zinc-400 dark:text-zinc-500'}`}>
              {tier.title} <span className="font-normal text-zinc-500">· {tier.metal}</span>
            </p>
          )}
          <p className="mt-1 text-[11px] text-zinc-500">
            {s === 'earned' && `Finished at ${pct(r.score)}. Tap to relive it.`}
            {s === 'ongoing' &&
              `${r.daysLeft} ${r.daysLeft === 1 ? 'day' : 'days'} left · ${pct(r.score)} so far · needs ${PASS}%`}
            {s === 'missed' && `Finished at ${pct(r.score)} · needed ${PASS}%`}
            {s === 'short' && 'Runs of 7 days or more earn a trophy.'}
          </p>
          {s === 'ongoing' && (
            <div className="mt-2 h-1.5 w-full rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden relative">
              <div
                className={`h-full rounded-full ${(r.score ?? 0) >= PASS ? 'bg-emerald-500' : 'bg-amber-500'}`}
                style={{ width: `${Math.min(100, Math.max(0, r.score ?? 0))}%` }}
              />
              <span className="absolute inset-y-0 w-px bg-zinc-400 dark:bg-zinc-500" style={{ left: `${PASS}%` }} aria-hidden="true" />
            </div>
          )}
        </div>
      </button>
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">Rank and trophies</h2>
        <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-1">
          Show up every day to climb the ranks. Finish a habit run at {PASS}% or more to earn its trophy.
        </p>
      </div>

      {/* Rank */}
      <section className="space-y-3">
        <h3 className="text-[11px] uppercase tracking-wider text-zinc-500">Your rank</h3>
        <RankCard />
        <div className={`${card} p-3 sm:p-4`}>
          <div className="grid grid-cols-5 gap-x-2 gap-y-3">
            {RANKS.map((r, i) => {
              const reached = rank ? i <= rank.rank : i === 0;
              return (
                <div key={r.name} className="flex flex-col items-center text-center" title={`${r.name}: ${r.xp.toLocaleString()} XP`}>
                  <div
                    className={`w-9 sm:w-11 aspect-[4/5] ${reached ? '' : 'opacity-[0.2] grayscale'}`}
                    style={rank && i === rank.rank ? { filter: `drop-shadow(0 4px 10px ${r.color}88)` } : undefined}
                    aria-hidden="true"
                    dangerouslySetInnerHTML={{ __html: ladderSvgs[i] }}
                  />
                  <span className={`mt-1 text-[10px] sm:text-[11px] leading-tight font-semibold ${reached ? 'text-zinc-800 dark:text-zinc-100' : 'text-zinc-400 dark:text-zinc-600'}`}>
                    {r.name}
                  </span>
                  <span className="text-[9px] sm:text-[10px] text-zinc-500 tabular-nums">{r.xp.toLocaleString()}</span>
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-[11px] text-zinc-500 leading-relaxed">
            Each day earns up to 10 XP, more when more habits are due (1 habit: 4, 5 or more: 10), times how much you finished.
            A perfect day adds half again, and every trophy adds a bonus. Ranks never go down.
          </p>
        </div>
      </section>

      <h3 className="text-[11px] uppercase tracking-wider text-zinc-500 -mb-3">Trophies</h3>

      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <div className={`${card} p-4 sm:p-5`}>
          <p className="text-[11px] uppercase tracking-wider text-zinc-500">Trophies</p>
          <p className="font-display text-4xl text-zinc-900 dark:text-white tabular-nums mt-1">{earned.length}</p>
        </div>
        <div className={`${card} p-4 sm:p-5`}>
          <p className="text-[11px] uppercase tracking-wider text-zinc-500">Highest</p>
          <p className="font-display text-2xl sm:text-3xl text-zinc-900 dark:text-white mt-2 truncate">{bestTier ? bestTier.title : 'Not yet'}</p>
          {bestTier && <p className="text-[11px] text-zinc-500 mt-0.5">{bestTier.metal} · {bestTier.days}-day run</p>}
        </div>
      </div>

      {runs.length === 0 && (
        <div className={`${card} p-10 text-center`}>
          <Trophy className="w-8 h-8 mx-auto text-zinc-400" />
          <p className="mt-3 text-sm text-zinc-500">Start a habit run of 7 days or more, finish it at {PASS}% or more, and the trophy is yours.</p>
        </div>
      )}

      {ongoing.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-[11px] uppercase tracking-wider text-zinc-500">In progress</h3>
          {ongoing.map((r) => <Run key={r.periodId} r={r} />)}
        </section>
      )}

      {past.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-[11px] uppercase tracking-wider text-zinc-500">Finished runs</h3>
          {past.map((r) => <Run key={r.periodId} r={r} />)}
        </section>
      )}

      {/* The trophies, and which run length earns which */}
      <section className={`${card} p-4 sm:p-5`}>
        <h3 className="text-[11px] uppercase tracking-wider text-zinc-500">The trophies</h3>
        <div className="mt-3 grid grid-cols-3 sm:grid-cols-6 gap-3">
          {TIERS.map((t) => (
            <div key={t.days} className="flex flex-col items-center text-center">
              <div className="w-12 aspect-[4/5]" aria-hidden="true" dangerouslySetInnerHTML={{ __html: trophySvg(t, `${t.days}`) }} />
              <span className="mt-1 text-[11px] font-semibold text-zinc-800 dark:text-zinc-100 leading-tight">{t.title}</span>
              <span className="text-[10px] text-zinc-500">{t.days}+ day run</span>
            </div>
          ))}
        </div>
      </section>

      {open && open.tier && (
        <Award name={name} days={open.tier} todayIso={dayAfter(open.endDate)} runName={open.periodName} score={open.score} onClose={() => setOpen(null)} />
      )}
    </div>
  );
}
