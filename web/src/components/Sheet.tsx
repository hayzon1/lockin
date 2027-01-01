import { FormEvent, ReactNode, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface Props {
  title: string;
  icon?: ReactNode;
  onClose: () => void;
  onSubmit?: (e: FormEvent<HTMLFormElement>) => void;
  footer: ReactNode;
  children: ReactNode;
  // Bump this to scroll the body back to the top, e.g. when an error appears.
  scrollKey?: unknown;
}

// A bottom sheet on phones and a centred dialog on larger screens.
// The title and the action buttons stay put; only the middle scrolls, so the
// main button is always in reach. Rendered on <body>, above the phone nav.
export default function Sheet({ title, icon, onClose, onSubmit, footer, children, scrollKey }: Props) {
  const body = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  useEffect(() => {
    if (scrollKey) body.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [scrollKey]);

  const inner = (
    <>
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-zinc-200 dark:border-zinc-800 px-5 pt-3 pb-3 sm:pt-5">
        <div className="flex items-center gap-2.5 min-w-0">
          {icon}
          <h3 className="truncate text-base font-bold text-zinc-900 dark:text-white">{title}</h3>
        </div>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div ref={body} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4 space-y-4">
        {children}
      </div>
      <div className="flex shrink-0 gap-2.5 border-t border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-900/95 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] [&>*]:flex-1 sm:[&>*]:flex-none sm:justify-end">
        {footer}
      </div>
    </>
  );

  const panel =
    'relative flex w-full flex-col overflow-hidden bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-2xl ' +
    'max-h-[92vh] rounded-t-3xl sm:max-w-lg sm:rounded-2xl';

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/50 dark:bg-zinc-950/80 backdrop-blur-sm sm:items-center sm:p-4">
      {onSubmit ? (
        <form onSubmit={onSubmit} className={panel} style={{ maxHeight: '92dvh' }} role="dialog" aria-modal="true" aria-label={title}>
          <span aria-hidden="true" className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-zinc-300 dark:bg-zinc-700 sm:hidden" />
          {inner}
        </form>
      ) : (
        <div className={panel} style={{ maxHeight: '92dvh' }} role="dialog" aria-modal="true" aria-label={title}>
          <span aria-hidden="true" className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-zinc-300 dark:bg-zinc-700 sm:hidden" />
          {inner}
        </div>
      )}
    </div>,
    document.body
  );
}
