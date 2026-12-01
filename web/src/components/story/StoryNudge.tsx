import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BookOpen, X } from 'lucide-react';
import * as api from '../../services/api';
import DayStory from './DayStory';

const NUDGE_HOUR = 18; // from 6 PM, local time
const dismissKey = (date: string) => `lockin:story-nudge:${date}`;

/** An evening card on the dashboard: "Your day is worth telling". Shows once a day, only if something got done. */
export default function StoryNudge({ date, doneCount }: { date: string; doneCount: number }) {
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(dismissKey(date)) === '1';
    } catch {
      return false;
    }
  });

  const { data: story, isLoading } = useQuery({
    queryKey: ['dayStory', date],
    queryFn: () => api.getDailyStory(date),
  });

  if (isLoading || dismissed) return null;
  if (!open && (story || doneCount === 0 || new Date().getHours() < NUDGE_HOUR)) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(dismissKey(date), '1');
    } catch {
      // ignore
    }
    setDismissed(true);
  };

  return (
    <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.06] p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="shrink-0 mt-0.5 w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <BookOpen className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-zinc-900 dark:text-white">Your day is worth telling</p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
              You got {doneCount} {doneCount === 1 ? 'thing' : 'things'} done today. Turn it into a story card you can share.
            </p>
          </div>
        </div>
        {!open && (
          <button
            onClick={dismiss}
            aria-label="Hide for today"
            className="shrink-0 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 p-1"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {open ? (
        <div className="mt-4">
          <DayStory date={date} autoStart />
        </div>
      ) : (
        <button
          onClick={() => setOpen(true)}
          className="mt-4 w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-sm font-semibold px-5 py-2.5 transition-colors"
        >
          <BookOpen className="w-4 h-4" />
          Tell my day
        </button>
      )}
    </div>
  );
}
