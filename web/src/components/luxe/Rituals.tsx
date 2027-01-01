import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Moon, Sunrise } from 'lucide-react';

// Daily rituals around the dashboard: a morning open, a night close,
// certificates for full-day milestones and a calm evening nudge.
// Each overlay shows once (remembered on this device), and only one at a time.

const MILESTONES = [7, 14, 30, 60, 90];

function seen(key: string) {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return true;
  }
}
function markSeen(key: string) {
  try {
    localStorage.setItem(key, '1');
  } catch {
    // ignore
  }
}
function prettyDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
}

interface RitualProps {
  name: string;
  todayIso: string;
  dayNumber: number;
  totalDays: number;
  periodId: string;
  eligible: number;
  completed: number;
  tomorrowHabits: number;
  tomorrowTasks: number;
  fullDays: number;
}

type Which = { kind: 'morning' } | { kind: 'night' } | { kind: 'milestone'; days: number } | null;

export default function Rituals(p: RitualProps) {
  const [which, setWhich] = useState<Which>(null);

  useEffect(() => {
    // Milestones first: they are rare and earned.
    const reached = MILESTONES.filter((m) => p.fullDays >= m && !seen(`lockin:milestone:${p.periodId}:${m}`));
    if (reached.length) {
      reached.forEach((m) => markSeen(`lockin:milestone:${p.periodId}:${m}`));
      setWhich({ kind: 'milestone', days: reached[reached.length - 1] });
      return;
    }
    const h = new Date().getHours();
    if (h >= 5 && h < 11 && !seen(`lockin:ritual:morning:${p.todayIso}`)) {
      markSeen(`lockin:ritual:morning:${p.todayIso}`);
      setWhich({ kind: 'morning' });
    } else if ((h >= 20 || h < 2) && !seen(`lockin:ritual:night:${p.todayIso}`)) {
      markSeen(`lockin:ritual:night:${p.todayIso}`);
      setWhich({ kind: 'night' });
    }
    // Run when the numbers that decide it are ready.
  }, [p.fullDays, p.periodId, p.todayIso]);

  if (!which) return null;
  const close = () => setWhich(null);
  if (which.kind === 'morning') return <MorningOpen {...p} onClose={close} />;
  if (which.kind === 'night') return <NightClose {...p} onClose={close} />;
  return <Certificate name={p.name} days={which.days} todayIso={p.todayIso} onClose={close} />;
}

// children receives `seal`, which closes the overlay with the same soft fade.
function Overlay({ children, onClose }: { children: (seal: () => void) => React.ReactNode; onClose: () => void }) {
  const [leaving, setLeaving] = useState(false);
  const leave = () => {
    setLeaving(true);
    window.setTimeout(onClose, 600);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && leave();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  return createPortal(
    <div className={`lk-ritual ${leaving ? 'is-leaving' : ''}`} onClick={leave}>
      <div className="lk-ritual-card" onClick={(e) => e.stopPropagation()}>
        {children(leave)}
      </div>
    </div>,
    document.body
  );
}

function MorningOpen({ name, dayNumber, totalDays, eligible, onClose }: RitualProps & { onClose: () => void }) {
  return (
    <Overlay onClose={onClose}>
      {(seal) => (
      <div className="text-center">
        <p className="lk-ritual-label flex items-center justify-center gap-2">
          <Sunrise className="w-3.5 h-3.5" /> Morning
        </p>
        <div className="relative mx-auto my-7 w-40 h-40">
          <svg viewBox="0 0 120 120" className="w-40 h-40 -rotate-90">
            <circle cx="60" cy="60" r="54" fill="none" stroke="rgb(212 176 114 / 0.25)" strokeWidth="2" />
            {/* Today's ring: empty, waiting. A small light marks where it will start. */}
            <circle cx="114" cy="60" r="3" fill="#10b981" className="lk-ritual-dot" />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-mono text-[9px] uppercase tracking-[0.3em] text-zinc-400">Day</span>
            <span className="font-display text-6xl leading-none text-white tabular-nums">{dayNumber}</span>
            <span className="font-mono text-[9px] uppercase tracking-[0.3em] text-zinc-500">of {totalDays}</span>
          </div>
        </div>
        <p className="font-display text-4xl text-white">Good morning{name ? `, ${name}` : ''}.</p>
        <p className="mt-2 text-sm text-zinc-400">
          Day {dayNumber}. One lock at a time.
          {eligible > 0 && ` ${eligible} waiting for you today.`}
        </p>
        <button type="button" onClick={seal} className="lk-ritual-btn mt-7">
          Begin the day
        </button>
      </div>
      )}
    </Overlay>
  );
}

function NightClose({ todayIso, eligible, completed, tomorrowHabits, tomorrowTasks, onClose }: RitualProps & { onClose: () => void }) {
  const key = `lockin:reflection:${todayIso}`;
  const [note, setNote] = useState(() => {
    try {
      return localStorage.getItem(key) ?? '';
    } catch {
      return '';
    }
  });
  const sealed = eligible > 0 && completed >= eligible;
  const save = (seal: () => void) => {
    try {
      if (note.trim()) localStorage.setItem(key, note.trim());
    } catch {
      // ignore
    }
    seal();
  };
  return (
    <Overlay onClose={onClose}>
      {(seal) => (
      <>
      <p className="lk-ritual-label flex items-center gap-2">
        <Moon className="w-3.5 h-3.5" /> Night close
      </p>
      <p className="mt-4 font-display text-4xl text-white">{sealed ? 'Vault sealed for today.' : 'Close the day gently.'}</p>
      <p className="mt-2 text-sm text-zinc-400">
        {sealed
          ? `All ${eligible} locks held. Rest well.`
          : `${completed} of ${eligible} locks held today. Tomorrow is a clean page.`}
      </p>
      <label className="block mt-6">
        <span className="lk-ritual-label">Reflection</span>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={3}
          maxLength={500}
          placeholder="What held you today? What will you do differently tomorrow?"
          className="mt-2 w-full rounded-xl bg-white/[0.04] border border-white/10 px-4 py-3 text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-champagne-400/50 resize-none"
        />
        <span className="text-[11px] text-zinc-500">Kept only on this device.</span>
      </label>
      <div className="mt-5 lk-hairline-dark" />
      <p className="mt-4 lk-ritual-label">Tomorrow</p>
      <p className="mt-1.5 text-sm text-zinc-300">
        {tomorrowHabits} {tomorrowHabits === 1 ? 'habit' : 'habits'} · {tomorrowTasks} {tomorrowTasks === 1 ? 'task' : 'tasks'} planned
      </p>
      <button type="button" onClick={() => save(seal)} className="lk-ritual-btn mt-6 w-full">
        Seal the day
      </button>
      </>
      )}
    </Overlay>
  );
}

function Certificate({ name, days, todayIso, onClose }: { name: string; days: number; todayIso: string; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const download = async () => {
    setBusy(true);
    try {
      const blob = await drawShareCard(name, days, todayIso);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `lockin-${days}-days.png`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Overlay onClose={onClose}>
      {(seal) => (
      <>
      <div className="lk-cert text-center">
        <p className="lk-ritual-label">Certificate of consistency</p>
        <p className="mt-6 font-display text-7xl leading-none text-champagne-300 tabular-nums">{days}</p>
        <p className="font-mono text-[10px] uppercase tracking-[0.35em] text-zinc-400 mt-1">full days</p>
        <p className="mt-6 text-sm text-zinc-400">This certifies that</p>
        <p className="mt-1 font-display text-4xl text-white italic">{name || 'You'}</p>
        <p className="mt-2 text-sm text-zinc-400">kept every lock, {days} days in full.</p>
        <p className="mt-5 font-mono text-[10px] uppercase tracking-[0.3em] text-zinc-500">{prettyDate(todayIso)}</p>
      </div>
      <div className="mt-6 flex gap-2">
        <button type="button" onClick={download} disabled={busy} className="lk-ritual-btn flex-1 inline-flex items-center justify-center gap-2">
          <Download className="w-4 h-4" />
          {busy ? 'Preparing...' : 'Download share card'}
        </button>
        <button type="button" onClick={seal} className="px-4 rounded-xl text-sm text-zinc-300 border border-white/10 hover:bg-white/5 cursor-pointer">
          Close
        </button>
      </div>
      </>
      )}
    </Overlay>
  );
}

// A 1080x1350 share card, drawn on a canvas so it works offline and keeps data private.
async function drawShareCard(name: string, days: number, todayIso: string): Promise<Blob> {
  try {
    await Promise.all([
      document.fonts.load('400 160px "Instrument Serif"'),
      document.fonts.load('italic 400 90px "Instrument Serif"'),
      document.fonts.load('500 24px "JetBrains Mono Variable"'),
    ]);
  } catch {
    // fall back to system fonts
  }
  const W = 1080;
  const H = 1350;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;

  g.fillStyle = '#09090b';
  g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(W / 2, H * 0.38, 0, W / 2, H * 0.38, W * 0.75);
  glow.addColorStop(0, 'rgba(16,185,129,0.32)');
  glow.addColorStop(0.5, 'rgba(16,185,129,0.08)');
  glow.addColorStop(1, 'rgba(16,185,129,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);

  g.strokeStyle = 'rgba(212,176,114,0.75)';
  g.lineWidth = 2;
  g.strokeRect(56, 56, W - 112, H - 112);
  g.strokeStyle = 'rgba(212,176,114,0.35)';
  g.lineWidth = 1;
  g.strokeRect(74, 74, W - 148, H - 148);

  g.textAlign = 'center';
  const mono = (t: string, y: number, color = 'rgba(161,161,170,0.9)', size = 24) => {
    g.font = `500 ${size}px "JetBrains Mono Variable", ui-monospace, monospace`;
    g.fillStyle = color;
    const spaced = t.toUpperCase().split('').join(String.fromCharCode(8202));
    g.fillText(spaced, W / 2, y);
  };

  mono('Certificate of consistency', 220, 'rgba(230,204,154,0.95)', 26);
  g.font = '400 300px "Instrument Serif", Georgia, serif';
  g.fillStyle = '#e6cc9a';
  g.fillText(String(days), W / 2, 560);
  mono('full days', 630);
  g.font = '400 38px "Instrument Serif", Georgia, serif';
  g.fillStyle = 'rgba(212,212,216,0.85)';
  g.fillText('This certifies that', W / 2, 760);
  g.font = 'italic 400 104px "Instrument Serif", Georgia, serif';
  g.fillStyle = '#ffffff';
  g.fillText(name || 'You', W / 2, 880);
  g.font = '400 38px "Instrument Serif", Georgia, serif';
  g.fillStyle = 'rgba(212,212,216,0.85)';
  g.fillText(`kept every lock, ${days} days in full.`, W / 2, 950);
  mono(prettyDate(todayIso), 1060);

  const line = g.createLinearGradient(W / 2 - 180, 0, W / 2 + 180, 0);
  line.addColorStop(0, 'rgba(212,176,114,0)');
  line.addColorStop(0.5, 'rgba(212,176,114,0.8)');
  line.addColorStop(1, 'rgba(212,176,114,0)');
  g.fillStyle = line;
  g.fillRect(W / 2 - 180, 1130, 360, 1.5);
  mono('LOCKIN', 1200, '#ffffff', 30);
  mono('Created by TOO TUFF · Bulletproof mindset', 1245, 'rgba(161,161,170,0.8)', 18);

  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('no image'))), 'image/png'));
}

// A calm amber nudge in the evening when today still has open locks. No red, no panic.
export function EveningNudge({ eligible, completed }: { eligible: number; completed: number }) {
  const h = new Date().getHours();
  const open = eligible - completed;
  if (h < 18 || eligible === 0 || open <= 0) return null;
  return (
    <div className="rounded-2xl border border-amber-400/30 bg-amber-400/[0.07] px-5 py-4 flex items-center gap-4">
      <span className="w-2 h-2 rounded-full bg-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.8)] shrink-0" />
      <div className="min-w-0">
        <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-amber-600 dark:text-amber-300/90">Evening check</p>
        <p className="mt-0.5 text-sm text-zinc-700 dark:text-zinc-200">
          {open} {open === 1 ? 'lock is' : 'locks are'} still open today. There is still time.
        </p>
      </div>
    </div>
  );
}
