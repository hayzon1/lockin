export type Theme = 'dark' | 'light' | 'system';

export type PeriodStatus = 'ACTIVE' | 'COMPLETED' | 'ARCHIVED';

export type UserRole = 'USER' | 'ADMIN';

export interface User {
  id: string;
  email: string;
  emailVerified: boolean;
  timezone: string;
  theme: Theme;
  fullName?: string | null;
  age?: number | null;
  gender?: string | null;
  role: UserRole;
}

export interface SessionResponse {
  authenticated: boolean;
  user: User | null;
}

export interface Habit {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  displayOrder: number;
  effectiveStartDate: string;
  archived: boolean;
  goalId?: string | null;
  goalTitle?: string | null;
  twoMinuteVersion?: string | null;
  habitStackCue?: string | null;
  targetCount?: number;
  checkpoints?: string[];
}

export interface TrackingPeriod {
  id: string;
  name: string;
  description: string | null;
  startDate: string;
  endDate: string;
  status: PeriodStatus;
  totalDays: number;
  daysElapsed: number;
  daysRemaining: number;
  habits: Habit[];
  createdAt: string;
  updatedAt: string;
}

export interface DailyChecklistItem {
  habitId: string;
  name: string;
  description: string | null;
  category: string | null;
  displayOrder: number;
  completed: boolean;
  completedAt: string | null;
  goalId?: string | null;
  goalTitle?: string | null;
  twoMinuteVersion?: string | null;
  habitStackCue?: string | null;
  /** Ticks needed for the day. 1 for most habits, 5 for the daily prayers. */
  targetCount: number;
  /** Which ticks are done (slot numbers starting at 0). Used when targetCount is more than 1. */
  doneSlots: number[];
  /** Names of the ticks, for example Fajr, Dhuhr, Asr, Maghrib, Isha. */
  checkpoints: string[];
  /** Reminders: OFF, AUTO (spread across the waking day) or CUSTOM (reminderTimes). */
  reminderMode?: 'OFF' | 'AUTO' | 'CUSTOM';
  reminderTimes?: string[];
}

export interface DailyChecklist {
  date: string;
  dayOfWeek: string;
  periodId: string | null;
  periodName: string | null;
  habits: DailyChecklistItem[];
  eligibleCount: number;
  completedCount: number;
  completionPercentage: number | null;
}

export interface GrowthPoint {
  date: string;
  dayOfWeek: string;
  eligibleCount: number;
  completedCount: number;
  completionPercentage: number | null;
  future: boolean;
  elapsed: boolean;
}

export interface PeriodOverviewAnalytics {
  totalHabits: number;
  totalPossibleCompletions: number;
  actualCompletedEntries: number;
  overallCompletionPercentage: number | null;
  averageDailyCompletion: number | null;
  currentStreak: number;
  longestStreak: number;
  bestPerformingDay: string | null;
  bestPerformingDayPercentage: number | null;
  mostConsistentHabit: string | null;
  leastConsistentHabit: string | null;
}

export interface HabitAnalytics {
  habitId: string;
  name: string;
  category: string | null;
  totalCompletions: number;
  eligibleDays: number;
  completionPercentage: number | null;
  currentStreak: number;
  longestStreak: number;
  completionDates: string[];
}

export interface Insight {
  type: 'POSITIVE' | 'NEUTRAL' | 'TIP';
  title: string;
  description: string;
}

export interface CalendarDay {
  date: string;
  dayOfMonth: number;
  inPeriod: boolean;
  eligibleCount: number;
  completedCount: number;
  completionPercentage: number | null;
  intensity: number;
  future: boolean;
  today: boolean;
}

export interface CalendarMonth {
  year: number;
  month: number;
  monthName: string;
  periodId: string | null;
  periodName: string | null;
  days: CalendarDay[];
}

// One habit run and its trophy. The run's length picks the trophy; it is earned when
// the run's last day is over with an overall completion of at least 50%.
export interface RunAward {
  periodId: string;
  periodName: string;
  status: PeriodStatus;
  startDate: string;
  endDate: string;
  totalDays: number;
  tier: number | null; // 7, 14, 21, 30, 60 or 90; null for runs under 7 days
  score: number | null; // overall completion so far, as Analytics shows it
  over: boolean;
  earned: boolean;
  daysLeft: number;
  seen: boolean;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message: string | null;
}

export interface AdminStats {
  totalUsers: number;
  verifiedUsers: number;
  totalPeriods: number;
  activePeriods: number;
  totalHabitCompletions: number;
  overallPlatformCompletionPercentage: number | null;
  genderDistribution: Record<string, number>;
  averageAge: number | null;
}

export interface AdminUserItem {
  id: string;
  email: string;
  fullName: string | null;
  age: number | null;
  gender: string | null;
  role: UserRole;
  emailVerified: boolean;
  createdAt: string;
  activePeriodName: string | null;
  activePeriodDays: number | null;
  totalHabitsCount: number;
  totalCompletionsCount: number;
  currentStreak: number;
  lastActiveAt: string | null;
  deletionScheduledAt: string | null;
}

export type GoalStatus = 'ACTIVE' | 'COMPLETED' | 'ARCHIVED';

export interface GoalMilestone {
  id: string;
  title: string;
  description: string | null;
  targetDate: string | null;
  displayOrder: number;
  completed: boolean;
  completedAt: string | null;
}

export interface GoalSuggestedHabit {
  id: string;
  name: string;
  twoMinuteVersion: string | null;
  habitStackCue: string | null;
  category: string | null;
  whyItWorks: string | null;
  displayOrder: number;
  adopted: boolean;
}

export interface LongTermGoal {
  id: string;
  title: string;
  description: string | null;
  category: string;
  identityStatement: string | null;
  targetDate: string;
  daysRemaining: number;
  status: GoalStatus;
  aiProvider: 'GEMINI' | 'BUILT_IN' | string;
  roadmapSummary: string | null;
  milestones: GoalMilestone[];
  suggestedHabits: GoalSuggestedHabit[];
  linkedHabitsCount: number;
  identityVotesCount: number;
  progressPercentage: number;
  createdAt: string;
  updatedAt: string;
}

export interface CoachStatus {
  aiEnabled: boolean;
  activeProvider: 'GEMINI' | 'BUILT_IN';
}

export type TaskPriority = 'HIGH' | 'MEDIUM' | 'LOW';

export interface TodoTask {
  id: string;
  title: string;
  notes: string | null;
  dueDate: string;
  scheduledTime: string | null;
  priority: TaskPriority;
  completed: boolean;
  completedAt: string | null;
  goalId: string | null;
  goalTitle: string | null;
  displayOrder: number;
  createdAt: string;
  updatedAt: string;
}

export type LessonType = 'READ' | 'VIDEO' | 'PRACTICE';

export interface LearningLesson {
  id: string;
  dayNumber: number;
  title: string;
  description: string | null;
  resourceTitle: string | null;
  resourceUrl: string | null;
  resourceType: LessonType;
  durationMinutes: number;
  completed: boolean;
}

export interface LearningPlan {
  id: string;
  goalId: string;
  level: string;
  minutesPerDay: number;
  learningStyle: string;
  totalDays: number;
  startDate: string;
  summary: string | null;
  provider: 'GEMINI' | 'BUILT_IN';
  completedCount: number;
  currentDay: number;
  lessons: LearningLesson[];
}

export interface TodayLesson {
  goalId: string;
  goalTitle: string;
  day: number;
  totalDays: number;
  completedCount: number;
  lesson: LearningLesson;
}

export interface DailyStory {
  date: string;
  headline: string;
  body: string;
  provider: string;
  habitsDone: number;
  habitsTotal: number;
  tasksDone: number;
  tasksTotal: number;
  doneItems: string[];
}
