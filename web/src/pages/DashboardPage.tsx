import { useState } from 'react';
import CountInput from '../components/CountInput';
import HabitReminderSheet from '../components/HabitReminderSheet';
import RankCard from '../components/RankCard';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as api from '../services/api';
import type { DailyChecklist, DailyChecklistItem } from '../types';
import { useTheme } from '../context/ThemeContext';
import TodaysLessons from '../components/learning/TodaysLessons';
import StoryNudge from '../components/story/StoryNudge';
import CheckLock from '../components/luxe/CheckLock';
import Sweep from '../components/luxe/Sweep';
import CompletionBloom from '../components/luxe/CompletionBloom';
import Rituals, { EveningNudge } from '../components/luxe/Rituals';
import { useAuth } from '../context/AuthContext';
import { haptic, jewelFor } from '../components/luxe/jewel';
import {
  CheckCircle2,
  Bell,
  Circle,
  Plus,
  TrendingUp,
  Award,
  CalendarDays,
  Target,
  ArrowRight,
  Zap,
  Link2,
  Compass,
  CheckSquare,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
} from 'recharts';

interface DashboardPageProps {
  onNavigateToPeriods: () => void;
  onNavigateToTasks?: () => void;
  onNavigateToAwards?: () => void;
}

export default function DashboardPage({ onNavigateToPeriods, onNavigateToTasks, onNavigateToAwards }: DashboardPageProps) {
  const queryClient = useQueryClient();
  const { resolvedTheme } = useTheme();
  const [chartMode, setChartMode] = useState<'count' | 'percentage'>('percentage');
  const [bloom, setBloom] = useState(false);
  const { user } = useAuth();
  const [twoMinMode, setTwoMinMode] = useState(false);
  const [newHabitName, setNewHabitName] = useState('');
  const [isAddingHabit, setIsAddingHabit] = useState(false);
  const [newHabitTimes, setNewHabitTimes] = useState(1);
  const [salahAdded, setSalahAdded] = useState(false);
  const [editing, setEditing] = useState<DailyChecklistItem | null>(null);
  const [reminderFor, setReminderFor] = useState<DailyChecklistItem | null>(null);
  const [editForm, setEditForm] = useState({ name: '', description: '', category: '', twoMinuteVersion: '', habitStackCue: '' });

  // Active Period
  const { data: activePeriod, isLoading: periodLoading } = useQuery({
    queryKey: ['activePeriod'],
    queryFn: api.getActivePeriod,
  });

  // Daily Checklist
  const { data: checklist, isLoading: checklistLoading } = useQuery({
    queryKey: ['dailyChecklist'],
    queryFn: () => api.getDailyChecklist(),
    enabled: !!activePeriod,
  });

  // Growth Trajectory
  const { data: growthData } = useQuery({
    queryKey: ['growthTrajectory', activePeriod?.id],
    queryFn: () => api.getGrowthTrajectory(activePeriod!.id),
    enabled: !!activePeriod?.id,
  });


  // Period Overview
  const { data: overview } = useQuery({
    queryKey: ['periodOverview', activePeriod?.id],
    queryFn: () => api.getPeriodOverview(activePeriod!.id),
    enabled: !!activePeriod?.id,
  });

  // Today & Tomorrow Planned Tasks
  const todayIso = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  })();
  const tomorrowIso = (() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  })();

  const { data: allTodos = [] } = useQuery({
    queryKey: ['todos'],
    queryFn: () => api.getTodos({ view: 'all' }),
  });

  const toggleTodoMutation = useMutation({
    mutationFn: api.toggleTodo,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['todos'] });
    },
  });

  const todayTodos = allTodos.filter((t) => t.dueDate === todayIso);
  const tomorrowTodosCount = allTodos.filter((t) => t.dueDate === tomorrowIso && !t.completed).length;

  // Instant tick: update the list right away, then sync with the server.
  // Late responses never overwrite newer clicks (we only refetch when nothing is in flight).
  type ToggleVars = { habitId: string; date: string; slot?: number };

  const applyOptimistic = async (habitId: string, slot: number | undefined, tick: boolean) => {
    await queryClient.cancelQueries({ queryKey: ['dailyChecklist'] });
    const previous = queryClient.getQueryData<DailyChecklist>(['dailyChecklist']);
    if (previous) {
      const habits = previous.habits.map((h) => {
        if (h.habitId !== habitId) return h;
        if (h.targetCount > 1) {
          let slots = [...h.doneSlots];
          if (tick) {
            const next = slot ?? Array.from({ length: h.targetCount }, (_, i) => i).find((i) => !slots.includes(i));
            if (next !== undefined && !slots.includes(next)) slots.push(next);
          } else {
            const gone = slot ?? slots[slots.length - 1];
            slots = slots.filter((x) => x !== gone);
          }
          slots.sort((a, b) => a - b);
          return { ...h, doneSlots: slots, completed: slots.length >= h.targetCount };
        }
        return { ...h, completed: tick };
      });
      const completedCount = habits.filter((h) => h.completed).length;
      // Partial progress counts toward the percentage, like the server does.
      const credit = habits.reduce(
        (sum, h) => sum + (h.completed ? 1 : h.targetCount > 1 ? Math.min(h.doneSlots.length, h.targetCount) / h.targetCount : 0),
        0
      );
      queryClient.setQueryData<DailyChecklist>(['dailyChecklist'], {
        ...previous,
        habits,
        completedCount,
        completionPercentage:
          previous.eligibleCount > 0
            ? Math.round((credit / previous.eligibleCount) * 1000) / 10
            : previous.completionPercentage,
      });
    }
    return { previous };
  };

  const syncAfterToggle = () => {
    const inFlight = queryClient.isMutating({ mutationKey: ['toggleHabit'] });
    if (inFlight <= 1) {
      queryClient.invalidateQueries({ queryKey: ['dailyChecklist'] });
      queryClient.invalidateQueries({ queryKey: ['growthTrajectory'] });
      queryClient.invalidateQueries({ queryKey: ['periodOverview'] });
      queryClient.invalidateQueries({ queryKey: ['goals'] });
      // The calendar and analytics read the same ticks, so refresh them too.
      queryClient.invalidateQueries({ queryKey: ['calendarMonth'] });
      queryClient.invalidateQueries({ queryKey: ['dayDetails'] });
      queryClient.invalidateQueries({ queryKey: ['habitAnalytics'] });
      queryClient.invalidateQueries({ queryKey: ['insights'] });
      queryClient.invalidateQueries({ queryKey: ['awards'] });
      queryClient.invalidateQueries({ queryKey: ['rank'] });
    }
  };

  const checkMutation = useMutation({
    mutationKey: ['toggleHabit'],
    mutationFn: ({ habitId, date, slot }: ToggleVars) => api.checkHabit(habitId, date, slot),
    onMutate: ({ habitId, slot }) => applyOptimistic(habitId, slot, true),
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(['dailyChecklist'], ctx.previous);
    },
    onSuccess: (updatedChecklist) => {
      // Celebrate only when the server confirms a full day
      if (
        updatedChecklist.completionPercentage === 100 &&
        updatedChecklist.eligibleCount > 0
      ) {
        setBloom(true);
      }
    },
    onSettled: syncAfterToggle,
  });

  const uncheckMutation = useMutation({
    mutationKey: ['toggleHabit'],
    mutationFn: ({ habitId, date, slot }: ToggleVars) => api.uncheckHabit(habitId, date, slot),
    onMutate: ({ habitId, slot }) => applyOptimistic(habitId, slot, false),
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(['dailyChecklist'], ctx.previous);
    },
    onSettled: syncAfterToggle,
  });

  // Add habit mutation
  const addHabitMutation = useMutation({
    mutationFn: (v: { name: string; targetCount?: number; checkpoints?: string[] }) =>
      api.createHabit(activePeriod!.id, v),
    onSuccess: () => {
      setNewHabitName('');
      setNewHabitTimes(1);
      setIsAddingHabit(false);
      queryClient.invalidateQueries({ queryKey: ['dailyChecklist'] });
      queryClient.invalidateQueries({ queryKey: ['activePeriod'] });
    },
  });

  const handleToggleHabit = (habitId: string, isCompleted: boolean) => {
    if (!checklist?.date) return;
    if (isCompleted) {
      uncheckMutation.mutate({ habitId, date: checklist.date });
    } else {
      haptic();
      checkMutation.mutate({ habitId, date: checklist.date });
    }
  };

  const handleToggleSlot = (habitId: string, slot: number, isTicked: boolean) => {
    if (!checklist?.date) return;
    if (isTicked) {
      uncheckMutation.mutate({ habitId, date: checklist.date, slot });
    } else {
      haptic();
      checkMutation.mutate({ habitId, date: checklist.date, slot });
    }
  };

  const handleCreateHabitSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newHabitName.trim() && activePeriod) {
      addHabitMutation.mutate({
        name: newHabitName.trim(),
        targetCount: newHabitTimes > 1 ? newHabitTimes : undefined,
      });
    }
  };

  const archiveHabitMutation = useMutation({
    mutationFn: (habitId: string) => api.archiveHabit(habitId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dailyChecklist'] });
      queryClient.invalidateQueries({ queryKey: ['activePeriod'] });
      queryClient.invalidateQueries({ queryKey: ['periodOverview'] });
      queryClient.invalidateQueries({ queryKey: ['growthTrajectory'] });
      setSalahAdded(false);
    },
  });

  const editHabitMutation = useMutation({
    mutationFn: (v: { habitId: string; body: Parameters<typeof api.updateHabit>[1] }) =>
      api.updateHabit(v.habitId, v.body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dailyChecklist'] });
      queryClient.invalidateQueries({ queryKey: ['activePeriod'] });
      setEditing(null);
    },
  });

  const openEditHabit = (item: DailyChecklistItem) => {
    setEditing(item);
    setEditForm({
      name: item.name,
      description: item.description ?? '',
      category: item.category ?? '',
      twoMinuteVersion: item.twoMinuteVersion ?? '',
      habitStackCue: item.habitStackCue ?? '',
    });
  };

  const submitEditHabit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editForm.name.trim()) return;
    editHabitMutation.mutate({
      habitId: editing.habitId,
      body: {
        name: editForm.name.trim(),
        description: editForm.description.trim(),
        category: editForm.category.trim(),
        twoMinuteVersion: editForm.twoMinuteVersion.trim(),
        habitStackCue: editForm.habitStackCue.trim(),
      },
    });
  };

  const handleRemoveHabit = (habitId: string, name: string) => {
    if (window.confirm(`Remove "${name}" from your daily habits?`)) archiveHabitMutation.mutate(habitId);
  };

  const addPrayerPreset = () => {
    if (!activePeriod || salahAdded || addHabitMutation.isPending) return;
    setSalahAdded(true);
    addHabitMutation.mutate({
      name: 'Salah',
      targetCount: 5,
      checkpoints: ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'],
    }, { onError: () => setSalahAdded(false) });
  };

  if (periodLoading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!activePeriod) {
    return (
      <div className="flex flex-col items-center justify-center py-16 px-4 text-center max-w-lg mx-auto">
        <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl text-emerald-600 dark:text-emerald-400 mb-6">
          <Target className="w-10 h-10" />
        </div>
        <h2 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-white mb-2">
          No Active Habit Run
        </h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-8 leading-relaxed">
          LOCKIN organizes habits into time-boxed tracking periods (e.g. 14, 21, 30, or 90 days).
          Create your first period to start measuring your daily consistency.
        </p>
        <button
          onClick={onNavigateToPeriods}
          className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-zinc-950 font-semibold px-5 py-3 rounded-xl shadow-lg shadow-emerald-500/20 text-sm transition-all cursor-pointer"
        >
          <span>Create Habit Run</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    );
  }

  // Filter trajectory to elapsed or scheduled points
  const chartData = growthData?.map((p) => ({
    date: p.date.substring(5), // MM-DD
    value: chartMode === 'percentage' ? (p.future ? null : (p.completionPercentage ?? 0)) : p.completedCount,
    maxEligible: p.eligibleCount,
    percentage: p.completionPercentage,
    isFuture: p.future,
  })) || [];

  const axisStroke = resolvedTheme === 'dark' ? '#52525b' : '#71717a';

  return (
    <div className="space-y-6">
      {reminderFor && <HabitReminderSheet item={reminderFor} onClose={() => setReminderFor(null)} />}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={() => setEditing(null)}>
          <form
            onSubmit={submitEditHabit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-3 shadow-xl"
          >
            <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Edit habit</h3>
            <label className="block text-xs text-zinc-500 space-y-1">
              <span>Name</span>
              <input
                type="text" required
                placeholder="Habit name"
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                className="w-full bg-zinc-50 dark:bg-zinc-950/80 border border-zinc-300 dark:border-zinc-800 rounded-xl px-3.5 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </label>
            <label className="block text-xs text-zinc-500 space-y-1">
              <span>Description</span>
              <input
                type="text"
                placeholder="Optional"
                value={editForm.description}
                onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                className="w-full bg-zinc-50 dark:bg-zinc-950/80 border border-zinc-300 dark:border-zinc-800 rounded-xl px-3.5 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </label>
            <label className="block text-xs text-zinc-500 space-y-1">
              <span>Category</span>
              <input
                type="text"
                placeholder="e.g. Health, Learning"
                value={editForm.category}
                onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                className="w-full bg-zinc-50 dark:bg-zinc-950/80 border border-zinc-300 dark:border-zinc-800 rounded-xl px-3.5 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </label>
            <label className="block text-xs text-zinc-500 space-y-1">
              <span>2-minute version</span>
              <input
                type="text"
                placeholder="The tiny version for a bad day"
                value={editForm.twoMinuteVersion}
                onChange={(e) => setEditForm({ ...editForm, twoMinuteVersion: e.target.value })}
                className="w-full bg-zinc-50 dark:bg-zinc-950/80 border border-zinc-300 dark:border-zinc-800 rounded-xl px-3.5 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </label>
            <label className="block text-xs text-zinc-500 space-y-1">
              <span>Cue (after I...)</span>
              <input
                type="text"
                placeholder="After I brush my teeth, I will..."
                value={editForm.habitStackCue}
                onChange={(e) => setEditForm({ ...editForm, habitStackCue: e.target.value })}
                className="w-full bg-zinc-50 dark:bg-zinc-950/80 border border-zinc-300 dark:border-zinc-800 rounded-xl px-3.5 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </label>
            {editHabitMutation.isError && (
              <p role="alert" className="text-xs text-rose-600 dark:text-rose-300">Could not save. Try again.</p>
            )}
            <div className="flex gap-2 pt-1">
              <button
                type="submit"
                disabled={editHabitMutation.isPending}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-zinc-950 text-xs font-semibold rounded-xl cursor-pointer disabled:opacity-60"
              >
                {editHabitMutation.isPending ? 'Saving...' : 'Save'}
              </button>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-3 py-2 bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 text-xs font-medium rounded-xl cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}
      {/* Top Banner / Period Overview */}
      <div className="bg-white dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 sm:p-6 shadow-sm dark:shadow-none backdrop-blur-md flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
              Active Period
            </span>
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              Day {activePeriod.daysElapsed} of {activePeriod.totalDays}
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-zinc-900 dark:text-white tracking-tight">
            {activePeriod.name}
          </h2>
          {activePeriod.description && (
            <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-1 max-w-xl">
              {activePeriod.description}
            </p>
          )}
        </div>

        {/* Progress Bar & Counter */}
        <div className="w-full md:w-64 shrink-0 bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200/80 dark:border-zinc-800/80 rounded-xl p-3.5">
          <div className="flex justify-between text-xs text-zinc-600 dark:text-zinc-400 mb-1.5 font-medium">
            <span>Run Elapsed</span>
            <span>
              {Math.round((activePeriod.daysElapsed / activePeriod.totalDays) * 100)}%
            </span>
          </div>
          <div className="w-full bg-zinc-200 dark:bg-zinc-800 rounded-full h-2 overflow-hidden">
            <div
              className="bg-emerald-500 h-2 rounded-full transition-all duration-500"
              style={{
                width: `${Math.min(100, Math.round((activePeriod.daysElapsed / activePeriod.totalDays) * 100))}%`,
              }}
            />
          </div>
          <p className="text-[11px] text-zinc-500 mt-2 text-right">
            {activePeriod.daysRemaining} days remaining
          </p>
        </div>
      </div>

      <RankCard onOpen={onNavigateToAwards} />

      <TodaysLessons />
      <StoryNudge
        date={todayIso}
        doneCount={(checklist?.completedCount ?? 0) + todayTodos.filter((t) => t.completed).length}
      />

      {bloom && <CompletionBloom onDone={() => setBloom(false)} />}
      {checklist && growthData && (
        <Rituals
          name={user?.fullName?.trim().split(/\s+/)[0] ?? ''}
          todayIso={todayIso}
          dayNumber={Math.min(activePeriod.totalDays, Math.max(1, activePeriod.daysElapsed))}
          totalDays={activePeriod.totalDays}
          periodId={activePeriod.id}
          eligible={checklist.eligibleCount}
          completed={checklist.completedCount}
          tomorrowHabits={checklist.habits.length}
          tomorrowTasks={tomorrowTodosCount}
        />
      )}
      <EveningNudge eligible={checklist?.eligibleCount ?? 0} completed={checklist?.completedCount ?? 0} />

      {/* Main Grid: Checklist & Quick Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Daily Checklist */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 sm:p-6 shadow-sm dark:shadow-none backdrop-blur-md">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-zinc-200 dark:border-zinc-800/80 mb-4">
              <div>
                <h3 className="text-base font-bold text-zinc-900 dark:text-white flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span>Today's Checklist</span>
                  {checklist?.date && (
                    <span className="text-xs text-zinc-500 dark:text-zinc-400 font-normal">
                      ({checklist.dayOfWeek}, {checklist.date})
                    </span>
                  )}
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Check off daily habits to maintain consistency.
                </p>
              </div>

              <div className="flex items-center gap-3">
                {checklist?.habits.some((h) => h.twoMinuteVersion) && (
                  <button
                    type="button"
                    onClick={() => setTwoMinMode(!twoMinMode)}
                    title="Low-energy day? Switch to 2-Minute Fallback mode to still show up."
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                      twoMinMode
                        ? 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300'
                        : 'bg-zinc-100 dark:bg-zinc-800/80 border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:border-amber-500/40'
                    }`}
                  >
                    <Zap className="w-3.5 h-3.5 text-amber-500" />
                    <span>{twoMinMode ? '2-Min Mode ON' : 'Low Energy?'}</span>
                  </button>
                )}

                {checklist && (
                  <div className="text-right">
                    <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                      {checklist.completedCount} of {checklist.eligibleCount} done
                    </div>
                    <div className="text-[11px] text-zinc-500">
                      {checklist.completionPercentage !== null
                        ? `${checklist.completionPercentage}% achieved`
                        : 'No habits active'}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {checklistLoading ? (
              <div className="py-8 text-center text-sm text-zinc-500">
                Loading daily checklist...
              </div>
            ) : checklist?.habits.length === 0 ? (
              <div className="py-8 text-center text-sm text-zinc-500">
                No active habits in this tracking period. Add one below to begin.
              </div>
            ) : (
              <div className="space-y-2.5">
                {checklist?.habits.map((item) =>
                  item.targetCount > 1 ? (
                    <div
                      key={item.habitId}
                      className={`relative overflow-hidden w-full p-3.5 rounded-xl border transition-all ${
                        item.completed
                          ? 'bg-emerald-50/80 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-500/30'
                          : 'bg-zinc-50 dark:bg-zinc-950/40 border-zinc-200 dark:border-zinc-800/80'
                      }`}
                    >
                      <Sweep on={item.completed} />
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`flex items-center gap-2 text-sm font-medium ${
                            item.completed ? 'text-zinc-400' : 'text-zinc-900 dark:text-zinc-100'
                          }`}
                        >
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: jewelFor(item.habitId).hex, boxShadow: `0 0 8px ${jewelFor(item.habitId).hex}` }}
                          />
                          {item.name}
                        </span>
                        <span className="flex items-center gap-2 shrink-0">
                          <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                            {item.completed
                              ? 'Done'
                              : `${item.doneSlots.length}/${item.targetCount}`}
                          </span>
                          <button
                            type="button"
                            onClick={() => setReminderFor(item)}
                            aria-label={`Reminders for ${item.name}`}
                            title="Reminders"
                            className={`cursor-pointer ${item.reminderMode && item.reminderMode !== 'OFF' ? 'text-emerald-500' : 'text-zinc-400 hover:text-emerald-500'}`}
                          >
                            <Bell className="w-3.5 h-3.5" fill={item.reminderMode && item.reminderMode !== 'OFF' ? 'currentColor' : 'none'} />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditHabit(item)}
                            aria-label={`Edit ${item.name}`}
                            className="text-[11px] text-zinc-400 hover:text-emerald-500 cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveHabit(item.habitId, item.name)}
                            aria-label={`Remove ${item.name}`}
                            className="text-[11px] text-zinc-400 hover:text-rose-500 cursor-pointer"
                          >
                            Remove
                          </button>
                        </span>
                      </div>
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        {Array.from({ length: item.targetCount }, (_, i) => {
                          const ticked = item.doneSlots.includes(i);
                          const label = item.checkpoints?.[i] || `#${i + 1}`;
                          return (
                            <button
                              key={i}
                              type="button"
                              onClick={() => handleToggleSlot(item.habitId, i, ticked)}
                              className={`px-3 py-1.5 rounded-full text-xs font-medium border cursor-pointer transition-colors ${
                                ticked
                                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-white dark:bg-zinc-900 border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 hover:border-emerald-500/40'
                              }`}
                            >
                              {ticked ? '✓ ' : ''}
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                  <div key={item.habitId} className="relative">
                  <button
                    type="button"
                    onClick={() => handleToggleHabit(item.habitId, item.completed)}
                    className={`relative overflow-hidden w-full flex items-center justify-between p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                      item.completed
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-500/30 text-zinc-700 dark:text-zinc-200'
                        : 'bg-zinc-50 dark:bg-zinc-950/40 border-zinc-200 dark:border-zinc-800/80 hover:border-zinc-300 dark:hover:border-zinc-700 text-zinc-800 dark:text-zinc-300'
                    }`}
                  >
                    <Sweep on={item.completed} />
                    <div className="flex items-center gap-3.5 min-w-0">
                      <CheckLock done={item.completed} color={jewelFor(item.habitId).hex} />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`text-sm font-medium ${
                              item.completed
                                ? 'line-through text-zinc-400'
                                : 'text-zinc-900 dark:text-zinc-100'
                            }`}
                          >
                            {twoMinMode && item.twoMinuteVersion ? item.twoMinuteVersion : item.name}
                          </span>
                          {item.category && (
                            <span className="inline-block text-[10px] px-2 py-0.5 rounded-full bg-zinc-200/70 dark:bg-zinc-800/80 text-zinc-600 dark:text-zinc-400 border border-zinc-300/60 dark:border-zinc-700/40">
                              {item.category}
                            </span>
                          )}
                          {item.goalTitle && (
                            <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                              <Compass className="w-2.5 h-2.5" />
                              <span className="truncate max-w-[140px]">{item.goalTitle}</span>
                            </span>
                          )}
                        </div>
                        {twoMinMode && item.twoMinuteVersion ? (
                          <p className="text-[11px] text-amber-700 dark:text-amber-300 mt-1 flex items-center gap-1">
                            <Zap className="w-3 h-3 shrink-0" />
                            <span>2-min fallback for: {item.name}</span>
                          </p>
                        ) : (
                          <>
                            {item.twoMinuteVersion && (
                              <p className="text-[11px] text-amber-700/90 dark:text-amber-400/90 mt-1 flex items-start gap-1">
                                <Zap className="w-3 h-3 shrink-0 mt-0.5" />
                                <span>2-min fallback: {item.twoMinuteVersion}</span>
                              </p>
                            )}
                            {item.habitStackCue && (
                              <p className="text-[11px] text-sky-700/90 dark:text-sky-400/90 mt-0.5 flex items-start gap-1">
                                <Link2 className="w-3 h-3 shrink-0 mt-0.5" />
                                <span>{item.habitStackCue}</span>
                              </p>
                            )}
                            {!item.twoMinuteVersion && item.description && (
                              <p className="text-xs text-zinc-500 truncate mt-0.5">
                                {item.description}
                              </p>
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    {item.completed && (
                      <span className="text-[10px] text-emerald-600 dark:text-emerald-500 font-semibold uppercase tracking-wider shrink-0 pl-2">
                        Done
                      </span>
                    )}
                  </button>
                  <span className="absolute top-1.5 right-2.5 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setReminderFor(item)}
                      aria-label={`Reminders for ${item.name}`}
                      title="Reminders"
                      className={`cursor-pointer ${item.reminderMode && item.reminderMode !== 'OFF' ? 'text-emerald-500' : 'text-zinc-400 hover:text-emerald-500'}`}
                    >
                      <Bell className="w-3 h-3" fill={item.reminderMode && item.reminderMode !== 'OFF' ? 'currentColor' : 'none'} />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditHabit(item)}
                      aria-label={`Edit ${item.name}`}
                      className="text-[10px] text-zinc-400 hover:text-emerald-500 cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveHabit(item.habitId, item.name)}
                      aria-label={`Remove ${item.name}`}
                      className="text-[10px] text-zinc-400 hover:text-rose-500 cursor-pointer"
                    >
                      Remove
                    </button>
                  </span>
                  </div>
                  )
                )}
              </div>
            )}

            {/* Quick Add Habit form */}
            <div className="mt-5 pt-4 border-t border-zinc-200 dark:border-zinc-800/80">
              {isAddingHabit ? (
                <form onSubmit={handleCreateHabitSubmit} className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    required
                    autoFocus
                    placeholder="e.g. Read 20 pages, 30 min workout..."
                    value={newHabitName}
                    onChange={(e) => setNewHabitName(e.target.value)}
                    className="flex-1 bg-zinc-50 dark:bg-zinc-950/80 border border-zinc-300 dark:border-zinc-800 rounded-xl px-3.5 py-2 text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-600 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                  <div className="flex gap-2 shrink-0 items-center">
                    <label className="flex items-center gap-1 text-[11px] text-zinc-500">
                      <CountInput value={newHabitTimes} onChange={setNewHabitTimes} />
                      <span>x/day</span>
                    </label>
                    <button
                      type="submit"
                      disabled={addHabitMutation.isPending}
                      className="flex-1 sm:flex-none px-4 py-2 bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-zinc-950 text-xs font-semibold rounded-xl cursor-pointer"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => { setIsAddingHabit(false); setNewHabitName(''); }}
                      className="flex-1 sm:flex-none px-3 py-2 bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 text-xs font-medium rounded-xl cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsAddingHabit(true)}
                  className="flex items-center gap-2 text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:text-emerald-500 dark:hover:text-emerald-300 transition-colors cursor-pointer py-1"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add New Daily Habit</span>
                </button>
              )}
              {!isAddingHabit && !salahAdded && !checklist?.habits.some((h) => h.targetCount === 5 && h.name === 'Salah') && (
                <button
                  type="button"
                  onClick={addPrayerPreset}
                  disabled={addHabitMutation.isPending}
                  className="mt-1 text-xs text-zinc-500 hover:text-emerald-500 cursor-pointer py-1"
                >
                  + Five daily Salah
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right 1 Col: Quick Stats */}
        <div className="space-y-4">
          <div className="bg-white dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 sm:p-6 shadow-sm dark:shadow-none backdrop-blur-md space-y-4">
            <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Period Performance
            </h3>

            <div className="grid grid-cols-1 gap-3">
              <div className="bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200/80 dark:border-zinc-800/80 rounded-xl p-3.5">
                <div className="flex items-center gap-2 text-zinc-500 dark:text-zinc-400 text-xs mb-1">
                  <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Overall</span>
                </div>
                <div className="text-2xl font-bold text-zinc-900 dark:text-white">
                  {overview?.overallCompletionPercentage != null
                    ? `${overview.overallCompletionPercentage}%`
                    : '—'}
                </div>
                <p className="text-[10px] text-zinc-500 mt-0.5">
                  Avg: {overview?.averageDailyCompletion ?? 0}%
                </p>
              </div>
            </div>

            <div className="bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200/80 dark:border-zinc-800/80 rounded-xl p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                  <CalendarDays className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500" />
                  Total Check-ins
                </span>
                <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                  {overview?.actualCompletedEntries ?? 0} / {overview?.totalPossibleCompletions ?? 0}
                </span>
              </div>

              {overview?.mostConsistentHabit && (
                <div className="flex items-center justify-between text-xs pt-2 border-t border-zinc-200 dark:border-zinc-800/80">
                  <span className="text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5 truncate">
                    <Award className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    Top Habit
                  </span>
                  <span className="font-medium text-emerald-600 dark:text-emerald-400 truncate max-w-[120px] text-right">
                    {overview.mostConsistentHabit}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Today's Tasks & Tomorrow Quick Card */}
          <div className="bg-white dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 sm:p-6 shadow-sm dark:shadow-none backdrop-blur-md space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Today's Tasks</span>
              </h3>
              {onNavigateToTasks && (
                <button
                  type="button"
                  onClick={onNavigateToTasks}
                  className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <span>Plan Tomorrow</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              )}
            </div>

            {todayTodos.length === 0 ? (
              <p className="text-xs text-zinc-500 py-2">
                No one-off tasks scheduled for today.
              </p>
            ) : (
              <div className="space-y-2">
                {todayTodos.slice(0, 4).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => toggleTodoMutation.mutate(t.id)}
                    className="w-full flex items-center gap-2.5 p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200/80 dark:border-zinc-800/80 text-left text-xs hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors cursor-pointer"
                  >
                    {t.completed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    ) : (
                      <Circle className="w-4 h-4 text-zinc-400 dark:text-zinc-600 shrink-0" />
                    )}
                    <span
                      className={`truncate flex-1 ${
                        t.completed
                          ? 'line-through text-zinc-400'
                          : 'text-zinc-800 dark:text-zinc-200 font-medium'
                      }`}
                    >
                      {t.title}
                    </span>
                    {t.scheduledTime && (
                      <span className="text-[10px] font-mono text-zinc-400 shrink-0">
                        {t.scheduledTime}
                      </span>
                    )}
                  </button>
                ))}
                {todayTodos.length > 4 && onNavigateToTasks && (
                  <button
                    type="button"
                    onClick={onNavigateToTasks}
                    className="text-[11px] text-zinc-500 hover:text-emerald-500 cursor-pointer"
                  >
                    +{todayTodos.length - 4} more tasks...
                  </button>
                )}
              </div>
            )}

            <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800/80 flex items-center justify-between text-[11px] text-zinc-500">
              <span>Planned for tomorrow</span>
              <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                {tomorrowTodosCount} {tomorrowTodosCount === 1 ? 'task' : 'tasks'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Growth Trajectory Chart */}
      <div className="bg-white dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 sm:p-6 shadow-sm dark:shadow-none backdrop-blur-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
          <div>
            <h3 className="text-base font-bold text-zinc-900 dark:text-white">Growth Trajectory</h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Daily habit completion across the tracking period.
            </p>
          </div>

          <div className="inline-flex self-start sm:self-auto rounded-xl bg-zinc-100 dark:bg-zinc-950 p-1 border border-zinc-200 dark:border-zinc-800 shrink-0">
            <button
              type="button"
              onClick={() => setChartMode('percentage')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                chartMode === 'percentage'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              Percentage (%)
            </button>
            <button
              type="button"
              onClick={() => setChartMode('count')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                chartMode === 'count'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              Count (Habits)
            </button>
          </div>
        </div>

        <div className="h-64 w-full">
          {chartData.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-zinc-500">
              No performance data to display yet.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="emeraldGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="date"
                  stroke={axisStroke}
                  fontSize={11}
                  tickLine={false}
                />
                <YAxis
                  stroke={axisStroke}
                  fontSize={11}
                  tickLine={false}
                  domain={chartMode === 'percentage' ? [0, 100] : [0, 'auto']}
                  unit={chartMode === 'percentage' ? '%' : ''}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload;
                      if (data.isFuture) {
                        return (
                          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg p-2 text-xs shadow-xl">
                            <p className="text-zinc-600 dark:text-zinc-400 font-medium">{data.date} (Upcoming)</p>
                            <p className="text-zinc-500 mt-1">{data.maxEligible} habits scheduled</p>
                          </div>
                        );
                      }
                      return (
                        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg p-2 text-xs shadow-xl">
                          <p className="text-zinc-600 dark:text-zinc-400 font-medium">{data.date}</p>
                          <p className="text-emerald-600 dark:text-emerald-400 font-bold mt-1">
                            {chartMode === 'percentage'
                              ? `${data.percentage ?? 0}% achieved`
                              : `${data.value} of ${data.maxEligible} habits`}
                          </p>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke="#10b981"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#emeraldGradient)"
                  connectNulls={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}
