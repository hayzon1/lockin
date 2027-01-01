import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Trophy } from 'lucide-react';
import * as api from '../services/api';
import { useAuth } from '../context/AuthContext';
import Award, { TIERS, trophySvg } from '../components/luxe/Award';
import type { RunAwards } from '../types';

// The trophy cabinet: every award from every habit run, and the ones still to chase.

const fmt = (iso: string, opts: Intl.DateTimeFormatOptions) => new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, opts);
const short = (iso: string) => fmt(iso, { day: 'numeric', month: 'short' });
const range = (r: RunAwards) => `${fmt(r.startDate, { day: 'numeric', month: 'short' })} – ${fmt(r.endDate, { day: 'numeric', month: 'short', year: 'numeric' })}`;

export default function AwardsPage() {
  const { user } = useAuth();
  const name = user?.fullName?.trim().split(/\s+/)[0] ?? '';
  const [open, setOpen] = useState<{ days: number; earnedOn: string; runName: string } | null>(null);

  const { data: runs = [], isLoading } = useQuery({ queryKey: ['awards'], queryFn: api.getAwards });

  const earned = runs.flatMap((r) => r.awards);
  const best = earned.reduce((m, a) => Math.max(m, a.days), 0);
  const bestTier = TIERS.find((t) => t.days === best);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">Trophy cabinet</h2>
        <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-1">
          Every run earns a trophy at 7, 14, 30, 60 and 90 full days. Tap one to relive it.
        </p>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 sm:p-5">
          <p className="text-[11px] uppercase tracking-wider text-zinc-500">Trophies</p>
          <p className="font-display text-4xl text-zinc-900 dark:text-white tabular-nums mt-1">{earned.length}</p>
        </div>
        <div className="bg-white dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 sm:p-5">
          <p className="text-[11px] uppercase tracking-wider text-zinc-500">Highest</p>
          <p className="font-display text-2xl sm:text-3xl text-zinc-900 dark:text-white mt-2 truncate">
            {bestTier ? bestTier.title : 'Not yet'}
          </p>
          {bestTier && <p className="text-[11px] text-zinc-500 mt-0.5">{bestTier.metal} · {bestTier.days} full days</p>}
        </div>
      </div>

      {runs.length === 0 && (
        <div className="bg-white dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-10 text-center">
          <Trophy className="w-8 h-8 mx-auto text-zinc-400" />
          <p className="mt-3 text-sm text-zinc-500">Start a habit run and finish 7 full days to earn your first trophy.</p>
        </div>
      )}

      {runs.map((run) => {
        const active = run.status === 'ACTIVE';
        return (
          <section key={run.periodId} className="bg-white dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-zinc-900 dark:text-white truncate">{run.periodName}</h3>
                <p className="text-[11px] text-zinc-500 mt-0.5">{range(run)}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-zinc-500 tabular-nums">{run.fullDays} full days</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                    active
                      ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                      : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500 border border-zinc-200 dark:border-zinc-700/60'
                  }`}
                >
                  {active ? 'Active' : 'Finished'}
                </span>
              </div>
            </div>

            {/* The shelf */}
            <div className="mt-4 grid grid-cols-5 gap-1.5 sm:gap-3 rounded-xl bg-zinc-950/[0.03] dark:bg-black/30 border-b-2 border-[rgb(212_176_114/0.35)] px-1.5 sm:px-3 pt-3 pb-2">
              {TIERS.map((tier) => {
                const award = run.awards.find((a) => a.days === tier.days);
                const need = tier.days - run.fullDays;
                // A tier the run is too short to ever reach.
                const outOfReach = tier.days > run.totalDays;
                if (award) {
                  return (
                    <button
                      key={tier.days}
                      type="button"
                      onClick={() => setOpen({ days: tier.days, earnedOn: award.earnedOn, runName: run.periodName })}
                      className="group flex flex-col items-center text-center cursor-pointer"
                      title={`${tier.title}, earned ${short(award.earnedOn)}`}
                    >
                      <div
                        className="w-full max-w-[84px] aspect-[4/5] transition-transform duration-300 group-hover:-translate-y-1 group-active:scale-95"
                        style={{ filter: `drop-shadow(0 6px 14px ${tier.glow}55)` }}
                        dangerouslySetInnerHTML={{ __html: trophySvg(tier, `${tier.days}`) }}
                      />
                      <span className="mt-1.5 text-[10px] sm:text-[11px] font-semibold text-zinc-800 dark:text-zinc-100 leading-tight line-clamp-2">{tier.title}</span>
                      <span className="text-[9px] sm:text-[10px] text-zinc-500">{short(award.earnedOn)}</span>
                    </button>
                  );
                }
                return (
                  <div key={tier.days} className="flex flex-col items-center text-center" title={tier.title}>
                    <div
                      className="w-full max-w-[84px] aspect-[4/5] opacity-[0.18] grayscale brightness-50 dark:brightness-75"
                      aria-hidden="true"
                      dangerouslySetInnerHTML={{ __html: trophySvg(tier, `${tier.days}`) }}
                    />
                    <span className="mt-1.5 text-[10px] sm:text-[11px] font-medium text-zinc-400 dark:text-zinc-500 leading-tight">{tier.days} days</span>
                    <span className="text-[9px] sm:text-[10px] text-zinc-400 dark:text-zinc-600">
                      {active ? (outOfReach ? 'Longer run' : `${need} to go`) : 'Not reached'}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}

      {open && <Award name={name} days={open.days} todayIso={open.earnedOn} runName={open.runName} onClose={() => setOpen(null)} />}
    </div>
  );
}
