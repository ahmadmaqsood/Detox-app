import { toLocalISO } from "@/lib/dateUtils";
import type {
  ActivityLevel,
  BiologicalSex,
  DailyTargets,
  MealItemRecord,
  MealSlotItem,
  WeightGoalType,
  SleepLog,
  WeightLog,
  WeightPace,
  WorkoutType,
} from "./types";

// ─── Confirmed product constants ───────────────────────────────
// User decision: protein = 1.7 g per kg of body weight.
export const PROTEIN_G_PER_KG = 1.7;
export const DEFAULT_WATER_GOAL_ML = 2500;
export const DEFAULT_STEPS_GOAL = 10000;
export const DEFAULT_SLEEP_GOAL_MIN = 420; // 7h
export const SHORT_SLEEP_THRESHOLD_MIN = 390; // 6.5h
export const MAX_VALID_SLEEP_MIN = 960; // 16h

export const ACTIVITY_FACTORS: Record<ActivityLevel, { factor: number; label: string; desc: string }> = {
  sitting: { factor: 1.2, label: "Sitting", desc: "Desk job, minimal exercise" },
  light: { factor: 1.375, label: "Light", desc: "Walks or 1–3 workouts/week" },
  active: { factor: 1.55, label: "Active", desc: "3–5 workouts/week" },
  athlete: { factor: 1.725, label: "Athlete", desc: "Daily hard training" },
};

export const PACE_DEFICITS: Record<WeightPace, { kcal: number; label: string; kgPerWeekApprox: string }> = {
  gentle: { kcal: 250, label: "Gentle", kgPerWeekApprox: "~0.25 kg/wk" },
  steady: { kcal: 500, label: "Steady", kgPerWeekApprox: "~0.45 kg/wk" },
};

export const WORKOUT_MET: Record<WorkoutType, { met: number; label: string; desc: string }> = {
  gym: { met: 3.5, label: "Gym", desc: "Weights & resistance" },
  home: { met: 3.8, label: "Home", desc: "Bodyweight & circuits" },
  walk: { met: 4.3, label: "Walk", desc: "Brisk outdoor walk" },
  run: { met: 8.3, label: "Run", desc: "Steady jogging / run" },
};

// ─── Age & BMI Helpers ─────────────────────────────────────────

export function calculateAgeFromBirthDate(birthDateIso: string, refDate = new Date()): number {
  const parts = birthDateIso.split("-").map((n) => Number(n));
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return 24;
  const [y, m, d] = parts;
  let age = refDate.getFullYear() - y;
  const mDiff = refDate.getMonth() + 1 - m;
  if (mDiff < 0 || (mDiff === 0 && refDate.getDate() < d)) {
    age -= 1;
  }
  return Math.max(0, Math.min(120, age));
}

export function calculateMinSafeGoalKg(heightCm: number): number {
  const hM = Math.max(1.2, heightCm / 100);
  return Math.round(18.5 * hM * hM * 10) / 10;
}

export function calculateBmi(weightKg: number, heightCm: number): number {
  const hM = Math.max(1.2, heightCm / 100);
  return Math.round((weightKg / (hM * hM)) * 10) / 10;
}

// ─── Daily Targets (Mifflin-St Jeor, PURE & ZERO AI) ───────────

function localTodayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function calculateDailyTargets(params: {
  sex: BiologicalSex;
  age: number;
  heightCm: number;
  currentWeightKg: number;
  activity: ActivityLevel;
  goalType: WeightGoalType;
  pace: WeightPace;
  goalKg: number;
  validFrom?: string;
}): DailyTargets {
  const {
    sex,
    age,
    heightCm,
    currentWeightKg,
    activity,
    goalType,
    pace,
    goalKg,
    validFrom = localTodayIso(),
  } = params;

  const warnings: string[] = [];
  const safeAge = Math.max(18, Math.round(age));
  if (age < 18) {
    warnings.push("Targets are designed for adults 18+. Please consult a doctor or parent for teen nutrition.");
  }

  const minGoalKg = calculateMinSafeGoalKg(heightCm);
  if (goalType === "lose" && goalKg < minGoalKg) {
    warnings.push(`Goal weight cannot be below BMI 18.5 (${minGoalKg} kg). Ask a doctor before going lower.`);
  }

  // Mifflin-St Jeor BMR (depends on age!)
  const bmr = 10 * currentWeightKg + 6.25 * heightCm - 5 * safeAge + (sex === "male" ? 5 : -161);
  const burn = bmr * ACTIVITY_FACTORS[activity].factor;
  const deficit = PACE_DEFICITS[pace].kcal;
  const floor = sex === "male" ? 1500 : 1200;

  let rawKcal: number;
  if (goalType === "lose") {
    rawKcal = Math.max(floor, burn - deficit);
  } else if (goalType === "gain") {
    rawKcal = burn + 300;
  } else {
    rawKcal = burn;
  }

  // Round to nearest 10
  const kcal = Math.round(rawKcal / 10) * 10;

  // Protein target: confirmed 1.7 g per kg of body weight
  const proteinG = Math.round(PROTEIN_G_PER_KG * currentWeightKg);
  const fatG = Math.round((kcal * 0.25) / 9);
  const carbsG = Math.max(0, Math.round((kcal - proteinG * 4 - fatG * 9) / 4));

  const kgPerWeek = Math.round((Math.abs(burn - kcal) * 7 / 7700) * 100) / 100;

  return {
    id: `target_${validFrom}`,
    validFrom,
    bmr: Math.round(bmr),
    burn: Math.round(burn),
    floor,
    kcal,
    proteinG,
    carbsG,
    fatG,
    kgPerWeek,
    proteinPerKg: PROTEIN_G_PER_KG,
    warnings,
    createdAt: new Date().toISOString(),
  };
}

// ─── Meal Math & Over-Target Portion Suggestion ────────────────

export function computeItemMacros(
  per100g: { kcal: number; protein: number; carbs: number; fat: number },
  grams: number,
): { kcal: number; protein: number; carbs: number; fat: number } {
  const factor = Math.max(0, grams) / 100;
  return {
    kcal: Math.round(per100g.kcal * factor * 10) / 10,
    protein: Math.round(per100g.protein * factor * 10) / 10,
    carbs: Math.round(per100g.carbs * factor * 10) / 10,
    fat: Math.round(per100g.fat * factor * 10) / 10,
  };
}

export function sumMealTotals(
  items: Array<Pick<MealItemRecord, "kcal" | "protein" | "carbs" | "fat" | "grams">>,
): { kcal: number; proteinG: number; carbsG: number; fatG: number; totalGrams: number } {
  let kcal = 0;
  let protein = 0;
  let carbs = 0;
  let fat = 0;
  let grams = 0;
  for (const it of items) {
    kcal += it.kcal;
    protein += it.protein;
    carbs += it.carbs;
    fat += it.fat;
    grams += it.grams;
  }
  return {
    kcal: Math.round(kcal),
    proteinG: Math.round(protein * 10) / 10,
    carbsG: Math.round(carbs * 10) / 10,
    fatG: Math.round(fat * 10) / 10,
    totalGrams: Math.round(grams),
  };
}

export function sumSlotItems(items: MealSlotItem[]): {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
} {
  let kcal = 0;
  let protein = 0;
  let carbs = 0;
  let fat = 0;
  for (const it of items) {
    const f = it.grams / 100;
    kcal += it.kcalPer100g * f;
    protein += it.proteinPer100g * f;
    carbs += it.carbsPer100g * f;
    fat += it.fatPer100g * f;
  }
  return {
    kcal: Math.round(kcal),
    proteinG: Math.round(protein),
    carbsG: Math.round(carbs),
    fatG: Math.round(fat),
  };
}

/**
 * Computes suggested portion when a meal puts the user over target.
 * Formula: floor(leftBefore / (meal.kcal / meal.grams) / 25) * 25
 */
export function computeFitGrams(params: {
  leftBeforeKcal: number;
  mealKcal: number;
  mealGrams: number;
}): { isOver: boolean; overByKcal: number; fitGrams: number } {
  const { leftBeforeKcal, mealKcal, mealGrams } = params;
  const overByKcal = Math.round(mealKcal - leftBeforeKcal);
  if (overByKcal <= 0 || mealGrams <= 0 || mealKcal <= 0) {
    return { isOver: false, overByKcal: 0, fitGrams: Math.round(mealGrams) };
  }
  if (leftBeforeKcal <= 0) {
    return { isOver: true, overByKcal, fitGrams: 0 };
  }
  const kcalPerGram = mealKcal / mealGrams;
  const fitGrams = Math.max(0, Math.floor(leftBeforeKcal / kcalPerGram / 25) * 25);
  return { isOver: true, overByKcal, fitGrams };
}

// ─── Steps, Distance & Workouts ────────────────────────────────

export function calculateStepDistanceKm(steps: number, heightCm: number): number {
  const heightM = Math.max(1.2, heightCm / 100);
  return Math.round(steps * 0.415 * heightM / 1000 * 100) / 100;
}

export function calculateWalkMinutesLeft(steps: number, goalSteps: number): number {
  const left = Math.max(0, goalSteps - steps);
  return Math.ceil(left / 100);
}

/**
 * MET * 3.5 * kg / 200 * minutes
 * Always display with "about" in UI. Do NOT add back to food budget.
 */
export function calculateWorkoutKcal(
  type: WorkoutType,
  weightKg: number,
  minutes: number,
): number {
  const met = WORKOUT_MET[type].met;
  return Math.round((met * 3.5 * Math.max(30, weightKg) / 200) * Math.max(0, minutes));
}

// ─── Sleep Helpers ─────────────────────────────────────────────

export function calculateSleepDurationMin(sleptAtIso: string, wokeAtIso: string): number {
  const s = new Date(sleptAtIso).getTime();
  const w = new Date(wokeAtIso).getTime();
  if (Number.isNaN(s) || Number.isNaN(w)) return 0;
  const diffMin = Math.round((w - s) / 60_000);
  if (diffMin <= 0 || diffMin > MAX_VALID_SLEEP_MIN) return 0;
  return diffMin;
}

/** Minutes slept per night for the last days, oldest first; 0 where nothing was logged. */
export function sleepByNight(
  logs: SleepLog[],
  days = 7,
  until = new Date(),
): Array<{ date: string; min: number }> {
  return Array.from({ length: days }, (_, i) => {
    const date = toLocalISO(
      new Date(until.getFullYear(), until.getMonth(), until.getDate() - (days - 1 - i), 12),
    );
    const min = logs.filter((s) => s.wakeDate === date).reduce((n, s) => n + s.durationMin, 0);
    return { date, min };
  });
}

export function formatDurationHM(totalMin: number): string {
  const m = Math.max(0, Math.round(totalMin));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h === 0) return `${rem}m`;
  if (rem === 0) return `${h}h`;
  return `${h}h ${rem}m`;
}

// ─── Weight Trend & Forecast ───────────────────────────────────

export interface WeightForecastResult {
  weeklyPaceKg: number | null; // positive = losing, negative = gaining
  forecastDateIso: string | null;
  daysToGoal: number | null;
  totalChangeKg: number;
  hasEnoughData: boolean;
}

export function calculateWeightForecast(
  logs: WeightLog[],
  goalKg: number,
  refDate = new Date(),
): WeightForecastResult {
  if (logs.length < 2) {
    return {
      weeklyPaceKg: null,
      forecastDateIso: null,
      daysToGoal: null,
      totalChangeKg: 0,
      hasEnoughData: false,
    };
  }
  const sorted = [...logs].sort((a, b) => a.localDate.localeCompare(b.localDate));
  const first = sorted[0];
  const latest = sorted[sorted.length - 1];
  const totalChangeKg = Math.round((latest.kg - first.kg) * 10) / 10;
  const daysBetween = Math.max(
    0,
    Math.round(
      (new Date(latest.localDate + "T12:00:00").getTime() -
        new Date(first.localDate + "T12:00:00").getTime()) /
        86_400_000,
    ),
  );

  // Spec rule: at least 3 weigh-ins across >= 14 days
  if (sorted.length < 3 || daysBetween < 14) {
    return {
      weeklyPaceKg: null,
      forecastDateIso: null,
      daysToGoal: null,
      totalChangeKg,
      hasEnoughData: false,
    };
  }

  const pacePerDay = (first.kg - latest.kg) / daysBetween; // >0 losing
  const weeklyPaceKg = Math.round(pacePerDay * 7 * 100) / 100;
  const remaining = latest.kg - goalKg; // >0 need to lose

  // Zero pace or moving away from goal -> no date
  if (Math.abs(pacePerDay) < 0.005 || remaining * pacePerDay <= 0) {
    return {
      weeklyPaceKg,
      forecastDateIso: null,
      daysToGoal: null,
      totalChangeKg,
      hasEnoughData: true,
    };
  }

  const daysToGoal = Math.round(remaining / pacePerDay);
  const forecastDate = new Date(refDate.getTime() + daysToGoal * 86_400_000);
  return {
    weeklyPaceKg,
    forecastDateIso: toLocalISO(forecastDate),
    daysToGoal,
    totalChangeKg,
    hasEnoughData: true,
  };
}

// ─── "On Target" Checks (Section 4.6) ──────────────────────────

export function isCaloriesOnTarget(eatenKcal: number, targetKcal: number): boolean {
  if (targetKcal <= 0) return false;
  const ratio = eatenKcal / targetKcal;
  return ratio >= 0.85 && ratio <= 1.05;
}

export function isWaterOnTarget(waterMl: number, goalMl: number): boolean {
  return goalMl > 0 && waterMl >= goalMl;
}

export function isStepsOnTarget(steps: number, goalSteps: number): boolean {
  return goalSteps > 0 && steps >= goalSteps;
}

export function isSleepOnTarget(sleepMin: number, goalMin = DEFAULT_SLEEP_GOAL_MIN): boolean {
  return sleepMin >= goalMin;
}

