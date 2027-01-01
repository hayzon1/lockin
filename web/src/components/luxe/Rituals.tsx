import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Moon, Sunrise } from 'lucide-react';
import Award from './Award';

// Daily rituals around the dashboard: a morning open, a night close,
// LOCKIN Awards for full-day milestones and a calm evening nudge.
// Morning and night show once per day on this device. Awards come from the server,
// so each one plays once on any device. Only one overlay at a time.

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
  // The newest award in this run not seen yet, once the awards have loaded (undefined while loading).
  award: { days: number; earnedOn: string } | null | undefined;
  onAwardShown: () => void;
}

type Which = { kind: 'morning' } | { kind: 'night' } | { kind: 'milestone'; days: number; earnedOn: string } | null;

export default function Rituals(p: RitualProps) {
  const [which, setWhich] = useState<Which>(null);

  useEffect(() => {
    // Another walkthrough or award is already on screen: wait for the next visit.
    if (document.querySelector('.lk-ritual, .lk-award')) return;
    // Wait for the awards, so an award isn't skipped for a morning or night screen.
    if (p.award === undefined) return;
    // Awards first: they are rare and earned.
    if (p.award) {
      p.onAwardShown();
      setWhich({ kind: 'milestone', days: p.award.days, earnedOn: p.award.earnedOn });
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
  }, [p.award, p.periodId, p.todayIso]);

  if (!which) return null;
  const close = () => setWhich(null);
  if (which.kind === 'morning') return <MorningOpen {...p} onClose={close} />;
  if (which.kind === 'night') return <NightClose {...p} onClose={close} />;
  return <Award name={p.name} days={which.days} todayIso={which.earnedOn} onClose={close} />;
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
