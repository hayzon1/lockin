import { useEffect, useState } from 'react';
import { Minus, Plus } from 'lucide-react';

interface Props {
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  disabled?: boolean;
  label?: string;
  size?: 'sm' | 'xs';
}

// A small number box you can clear and retype, with - and + buttons for thumbs.
// It only hands back a valid number; a blank or out-of-range entry snaps back on blur.
export default function CountInput({ value, onChange, min = 1, max = 12, disabled, label = 'Times per day', size = 'sm' }: Props) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);

  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  const set = (n: number) => {
    const v = clamp(n);
    setText(String(v));
    if (v !== value) onChange(v);
  };

  const btn =
    'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 disabled:opacity-30 disabled:pointer-events-none cursor-pointer';

  return (
    <div
      className={`inline-flex items-center gap-0.5 rounded-lg border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/70 p-0.5 ${
        disabled ? 'opacity-50' : ''
      }`}
    >
      <button type="button" aria-label={`Fewer ${label.toLowerCase()}`} className={btn} disabled={disabled || value <= min} onClick={() => set(value - 1)}>
        <Minus className="h-3.5 w-3.5" />
      </button>
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        aria-label={label}
        title={label}
        disabled={disabled}
        value={text}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, '').slice(0, 2);
          setText(digits);
          const n = Number(digits);
          if (digits && n >= min && n <= max && n !== value) onChange(n);
        }}
        onBlur={() => set(Number(text) || min)}
        className={`w-7 bg-transparent text-center tabular-nums text-zinc-900 dark:text-zinc-100 focus:outline-none ${size === 'xs' ? 'text-xs' : 'text-sm'}`}
      />
      <button type="button" aria-label={`More ${label.toLowerCase()}`} className={btn} disabled={disabled || value >= max} onClick={() => set(value + 1)}>
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
