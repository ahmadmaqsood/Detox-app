import type { DailyProgressEntry, Mode } from './types';
import type { RiskLevel } from './riskEngine';
import { calculateRisk } from './riskEngine';
import {
  getMode,
  getMetrics,
  getTodayHabits,
  getGlobalStreak,
  getGlobalLongestStreak,
  getEntriesCompletionSummary,
  getRelapseCountsLastTwoWindows,
  getRecentDailyEntries,
  getDetoxEnabled,
  getDetoxStreak,
  getHardMode,
  getHardModeStreak,
  getTopRelapseTrigger,
  getRiskiestRelapseHour,
  getUrgeLogs,
} from './firestoreDatabase';
import { evaluateUserLevel, type UserLevelState } from './userLevel';
import { getCurrentDailyTargets, getDailySnapshotsRange } from './health/healthStorage';

export interface RecentDayHabitSummary {
  date: string;
  completionPercentage: number;
  checkedHabits: number;
  totalHabits: number;
  missedHabits: string[];
}

export interface HabitPerformanceSummary {
  name: string;
  completedDays: number;
  missedDays: number;
  completionRate: number;
  recentStreak: number;
}

export interface RecentUrgeSummary {
  date: string;
  intensity: number;
  triggerTag: string;
  note?: string;
}

export type UserContext = UserLevelState & {
  currentMode: Mode;
  streak: number;
  longestStreak: number;
  detoxEnabled: boolean;
  detoxStreak: number;
  hardModeEnabled: boolean;
  hardModeStreak: number;
  screenTime: number;
  sleepMinutes: number;
  steps: number;
  waterGlasses: number;
  deepWorkMinutes: number;
  dietKcalEaten?: number;
  dietKcalTarget?: number;
  dietProteinG?: number;
  dietProteinTargetG?: number;
  dietWaterMl?: number;
  moodRating?: string;
  energyRating?: string;
  riskLevel: RiskLevel;
  riskScore: number;
  completedHabits: string[];
  missedHabits: string[];
  totalHabits: number;
  completionRate: number;
  timeOfDay: 'morning' | 'afternoon' | 'evening' | 'night';
  topRelapseTrigger: { tag: string; count: number } | null;
  riskiestRelapseHour: { hour: number; count: number } | null;
  recentUrges: RecentUrgeSummary[];
  recentDaysSummary: RecentDayHabitSummary[];
  habitPerformance14d: HabitPerformanceSummary[];
};

function getTimeOfDay(): UserContext['timeOfDay'] {
  const h = new Date().getHours();
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  if (h < 21) return 'evening';
  return 'night';
}

function buildRecentHabitInsights(entries: DailyProgressEntry[]): {
  recentDaysSummary: RecentDayHabitSummary[];
  habitPerformance14d: HabitPerformanceSummary[];
} {
  // Sort ascending by date (oldest -> newest)
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));

  // Last 7 days daily breakdown (most recent first for readability)
  const recentDaysSummary: RecentDayHabitSummary[] = sorted
    .slice(-7)
    .reverse()
    .map((day) => {
      const habitsArr = Array.isArray(day.habits) ? day.habits : [];
      const missed = habitsArr
        .filter((h) => !h.completed)
        .map((h) => h.name);
      return {
        date: day.date,
        completionPercentage: day.completionPercentage ?? 0,
        checkedHabits: day.checkedHabits ?? 0,
        totalHabits: day.totalHabits ?? habitsArr.length,
        missedHabits: missed,
      };
    });

  // Aggregate per-habit performance over all fetched days (up to 14 days)
  const statsMap = new Map<
    string,
    { completedDays: number; missedDays: number; history: boolean[] }
  >();

  for (const day of sorted) {
    if (!Array.isArray(day.habits)) continue;
    for (const h of day.habits) {
      const entry = statsMap.get(h.name) ?? {
        completedDays: 0,
        missedDays: 0,
        history: [],
      };
      if (h.completed) {
        entry.completedDays += 1;
        entry.history.push(true);
      } else {
        entry.missedDays += 1;
        entry.history.push(false);
      }
      statsMap.set(h.name, entry);
    }
  }

  const habitPerformance14d: HabitPerformanceSummary[] = Array.from(
    statsMap.entries(),
  )
    .map(([name, st]) => {
      const total = st.completedDays + st.missedDays;
      let recentStreak = 0;
      for (let i = st.history.length - 1; i >= 0; i--) {
        if (st.history[i]) recentStreak++;
        else break;
      }
      return {
        name,
        completedDays: st.completedDays,
        missedDays: st.missedDays,
        completionRate: total > 0 ? Math.round((st.completedDays / total) * 100) : 0,
        recentStreak,
      };
    })
    // Put most-missed / lowest completion habits first so AI spots weak areas immediately
    .sort((a, b) => b.missedDays - a.missedDays || a.completionRate - b.completionRate);

  return { recentDaysSummary, habitPerformance14d };
}

export async function getUserContext(): Promise<UserContext> {
  const [
    mode,
    metrics,
    habits,
    streak,
    longest,
    summary,
    relWin,
    recentEntries,
    detoxEnabled,
    detoxStreak,
    hardModeEnabled,
    hardModeStreak,
    topRelapseTrigger,
    riskiestRelapseHour,
    urgeLogs,
    healthSnaps,
    healthTarget,
  ] = await Promise.all([
    getMode().catch(() => 'normal' as Mode),
    getMetrics().catch(() => null),
    getTodayHabits().catch(() => []),
    getGlobalStreak().catch(() => 0),
    getGlobalLongestStreak().catch(() => 0),
    getEntriesCompletionSummary().catch(() => ({ rate: 0, totalDays: 0 })),
    getRelapseCountsLastTwoWindows().catch(() => ({ last30: 0, prev30: 0 })),
    getRecentDailyEntries(14).catch(() => [] as DailyProgressEntry[]),
    getDetoxEnabled().catch(() => false),
    getDetoxStreak().catch(() => 0),
    getHardMode().catch(() => false),
    getHardModeStreak().catch(() => 0),
    getTopRelapseTrigger().catch(() => null),
    getRiskiestRelapseHour().catch(() => null),
    getUrgeLogs(5).catch(() => []),
    getDailySnapshotsRange(1).catch(() => []),
    getCurrentDailyTargets().catch(() => null),
  ]);

  const screenTime = metrics?.screenTime ?? 0;
  const completed = habits.filter((h) => h.completed === 1);
  const missed = habits.filter((h) => h.completed === 0);

  const risk = calculateRisk({
    screenTime,
    completedHabits: completed,
    totalHabits: habits,
    mode,
    streak,
  });

  const levelState = evaluateUserLevel({
    currentStreak: streak,
    longestStreak: longest,
    consistencyPercent: summary.rate,
    relapsesLast30: relWin.last30,
    relapsesPrev30: relWin.prev30,
  });

  const { recentDaysSummary, habitPerformance14d } =
    buildRecentHabitInsights(recentEntries);

  const recentUrges: RecentUrgeSummary[] = urgeLogs.slice(0, 5).map((u) => ({
    date: u.loggedAt?.slice(0, 10) ?? '',
    intensity: u.intensity,
    triggerTag: u.triggerTag,
    note: u.note || undefined,
  }));

  return {
    ...levelState,
    currentMode: mode,
    streak,
    longestStreak: longest,
    detoxEnabled,
    detoxStreak,
    hardModeEnabled,
    hardModeStreak,
    screenTime,
    sleepMinutes: metrics?.sleepMinutes || healthSnaps?.[0]?.sleepMin || 0,
    steps: metrics?.steps || healthSnaps?.[0]?.steps || 0,
    waterGlasses: metrics?.waterGlasses || Math.round((healthSnaps?.[0]?.waterMl ?? 0) / 250),
    deepWorkMinutes: metrics?.deepWorkMinutes ?? 0,
    dietKcalEaten: healthSnaps?.[0]?.kcal ?? 0,
    dietKcalTarget: healthTarget?.kcal ?? 0,
    dietProteinG: healthSnaps?.[0]?.proteinG ?? 0,
    dietProteinTargetG: healthTarget?.proteinG ?? 0,
    dietWaterMl: healthSnaps?.[0]?.waterMl ?? 0,
    moodRating: metrics?.moodRating,
    energyRating: metrics?.energyRating,
    riskLevel: risk.level,
    riskScore: risk.score,
    completedHabits: completed.map((h) => h.name),
    missedHabits: missed.map((h) => h.name),
    totalHabits: habits.length,
    completionRate:
      habits.length > 0 ? Math.round((completed.length / habits.length) * 100) : 0,
    timeOfDay: getTimeOfDay(),
    topRelapseTrigger,
    riskiestRelapseHour,
    recentUrges,
    recentDaysSummary,
    habitPerformance14d,
  };
}
