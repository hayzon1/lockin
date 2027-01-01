import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { dismiss, subscribe, type ToastItem } from '../lib/toast';

// Shows pop-ups from lib/toast: top centre, above everything, gone after a few seconds.
export default function Toaster() {
  const [items, setItems] = useState<ToastItem[]>([]);
  useEffect(() => subscribe(setItems), []);
  if (items.length === 0) return null;

  return createPortal(
    <div
      className="pointer-events-none fixed inset-x-0 z-[100] flex flex-col items-center gap-2 px-4"
      style={{ top: 'calc(env(safe-area-inset-top) + 0.75rem)' }}
      aria-live="assertive"
    >
      {items.map((t) => {
        const Icon = t.kind === 'error' ? AlertCircle : t.kind === 'success' ? CheckCircle2 : Info;
        const tone =
          t.kind === 'error'
            ? 'border-rose-500/30 text-rose-700 dark:text-rose-200'
            : t.kind === 'success'
            ? 'border-emerald-500/30 text-emerald-700 dark:text-emerald-200'
            : 'border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200';
        const iconTone = t.kind === 'error' ? 'text-rose-500' : t.kind === 'success' ? 'text-emerald-500' : 'text-zinc-400';
        return (
          <div
            key={t.id}
            role={t.kind === 'error' ? 'alert' : 'status'}
            className={`lk-toast pointer-events-auto flex w-full max-w-md items-start gap-2.5 rounded-2xl border bg-white/95 dark:bg-zinc-900/95 px-4 py-3 text-sm shadow-2xl backdrop-blur-xl ${tone}`}
          >
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconTone}`} />
            <p className="flex-1 leading-snug">{t.text}</p>
            <button
              type="button"
              aria-label="Dismiss"
              onClick={() => dismiss(t.id)}
              className="-mr-1 shrink-0 rounded-full p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-100 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>,
    document.body
  );
}
