// A tiny app-wide pop-up store. Anything can call toast.error(...) and the
// <Toaster /> at the root shows it, so no failure is silent.

export type ToastKind = 'error' | 'success' | 'info';
export interface ToastItem {
  id: number;
  kind: ToastKind;
  text: string;
}

type Listener = (items: ToastItem[]) => void;

let items: ToastItem[] = [];
let nextId = 1;
const listeners = new Set<Listener>();
const emit = () => listeners.forEach((l) => l(items));

function push(kind: ToastKind, text: string, ms = 5000) {
  // The same message twice in a row (a double tap, a retry) shows once.
  if (items.some((t) => t.text === text && t.kind === kind)) return;
  const id = nextId++;
  items = [...items.slice(-2), { id, kind, text }];
  emit();
  window.setTimeout(() => dismiss(id), ms);
}

export function dismiss(id: number) {
  items = items.filter((t) => t.id !== id);
  emit();
}

export function subscribe(l: Listener): () => void {
  listeners.add(l);
  l(items);
  return () => {
    listeners.delete(l);
  };
}

export const toast = {
  error: (text: string) => push('error', text, 6000),
  success: (text: string) => push('success', text),
  info: (text: string) => push('info', text),
};

/** The message to show for a failed request. */
export function errorMessage(err: unknown): string {
  const m = err instanceof Error ? err.message : '';
  if (!m || /^Network Error$/i.test(m)) return "Couldn't reach LOCKIN. Check your connection and try again.";
  if (/^Request failed with status code 5\d\d$/.test(m)) return 'Something went wrong on our side. Please try again.';
  return m;
}
