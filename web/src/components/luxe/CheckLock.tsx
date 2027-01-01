import type { CSSProperties } from 'react';

// The habit check: a ring that fills in the habit's jewel tone, then a small
// padlock whose shackle clicks shut once the ring closes.

const C = 2 * Math.PI * 10;

export default function CheckLock({ done, color }: { done: boolean; color: string }) {
  return (
    <span className={`lk-lock ${done ? 'is-done' : ''}`} style={{ '--jewel': color } as CSSProperties} aria-hidden="true">
      <svg viewBox="0 0 24 24" className="w-6 h-6">
        <circle cx="12" cy="12" r="10" className="lk-lock-track" fill="none" strokeWidth="1.5" />
        <circle
          cx="12"
          cy="12"
          r="10"
          className="lk-lock-ring"
          fill="none"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeDasharray={C}
          strokeDashoffset={done ? 0 : C}
          transform="rotate(-90 12 12)"
        />
        <path className="lk-lock-shackle" d="M9.6 11.2V9.4a2.4 2.4 0 0 1 4.8 0v1.8" fill="none" strokeWidth="1.4" strokeLinecap="round" />
        <rect x="8.3" y="11" width="7.4" height="5.8" rx="1.3" className="lk-lock-body" />
      </svg>
    </span>
  );
}
