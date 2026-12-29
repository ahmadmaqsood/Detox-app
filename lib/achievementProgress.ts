import { addCalendarDays, todayISO } from "@/lib/dateUtils";
import {
  getAllHabits,
  getBodyWeights,
  getDeepWorkSessions,
  getDetoxStreak,
  getDietMealsRange,
  getEntriesCompletionSummary,
  getExerciseEntries,
  getGlobalLongestStreak,
  getGlobalStreak,
  getGoalWeightKg,
  getMetricsRange,
  getRecentDailyEntries,
  getSpiritualChallengesDashboard,
} from "@/lib/firestoreDatabase";
import { MASTER_ACHIEVEMENTS } from "@/lib/seed/masterCatalog";
import {
  computeSpiritualAchievementMetrics,
  type SpiritualAchievementMetrics,
} from "@/lib/spiritual/spiritualStorage";
import type {
  AchievementCategoryTag,
  BodyWeightEntry,
  DailyProgressEntry,
  DeepWorkSession,
  DietMeal,
  DietMealTag,
  ExerciseEntry,
  Habit,
  Metrics,
  SpiritualChallengeDashboard,
} from "@/lib/types";

export interface AchievementProgressItem {
  id: string;
  current: number;
  target: number;
  unit: string;
  pct: number;
  eligible: boolean;
}

export type AchievementProgressMap = Record<string, AchievementProgressItem>;

// ─── Pure Aggregation Helpers ──────────────────────────────────

function countHabitDaysMatching(
  entries: DailyProgressEntry[],
  keywords: string[],
): number {
  const lower = keywords.map((k) => k.toLowerCase());
  const matchedDates = new Set<string>();
  for (const day of entries) {
    if (!Array.isArray(day.habits)) continue;
    const hit = day.habits.some(
      (h) =>
        h.completed &&
        lower.some((kw) => h.name.toLowerCase().includes(kw)),
    );
    if (hit) matchedDates.add(day.date);
  }
  return matchedDates.size;
}

function countPerfectDays(entries: DailyProgressEntry[]): number {
  return entries.filter(
    (e) => e.totalHabits > 0 && e.completionPercentage >= 100,
  ).length;
}

function countGoodDays(entries: DailyProgressEntry[], minPct = 50): number {
  return entries.filter(
    (e) => e.totalHabits > 0 && e.completionPercentage >= minPct,
  ).length;
}

function countActiveWeeksWithWorkouts(
  workouts: ExerciseEntry[],
  minPerWeek: number,
): number {
  const byWeek = new Map<string, Set<string>>();
  for (const w of workouts) {
    if (!w.date) continue;
    const d = new Date(w.date + "T12:00:00");
    if (Number.isNaN(d.getTime())) continue;
    // ISO Monday week key
    const day = d.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + diff);
    const weekKey = d.toISOString().slice(0, 10);
    const set = byWeek.get(weekKey) ?? new Set<string>();
    set.add(w.date);
    byWeek.set(weekKey, set);
  }
  let weeks = 0;
  for (const dates of byWeek.values()) {
    if (dates.size >= minPerWeek) weeks++;
  }
  return weeks;
}

function countMondayWorkouts(workouts: ExerciseEntry[]): number {
  const mondays = new Set<string>();
  for (const w of workouts) {
    if (!w.date) continue;
    const d = new Date(w.date + "T12:00:00");
    if (!Number.isNaN(d.getTime()) && d.getDay() === 1) {
      mondays.add(w.date);
    }
  }
  return mondays.size;
}

function countWorkoutsMatching(
  workouts: ExerciseEntry[],
  keywords: string[],
): number {
  const lower = keywords.map((k) => k.toLowerCase());
  return workouts.filter((w) =>
    lower.some((kw) => (w.type ?? "").toLowerCase().includes(kw)),
  ).length;
}

function findSpiritualStreak(
  dashboard: SpiritualChallengeDashboard[],
  keywords: string[],
): number {
  const lower = keywords.map((k) => k.toLowerCase());
  let best = 0;
  for (const item of dashboard) {
    const text = `${item.slug} ${item.title} ${item.description}`.toLowerCase();
    if (lower.some((kw) => text.includes(kw))) {
      best = Math.max(best, item.streak ?? 0);
    }
  }
  return best;
}

function countDietTagDays(meals: DietMeal[], tag: DietMealTag): number {
  const dates = new Set<string>();
  for (const m of meals) {
    if (Array.isArray(m.tags) && m.tags.includes(tag)) {
      dates.add(m.date);
    }
  }
  return dates.size;
}

function countDietTagMeals(meals: DietMeal[], tag: DietMealTag): number {
  return meals.filter((m) => Array.isArray(m.tags) && m.tags.includes(tag)).length;
}

function countOverloadSessions(workouts: ExerciseEntry[]): number {
  // Count sessions where weightKg strictly increased over previous session of same type
  const chronological = [...workouts]
    .filter((w) => typeof w.weightKg === "number" && w.weightKg > 0)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
  const maxByType = new Map<string, number>();
  let overloads = 0;
  for (const w of chronological) {
    const key = (w.type || "lift").toLowerCase();
    const prevMax = maxByType.get(key);
    if (prevMax !== undefined && (w.weightKg ?? 0) > prevMax) {
      overloads++;
    }
    maxByType.set(key, Math.max(prevMax ?? 0, w.weightKg ?? 0));
  }
  return overloads;
}

function countCategoryHabitDays(
  entries: DailyProgressEntry[],
  habits: Habit[],
  category: AchievementCategoryTag,
): number {
  const ids = new Set(
    habits.filter((h) => h.achievementCategory === category).map((h) => h.id),
  );
  if (ids.size === 0) return 0;
  const dates = new Set<string>();
  for (const day of entries) {
    if (!Array.isArray(day.habits)) continue;
    if (day.habits.some((h) => h.completed && ids.has(h.id))) {
      dates.add(day.date);
    }
  }
  return dates.size;
}

function hasReachedGoalWeight(
  weights: BodyWeightEntry[],
  goalKg: number | null,
): boolean {
  if (goalKg == null || weights.length === 0) return false;
  const sorted = [...weights].sort((a, b) => a.date.localeCompare(b.date));
  const first = sorted[0].kg;
  const latest = sorted[sorted.length - 1].kg;
  // Reached within 0.5 kg or crossed target directionally
  if (Math.abs(latest - goalKg) <= 0.5) return true;
  if (first > goalKg && latest <= goalKg) return true;
  if (first < goalKg && latest >= goalKg) return true;
  return false;
}

// ─── Snapshot Loader & Per-Achievement Computation ─────────────

export interface AchievementStatsSnapshot {
  currentStreak: number;
  longestStreak: number;
  detoxStreak: number;
  totalLoggedDays: number;
  habits: Habit[];
  entries: DailyProgressEntry[];
  metrics: Metrics[];
  deepWorkSessions: DeepWorkSession[];
  exercises: ExerciseEntry[];
  dietMeals: DietMeal[];
  bodyWeights: BodyWeightEntry[];
  goalWeightKg: number | null;
  spiritualDashboard: SpiritualChallengeDashboard[];
  spiritualMetrics?: SpiritualAchievementMetrics;
}

export async function loadAchievementSnapshot(): Promise<AchievementStatsSnapshot> {
  const today = todayISO();
  const from180 = addCalendarDays(today, -180);

  const [
    currentStreak,
    longestStreak,
    detoxStreak,
    summary,
    habits,
    entries,
    metrics,
    deepWorkSessions,
    exercises,
    dietMeals,
    bodyWeights,
    goalWeightKg,
    spiritualDashboard,
    spiritualMetrics,
  ] = await Promise.all([
    getGlobalStreak().catch(() => 0),
    getGlobalLongestStreak().catch(() => 0),
    getDetoxStreak().catch(() => 0),
    getEntriesCompletionSummary().catch(() => ({ total: 0, done: 0, rate: 0 })),
    getAllHabits().catch(() => [] as Habit[]),
    getRecentDailyEntries(60).catch(() => [] as DailyProgressEntry[]),
    getMetricsRange(from180, today).catch(() => [] as Metrics[]),
    getDeepWorkSessions().catch(() => [] as DeepWorkSession[]),
    getExerciseEntries(from180, today).catch(() => [] as ExerciseEntry[]),
    getDietMealsRange(from180, today).catch(() => [] as DietMeal[]),
    getBodyWeights(from180, today).catch(() => [] as BodyWeightEntry[]),
    getGoalWeightKg().catch(() => null),
    getSpiritualChallengesDashboard(today).catch(
      () => [] as SpiritualChallengeDashboard[],
    ),
    computeSpiritualAchievementMetrics(today).catch(() => undefined),
  ]);

  return {
    currentStreak,
    longestStreak,
    detoxStreak,
    totalLoggedDays: summary.total,
    habits,
    entries,
    metrics,
    deepWorkSessions,
    exercises,
    dietMeals,
    bodyWeights,
    goalWeightKg,
    spiritualDashboard,
    spiritualMetrics,
  };
}

/**
 * Single source of truth for per-achievement progress & unlock eligibility
 * across all 60 achievements (Mental, Spiritual, Physical, Discipline, Gym, Diet).
 */
export function evaluateAchievementProgress(
  s: AchievementStatsSnapshot,
): AchievementProgressMap {
  const bestStreak = Math.max(s.currentStreak, s.longestStreak);

  // Precomputed real metrics
  const completedFocusSessions = s.deepWorkSessions.filter(
    (sess) => sess.status === "completed" && sess.actualMinutes >= 20,
  ).length;
  const moodCheckinDays = s.metrics.filter((m) => !!m.moodRating).length;
  const lowScreenDays = s.metrics.filter(
    (m) => m.screenTime > 0 && m.screenTime <= 120,
  ).length;

  const steps5kDays = s.metrics.filter((m) => (m.steps ?? 0) >= 5000).length;
  const steps10kDays = s.metrics.filter((m) => (m.steps ?? 0) >= 10000).length;
  const hydrationDays = s.metrics.filter((m) => (m.waterGlasses ?? 0) >= 8).length;
  const sleep7hDays = s.metrics.filter((m) => (m.sleepMinutes ?? 0) >= 420).length;
  const stretchDays = s.metrics.filter(
    (m) => (m.stretchingMinutes ?? 0) >= 5,
  ).length;
  const sunDays = s.metrics.filter((m) => (m.outdoorMinutes ?? 0) >= 10).length;
  const cardioSessions =
    countWorkoutsMatching(s.exercises, [
      "run",
      "cardio",
      "cycle",
      "bike",
      "swim",
      "skip",
      "hiit",
      "jog",
    ]) + s.metrics.filter((m) => (m.workoutMinutes ?? 0) >= 20).length;

  // Diet meal aggregates
  const mealsByDate = new Map<string, DietMeal[]>();
  for (const meal of s.dietMeals) {
    const arr = mealsByDate.get(meal.date) ?? [];
    arr.push(meal);
    mealsByDate.set(meal.date, arr);
  }
  const dietLoggedDays = mealsByDate.size;
  let cleanDietDays = 0;
  let noOvereatingMeals = 0;
  for (const meals of mealsByDate.values()) {
    if (meals.length > 0 && meals.every((m) => m.quality === "healthy")) {
      cleanDietDays++;
    }
    noOvereatingMeals += meals.filter((m) => m.overeating === 0).length;
  }

  // Gym aggregates
  const totalWorkouts = s.exercises.length;
  const gymWeeks3x = countActiveWeeksWithWorkouts(s.exercises, 3);
  const mondayWorkouts = countMondayWorkouts(s.exercises);
  const prWorkouts = s.exercises.filter((w) => w.isPR === true).length;
  const overloadWorkouts = countOverloadSessions(s.exercises);
  const legWorkouts = countWorkoutsMatching(s.exercises, [
    "leg",
    "squat",
    "lower",
  ]);
  const pushPullWorkouts = countWorkoutsMatching(s.exercises, [
    "push",
    "pull",
    "chest",
    "back",
    "upper",
    "arm",
    "shoulder",
  ]);

  // Custom-tagged habit days per achievement category
  const mentalCatDays = countCategoryHabitDays(s.entries, s.habits, "mental");
  const spiritualCatDays = countCategoryHabitDays(s.entries, s.habits, "spiritual");
  const physicalCatDays = countCategoryHabitDays(s.entries, s.habits, "physical");
  const disciplineCatDays = countCategoryHabitDays(s.entries, s.habits, "discipline");
  const dietCatDays = countCategoryHabitDays(s.entries, s.habits, "diet");

  // Perfect & good habit days
  const perfectDays = countPerfectDays(s.entries);
  const goodHabitDays = Math.max(countGoodDays(s.entries, 50), s.totalLoggedDays);

  // Per-ID real metric resolver
  const rawCurrentById: Record<string, number> = {
    // ─── MENTAL ─────────────────────────────────────────────
    mental_01: Math.max(
      countHabitDaysMatching(s.entries, ["meditat", "breath", "mindful"]),
      s.currentStreak,
    ),
    mental_02: countHabitDaysMatching(s.entries, ["gratitude", "journal", "thank"]),
    mental_03: countHabitDaysMatching(s.entries, ["journal", "dump", "reflect", "write"]),
    mental_04: completedFocusSessions,
    mental_05: countHabitDaysMatching(s.entries, ["read", "book", "page"]),
    mental_06: moodCheckinDays,
    mental_07: Math.max(
      countHabitDaysMatching(s.entries, ["affirm", "mindset", "journal"]),
      moodCheckinDays,
    ),
    mental_08: Math.max(
      lowScreenDays,
      countHabitDaysMatching(s.entries, ["no screen", "no phone", "sunset", "sleep"]),
    ),
    mental_09: countHabitDaysMatching(s.entries, ["learn", "study", "course", "skill"]),
    mental_10: Math.max(bestStreak, mentalCatDays),

    // ─── SPIRITUAL ──────────────────────────────────────────
    spiritual_01: Math.max(
      countHabitDaysMatching(s.entries, ["fajr"]),
      findSpiritualStreak(s.spiritualDashboard, ["fajr"]),
      s.spiritualMetrics?.fajrDays ?? 0,
    ),
    spiritual_02: Math.max(
      countHabitDaysMatching(s.entries, ["5 prayer", "salah", "namaz"]),
      findSpiritualStreak(s.spiritualDashboard, ["salah", "prayer", "five"]) > 0
        ? 1
        : 0,
      s.spiritualMetrics?.allFivePrayerDays ?? 0,
    ),
    spiritual_03: Math.max(
      countHabitDaysMatching(s.entries, ["salah", "prayer", "namaz"]),
      findSpiritualStreak(s.spiritualDashboard, ["salah", "prayer"]),
      spiritualCatDays,
      s.spiritualMetrics?.anyPrayerDays ?? 0,
    ),
    spiritual_04: Math.max(
      countHabitDaysMatching(s.entries, ["quran", "tilawat"]),
      findSpiritualStreak(s.spiritualDashboard, ["quran"]),
      s.spiritualMetrics?.quranDays ?? 0,
    ),
    spiritual_05: Math.max(
      countHabitDaysMatching(s.entries, ["dhikr", "zikr", "tasbih"]),
      findSpiritualStreak(s.spiritualDashboard, ["dhikr", "zikr"]),
      s.spiritualMetrics?.tasbihDays ?? 0,
    ),
    spiritual_06: Math.max(
      countHabitDaysMatching(s.entries, ["azkar", "adhkar"]),
      findSpiritualStreak(s.spiritualDashboard, ["azkar", "adhkar"]),
      s.spiritualMetrics?.adhkarDays ?? 0,
    ),
    spiritual_07: Math.max(
      countHabitDaysMatching(s.entries, ["jummah", "kahf", "friday"]),
      findSpiritualStreak(s.spiritualDashboard, ["jummah", "kahf"]),
      s.spiritualMetrics?.alKahfFridays ?? 0,
    ),
    spiritual_08: Math.max(
      countHabitDaysMatching(s.entries, ["tahajjud", "qiyam"]),
      findSpiritualStreak(s.spiritualDashboard, ["tahajjud"]),
      s.spiritualMetrics?.tahajjudNights ?? 0,
    ),
    spiritual_09: Math.max(
      countHabitDaysMatching(s.entries, ["sadaqah", "charity"]),
      findSpiritualStreak(s.spiritualDashboard, ["sadaqah", "charity"]),
      s.spiritualMetrics?.sadaqahDays ?? 0,
    ),
    spiritual_10: Math.max(
      countHabitDaysMatching(s.entries, ["fast", "roza", "sawm"]),
      findSpiritualStreak(s.spiritualDashboard, ["fast"]),
      s.spiritualMetrics?.fastingDays ?? 0,
    ),

    // ─── PHYSICAL ───────────────────────────────────────────
    physical_01: Math.max(
      steps5kDays,
      countHabitDaysMatching(s.entries, ["walk", "step"]),
    ),
    physical_02: steps10kDays,
    physical_03: Math.max(
      hydrationDays,
      countHabitDaysMatching(s.entries, ["water", "hydrat"]),
    ),
    physical_04: Math.max(
      sleep7hDays,
      countHabitDaysMatching(s.entries, ["sleep"]),
    ),
    physical_05: Math.max(
      stretchDays,
      countHabitDaysMatching(s.entries, ["stretch", "mobility", "yoga"]),
    ),
    physical_06: Math.max(
      sunDays,
      countHabitDaysMatching(s.entries, ["sun", "outdoor", "morning walk"]),
    ),
    physical_07: Math.max(
      cleanDietDays,
      countHabitDaysMatching(s.entries, ["clean", "healthy", "no junk"]),
    ),
    physical_08: cardioSessions,
    physical_09: countHabitDaysMatching(s.entries, ["stair", "walk"]),
    physical_10: Math.max(
      bestStreak,
      physicalCatDays,
      s.metrics.filter((m) => (m.steps ?? 0) > 0 || (m.workoutMinutes ?? 0) > 0).length,
    ),

    // ─── DISCIPLINE ─────────────────────────────────────────
    discipline_01: Math.max(
      countHabitDaysMatching(s.entries, ["wake", "early", "alarm", "fajr"]),
      s.currentStreak,
    ),
    discipline_02: countHabitDaysMatching(s.entries, ["bed", "tidy", "room"]),
    discipline_03: countHabitDaysMatching(s.entries, ["plan", "tomorrow", "top 3"]),
    discipline_04: countHabitDaysMatching(s.entries, ["cold shower", "cold"]),
    discipline_05: perfectDays,
    discipline_06: completedFocusSessions,
    discipline_07: Math.max(
      countHabitDaysMatching(s.entries, ["phone-free", "no phone", "meal"]),
      s.detoxStreak,
    ),
    discipline_08: countHabitDaysMatching(s.entries, ["budget", "expense", "money"]),
    discipline_09: Math.max(s.detoxStreak, goodHabitDays),
    discipline_10: Math.max(bestStreak, disciplineCatDays),

    // ─── GYM ────────────────────────────────────────────────
    gym_01: totalWorkouts,
    gym_02: gymWeeks3x,
    gym_03: Math.max(
      countWorkoutsMatching(s.exercises, ["warm", "stretch"]),
      totalWorkouts,
    ),
    gym_04: Math.max(
      prWorkouts,
      countWorkoutsMatching(s.exercises, ["pr", "strength", "lift", "gym"]),
    ),
    gym_05: legWorkouts,
    gym_06: pushPullWorkouts,
    gym_07: Math.max(
      countDietTagDays(s.dietMeals, "hasProtein"),
      countHabitDaysMatching(s.entries, ["protein"]),
      cleanDietDays,
    ),
    gym_08: mondayWorkouts,
    gym_09: Math.max(
      overloadWorkouts,
      countWorkoutsMatching(s.exercises, ["overload", "strength", "gym", "lift"]),
    ),
    gym_10: totalWorkouts,

    // ─── DIET ───────────────────────────────────────────────
    diet_01: Math.max(
      countDietTagDays(s.dietMeals, "sugarFree"),
      countHabitDaysMatching(s.entries, ["sugar", "no sweet", "no junk"]),
      cleanDietDays,
      dietCatDays,
    ),
    diet_02: Math.max(
      countDietTagDays(s.dietMeals, "noSoda"),
      countHabitDaysMatching(s.entries, ["soda", "soft drink", "no junk"]),
      cleanDietDays,
    ),
    diet_03: Math.max(
      countDietTagDays(s.dietMeals, "hasProtein"),
      countHabitDaysMatching(s.entries, ["protein"]),
      cleanDietDays,
    ),
    diet_04: Math.max(
      countDietTagDays(s.dietMeals, "hasVeggies"),
      countHabitDaysMatching(s.entries, ["veggie", "salad", "green"]),
      cleanDietDays,
    ),
    diet_05: Math.max(
      countDietTagDays(s.dietMeals, "hasFruit"),
      countHabitDaysMatching(s.entries, ["fruit"]),
      cleanDietDays,
    ),
    diet_06: Math.max(
      countDietTagDays(s.dietMeals, "waterBeforeMeal"),
      countHabitDaysMatching(s.entries, ["water"]),
      hydrationDays,
    ),
    diet_07: Math.max(
      countDietTagMeals(s.dietMeals, "sunnahThirds"),
      noOvereatingMeals,
    ),
    diet_08: Math.max(
      countDietTagDays(s.dietMeals, "homeCooked"),
      countHabitDaysMatching(s.entries, ["cook", "home", "no junk"]),
      cleanDietDays,
    ),
    diet_09: dietLoggedDays,
    diet_10: hasReachedGoalWeight(s.bodyWeights, s.goalWeightKg) ? 1 : 0,
  };

  const result: AchievementProgressMap = {};
  for (const seed of MASTER_ACHIEVEMENTS) {
    const target = Math.max(1, seed.target);
    const current = Math.max(0, rawCurrentById[seed.id] ?? 0);
    const pct = Math.min(100, Math.round((current / target) * 100));
    result[seed.id] = {
      id: seed.id,
      current,
      target,
      unit: seed.unit,
      pct,
      eligible: current >= target,
    };
  }
  return result;
}

export async function computeAllAchievementProgress(): Promise<{
  snapshot: AchievementStatsSnapshot;
  progressMap: AchievementProgressMap;
}> {
  const snapshot = await loadAchievementSnapshot();
  const progressMap = evaluateAchievementProgress(snapshot);
  return { snapshot, progressMap };
}

