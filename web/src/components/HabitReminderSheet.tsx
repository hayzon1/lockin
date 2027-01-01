import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Plus, X } from 'lucide-react';
import * as api from '../services/api';
import Sheet from './Sheet';
import { toast } from '../lib/toast';
import type { DailyChecklistItem } from '../types';

// Reminders for one habit: off, spread across your waking hours, or your own times.
// A reminder only buzzes when you're behind, e.g. water 2 of 5 by the 3pm reminder.

type Mode = 'OFF' | 'AUTO' | 'CUSTOM';
const PRAYERS = ['fajr', 'dhuhr', 'zuhr', 'asr', 'maghrib', 'isha'];

const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};
const toTime = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/** Same maths as the server (HabitReminderSchedule.spread). */
export function spreadTimes(n: number, wake: string, sleep: string): string[] {
  const from = toMin(wake);
  let to = toMin(sleep);
  if (to <= from) to = from + 14 * 60;
  to = Math.min(to, 23 * 60 + 55);
  return Array.from({ length: Math.max(1, Math.min(n, 12)) }, (_, i) => {
    const at = n <= 1 ? (from + to) / 2 : from + ((to - from) * i) / (n - 1);
    const m = Math.round(at / 5) * 5;
    return toTime(Math.min(m, 23 * 60 + 55));
  });
}

const pretty = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
};

export default function HabitReminderSheet({ item, onClose }: { item: DailyChecklistItem; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { data: settings, isLoading } = useQuery({ queryKey: ['reminder'], queryFn: api.getReminder });
  const ticks = Math.max(1, item.targetCount);
  const isPrayer = (item.checkpoints ?? []).some((c) => PRAYERS.includes(c.trim().toLowerCase()));

  const [mode, setMode] = useState<Mode>(item.reminderMode ?? 'OFF');
  const [wake, setWake] = useState('08:00');
  const [sleep, setSleep] = useState('22:00');
  const [custom, setCustom] = useState<string[]>(item.reminderTimes ?? []);

  useEffect(() => {
    if (!settings) return;
    setWake(settings.wakeTime ?? '08:00');
    setSleep(settings.sleepTime ?? '22:00');
    if (!item.reminderTimes?.length) setCustom(spreadTimes(ticks, settings.wakeTime ?? '08:00', settings.sleepTime ?? '22:00'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings]);

  const auto = useMemo(() => spreadTimes(ticks, wake, sleep), [ticks, wake, sleep]);
  const ready = !!settings?.enabled && !!settings?.hasDevice;
  const hoursChanged = !!settings && (wake !== settings.wakeTime || sleep !== settings.sleepTime);
  const badHours = toMin(wake) >= toMin(sleep);

  const save = useMutation({
    mutationFn: async () => {
      if (hoursChanged && settings) {
        await api.saveReminder({ enabled: settings.enabled, time: settings.time, timeZone: settings.timeZone, wakeTime: wake, sleepTime: sleep });
      }
      return api.setHabitReminder(item.habitId, mode, mode === 'CUSTOM' ? custom.filter(Boolean) : undefined);
    },
    onSuccess: (r) => {
      queryClient.invalidateQueries({ queryKey: ['dailyChecklist'] });
      queryClient.invalidateQueries({ queryKey: ['reminder'] });
      toast.success(
        r.mode === 'OFF'
          ? `Reminders off for ${item.name}.`
          : `${item.name}: ${r.schedule.length} ${r.schedule.length === 1 ? 'reminder' : 'reminders'} a day, from ${pretty(r.schedule[0])}.`
      );
      onClose();
    },
  });

  const option = (m: Mode, title: string, sub: string) => (
    <button
      type="button"
      onClick={() => setMode(m)}
      className={`w-full text-left rounded-xl border px-3.5 py-3 transition-colors cursor-pointer ${
        mode === m
          ? 'border-emerald-500/60 bg-emerald-500/10'
          : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800/40'
      }`}
    >
      <span className="flex items-center gap-2.5">
        <span className={`h-4 w-4 shrink-0 rounded-full border-2 ${mode === m ? 'border-emerald-500 bg-emerald-500 shadow-[inset_0_0_0_2px_rgb(24_24_27)]' : 'border-zinc-400 dark:border-zinc-600'}`} />
        <span>
          <span className="block text-sm font-semibold text-zinc-900 dark:text-white">{title}</span>
          <span className="block text-[11px] text-zinc-500">{sub}</span>
        </span>
      </span>
    </button>
  );

  const timeInput =
    'bg-zinc-50 dark:bg-zinc-950/80 border border-zinc-300 dark:border-zinc-800 rounded-lg px-2.5 py-1.5 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-emerald-500';

  return (
    <Sheet
      title={`Reminders: ${item.name}`}
      icon={<Bell className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />}
      onClose={onClose}
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 text-xs font-medium rounded-xl cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={save.isPending || isLoading || isPrayer || (!ready && mode !== 'OFF') || (mode === 'AUTO' && badHours) || (mode === 'CUSTOM' && custom.filter(Boolean).length === 0)}
            className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-zinc-950 text-xs font-semibold rounded-xl cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {save.isPending ? 'Saving...' : 'Save'}
          </button>
        </>
      }
    >
      {isPrayer ? (
        <p className="text-sm text-zinc-600 dark:text-zinc-300">
          Salah reminders follow the real prayer times for your city. Turn them on in Settings, under Notifications, then Prayer times.
        </p>
      ) : (
        <>
          {!isLoading && !ready && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-800 dark:text-amber-200 text-xs">
              Turn on notifications in Settings first, then come back to set reminders for this habit.
            </div>
          )}

          <div className="space-y-2">
            {option('OFF', 'Off', 'No reminders for this habit.')}
            {option(
              'AUTO',
              ticks > 1 ? 'Spread across my day' : 'Once, in the middle of my day',
              ticks > 1 ? `${ticks} reminders, evenly between when you wake and when you sleep.` : 'One reminder at midday of your waking hours.'
            )}
            {option('CUSTOM', 'My own times', 'Pick exactly when to be reminded.')}
          </div>

          {mode === 'AUTO' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300">
                <span>I'm up from</span>
                <input type="time" value={wake} onChange={(e) => setWake(e.target.value)} className={timeInput} aria-label="Wake-up time" />
                <span>to</span>
                <input type="time" value={sleep} onChange={(e) => setSleep(e.target.value)} className={timeInput} aria-label="Bedtime" />
              </div>
              {badHours ? (
                <p className="text-[11px] text-rose-500">Your wake-up time has to be before your bedtime.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {auto.map((t) => (
                    <span key={t} className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 tabular-nums">
                      {pretty(t)}
                    </span>
                  ))}
                </div>
              )}
              {hoursChanged && !badHours && (
                <p className="text-[11px] text-zinc-500">Your waking hours are used for all automatic reminders.</p>
              )}
            </div>
          )}

          {mode === 'CUSTOM' && (
            <div className="space-y-2">
              {custom.map((t, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="w-6 text-[11px] text-zinc-500 tabular-nums">#{i + 1}</span>
                  <input
                    type="time"
                    value={t}
                    onChange={(e) => setCustom((c) => c.map((x, j) => (j === i ? e.target.value : x)))}
                    className={timeInput}
                    aria-label={`Reminder ${i + 1}`}
                  />
                  <button
                    type="button"
                    aria-label={`Remove reminder ${i + 1}`}
                    onClick={() => setCustom((c) => c.filter((_, j) => j !== i))}
                    className="p-1.5 rounded-full text-zinc-400 hover:text-rose-500 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              {custom.length < 12 && (
                <button
                  type="button"
                  onClick={() => setCustom((c) => [...c, c.length ? toTime(Math.min(toMin(c[c.length - 1]) + 60, 23 * 60 + 55)) : '09:00'])}
                  className="inline-flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400 cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> Add a time
                </button>
              )}
            </div>
          )}

          {mode !== 'OFF' && (
            <p className="text-[11px] text-zinc-500">
              {ticks > 1
                ? `You only get a buzz when you're behind. Already at 3 of ${ticks} by a reminder? It stays quiet.`
                : 'No buzz if you have already ticked it that day.'}
            </p>
          )}
        </>
      )}
    </Sheet>
  );
}
