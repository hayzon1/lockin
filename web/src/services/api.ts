import axios from 'axios';
import {
  AdminStats,
  AdminUserItem,
  RunAward,
  ApiResponse,
  CalendarMonth,
  CoachStatus,
  DailyChecklist,
  DailyStory,
  GrowthPoint,
  Habit,
  HabitAnalytics,
  Insight,
  LearningPlan,
  TodayLesson,
  LongTermGoal,
  PeriodOverviewAnalytics,
  SessionResponse,
  TaskPriority,
  TodoTask,
  TrackingPeriod,
  User,
} from '../types';

function resolveApiBaseUrl(): string {
  const raw = (import.meta.env.VITE_API_URL || '').trim();
  if (!raw) {
    return '/api/v1';
  }
  const withScheme = raw.startsWith('http://') || raw.startsWith('https://') ? raw : `https://${raw}`;
  const trimmed = withScheme.replace(/\/+$/, '');
  return trimmed.endsWith('/api/v1') ? trimmed : `${trimmed}/api/v1`;
}

export const api = axios.create({
  baseURL: resolveApiBaseUrl(),
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.response.use(
  (res) => res,
  (error) => {
    const message = error.response?.data?.error || error.response?.data?.message || error.message || 'An unexpected error occurred';
    const err = new Error(message) as Error & { status?: number };
    err.status = error.response?.status;
    return Promise.reject(err);
  }
);

// Auth
// The first request after the server has been idle can take a while (it wakes up), so allow for it.
export async function getSession(): Promise<SessionResponse> {
  const { data } = await api.get<ApiResponse<SessionResponse>>('/auth/session', { timeout: 100000 });
  return data.data;
}

export async function login(req: { email: string; password: string }): Promise<User> {
  const { data } = await api.post<ApiResponse<User>>('/auth/login', req);
  return data.data;
}

export async function register(req: {
  email: string;
  password: string;
  confirmPassword: string;
  fullName?: string;
  age?: number;
  gender?: string;
}): Promise<User> {
  const { data } = await api.post<ApiResponse<User>>('/auth/register', req);
  return data.data;
}

export async function verifyEmail(token: string): Promise<void> {
  await api.post('/auth/verify-email', { token });
}

export async function resendVerification(email: string): Promise<void> {
  await api.post('/auth/resend-verification', { email });
}

export async function requestLoginLink(email: string): Promise<void> {
  await api.post('/auth/login-link', { email });
}

export async function consumeLoginLink(token: string): Promise<User> {
  const { data } = await api.post<ApiResponse<User>>('/auth/login-link/consume', { token });
  return data.data;
}

export async function forgotPassword(email: string): Promise<void> {
  await api.post('/auth/forgot-password', { email });
}

export async function resetPassword(req: { token: string; newPassword: string; confirmNewPassword: string }): Promise<void> {
  await api.post('/auth/reset-password', req);
}

export async function logout(): Promise<void> {
  await api.post('/auth/logout');
}

// Periods
export async function getActivePeriod(): Promise<TrackingPeriod | null> {
  const { data } = await api.get<ApiResponse<TrackingPeriod | null>>('/periods/active');
  return data.data;
}

export async function getUserPeriods(): Promise<TrackingPeriod[]> {
  const { data } = await api.get<ApiResponse<TrackingPeriod[]>>('/periods');
  return data.data;
}

export async function createPeriod(req: {
  name: string;
  description?: string;
  startDate: string;
  endDate?: string;
  presetDays?: number;
  habitNames?: string[];
  habits?: { name: string; targetCount?: number }[];
  completeActive?: boolean;
  carryOverHabits?: boolean;
}): Promise<TrackingPeriod> {
  const { data } = await api.post<ApiResponse<TrackingPeriod>>('/periods', req);
  return data.data;
}

export async function completePeriod(periodId: string): Promise<TrackingPeriod> {
  const { data } = await api.post<ApiResponse<TrackingPeriod>>(`/periods/${periodId}/complete`);
  return data.data;
}

export async function deletePeriod(periodId: string): Promise<void> {
  await api.delete(`/periods/${periodId}`);
}

export async function updatePeriod(periodId: string, req: { name?: string; description?: string }): Promise<TrackingPeriod> {
  const { data } = await api.patch<ApiResponse<TrackingPeriod>>(`/periods/${periodId}`, req);
  return data.data;
}

// Habits
export async function createHabit(periodId: string, req: {
  name: string;
  description?: string;
  category?: string;
  effectiveStartDate?: string;
  targetCount?: number;
  checkpoints?: string[];
}): Promise<Habit> {
  const { data } = await api.post<ApiResponse<Habit>>(`/periods/${periodId}/habits`, req);
  return data.data;
}

export async function updateHabit(habitId: string, req: {
  name: string;
  description?: string;
  category?: string;
  displayOrder?: number;
  twoMinuteVersion?: string;
  habitStackCue?: string;
  targetCount?: number;
  checkpoints?: string[];
}): Promise<Habit> {
  const { data } = await api.put<ApiResponse<Habit>>(`/habits/${habitId}`, req);
  return data.data;
}

export async function archiveHabit(habitId: string): Promise<Habit> {
  const { data } = await api.patch<ApiResponse<Habit>>(`/habits/${habitId}/archive`);
  return data.data;
}

export async function reorderHabits(periodId: string, habitIds: string[]): Promise<Habit[]> {
  const { data } = await api.put<ApiResponse<Habit[]>>(`/periods/${periodId}/habits/reorder`, { habitIds });
  return data.data;
}

// Daily Tracking
export async function getDailyChecklist(date?: string): Promise<DailyChecklist> {
  const url = date ? `/tracking/daily?date=${date}` : '/tracking/daily';
  const { data } = await api.get<ApiResponse<DailyChecklist>>(url);
  return data.data;
}

export async function checkHabit(habitId: string, date: string, slot?: number): Promise<DailyChecklist> {
  const { data } = await api.put<ApiResponse<DailyChecklist>>(`/tracking/${habitId}/${date}`, undefined, {
    params: slot !== undefined ? { slot } : undefined,
  });
  return data.data;
}

export async function uncheckHabit(habitId: string, date: string, slot?: number): Promise<DailyChecklist> {
  const { data } = await api.delete<ApiResponse<DailyChecklist>>(`/tracking/${habitId}/${date}`, {
    params: slot !== undefined ? { slot } : undefined,
  });
  return data.data;
}

// Analytics
export async function getGrowthTrajectory(periodId: string): Promise<GrowthPoint[]> {
  const { data } = await api.get<ApiResponse<GrowthPoint[]>>(`/analytics/period/${periodId}/growth`);
  return data.data;
}

export async function getPeriodOverview(periodId: string): Promise<PeriodOverviewAnalytics> {
  const { data } = await api.get<ApiResponse<PeriodOverviewAnalytics>>(`/analytics/period/${periodId}/overview`);
  return data.data;
}

export async function getHabitsAnalytics(periodId: string): Promise<HabitAnalytics[]> {
  const { data } = await api.get<ApiResponse<HabitAnalytics[]>>(`/analytics/period/${periodId}/habits`);
  return data.data;
}

export async function getInsights(periodId: string): Promise<Insight[]> {
  const { data } = await api.get<ApiResponse<Insight[]>>(`/analytics/period/${periodId}/insights`);
  return data.data;
}

// Calendar
// periodId is optional: without it the grid still shows every past run.
export async function getMonthView(periodId: string | undefined, year: number, month: number): Promise<CalendarMonth> {
  const run = periodId ? `periodId=${periodId}&` : '';
  const { data } = await api.get<ApiResponse<CalendarMonth>>(`/calendar/month?${run}year=${year}&month=${month}`);
  return data.data;
}

// User Profile & Settings
export async function getCurrentUser(): Promise<User> {
  const { data } = await api.get<ApiResponse<User>>('/users/me');
  return data.data;
}

export async function updateUser(req: {
  timezone?: string;
  theme?: string;
  fullName?: string;
  age?: number;
  gender?: string;
  currentPassword?: string;
  newPassword?: string;
}): Promise<User> {
  const { data } = await api.patch<ApiResponse<User>>('/users/me', req);
  return data.data;
}

export async function exportUserData(): Promise<Blob> {
  const response = await api.get('/users/me/export', { responseType: 'blob' });
  return response.data;
}

export async function deleteAccount(password: string): Promise<void> {
  await api.delete('/users/me', { data: { password } });
}

// Admin
export async function getAdminStats(): Promise<AdminStats> {
  const { data } = await api.get<ApiResponse<AdminStats>>('/admin/stats');
  return data.data;
}

export async function getAdminUsers(): Promise<AdminUserItem[]> {
  const { data } = await api.get<ApiResponse<AdminUserItem[]>>('/admin/users');
  return data.data;
}

export async function updateUserRole(userId: string, role: string): Promise<void> {
  await api.patch(`/admin/users/${userId}/role`, { role });
}

// Deletes an account straight away. The admin has to type the account's email to confirm.
export async function adminDeleteUser(userId: string, confirmEmail: string): Promise<void> {
  await api.delete(`/admin/users/${userId}`, { data: { confirmEmail } });
}

// Emails each inactive account and deletes it after the notice period unless they sign in.
export async function scheduleUserDeletion(userIds: string[]): Promise<{ scheduled: number; skipped: number }> {
  const { data } = await api.post<ApiResponse<{ scheduled: number; skipped: number }>>('/admin/users/deletion-schedule', { userIds });
  return data.data;
}

export async function cancelUserDeletion(userId: string): Promise<void> {
  await api.delete(`/admin/users/${userId}/deletion-schedule`);
}

// Long-Term Goals & Atomic Habits Coach
export async function getCoachStatus(): Promise<CoachStatus> {
  const { data } = await api.get<ApiResponse<CoachStatus>>('/goals/coach-status');
  return data.data;
}

export async function getGoals(): Promise<LongTermGoal[]> {
  const { data } = await api.get<ApiResponse<LongTermGoal[]>>('/goals');
  return data.data;
}

export async function createGoal(req: {
  title: string;
  description?: string;
  category?: string;
  identityStatement?: string;
  targetDate: string;
}): Promise<LongTermGoal> {
  const { data } = await api.post<ApiResponse<LongTermGoal>>('/goals', req);
  return data.data;
}

export async function regenerateGoalBlueprint(goalId: string): Promise<LongTermGoal> {
  const { data } = await api.post<ApiResponse<LongTermGoal>>(`/goals/${goalId}/regenerate`);
  return data.data;
}

export async function toggleGoalMilestone(goalId: string, milestoneId: string): Promise<LongTermGoal> {
  const { data } = await api.patch<ApiResponse<LongTermGoal>>(`/goals/${goalId}/milestones/${milestoneId}/toggle`);
  return data.data;
}

export async function addGoalMilestone(
  goalId: string,
  req: { title: string; description?: string; targetDate?: string }
): Promise<LongTermGoal> {
  const { data } = await api.post<ApiResponse<LongTermGoal>>(`/goals/${goalId}/milestones`, req);
  return data.data;
}

export async function updateGoalStatus(goalId: string, status: string): Promise<LongTermGoal> {
  const { data } = await api.patch<ApiResponse<LongTermGoal>>(`/goals/${goalId}/status`, { status });
  return data.data;
}

export async function deleteGoal(goalId: string): Promise<void> {
  await api.delete(`/goals/${goalId}`);
}

export async function adoptGoalHabits(
  goalId: string,
  req: {
    suggestedHabitIds: string[];
    mode: 'ADD_TO_ACTIVE_PERIOD' | 'START_NEW_PERIOD';
    periodName?: string;
    presetDays?: number;
    replaceActivePeriod?: boolean;
  }
): Promise<{ addedHabitsCount: number; periodId: string; periodName: string; goal: LongTermGoal }> {
  const { data } = await api.post<
    ApiResponse<{ addedHabitsCount: number; periodId: string; periodName: string; goal: LongTermGoal }>
  >(`/goals/${goalId}/adopt-habits`, req);
  return data.data;
}

/** One-step start: adds the goal's habits to your active period, or opens a new period of that many days. */
export function startGoalTracking(goalId: string, habitIds: string[], hasActivePeriod: boolean, days: number) {
  return adoptGoalHabits(goalId, {
    suggestedHabitIds: habitIds,
    mode: hasActivePeriod ? 'ADD_TO_ACTIVE_PERIOD' : 'START_NEW_PERIOD',
    presetDays: Math.max(7, days),
  });
}

// Daily To-Do & Plan Ahead
export async function getTodos(params?: { date?: string; view?: 'upcoming' | 'overdue' | 'all' }): Promise<TodoTask[]> {
  const search = new URLSearchParams();
  if (params?.date) search.set('date', params.date);
  if (params?.view) search.set('view', params.view);
  const qs = search.toString();
  const { data } = await api.get<ApiResponse<TodoTask[]>>(qs ? `/todos?${qs}` : '/todos');
  return data.data;
}

export async function createTodo(req: {
  title: string;
  notes?: string;
  dueDate?: string;
  scheduledTime?: string;
  priority?: TaskPriority;
  goalId?: string;
}): Promise<TodoTask> {
  const { data } = await api.post<ApiResponse<TodoTask>>('/todos', req);
  return data.data;
}

export async function updateTodo(
  taskId: string,
  req: {
    title?: string;
    notes?: string;
    dueDate?: string;
    scheduledTime?: string;
    priority?: TaskPriority;
    goalId?: string;
    clearGoal?: boolean;
  }
): Promise<TodoTask> {
  const { data } = await api.patch<ApiResponse<TodoTask>>(`/todos/${taskId}`, req);
  return data.data;
}

export async function toggleTodo(taskId: string): Promise<TodoTask> {
  const { data } = await api.patch<ApiResponse<TodoTask>>(`/todos/${taskId}/toggle`);
  return data.data;
}

export async function rescheduleTodo(taskId: string, dueDate: string): Promise<TodoTask> {
  const { data } = await api.patch<ApiResponse<TodoTask>>(`/todos/${taskId}/reschedule`, { dueDate });
  return data.data;
}

export async function carryOverOverdueTodos(targetDate?: string): Promise<{ movedCount: number; targetDate: string }> {
  const { data } = await api.post<ApiResponse<{ movedCount: number; targetDate: string }>>(
    '/todos/carry-over',
    targetDate ? { targetDate } : {}
  );
  return data.data;
}

export async function deleteTodo(taskId: string): Promise<void> {
  await api.delete(`/todos/${taskId}`);
}

export async function deleteTodos(ids: string[]): Promise<number> {
  const { data } = await api.post<ApiResponse<{ deletedCount: number }>>('/todos/bulk-delete', { ids });
  return data.data.deletedCount;
}

// Learning plans
export async function getLearningPlan(goalId: string): Promise<LearningPlan | null> {
  const { data } = await api.get<ApiResponse<LearningPlan | null>>(`/goals/${goalId}/learning-plan`);
  return data.data ?? null;
}

export async function createLearningPlan(
  goalId: string,
  req: { level: string; minutesPerDay: number; learningStyle: string; days: number }
): Promise<LearningPlan> {
  // Live web search and link checks can take a while, so allow up to three minutes.
  const { data } = await api.post<ApiResponse<LearningPlan>>(`/goals/${goalId}/learning-plan`, req, {
    timeout: 180000,
  });
  return data.data;
}

export async function toggleLearningLesson(goalId: string, lessonId: string): Promise<LearningPlan> {
  const { data } = await api.patch<ApiResponse<LearningPlan>>(
    `/goals/${goalId}/learning-plan/lessons/${lessonId}/toggle`
  );
  return data.data;
}

export async function deleteLearningPlan(goalId: string): Promise<void> {
  await api.delete(`/goals/${goalId}/learning-plan`);
}

export async function getTodayLessons(): Promise<TodayLesson[]> {
  const { data } = await api.get<ApiResponse<TodayLesson[]>>('/learning/today');
  return data.data ?? [];
}

// Daily stories
export async function getDailyStory(date: string): Promise<DailyStory | null> {
  const { data } = await api.get<ApiResponse<DailyStory | null>>(`/stories/${date}`);
  return data.data ?? null;
}

export async function createDailyStory(date: string): Promise<DailyStory> {
  const { data } = await api.post<ApiResponse<DailyStory>>(`/stories/${date}`, undefined, { timeout: 90000 });
  return data.data;
}

// Push notifications and reminders
export interface PushConfig {
  enabled: boolean;
  publicKey: string;
}

export interface ReminderSettings {
  enabled: boolean;
  time: string;
  timeZone: string;
  hasDevice: boolean;
  habitEnabled: boolean;
  storyEnabled: boolean;
  storyTime: string;
  lessonEnabled: boolean;
  lessonTime: string;
  prayerEnabled: boolean;
  prayerCity: string | null;
  prayerCountry: string | null;
  taskEnabled: boolean;
  taskDigestTime: string;
  wakeTime: string;
  sleepTime: string;
}

export interface ReminderSaveBody {
  enabled: boolean;
  time: string;
  timeZone: string;
  habitEnabled?: boolean;
  storyEnabled?: boolean;
  storyTime?: string;
  lessonEnabled?: boolean;
  lessonTime?: string;
  prayerEnabled?: boolean;
  prayerCity?: string;
  prayerCountry?: string;
  taskEnabled?: boolean;
  taskDigestTime?: string;
  wakeTime?: string;
  sleepTime?: string;
}

export async function getPushConfig(): Promise<PushConfig> {
  const { data } = await api.get<ApiResponse<PushConfig>>('/push/config');
  return data.data;
}

export async function subscribePush(subscription: PushSubscriptionJSON): Promise<void> {
  await api.post('/push/subscriptions', subscription);
}

export async function unsubscribePush(endpoint: string): Promise<void> {
  await api.delete('/push/subscriptions', { data: { endpoint } });
}

export async function getReminder(): Promise<ReminderSettings> {
  const { data } = await api.get<ApiResponse<ReminderSettings>>('/push/reminder');
  return data.data;
}

export async function saveReminder(body: ReminderSaveBody): Promise<ReminderSettings> {
  const { data } = await api.put<ApiResponse<ReminderSettings>>('/push/reminder', body);
  return data.data;
}

export interface HabitReminder {
  mode: 'OFF' | 'AUTO' | 'CUSTOM';
  customTimes: string[];
  schedule: string[]; // when reminders go off each day
}

// Reminders for one habit. times are only used for CUSTOM.
export async function setHabitReminder(habitId: string, mode: HabitReminder['mode'], times?: string[]): Promise<HabitReminder> {
  const { data } = await api.put<ApiResponse<HabitReminder>>(`/push/habits/${habitId}/reminder`, { mode, times });
  return data.data;
}

export async function sendTestPush(): Promise<void> {
  await api.post('/push/test');
}

// Quit habits (PIN-locked). Habit calls need the vault token from unlock.
export interface QuitStatus {
  hasPin: boolean;
  lockedUntil: string | null;
  pinLength: number | null; // null for older PINs until their next correct unlock
}

export interface QuitUnlock {
  token: string;
  expiresAt: string;
}

export interface QuitSlip {
  id: string;
  date: string;
  note: string | null;
}

export interface QuitHabit {
  id: string;
  name: string;
  why: string | null;
  startedOn: string;
  cleanSince: string;
  daysClean: number;
  longestRun: number;
  totalSlips: number;
  slippedToday: boolean;
  nextMilestone: number | null;
  recentSlips: QuitSlip[];
}

const vault = (token: string) => ({ headers: { 'X-Vault-Token': token } });

export async function getQuitStatus(): Promise<QuitStatus> {
  const { data } = await api.get<ApiResponse<QuitStatus>>('/quit/status');
  return data.data;
}

export async function setQuitPin(pin: string): Promise<QuitUnlock> {
  const { data } = await api.post<ApiResponse<QuitUnlock>>('/quit/pin', { pin });
  return data.data;
}

export async function unlockQuit(pin: string): Promise<QuitUnlock> {
  const { data } = await api.post<ApiResponse<QuitUnlock>>('/quit/unlock', { pin });
  return data.data;
}

export async function resetQuitPin(password: string, newPin: string): Promise<QuitUnlock> {
  const { data } = await api.post<ApiResponse<QuitUnlock>>('/quit/pin/reset', { password, newPin });
  return data.data;
}

export async function getQuitHabits(token: string, today: string): Promise<QuitHabit[]> {
  const { data } = await api.get<ApiResponse<QuitHabit[]>>('/quit/habits', { ...vault(token), params: { today } });
  return data.data;
}

export async function createQuitHabit(
  token: string,
  req: { name: string; why?: string; startedOn?: string }
): Promise<QuitHabit> {
  const { data } = await api.post<ApiResponse<QuitHabit>>('/quit/habits', req, vault(token));
  return data.data;
}

export async function archiveQuitHabit(token: string, habitId: string): Promise<void> {
  await api.delete(`/quit/habits/${habitId}`, vault(token));
}

export async function logQuitSlip(
  token: string,
  habitId: string,
  req: { date: string; note?: string; today: string }
): Promise<QuitHabit> {
  const { data } = await api.post<ApiResponse<QuitHabit>>(`/quit/habits/${habitId}/slips`, req, vault(token));
  return data.data;
}

export async function deleteQuitSlip(token: string, slipId: string, today: string): Promise<QuitHabit> {
  const { data } = await api.delete<ApiResponse<QuitHabit>>(`/quit/slips/${slipId}`, { ...vault(token), params: { today } });
  return data.data;
}

// LOCKIN Awards: every habit run, newest first, with its trophy.
export interface Rank {
  xp: number;
  rank: number; // ladder position from 0 (Novice)
  rankName: string;
  nextRank: number | null;
  nextRankName: string | null;
  nextRankXp: number | null;
  rankStartXp: number;
  todayXp: number;
  seenRank: number;
}

export async function getRank(): Promise<Rank> {
  const { data } = await api.get<ApiResponse<Rank>>('/rank');
  return data.data;
}

export async function markRankSeen(rank: number): Promise<void> {
  await api.post('/rank/seen', { rank });
}

export async function getAwards(): Promise<RunAward[]> {
  const { data } = await api.get<ApiResponse<RunAward[]>>('/awards');
  return data.data;
}

export async function markAwardSeen(periodId: string): Promise<void> {
  await api.post('/awards/seen', { periodId });
}
