import { useQuery } from '@tanstack/react-query';
import * as api from '../services/api';
import { RANKS, rankEmblemSvg } from '../lib/ranks';
import { useState } from 'react';

// The user's rank at a glance: emblem, name, XP and a bar to the next rank.
export default function RankCard({ onOpen, className = '' }: { onOpen?: () => void; className?: string }) {
  const { data } = useQuery({ queryKey: ['rank'], queryFn: api.getRank, meta: { silent: true } });
  const [svg] = useState(() => new Map<number, string>());
  if (!data) return null;
  if (!svg.has(data.rank)) svg.set(data.rank, rankEmblemSvg(data.rank));
  const info = RANKS[data.rank];
  const span = data.nextRankXp != null ? data.nextRankXp - data.rankStartXp : 1;
  const pct = data.nextRankXp != null ? Math.min(100, ((data.xp - data.rankStartXp) / span) * 100) : 100;

  return (
    <button
      type="button"
      onClick={onOpen}
      className={`w-full flex items-center gap-3.5 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 px-4 py-3 text-left ${onOpen ? 'cursor-pointer' : 'cursor-default'} ${className}`}
    >
      <div className="w-10 shrink-0 aspect-[4/5]" aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg.get(data.rank)! }} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-sm font-bold text-zinc-900 dark:text-white truncate">{info.name}</p>
          <p className="text-[11px] text-zinc-500 tabular-nums shrink-0">
            {data.xp.toLocaleString()} XP{data.todayXp > 0 ? ` · +${data.todayXp} today` : ''}
          </p>
        </div>
        <div className="mt-1.5 h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
          <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, backgroundColor: info.color }} />
        </div>
        <p className="mt-1 text-[11px] text-zinc-500">
          {data.nextRankName && data.nextRankXp != null
            ? `${(data.nextRankXp - data.xp).toLocaleString()} XP to ${data.nextRankName}`
            : 'Top of the ladder'}
        </p>
      </div>
    </button>
  );
}
