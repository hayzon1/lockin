import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, BellOff, Loader2, Send } from 'lucide-react';
import * as api from '../../services/api';
import { disablePush, enablePush, getPushSupport, type PushSupport } from '../../services/push';

function errorText(err: unknown): string {
  const e = err as { response?: { data?: { message?: string } }; message?: string };
  return e?.response?.data?.message || e?.message || 'Something went wrong. Please try again.';
}

const SUPPORT_TEXT: Record<Exclude<PushSupport, 'ready'>, string> = {
  unsupported: 'This browser cannot show notifications. Try Chrome on Android, or add LOCKIN to your iPhone home screen.',
  'needs-install': 'On iPhone, notifications only work from the home screen app. Add LOCKIN to your home screen, open it from there, then come back here.',
  blocked: 'Notifications are blocked for LOCKIN. Allow them in your phone or browser settings, then reload.',
  'server-off': 'Notifications are not switched on for the server yet.',
};

export default function ReminderSettings() {
  const queryClient = useQueryClient();
  const [support, setSupport] = useState<PushSupport | null>(null);
  const [time, setTime] = useState('20:00');
  const [habitOn, setHabitOn] = useState(true);
  const [storyOn, setStoryOn] = useState(true);
  const [storyTime, setStoryTime] = useState('21:00');
  const [lessonOn, setLessonOn] = useState(true);
  const [lessonTime, setLessonTime] = useState('08:00');
  const [taskOn, setTaskOn] = useState(true);
  const [taskTime, setTaskTime] = useState('08:30');
  const [prayerOn, setPrayerOn] = useState(false);
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

  const { data: reminder } = useQuery({ queryKey: ['reminder'], queryFn: api.getReminder });

  useEffect(() => {
    getPushSupport().then(setSupport);
  }, []);

  useEffect(() => {
    if (!reminder) return;
    setTime(reminder.time);
    setHabitOn(reminder.habitEnabled);
    setStoryOn(reminder.storyEnabled);
    setStoryTime(reminder.storyTime);
    setLessonOn(reminder.lessonEnabled);
    setLessonTime(reminder.lessonTime);
    setTaskOn(reminder.taskEnabled);
    setTaskTime(reminder.taskDigestTime);
    setPrayerOn(reminder.prayerEnabled);
    setCity(reminder.prayerCity ?? '');
    setCountry(reminder.prayerCountry ?? '');
  }, [reminder]);

  const fullBody = (enabled: boolean) => ({
    enabled,
    time,
    timeZone,
    habitEnabled: habitOn,
    storyEnabled: storyOn,
    storyTime,
    lessonEnabled: lessonOn,
    lessonTime,
    taskEnabled: taskOn,
    taskDigestTime: taskTime,
    prayerEnabled: prayerOn,
    prayerCity: city,
    prayerCountry: country,
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['reminder'] });

  const turnOn = async () => {
    setBusy(true);
    setMessage(null);
    try {
      await enablePush();
      await api.saveReminder(fullBody(true));
      await refresh();
      setMessage({ ok: true, text: 'Notifications are on.' });
    } catch (err) {
      setMessage({ ok: false, text: errorText(err) });
      getPushSupport().then(setSupport);
    } finally {
      setBusy(false);
    }
  };

  const turnOff = async () => {
    setBusy(true);
    setMessage(null);
    try {
      await api.saveReminder(fullBody(false));
      await disablePush();
      await refresh();
      setMessage({ ok: true, text: 'Reminders are off.' });
    } catch (err) {
      setMessage({ ok: false, text: errorText(err) });
    } finally {
      setBusy(false);
    }
  };

  const saveTime = async () => {
    setBusy(true);
    setMessage(null);
    try {
      await api.saveReminder(fullBody(true));
      await refresh();
      setMessage({ ok: true, text: 'Saved.' });
    } catch (err) {
      setMessage({ ok: false, text: errorText(err) });
    } finally {
      setBusy(false);
    }
  };

  const test = async () => {
    setBusy(true);
    setMessage(null);
    try {
      await api.sendTestPush();
      setMessage({ ok: true, text: 'Sent. It should show up on your phone in a moment.' });
    } catch (err) {
      setMessage({ ok: false, text: errorText(err) });
    } finally {
      setBusy(false);
    }
  };

  const on = !!reminder?.enabled && !!reminder?.hasDevice;

  return (
    <div className="border border-zinc-200 dark:border-zinc-800/80 rounded-2xl bg-white dark:bg-zinc-900/40 p-6 shadow-sm dark:shadow-none">
      <h3 className="text-base font-semibold text-zinc-900 dark:text-white mb-1 flex items-center gap-2">
        <Bell className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
        <span>Notifications</span>
      </h3>
      <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-4 leading-relaxed">
        Short notifications on your phone. Pick what you want and when. Nothing is sent if there is nothing to do.
      </p>

      {support && support !== 'ready' ? (
        <p className="text-xs text-amber-600 dark:text-amber-400 leading-relaxed">{SUPPORT_TEXT[support]}</p>
      ) : (
        <div className="space-y-4">
          <div className="space-y-3">
            {([
              { label: 'Habit reminder', hint: 'If habits are left today', on: habitOn, setOn: setHabitOn, t: time, setT: setTime },
              { label: 'Tell my day', hint: 'Evening nudge to make your story', on: storyOn, setOn: setStoryOn, t: storyTime, setT: setStoryTime },
              { label: 'Tasks', hint: 'Morning summary, plus a push at each task time', on: taskOn, setOn: setTaskOn, t: taskTime, setT: setTaskTime },
              { label: "Today's lesson", hint: 'Your learning plan lesson', on: lessonOn, setOn: setLessonOn, t: lessonTime, setT: setLessonTime },
            ] as const).map((row) => (
              <div key={row.label} className="flex items-center justify-between gap-3">
                <label className="flex items-center gap-2.5 min-w-0 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={row.on}
                    onChange={(e) => row.setOn(e.target.checked)}
                    className="accent-emerald-500 w-4 h-4"
                  />
                  <span className="min-w-0">
                    <span className="block text-sm text-zinc-900 dark:text-zinc-100">{row.label}</span>
                    <span className="block text-[11px] text-zinc-500">{row.hint}</span>
                  </span>
                </label>
                <input
                  type="time"
                  value={row.t}
                  disabled={!row.on}
                  onChange={(e) => row.setT(e.target.value)}
                  className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950/60 px-3 py-1.5 text-sm text-zinc-900 dark:text-white disabled:opacity-40"
                />
              </div>
            ))}

            <div className="space-y-2">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prayerOn}
                  onChange={(e) => setPrayerOn(e.target.checked)}
                  className="accent-emerald-500 w-4 h-4"
                />
                <span>
                  <span className="block text-sm text-zinc-900 dark:text-zinc-100">Prayer times</span>
                  <span className="block text-[11px] text-zinc-500">A notification when each of the five prayers starts</span>
                </span>
              </label>
              {prayerOn && (
                <div className="flex gap-2 pl-6">
                  <input
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="City, e.g. Lagos"
                    maxLength={80}
                    className="flex-1 min-w-0 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950/60 px-3 py-1.5 text-sm text-zinc-900 dark:text-white"
                  />
                  <input
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    placeholder="Country, e.g. Nigeria"
                    maxLength={80}
                    className="flex-1 min-w-0 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950/60 px-3 py-1.5 text-sm text-zinc-900 dark:text-white"
                  />
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {on ? (
              <>
                <button
                  onClick={saveTime}
                  disabled={busy}
                  className="rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-zinc-950 text-sm font-semibold px-4 py-2 transition-colors"
                >
                  Save
                </button>
                <button
                  onClick={test}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 text-sm px-4 py-2 hover:bg-zinc-50 dark:hover:bg-zinc-800/60 disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  Send a test
                </button>
                <button
                  onClick={turnOff}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-rose-500 px-2 py-2"
                >
                  <BellOff className="w-3.5 h-3.5" />
                  Turn off
                </button>
              </>
            ) : (
              <button
                onClick={turnOn}
                disabled={busy || !support}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-zinc-950 text-sm font-semibold px-4 py-2 transition-colors"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Bell className="w-4 h-4" />}
                Turn on notifications
              </button>
            )}
          </div>
          <p className="text-[11px] text-zinc-500">Your time zone: {timeZone}</p>
        </div>
      )}

      {message && (
        <p className={`mt-3 text-xs ${message.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
          {message.text}
        </p>
      )}
    </div>
  );
}
