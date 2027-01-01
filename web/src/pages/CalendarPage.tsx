import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as api from '../services/api';
import DayStory from '../components/story/DayStory';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, CheckCircle2, Circle } from 'lucide-react';

export default function CalendarPage() {
  const queryClient = useQueryClient();
  const today = new Date();
  const [currentYear, setCurrentYear] = useState(today.getFullYear());
  const [currentMonth, setCurrentMonth] = useState(today.getMonth() + 1);
  const [selectedDate, setSelectedDate] = useState<string | null>(
    `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  );

  const { data: activePeriod } = useQuery({
    queryKey: ['activePeriod'],
    queryFn: api.getActivePeriod,
  });

  const { data: calendarData, isLoading } = useQuery({
    queryKey: ['calendarMonth', activePeriod?.id, currentYear, currentMonth],
    // Not tied to the active run: finished runs keep showing in the grid.
    queryFn: () => api.getMonthView(activePeriod?.id, currentYear, currentMonth),
  });

  const { data: dayDetails, isLoading: dayLoading } = useQuery({
    queryKey: ['dayDetails', selectedDate],
    queryFn: () => api.getDailyChecklist(selectedDate!),
    enabled: !!selectedDate,
  });

  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  // A day can be corrected only in the active run. Finished runs are locked on the server,
  // so say so here instead of offering taps that would fail.
  const inFinishedRun = !!dayDetails?.periodId && dayDetails.periodId !== activePeriod?.id;
  const canEditDay = !!selectedDate && selectedDate <= todayStr && !inFinishedRun;

  const tickMutation = useMutation({
    mutationFn: (v: { habitId: string; slot?: number; done: boolean }) =>
      v.done
        ? api.uncheckHabit(v.habitId, selectedDate!, v.slot)
        : api.checkHabit(v.habitId, selectedDate!, v.slot),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['dayDetails'] });
      queryClient.invalidateQueries({ queryKey: ['calendarMonth'] });
      queryClient.invalidateQueries({ queryKey: ['dailyChecklist'] });
      queryClient.invalidateQueries({ queryKey: ['periodOverview'] });
      queryClient.invalidateQueries({ queryKey: ['growthTrajectory'] });
      queryClient.invalidateQueries({ queryKey: ['habitAnalytics'] });
      queryClient.invalidateQueries({ queryKey: ['insights'] });
    },
  });

  const handlePrevMonth = () => {
    if (currentMonth === 1) {
      setCurrentYear(currentYear - 1);
      setCurrentMonth(12);
    } else {
      setCurrentMonth(currentMonth - 1);
    }
  };

  const handleNextMonth = () => {
    if (currentMonth === 12) {
      setCurrentYear(currentYear + 1);
      setCurrentMonth(1);
    } else {
      setCurrentMonth(currentMonth + 1);
    }
  };

  const todayIso = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  })();

  const getIntensityColor = (intensity: number, inPeriod: boolean, isFuture: boolean) => {
    if (!inPeriod) return 'bg-zinc-100/70 dark:bg-zinc-950/30 border-zinc-200/70 dark:border-zinc-900/40 text-zinc-400 dark:text-zinc-700';
    if (isFuture) return 'bg-zinc-50 dark:bg-zinc-900/50 border-zinc-200 dark:border-zinc-800/80 text-zinc-400 dark:text-zinc-500';
    switch (intensity) {
      case 4:
        return 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-zinc-950 font-bold border-emerald-700 dark:border-emerald-400';
      case 3:
        return 'bg-emerald-400 dark:bg-emerald-600/80 text-white font-semibold border-emerald-500 dark:border-emerald-500/80';
      case 2:
        return 'bg-emerald-200 dark:bg-emerald-700/50 text-emerald-900 dark:text-emerald-100 border-emerald-300 dark:border-emerald-600/50';
      case 1:
        return 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/40';
      default:
        return 'bg-white dark:bg-zinc-900/80 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-800';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">Jewel Grid</h2>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Deeper colour, stronger day. Today glows gold. Tap a day to see it.
          </p>
        </div>

        {/* Month Navigation */}
        <div className="flex items-center gap-2 bg-white dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-xl p-1 self-start sm:self-auto shadow-sm dark:shadow-none">
          <button
            onClick={handlePrevMonth}
            className="p-1.5 rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-xs font-semibold px-2 min-w-[110px] text-center text-zinc-800 dark:text-zinc-200">
            {calendarData?.monthName || 'Month'} {currentYear}
          </span>
          <button
            onClick={handleNextMonth}
            className="p-1.5 rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Calendar Grid (2 Cols) */}
        <div className="lg:col-span-2 bg-white dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 sm:p-6 shadow-sm dark:shadow-none backdrop-blur-md">
          <div className="grid grid-cols-7 gap-1 sm:gap-2 mb-2 text-center text-[10px] sm:text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">
            <span>Sun</span>
            <span>Mon</span>
            <span>Tue</span>
            <span>Wed</span>
            <span>Thu</span>
            <span>Fri</span>
            <span>Sat</span>
          </div>

          {isLoading ? (
            <div className="py-16 text-center text-xs text-zinc-500">Loading calendar...</div>
          ) : (
            <div className="grid grid-cols-7 gap-1 sm:gap-2">
              {/* Empty cells so the 1st lands under the right weekday (the week starts on Sunday). */}
              {calendarData &&
                Array.from({ length: new Date(calendarData.year, calendarData.month - 1, 1).getDay() }, (_, i) => (
                  <div key={`pad-${i}`} aria-hidden />
                ))}
              {calendarData?.days.map((day) => {
                const isSelected = selectedDate === day.date;
                return (
                  <button
                    key={day.date}
                    onClick={() => setSelectedDate(day.date)}
                    className={`aspect-square p-1 sm:p-2 rounded-lg sm:rounded-xl border flex flex-col justify-between transition-all cursor-pointer overflow-hidden ${
                      getIntensityColor(day.intensity, day.inPeriod, day.future)
                    } ${day.inPeriod && !day.future && day.intensity > 0 ? 'lk-gem' : ''} ${
                      day.inPeriod && !day.future && day.intensity === 4 ? 'lk-gem-4' : ''
                    } ${day.date === todayIso ? 'lk-today' : ''} ${isSelected ? 'ring-2 ring-emerald-500 dark:ring-emerald-400 ring-offset-1 sm:ring-offset-2 ring-offset-white dark:ring-offset-zinc-950 scale-105 z-10' : ''}`}
                  >
                    <span className="text-[11px] sm:text-xs font-semibold leading-none">{day.dayOfMonth}</span>
                    {day.inPeriod && !day.future && (
                      <span className="text-[8px] sm:text-[10px] leading-none opacity-80 text-right truncate">
                        {day.completionPercentage !== null ? `${Math.round(day.completionPercentage)}%` : ''}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Intensity Legend */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs text-zinc-500 mt-6 pt-4 border-t border-zinc-200 dark:border-zinc-800/80">
            <span>Less consistent</span>
            <div className="flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800" />
              <span className="w-3.5 h-3.5 rounded bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/40" />
              <span className="w-3.5 h-3.5 rounded bg-emerald-200 dark:bg-emerald-700/50 border border-emerald-300 dark:border-emerald-600/50" />
              <span className="w-3.5 h-3.5 rounded bg-emerald-400 dark:bg-emerald-600/80 border border-emerald-500 dark:border-emerald-500/80" />
              <span className="w-3.5 h-3.5 rounded bg-emerald-600 dark:bg-emerald-500 border border-emerald-700 dark:border-emerald-400" />
            </div>
            <span>100% Locked In</span>
          </div>
        </div>

        {/* Day Details Drawer (1 Col) */}
        <div className="bg-white dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 sm:p-6 shadow-sm dark:shadow-none backdrop-blur-md space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-zinc-200 dark:border-zinc-800">
            <CalendarIcon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
              {selectedDate || 'Select a Date'}
            </h3>
          </div>

          {dayLoading ? (
            <div className="py-8 text-center text-xs text-zinc-500">Loading checklist...</div>
          ) : !dayDetails || dayDetails.habits.length === 0 ? (
            <div className="py-8 text-center text-xs text-zinc-500">
              No habits recorded or scheduled for this date.
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400 pb-2">
                <span>Performance</span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  {dayDetails.completedCount} of {dayDetails.eligibleCount} (
                  {dayDetails.completionPercentage !== null ? `${dayDetails.completionPercentage}%` : '0%'})
                </span>
              </div>

              {inFinishedRun && (
                <p className="text-[11px] text-zinc-500 -mt-1">
                  This day belongs to {dayDetails?.periodName ? `"${dayDetails.periodName}"` : 'a finished run'}, which is finished, so it's locked.
                </p>
              )}
              {canEditDay && (
                <p className="text-[11px] text-zinc-500 -mt-1">Forgot to tick? Tap a habit to mark it for this day.</p>
              )}
              <div className="space-y-2">
                {dayDetails.habits.map((h) => (
                  <div
                    key={h.habitId}
                    className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/40 border border-zinc-200 dark:border-zinc-800/80 text-xs text-zinc-700 dark:text-zinc-300"
                  >
                    <button
                      type="button"
                      disabled={!canEditDay || tickMutation.isPending || h.targetCount > 1}
                      onClick={() => tickMutation.mutate({ habitId: h.habitId, done: h.completed })}
                      className={`w-full flex items-center justify-between text-left ${
                        canEditDay && h.targetCount <= 1 ? 'cursor-pointer' : 'cursor-default'
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        {h.completed ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        ) : (
                          <Circle className="w-4 h-4 text-zinc-400 dark:text-zinc-600 shrink-0" />
                        )}
                        <span className={h.completed ? 'line-through text-zinc-400 dark:text-zinc-500' : 'text-zinc-800 dark:text-zinc-200'}>
                          {h.name}
                        </span>
                      </span>
                      {h.completed ? (
                        <span className="text-[10px] text-emerald-600 dark:text-emerald-500 font-semibold uppercase">Done</span>
                      ) : h.targetCount > 1 ? (
                        <span className="text-[10px] text-zinc-500 font-semibold">
                          {h.doneSlots.length}/{h.targetCount}
                        </span>
                      ) : null}
                    </button>
                    {h.targetCount > 1 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {Array.from({ length: h.targetCount }, (_, i) => {
                          const ticked = h.doneSlots.includes(i);
                          return (
                            <button
                              key={i}
                              type="button"
                              disabled={!canEditDay || tickMutation.isPending}
                              onClick={() => tickMutation.mutate({ habitId: h.habitId, slot: i, done: ticked })}
                              className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
                                canEditDay ? 'cursor-pointer' : 'cursor-default'
                              } ${
                                ticked
                                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-white dark:bg-zinc-900 border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400'
                              }`}
                            >
                              {ticked ? '✓ ' : ''}
                              {h.checkpoints?.[i] || `#${i + 1}`}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {selectedDate && <DayStory key={selectedDate} date={selectedDate} />}
        </div>
      </div>
    </div>
  );
}
