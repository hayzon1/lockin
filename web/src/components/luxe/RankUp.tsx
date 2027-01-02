import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download } from 'lucide-react';
import { SPARKS, drawStageCard } from './Award';
import { RANKS, rankEmblemSvg } from '../../lib/ranks';

// The rank-up show: same stage as the awards, with the rank emblem in place of a trophy.

const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export default function RankUp({ name, rank, xp, onClose }: { name: string; rank: number; xp: number; onClose: () => void }) {
  const info = RANKS[rank];
  const next = RANKS[rank + 1];
  const [leaving, setLeaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [svg] = useState(() => rankEmblemSvg(rank));
  const line = next ? `Next up: ${next.name} at ${next.xp.toLocaleString()} XP.` : 'Top of the ladder. Bulletproof mindset.';
  const date = todayIso();

  const leave = () => {
    setLeaving(true);
    window.setTimeout(onClose, 700);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && leave();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const download = async () => {
    setBusy(true);
    try {
      const blob = await drawStageCard({
        svg: rankEmblemSvg(rank),
        glow: info.color,
        kicker: 'LOCKIN Ranks',
        tierLine: `Rank ${rank + 1} of ${RANKS.length} · ${xp.toLocaleString()} XP`,
        title: info.name,
        toLabel: 'Ranked up',
        name,
        line,
        dateIso: date,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `lockin-rank-${info.name.toLowerCase().replace(/\s+/g, '-')}.png`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <div className={`lk-award ${leaving ? 'is-leaving' : ''}`} style={{ ['--tier' as string]: info.color }} onClick={leave}>
      <div className="lk-award-beam lk-award-beam-l" aria-hidden="true" />
      <div className="lk-award-beam lk-award-beam-r" aria-hidden="true" />
      <div className="lk-award-floor" aria-hidden="true" />
      {SPARKS.map((s, i) => (
        <span key={i} className="lk-award-spark" aria-hidden="true" style={{ left: s.left, top: s.top, width: s.size, height: s.size, animationDelay: s.delay }} />
      ))}
      <div className="lk-award-stage" onClick={(e) => e.stopPropagation()}>
        <p className="lk-award-kicker">LOCKIN Ranks</p>
        <div className="lk-award-trophy">
          <div className="lk-award-trophy-inner" dangerouslySetInnerHTML={{ __html: svg }} />
        </div>
        <p className="lk-award-tier">
          Rank {rank + 1} of {RANKS.length} · {xp.toLocaleString()} XP
        </p>
        <h2 className="lk-award-title">{info.name}</h2>
        <p className="lk-award-to">
          Ranked up, <span className="lk-award-name">{name || 'you'}</span>
        </p>
        <p className="lk-award-line">{line}</p>
        <div className="lk-award-actions">
          <button type="button" onClick={download} disabled={busy} className="lk-ritual-btn inline-flex items-center gap-2">
            <Download className="w-4 h-4" />
            {busy ? 'Preparing...' : 'Download share card'}
          </button>
          <button type="button" onClick={leave} className="px-4 py-3 rounded-xl text-sm text-zinc-300 border border-white/15 hover:bg-white/5 cursor-pointer">
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
