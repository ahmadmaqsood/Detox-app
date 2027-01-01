import { addCalendarDays, toLocalISO, todayISO } from "@/lib/dateUtils";
import {
  getAllHabits,
  getBodyWeights,
  getDeepWorkSessions,
  getDetoxStreak,
  getDietMealsRange,
  getExerciseEntries,
  getGlobalLongestStreak,
  getGlobalStreak,
  getGoalWeightKg,
  getMetricsRange,
  getRecentDailyEntries,
} from "@/lib/firestoreDatabase";
import {
  getAllMeals,
  getAllWeightLogs,
  getAllWorkouts,
  getCurrentDailyTargets,
  getHealthProfile,
} from "@/lib/health/healthStorage";
import type { MealRecord, WorkoutRecord } from "@/lib/health/types";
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

/**
 * Days a habit made for exactly this was done. Whole words only: "home" in "Help at home"
 * or "fast" in "Breakfast" must not earn a badge.
 */
function countHabitDaysMatching(entries: DailyProgressEntry[], name: RegExp): number {
  const days = new Set<string>();
  for (const day of entries) {
    if (!Array.isArray(day.habits)) continue;
    if (day.habits.some((h) => h.completed && name.test(h.name.toLowerCase()))) days.add(day.date);
  }
  return days.size;
}

function countDays<T>(items: T[], dateOf: (item: T) => string | null | undefined): number {
  return new Set(items.map(dateOf).filter(Boolean)).size;
}

function countPerfectDays(entries: DailyProgressEntry[]): number {
  return entries.filter(
    (e) => e.totalHabits > 0 && e.completionPercentage >= 100,
  ).length;
}

function countActiveWeeksWithWorkouts(
  workouts: { date: string }[],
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
    const weekKey = toLocalISO(d);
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

function countMondayWorkouts(workouts: { date: string }[]): number {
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

/** The weight moved from the first log to the goal. Setting a goal you already have doesn't count. */
function hasReachedGoalWeight(weights: { date: string; kg: number }[], goalKg: number | null): boolean {
  if (!goalKg || weights.length < 2) return false;
  const sorted = [...weights].sort((a, b) => a.date.localeCompare(b.date));
  const first = sorted[0].kg;
  const latest = sorted[sorted.length - 1].kg;
  if (Math.abs(first - goalKg) <= 0.5) return false;
  return Math.abs(latest - goalKg) <= 0.5 || (first > goalKg ? latest <= goalKg : latest >= goalKg);
}

/** Workouts from Fitness, older ones, and days known only from the synced daily totals. */
function collectWorkouts(s: AchievementStatsSnapshot): Workout[] {
  const list: Workout[] = [
    ...s.fitnessWorkouts.map((w) => ({ date: w.localDate, type: w.type, minutes: w.minutes })),
    // Two-minute push-ups from Urge Mode aren't a workout
    ...s.exercises
      .filter((w) => w.durationMinutes >= MIN_WORKOUT_MINUTES)
      .map((w) => ({ date: w.date, type: w.type.toLowerCase(), minutes: w.durationMinutes })),
  ];
  const known = new Set(list.map((w) => w.date));
  for (const m of s.metrics) {
    const minutes = m.workoutMinutes ?? 0;
    if (minutes >= MIN_WORKOUT_MINUTES && !known.has(m.date)) list.push({ date: m.date, type: "", minutes });
  }
  return list;
}

const MIN_WORKOUT_MINUTES = 5;
const MIN_MEAL_PROTEIN_G = 15;
const FRUIT = /\b(fruits?|apples?|bananas?|oranges?|mango(es)?|strawberr(y|ies)|grapes?|guavas?|melons?|watermelons?|dates?|papayas?|pears?|peach(es)?|kinnow|pomegranates?)\b/;
const VEGGIES = /\b(vegetables?|veggies?|sabz[iy]|salads?|spinach|palak|carrots?|cucumbers?|cabbage|cauliflower|gobi|peas|beans|broccoli|okra|bhindi|tomato(es)?)\b/;

/** "Namaz" or "5 prayers", not "Fajr namaz". */
const ALL_PRAYERS = /^(?!.*\b(faj[ae]?r|dhuhr|zuhr|zohar|asr|mag\w*rib|isha|jumm?u?'?ah|taraweeh|tahajjud|nafl)\b).*\b(namaz|salah|salat|prayers?)\b/;

type Workout = { date: string; type: string; minutes: number };

// ─── Snapshot Loader & Per-Achievement Computation ─────────────

export interface AchievementStatsSnapshot {
  currentStreak: number;
  longestStreak: number;
  detoxStreak: number;
  habits: Habit[];
  entries: DailyProgressEntry[];
  metrics: Metrics[];
  deepWorkSessions: DeepWorkSession[];
  exercises: ExerciseEntry[];
  fitnessWorkouts: WorkoutRecord[];
  meals: MealRecord[];
  proteinGoalG: number;
  dietMeals: DietMeal[];
  bodyWeights: { date: string; kg: number }[];
  goalWeightKg: number | null;
  spiritualMetrics?: SpiritualAchievementMetrics;
}

export async function loadAchievementSnapshot(): Promise<AchievementStatsSnapshot> {
  const today = todayISO();
  const from180 = addCalendarDays(today, -180);

  const [
    currentStreak,
    longestStreak,
    detoxStreak,
    habits,
    entries,
    metrics,
    deepWorkSessions,
    exercises,
    dietMeals,
    oldWeights,
    oldGoalKg,
    spiritualMetrics,
    fitnessWorkouts,
    meals,
    weightLogs,
    healthProfile,
    dailyTargets,
  ] = await Promise.all([
    getGlobalStreak().catch(() => 0),
    getGlobalLongestStreak().catch(() => 0),
    getDetoxStreak().catch(() => 0),
    getAllHabits().catch(() => [] as Habit[]),
    getRecentDailyEntries(60).catch(() => [] as DailyProgressEntry[]),
    getMetricsRange(from180, today).catch(() => [] as Metrics[]),
    getDeepWorkSessions().catch(() => [] as DeepWorkSession[]),
    getExerciseEntries(from180, today).catch(() => [] as ExerciseEntry[]),
    getDietMealsRange(from180, today).catch(() => [] as DietMeal[]),
    getBodyWeights(from180, today).catch(() => [] as BodyWeightEntry[]),
    getGoalWeightKg().catch(() => null),
    computeSpiritualAchievementMetrics(today).catch(() => undefined),
    getAllWorkouts().catch(() => [] as WorkoutRecord[]),
    getAllMeals().catch(() => [] as MealRecord[]),
    getAllWeightLogs().catch(() => []),
    getHealthProfile().catch(() => null),
    getCurrentDailyTargets(today).catch(() => null),
  ]);

  return {
    currentStreak,
    longestStreak,
    detoxStreak,
    habits,
    entries,
    metrics,
    deepWorkSessions,
    exercises,
    fitnessWorkouts,
    meals,
    proteinGoalG: dailyTargets?.proteinG ?? 0,
    dietMeals,
    bodyWeights:
      weightLogs.length > 0 ? weightLogs.map((w) => ({ date: w.localDate, kg: w.kg })) : oldWeights,
    goalWeightKg: healthProfile
      ? healthProfile.goalType === "maintain" ? null : healthProfile.goalKg
      : oldGoalKg,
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

  // A badge counts what was logged in the app, or a habit made for exactly that.
  // The general streak only counts for the badge that is about streaks (Iron Will).
  const habitDays = (name: RegExp) => countHabitDaysMatching(s.entries, name);
  const metricDays = (test: (m: Metrics) => boolean) => s.metrics.filter(test).length;
  const categoryDays = (c: AchievementCategoryTag) => countCategoryHabitDays(s.entries, s.habits, c);
  const deen = s.spiritualMetrics;

  const focusSessions = s.deepWorkSessions.filter(
    (sess) => sess.status === "completed" && sess.actualMinutes >= 25,
  ).length;

  const workouts = collectWorkouts(s);
  const workoutsOf = (type: RegExp) => workouts.filter((w) => type.test(w.type)).length;

  const eaten = s.meals.filter((m) => m.status === "eaten");
  const mealsByDate = new Map<string, MealRecord[]>();
  for (const meal of eaten) {
    mealsByDate.set(meal.localDate, [...(mealsByDate.get(meal.localDate) ?? []), meal]);
  }
  const mealDays = (test: (meals: MealRecord[]) => boolean) =>
    Array.from(mealsByDate.values()).filter(test).length;
  const hasFood = (meal: MealRecord, food: RegExp) =>
    food.test(`${meal.title} ${meal.items.map((it) => it.name).join(" ")}`.toLowerCase());
  const proteinGoalDays = mealDays(
    (meals) => s.proteinGoalG > 0 && meals.reduce((sum, m) => sum + m.proteinG, 0) >= s.proteinGoalG,
  );
  const oldCleanDays = new Set(s.dietMeals.map((m) => m.date));
  for (const m of s.dietMeals) if (m.quality !== "healthy") oldCleanDays.delete(m.date);

  // Per-ID real metric resolver
  const rawCurrentById: Record<string, number> = {
    // ─── MENTAL ─────────────────────────────────────────────
    mental_01: habitDays(/\b(meditat\w*|breath\w*|mindful\w*)\b/),
    mental_02: habitDays(/\b(gratitude|thankful\w*|grateful)\b/),
    mental_03: habitDays(/\b(brain dump|journal\w*|diary)\b/),
    mental_04: focusSessions,
    mental_05: habitDays(/^(?!.*(quran|qur'an)).*\b(read|reading|books?)\b/),
    mental_06: Math.max(metricDays((m) => !!m.moodRating), habitDays(/\bmood\b/)),
    mental_07: habitDays(/\b(self[- ]talk|affirm\w*|mindset|kind words?)\b/),
    mental_08: habitDays(/\b(no|without|avoid)\b.*\b(phone|screens?|mobile)\b.*\b(after|before|bed|night|sleep)\b|\bdigital sunset\b/),
    mental_09: habitDays(/\b(learn\w*|study|studying|course|skills?)\b/),
    mental_10: categoryDays("mental"),

    // ─── SPIRITUAL ──────────────────────────────────────────
    spiritual_01: Math.max(habitDays(/\bfaj[ae]?r\b/), deen?.fajrOnTimeDays ?? 0),
    spiritual_02: Math.max(habitDays(ALL_PRAYERS), deen?.allFivePrayerDays ?? 0),
    spiritual_03: Math.max(habitDays(ALL_PRAYERS), deen?.allFivePrayerDays ?? 0),
    spiritual_04: Math.max(habitDays(/\b(quran|qur'an|tilawat)\b/), deen?.quranDays ?? 0),
    spiritual_05: Math.max(habitDays(/\b(dhikr|zikr|tasbih|tasbeeh)\b/), deen?.tasbihDays ?? 0),
    spiritual_06: Math.max(habitDays(/\b(azkar|adhkar)\b/), deen?.adhkarDays ?? 0),
    spiritual_07: Math.max(habitDays(/\b(jumm?u?'?ah|kahf)\b/), deen?.alKahfFridays ?? 0),
    spiritual_08: Math.max(habitDays(/\b(tahajjud|qiyam)\b/), deen?.tahajjudNights ?? 0),
    spiritual_09: Math.max(habitDays(/\b(sadaqah?|charity)\b/), deen?.sadaqahDays ?? 0),
    spiritual_10: Math.max(
      habitDays(/\b(monday|thursday|mon|thu|sunnah|nafl)\b.*\b(fast|fasting|roza)\b/),
      deen?.mondayThursdayFasts ?? 0,
    ),

    // ─── PHYSICAL ───────────────────────────────────────────
    physical_01: Math.max(
      metricDays((m) => (m.steps ?? 0) >= 5000),
      habitDays(/\b(5,?000|5k|10,?000|10k) steps\b/),
    ),
    physical_02: metricDays((m) => (m.steps ?? 0) >= 10000),
    physical_03: Math.max(
      metricDays((m) => (m.waterGlasses ?? 0) >= 8),
      habitDays(/^(?!.*(plants?|before)).*\b(water|hydrat\w*)\b/),
    ),
    physical_04: Math.max(
      metricDays((m) => (m.sleepMinutes ?? 0) >= 420),
      habitDays(/\bsleep\b.*\b[789]\+? ?h(ou)?rs?\b|\b[789]\+? ?h(ou)?rs?\b.*\bsleep\b/),
    ),
    physical_05: Math.max(
      metricDays((m) => (m.stretchingMinutes ?? 0) >= 5),
      habitDays(/\b(stretch\w*|mobility|yoga)\b/),
    ),
    physical_06: Math.max(
      metricDays((m) => (m.outdoorMinutes ?? 0) >= 10),
      habitDays(/\b(sunlight|sun|sunshine|morning walk)\b/),
    ),
    physical_07: Math.max(
      oldCleanDays.size,
      habitDays(/\b(no|avoid|skip)\b.*\b(junk|fast food)\b|\b(eat|eating) (clean|healthy)\b|\b(healthy|clean) (food|eating|diet|meals?)\b/),
    ),
    physical_08: workouts.filter(
      (w) => w.minutes >= 20 && /run|cardio|cycl|bike|swim|skip|hiit|jog/.test(w.type),
    ).length,
    physical_09: habitDays(/\bstairs?\b/),
    physical_10: Math.max(categoryDays("physical"), countDays(workouts, (w) => w.date)),

    // ─── DISCIPLINE ─────────────────────────────────────────
    discipline_01: habitDays(/\b(wake|waking|snooze|alarm)\b/),
    discipline_02: habitDays(/\bmak(e|ing) (\w+ )?bed\b/),
    discipline_03: habitDays(/\bplan\w*\b.*\b(tomorrow|next day)\b|\btop 3\b/),
    discipline_04: habitDays(/\bcold (shower|bath)\b/),
    discipline_05: countPerfectDays(s.entries),
    discipline_06: focusSessions,
    discipline_07: habitDays(/\b(no|without)\b.*\b(phone|screens?|mobile)\b.*\b(meals?|eating|food|lunch|dinner)\b|\bphone[- ]free meals?\b/),
    discipline_08: habitDays(/\b(budget|expenses?|spending)\b/),
    // A hard day: the habit was still done, at its easy level
    discipline_09: countDays(
      s.entries.filter((e) => e.habits?.some((h) => h.completed && h.completedTier === "minimum")),
      (e) => e.date,
    ),
    discipline_10: bestStreak,

    // ─── GYM ────────────────────────────────────────────────
    gym_01: workouts.length,
    gym_02: countActiveWeeksWithWorkouts(workouts, 3),
    gym_03: habitDays(/\bwarm[- ]?up\b/),
    gym_04: Math.max(
      s.exercises.filter((w) => w.isPR === true).length,
      habitDays(/\b(pr|personal (record|best))\b/),
    ),
    gym_05: Math.max(workoutsOf(/\b(legs?|squats?|lower)\b/), habitDays(/\b(legs?|leg day)\b/)),
    gym_06: Math.max(
      workoutsOf(/\b(push|pull|chest|back|upper|shoulders?)\b/),
      habitDays(/\b(push|pull) (day|session|workout)\b/),
    ),
    gym_07: Math.max(proteinGoalDays, habitDays(/\bprotein\b/)),
    gym_08: countMondayWorkouts(workouts),
    gym_09: Math.max(countOverloadSessions(s.exercises), habitDays(/\boverload\b/)),
    gym_10: workouts.length,

    // ─── DIET ───────────────────────────────────────────────
    diet_01: Math.max(
      countDietTagDays(s.dietMeals, "sugarFree"),
      habitDays(/\b(no|avoid|less|skip|without)\b.*\b(sugar|sweets?)\b|\bsugar[- ]free\b/),
    ),
    diet_02: Math.max(
      countDietTagDays(s.dietMeals, "noSoda"),
      habitDays(/\b(no|avoid|skip|without)\b.*\b(soda|soft drinks?|cola|cold drinks?)\b/),
    ),
    diet_03: Math.max(
      mealDays((meals) => meals.length >= 2 && meals.every((m) => m.proteinG >= MIN_MEAL_PROTEIN_G)),
      habitDays(/\bprotein\b/),
    ),
    diet_04: Math.max(
      mealDays((meals) => meals.filter((m) => hasFood(m, VEGGIES)).length >= 2),
      habitDays(/\b(veggies?|vegetables?|salads?|sabz[iy])\b/),
    ),
    diet_05: Math.max(
      mealDays((meals) => meals.some((m) => hasFood(m, FRUIT))),
      habitDays(/\bfruits?\b/),
    ),
    diet_06: Math.max(
      countDietTagDays(s.dietMeals, "waterBeforeMeal"),
      habitDays(/\bwater before\b/),
    ),
    diet_07: Math.max(
      countDietTagMeals(s.dietMeals, "sunnahThirds"),
      habitDays(/\b(thirds?|stop before full|overeat\w*)\b/),
    ),
    diet_08: Math.max(
      countDietTagDays(s.dietMeals, "homeCooked"),
      habitDays(/\b(cook|cooking|home[- ]cooked|home food)\b|\bno (outside|takeaway|restaurant) food\b/),
    ),
    diet_09: mealDays((meals) => meals.length >= 3),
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

