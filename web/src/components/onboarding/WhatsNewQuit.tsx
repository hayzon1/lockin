import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { animate, useMotionValue, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight, KeyRound, RotateCcw, ShieldCheck } from 'lucide-react';
import Padlock from '../landing/Padlock';

// A short walkthrough for people who joined before the Quit tab existed.
// New users meet Quit in the welcome tour instead, so they never see this.

export const WHATS_NEW_QUIT = 'lockin:whatsnew:quit:v1';

export function whatsNewSeen(userKey: string): boolean {
  try {
    return localStorage.getItem(`${WHATS_NEW_QUIT}:${userKey}`) === '1';
  } catch {
    return true;
  }
}

export function markWhatsNewSeen(userKey: string) {
  try {
    localStorage.setItem(`${WHATS_NEW_QUIT}:${userKey}`, '1');
  } catch {
    // ignore
  }
}

const STEPS = [
  {
    kicker: 'New in LOCKIN',
    title: 'Meet Quit.',
    body: 'A private space for the habits you are breaking: smoking, late-night scrolling, junk food, anything. It sits behind its own PIN.',
  },
  {
    kicker: 'How it works',
    title: 'Count the clean days.',
    body: '',
  },
  {
    kicker: 'Private by design',
    title: 'Only you can open it.',
    body: 'Quit never shows on your dashboard, analytics, stories or reminders. It locks itself after 15 minutes, and a forgotten PIN is reset with your password.',
  },
];

export default function WhatsNewQuit({ onFinish }: { onFinish: (openQuit: boolean) => void }) {
  const reduce = useReducedMotion();
  const [step, setStep] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const lock = useMotionValue(reduce ? 1 : 0);

  useEffect(() => {
    if (reduce || step !== 0) return;
    lock.set(0);
    const c = animate(lock, 1, { duration: 1.3, delay: 0.5, ease: [0.65, 0, 0.35, 1] });
    return () => c.stop();
  }, [lock, reduce, step]);

  const finish = (openQuit: boolean) => {
    setLeaving(true);
    window.setTimeout(() => onFinish(openQuit), 600);
  };
  const s = STEPS[step];
  const last = step === STEPS.length - 1;

  return createPortal(
    <div className={`lk-ritual ${leaving ? 'is-leaving' : ''}`}>
      <div className="lk-ritual-card text-center" key={step}>
        <div className="flex items-center justify-between">
          <p className="lk-ritual-label">{s.kicker}</p>
          <button type="button" onClick={() => finish(false)} className="text-xs text-zinc-500 hover:text-white cursor-pointer">
            Skip
          </button>
        </div>
        <div className="mt-4 flex gap-1" aria-hidden="true">
          {STEPS.map((_, i) => (
            <span key={i} className={`h-0.5 flex-1 rounded-full ${i <= step ? 'bg-champagne-400' : 'bg-white/10'}`} />
          ))}
        </div>

        {step === 0 && (
          <div className="mt-6 flex justify-center">
            <Padlock t={lock} className="h-28 w-24" />
          </div>
        )}

        <h2 className="mt-5 font-display text-4xl text-white">{s.title}</h2>

        {step === 1 ? (
          <ul className="mt-5 space-y-3 text-left">
            {[
              { icon: KeyRound, title: 'Set a PIN', text: '4 to 6 digits. Only you can open the space.' },
              { icon: ShieldCheck, title: 'Watch the days add up', text: 'Each habit counts the days you stay clean, with your longest run and next goal.' },
              { icon: RotateCcw, title: 'Slipped? Log it honestly', text: 'Tap "I slipped". The count goes back to 0, your progress stays.' },
            ].map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3">
                <span className="lk-liquid is-active w-9 h-9 shrink-0">
                  <Icon className="w-4 h-4" />
                </span>
                <span>
                  <span className="block text-sm font-semibold text-white">{title}</span>
                  <span className="block text-xs text-zinc-400 mt-0.5">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm leading-relaxed text-zinc-400">{s.body}</p>
        )}

        <div className="mt-7 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setStep((n) => Math.max(0, n - 1))}
            className={`flex items-center gap-1.5 px-3 py-2 text-sm text-zinc-400 hover:text-white cursor-pointer ${step === 0 ? 'invisible' : ''}`}
          >
            <ArrowLeft className="w-4 h-4" /> Back
          </button>
          {last ? (
            <button type="button" onClick={() => finish(true)} className="lk-ritual-btn inline-flex items-center gap-2">
              Open Quit <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button type="button" onClick={() => setStep((n) => n + 1)} className="lk-ritual-btn inline-flex items-center gap-2">
              Next <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
