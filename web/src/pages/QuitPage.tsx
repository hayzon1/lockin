import { FormEvent, useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as api from '../services/api';
import type { QuitHabit, QuitUnlock } from '../services/api';
import { Lock, LockOpen, Plus, RotateCcw, ShieldCheck, Trash2, Trophy, X } from 'lucide-react';

// Bad habits the user is breaking, behind a PIN. The vault token lives only in
// memory: leaving this tab, refreshing or waiting 15 minutes locks it again.

function localToday(): string {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function prettyDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

const cleanPin = (v: string) => v.replace(/\D/g, '').slice(0, 6);

const card =
  'bg-white dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-sm dark:shadow-none backdrop-blur-md';
const input =
  'w-full bg-zinc-50 dark:bg-zinc-950/80 border border-zinc-300 dark:border-zinc-800 rounded-xl px-4 py-2.5 text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-600 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500';
const pinInput = `${input} text-center text-2xl tracking-[0.6em] font-mono`;
const label = 'block text-xs font-medium text-zinc-700 dark:text-zinc-300 uppercase tracking-wider mb-1.5';
const primaryBtn =
  'w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 disabled:opacity-50 text-white dark:text-zinc-950 font-semibold py-2.5 px-4 rounded-xl text-sm transition-colors cursor-pointer';

export default function QuitPage() {
  const [session, setSession] = useState<{ token: string; expiresAt: number } | null>(null);
  const statusQuery = useQuery({ queryKey: ['quit-status'], queryFn: api.getQuitStatus });

  useEffect(() => {
    if (!session) return;
    const t = window.setTimeout(() => setSession(null), Math.max(0, session.expiresAt - Date.now()));
    return () => window.clearTimeout(t);
  }, [session]);

  const onUnlocked = (r: QuitUnlock) => setSession({ token: r.token, expiresAt: new Date(r.expiresAt).getTime() });

  if (statusQuery.isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-emerald-500" />
      </div>
    );
  }

  if (!session) {
    return (
      <LockScreen
        hasPin={!!statusQuery.data?.hasPin}
        lockedUntil={statusQuery.data?.lockedUntil ?? null}
        pinLength={statusQuery.data?.pinLength ?? null}
        onUnlocked={onUnlocked}
        refreshStatus={() => statusQuery.refetch()}
      />
    );
  }

  return <Vault token={session.token} expiresAt={session.expiresAt} onLock={() => setSession(null)} />;
}

// ---- Lock screen: set a PIN, unlock, or reset the PIN with the account password ----

function LockScreen({
  hasPin,
  lockedUntil,
  pinLength,
  onUnlocked,
  refreshStatus,
}: {
  hasPin: boolean;
  lockedUntil: string | null;
  pinLength: number | null;
  onUnlocked: (r: QuitUnlock) => void;
  refreshStatus: () => void;
}) {
  const [mode, setMode] = useState<'setup' | 'unlock' | 'reset'>(hasPin ? 'unlock' : 'setup');
  const [pin, setPin] = useState('');
  const [confirm, setConfirm] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [shake, setShake] = useState(false);
  const pinRef = useRef<HTMLInputElement>(null);

  useEffect(() => setMode(hasPin ? 'unlock' : 'setup'), [hasPin]);

  const switchTo = (m: typeof mode) => {
    setMode(m);
    setPin('');
    setConfirm('');
    setPassword('');
    setError(null);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    // Unlock checks itself as you type (see tryUnlock); Enter only helps older PINs of unknown length.
    if (mode === 'unlock') {
      if (!loading && !pinLength && pin.length >= 4) tryUnlock(pin);
      return;
    }
    setError(null);
    if (pin !== confirm) {
      setError('The PINs do not match.');
      return;
    }
    if (pin.length < 4) {
      setError('Your PIN must be 4 to 6 digits.');
      return;
    }
    setLoading(true);
    try {
      const r = mode === 'setup' ? await api.setQuitPin(pin) : await api.resetQuitPin(password, pin);
      refreshStatus();
      onUnlocked(r);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
      setPin('');
    } finally {
      setLoading(false);
    }
  };

  const lockedMsg =
    mode === 'unlock' && lockedUntil && new Date(lockedUntil).getTime() > Date.now()
      ? `Too many wrong PINs. Try again after ${new Date(lockedUntil).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.`
      : null;

  // Unlock checks the PIN by itself: the moment the last digit goes in, no button.
  const tryUnlock = async (value: string) => {
    setLoading(true);
    setError(null);
    try {
      const r = await api.unlockQuit(value);
      refreshStatus();
      onUnlocked(r);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
      setPin('');
      setShake(true);
      window.setTimeout(() => setShake(false), 450);
      if (navigator.vibrate) navigator.vibrate([40, 40, 40]);
      refreshStatus();
      window.setTimeout(() => pinRef.current?.focus(), 0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (mode !== 'unlock' || loading || lockedMsg) return;
    if (pinLength) {
      if (pin.length === pinLength) tryUnlock(pin);
      return;
    }
    // Older PINs don't have a known length yet: check once typing pauses.
    if (pin.length < 4) return;
    const t = window.setTimeout(() => tryUnlock(pin), 800);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pin, mode, pinLength]);

  const dots = Math.max(pinLength ?? 4, pin.length);

  return (
    <div className="max-w-sm mx-auto pt-6 sm:pt-12">
      <div className="text-center mb-6">
        <div className="inline-flex items-center justify-center p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl mb-4 text-emerald-600 dark:text-emerald-400">
          <Lock className="w-7 h-7" />
        </div>
        <h2 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">Quit</h2>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          {mode === 'setup'
            ? 'Track the habits you are breaking. Set a PIN so only you can open this space.'
            : mode === 'reset'
            ? 'Confirm your account password, then choose a new PIN.'
            : 'Private space. Enter your PIN to open it.'}
        </p>
      </div>

      <form onSubmit={submit} className={`${card} p-6 space-y-4`}>
        {(error || lockedMsg) && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-300 text-xs">
            {error || lockedMsg}
          </div>
        )}

        {mode === 'reset' && (
          <div>
            <label className={label}>Account password</label>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={input}
            />
          </div>
        )}

        {mode === 'unlock' ? (
          <div className="py-2">
            {/* The real input is invisible on top of the dots, so the number pad opens and paste works. */}
            <label className="relative block cursor-text" aria-label="PIN">
              <input
                ref={pinRef}
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="one-time-code"
                autoFocus
                disabled={loading || !!lockedMsg}
                value={pin}
                onChange={(e) => {
                  setError(null);
                  setPin(cleanPin(e.target.value));
                }}
                className="absolute inset-0 w-full h-full opacity-0 cursor-text"
              />
              <div className={`flex items-center justify-center gap-3.5 py-3 ${shake ? 'lk-shake' : ''}`} aria-hidden="true">
                {Array.from({ length: dots }, (_, i) => (
                  <span
                    key={i}
                    className={`h-3.5 w-3.5 rounded-full border transition-all duration-150 ${
                      error && !pin
                        ? 'border-rose-500/70'
                        : i < pin.length
                        ? 'bg-emerald-500 border-emerald-500 scale-110'
                        : 'border-zinc-300 dark:border-zinc-600'
                    }`}
                  />
                ))}
              </div>
            </label>
            <p className="h-4 text-center text-[11px] text-zinc-500">{loading ? 'Checking...' : lockedMsg ? '' : 'Enter your PIN'}</p>
          </div>
        ) : (
          <div>
            <label className={label}>New PIN (4 to 6 digits)</label>
            <input
              type="password"
              inputMode="numeric"
              autoComplete="off"
              autoFocus
              required
              value={pin}
              onChange={(e) => setPin(cleanPin(e.target.value))}
              placeholder="••••"
              className={pinInput}
            />
          </div>
        )}

        {mode !== 'unlock' && (
          <div>
            <label className={label}>Confirm PIN</label>
            <input
              type="password"
              inputMode="numeric"
              autoComplete="off"
              required
              value={confirm}
              onChange={(e) => setConfirm(cleanPin(e.target.value))}
              placeholder="••••"
              className={pinInput}
            />
          </div>
        )}

        {mode !== 'unlock' && (
          <button type="submit" disabled={loading} className={primaryBtn}>
            <LockOpen className="w-4 h-4" />
            {loading ? 'Checking...' : mode === 'setup' ? 'Set PIN and open' : 'Save new PIN'}
          </button>
        )}

        {mode === 'unlock' && (
          <button
            type="button"
            onClick={() => switchTo('reset')}
            className="w-full text-xs text-zinc-500 hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer"
          >
            Forgot your PIN?
          </button>
        )}
        {mode === 'reset' && (
          <button
            type="button"
            onClick={() => switchTo('unlock')}
            className="w-full text-xs text-zinc-500 hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer"
          >
            Back to unlock
          </button>
        )}
      </form>

      <p className="mt-5 flex items-center justify-center gap-1.5 text-[11px] text-zinc-500">
        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600/80 dark:text-emerald-500/80" />
        Not shown in your dashboard, analytics, stories or reminders.
      </p>
    </div>
  );
}

// ---- The unlocked space ----

function Vault({ token, expiresAt, onLock }: { token: string; expiresAt: number; onLock: () => void }) {
  const queryClient = useQueryClient();
  const today = localToday();
  const [adding, setAdding] = useState(false);
  const [minutesLeft, setMinutesLeft] = useState(() => Math.ceil((expiresAt - Date.now()) / 60000));

  useEffect(() => {
    const t = window.setInterval(() => setMinutesLeft(Math.ceil((expiresAt - Date.now()) / 60000)), 15000);
    return () => window.clearInterval(t);
  }, [expiresAt]);

  const habitsQuery = useQuery({
    queryKey: ['quit-habits', token, today],
    queryFn: () => api.getQuitHabits(token, today),
    retry: false,
  });

  // A 401 means the vault token expired or the PIN changed elsewhere.
  useEffect(() => {
    const err = habitsQuery.error as (Error & { status?: number }) | null;
    if (err?.status === 401) onLock();
  }, [habitsQuery.error, onLock]);

  const replaceHabit = (h: QuitHabit) =>
    queryClient.setQueryData<QuitHabit[]>(['quit-habits', token, today], (old) =>
      (old ?? []).map((x) => (x.id === h.id ? h : x))
    );

  const onAuthError = (err: unknown) => {
    if ((err as { status?: number })?.status === 401) onLock();
  };

  const habits = habitsQuery.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">Quit</h2>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Every clean day counts. A slip resets the count, not your progress.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-zinc-500">
            Locks in {plural(Math.max(1, minutesLeft), 'minute')}
          </span>
          <button
            type="button"
            onClick={onLock}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            Lock now
          </button>
        </div>
      </div>

      {habitsQuery.isLoading && (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-emerald-500" />
        </div>
      )}

      {habitsQuery.isSuccess && habits.length === 0 && !adding && (
        <div className={`${card} p-8 text-center`}>
          <p className="text-base font-semibold text-zinc-900 dark:text-white">What are you breaking free from?</p>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Smoking, late-night scrolling, junk food, anything. It stays between you and this PIN.
          </p>
          <button type="button" onClick={() => setAdding(true)} className={`${primaryBtn} mt-5 max-w-xs mx-auto`}>
            <Plus className="w-4 h-4" />
            Add a habit to quit
          </button>
        </div>
      )}

      {adding && (
        <AddHabitForm
          token={token}
          today={today}
          onDone={(h) => {
            if (h) {
              queryClient.setQueryData<QuitHabit[]>(['quit-habits', token, today], (old) => [...(old ?? []), h]);
            }
            setAdding(false);
          }}
          onAuthError={onAuthError}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {habits.map((h) => (
          <HabitCard
            key={h.id}
            habit={h}
            token={token}
            today={today}
            onChange={replaceHabit}
            onRemoved={() =>
              queryClient.setQueryData<QuitHabit[]>(['quit-habits', token, today], (old) =>
                (old ?? []).filter((x) => x.id !== h.id)
              )
            }
            onAuthError={onAuthError}
          />
        ))}
      </div>

      {habits.length > 0 && !adding && (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="flex items-center gap-2 text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:text-emerald-500 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add another habit to quit
        </button>
      )}
    </div>
  );
}

function AddHabitForm({
  token,
  today,
  onDone,
  onAuthError,
}: {
  token: string;
  today: string;
  onDone: (h?: QuitHabit) => void;
  onAuthError: (err: unknown) => void;
}) {
  const [name, setName] = useState('');
  const [why, setWhy] = useState('');
  const [startedOn, setStartedOn] = useState(today);
  const mutation = useMutation({
    meta: { quiet401: true },
    mutationFn: () => api.createQuitHabit(token, { name: name.trim(), why: why.trim() || undefined, startedOn }),
    onSuccess: (h) => onDone(h),
    onError: onAuthError,
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        mutation.mutate();
      }}
      className={`${card} p-5 sm:p-6 space-y-4`}
    >
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-zinc-900 dark:text-white">New habit to quit</p>
        <button type="button" onClick={() => onDone()} className="p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer">
          <X className="w-4 h-4" />
        </button>
      </div>
      {!!mutation.error && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-300 text-xs">
          {(mutation.error as Error).message}
        </div>
      )}
      <div>
        <label className={label}>What are you quitting?</label>
        <input required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Smoking" className={input} />
      </div>
      <div>
        <label className={label}>
          Why? <span className="normal-case text-zinc-400">(optional, shown on the card)</span>
        </label>
        <input maxLength={500} value={why} onChange={(e) => setWhy(e.target.value)} placeholder="e.g. I want to breathe easy on my runs" className={input} />
      </div>
      <div>
        <label className={label}>I stopped on</label>
        <input type="date" required max={today} value={startedOn} onChange={(e) => setStartedOn(e.target.value)} className={input} />
      </div>
      <button type="submit" disabled={mutation.isPending || !name.trim()} className={primaryBtn}>
        {mutation.isPending ? 'Adding...' : 'Start counting'}
      </button>
    </form>
  );
}

function HabitCard({
  habit,
  token,
  today,
  onChange,
  onRemoved,
  onAuthError,
}: {
  habit: QuitHabit;
  token: string;
  today: string;
  onChange: (h: QuitHabit) => void;
  onRemoved: () => void;
  onAuthError: (err: unknown) => void;
}) {
  const [slipping, setSlipping] = useState(false);
  const [slipDate, setSlipDate] = useState(today);
  const [note, setNote] = useState('');
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [undoId, setUndoId] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  const slipMutation = useMutation({
    meta: { quiet401: true },
    mutationFn: () => api.logQuitSlip(token, habit.id, { date: slipDate, note: note.trim() || undefined, today }),
    onSuccess: (h) => {
      onChange(h);
      setSlipping(false);
      setNote('');
      setSlipDate(today);
    },
    onError: onAuthError,
  });
  const undoMutation = useMutation({
    meta: { quiet401: true },
    mutationFn: (slipId: string) => api.deleteQuitSlip(token, slipId, today),
    onSuccess: (h) => {
      onChange(h);
      setUndoId(null);
    },
    onError: onAuthError,
  });
  const removeMutation = useMutation({
    meta: { quiet401: true },
    mutationFn: () => api.archiveQuitHabit(token, habit.id),
    onSuccess: onRemoved,
    onError: onAuthError,
  });

  const prevMilestone = (() => {
    const steps = [0, 1, 3, 7, 14, 30, 60, 90, 180, 365, 730, 1095];
    return [...steps].reverse().find((m) => m <= habit.daysClean) ?? 0;
  })();
  const progress = habit.nextMilestone
    ? Math.min(100, ((habit.daysClean - prevMilestone) / (habit.nextMilestone - prevMilestone)) * 100)
    : 100;

  return (
    <div className={`${card} p-5 sm:p-6`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-base font-semibold text-zinc-900 dark:text-white truncate">{habit.name}</p>
          {habit.why && <p className="mt-0.5 text-xs italic text-zinc-500 dark:text-zinc-400">{habit.why}</p>}
        </div>
        {confirmRemove ? (
          <div className="flex items-center gap-2 text-xs shrink-0">
            <button type="button" onClick={() => removeMutation.mutate()} className="text-rose-600 dark:text-rose-400 font-semibold cursor-pointer">
              Remove
            </button>
            <button type="button" onClick={() => setConfirmRemove(false)} className="text-zinc-500 cursor-pointer">
              Keep
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmRemove(true)}
            title="Remove habit"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer shrink-0"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="mt-5 flex items-end gap-2">
        <span className="text-5xl font-extrabold tracking-tight text-emerald-600 dark:text-emerald-400 leading-none">
          {habit.daysClean}
        </span>
        <span className="pb-1 text-sm text-zinc-500 dark:text-zinc-400">{habit.daysClean === 1 ? 'day clean' : 'days clean'}</span>
      </div>
      <p className="mt-1.5 text-xs text-zinc-500">
        {habit.slippedToday ? 'Fresh start today. Tomorrow is day one.' : `Clean since ${prettyDate(habit.cleanSince)}`}
      </p>

      {habit.nextMilestone && (
        <div className="mt-4">
          <div className="flex justify-between text-[11px] text-zinc-500 mb-1">
            <span>Next goal</span>
            <span>{plural(habit.nextMilestone, 'day')}</span>
          </div>
          <div className="h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
            <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200/80 dark:border-zinc-800/80 rounded-xl p-3">
          <div className="flex items-center gap-1.5 text-[11px] text-zinc-500">
            <Trophy className="w-3.5 h-3.5 text-amber-500" />
            Longest run
          </div>
          <p className="mt-0.5 text-lg font-bold text-zinc-900 dark:text-white">{plural(habit.longestRun, 'day')}</p>
        </div>
        <div className="bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200/80 dark:border-zinc-800/80 rounded-xl p-3">
          <div className="flex items-center gap-1.5 text-[11px] text-zinc-500">
            <RotateCcw className="w-3.5 h-3.5 text-rose-500" />
            Times slipped
          </div>
          <p className="mt-0.5 text-lg font-bold text-zinc-900 dark:text-white">{habit.totalSlips}</p>
        </div>
      </div>

      {slipping ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            slipMutation.mutate();
          }}
          className="mt-4 p-4 rounded-xl border border-rose-500/20 bg-rose-500/5 space-y-3"
        >
          <p className="text-xs text-zinc-600 dark:text-zinc-300">
            Slips happen. Logging it honestly is part of quitting. Your count goes back to 0.
          </p>
          {!!slipMutation.error && <p className="text-xs text-rose-600 dark:text-rose-300">{(slipMutation.error as Error).message}</p>}
          <div className="grid grid-cols-1 sm:grid-cols-[auto_1fr] gap-3">
            <input
              type="date"
              required
              min={habit.startedOn}
              max={today}
              value={slipDate}
              onChange={(e) => setSlipDate(e.target.value)}
              className={input}
            />
            <input
              maxLength={280}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="What triggered it? (optional)"
              className={input}
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={slipMutation.isPending}
              className="flex-1 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white font-semibold py-2 rounded-xl text-sm cursor-pointer"
            >
              {slipMutation.isPending ? 'Saving...' : 'Reset my count'}
            </button>
            <button
              type="button"
              onClick={() => setSlipping(false)}
              className="px-4 py-2 rounded-xl text-sm text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-800 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setSlipping(true)}
          className="mt-4 w-full py-2 rounded-xl text-sm font-medium text-rose-600 dark:text-rose-400 border border-rose-500/30 hover:bg-rose-500/10 transition-colors cursor-pointer"
        >
          I slipped
        </button>
      )}

      {habit.recentSlips.length > 0 && (
        <div className="mt-4">
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className="text-xs text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
          >
            {showHistory ? 'Hide history' : 'Show history'}
          </button>
          {showHistory && (
            <ul className="mt-2 divide-y divide-zinc-100 dark:divide-zinc-800">
              {habit.recentSlips.map((s) => (
                <li key={s.id} className="py-2 flex items-start justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-medium text-zinc-700 dark:text-zinc-300">{prettyDate(s.date)}</p>
                    {s.note && <p className="text-zinc-500 truncate">{s.note}</p>}
                  </div>
                  {undoId === s.id ? (
                    <div className="flex gap-2 shrink-0">
                      <button type="button" onClick={() => undoMutation.mutate(s.id)} className="text-rose-600 dark:text-rose-400 font-semibold cursor-pointer">
                        Delete
                      </button>
                      <button type="button" onClick={() => setUndoId(null)} className="text-zinc-500 cursor-pointer">
                        Keep
                      </button>
                    </div>
                  ) : (
                    <button type="button" onClick={() => setUndoId(s.id)} className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 shrink-0 cursor-pointer">
                      Logged by mistake?
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
