import Storage from "expo-sqlite/kv-store";
import { collection, doc, getDocs, limit, query, setDoc } from "firebase/firestore";

import { todayISO } from "@/lib/dateUtils";
import { getCurrentFirebaseUser, getFirestoreDb } from "@/lib/firebase";
import { saveMetrics } from "@/lib/firestoreDatabase";
import {
  calculateDailyTargets,
  calculateSleepDurationMin,
  DEFAULT_SLEEP_GOAL_MIN,
  DEFAULT_STEPS_GOAL,
  DEFAULT_WATER_GOAL_ML,
} from "./calculations";
import { buildDefaultMealSlots } from "./foodCatalog";
import type {
  DailyHealthSnapshot,
  DailyTargets,
  DayTimelineItem,
  EnergyCheck,
  EnergyCheckLevel,
  FoodItem,
  HealthAiCallLog,
  HealthProfile,
  HealthReminderSettings,
  MealRecord,
  MealSlot,
  SleepLog,
  StepDay,
  WaterLog,
  WeeklyCoachReport,
  WeightLog,
  WorkoutRecord,
} from "./types";

// ─── Storage Keys (Local-first offline storage) ────────────────
const KEYS = {
  profile: "@detox_hp_profile_v1",
  targetsHistory: "@detox_hp_targets_v1",
  mealSlots: "@detox_hp_meal_slots_v1",
  meals: "@detox_hp_meals_v1",
  customFoods: "@detox_hp_custom_foods_v1",
  waterLogs: "@detox_hp_water_logs_v1",
  stepDays: "@detox_hp_step_days_v1",
  workouts: "@detox_hp_workouts_v1",
  sleepLogs: "@detox_hp_sleep_logs_v1",
  weightLogs: "@detox_hp_weight_logs_v1",
  energyChecks: "@detox_hp_energy_checks_v1",
  reminders: "@detox_hp_reminders_v1",
  coachReports: "@detox_hp_coach_reports_v1",
  coachActions: "@detox_hp_coach_actions_v1",
  aiCalls: "@detox_hp_ai_calls_v1",
  aiCache: "@detox_hp_ai_meal_cache_v1",
};

export function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await Storage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function writeJson<T>(key: string, value: T): Promise<void> {
  try {
    await Storage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Non-blocking Firestore mirror. Never awaits server ack so UI stays instant offline.
 */
function syncDocBackground(subPath: string[], docId: string, data: Record<string, any>): void {
  const user = getCurrentFirebaseUser();
  const db = getFirestoreDb();
  if (!user || !db) return;
  try {
    const ref = doc(db, "users", user.uid, ...subPath, docId);
    void setDoc(ref, JSON.parse(JSON.stringify(data)), { merge: true }).catch(() => { });
  } catch {
    // ignore offline errors
  }
}

// ─── Default Reminder Settings ─────────────────────────────────

export const DEFAULT_HEALTH_REMINDERS: HealthReminderSettings = {
  mealAlarmsEnabled: true,
  mealHeadsUpMin: 10,
  mealRepeatMin: 60,
  waterEnabled: true,
  waterIntervalMin: 60,
  waterStartHour: 9,
  waterEndHour: 21,
  bedtimeEnabled: true,
  bedtimeHour: 22,
  bedtimeMinute: 45,
  wakeEnabled: true,
  wakeHour: 7,
  wakeMinute: 0,
  weighInEnabled: true,
  weighInWeekday: 5, // Friday
  weighInHour: 7,
  weeklyReportEnabled: false,
  weeklyReportWeekday: 0, // Sunday
  weeklyReportHour: 20,
  quietStartHour: 23,
  quietEndHour: 7,
  extraWaterAlertHours: [],
};

// ─── Profile & Daily Targets ───────────────────────────────────

export async function getHealthProfile(): Promise<HealthProfile | null> {
  return readJson<HealthProfile | null>(KEYS.profile, null);
}

export async function saveHealthProfile(profile: HealthProfile): Promise<DailyTargets> {
  const updated: HealthProfile = {
    ...profile,
    setupCompleted: true,
    updatedAt: new Date().toISOString(),
  };
  await writeJson(KEYS.profile, updated);
  syncDocBackground(["health_profile"], "state", updated);

  // Append a new dated target row (keep history, never overwrite prior dates)
  const target = calculateDailyTargets({
    sex: updated.sex,
    age: updated.age,
    heightCm: updated.heightCm,
    currentWeightKg: updated.currentWeightKg,
    activity: updated.activity,
    goalType: updated.goalType,
    pace: updated.pace,
    goalKg: updated.goalKg,
    validFrom: todayISO(),
  });
  const history = await readJson<DailyTargets[]>(KEYS.targetsHistory, []);
  const next = [target, ...history.filter((t) => t.validFrom !== target.validFrom)].sort((a, b) =>
    b.validFrom.localeCompare(a.validFrom),
  );
  await writeJson(KEYS.targetsHistory, next);
  syncDocBackground(["daily_targets"], target.validFrom, target);

  // Seed default meal slots on first setup
  const existingSlots = await readJson<MealSlot[]>(KEYS.mealSlots, []);
  if (existingSlots.length === 0) {
    const defaults = buildDefaultMealSlots();
    await writeJson(KEYS.mealSlots, defaults);
  }

  // Mirror weight/height into legacy metrics for existing Coach/LifeHub
  void saveMetrics({
    date: todayISO(),
    weightKg: updated.currentWeightKg,
    heightCm: updated.heightCm,
  }).catch(() => { });

  return target;
}

export async function getCurrentDailyTargets(date = todayISO()): Promise<DailyTargets> {
  const history = await readJson<DailyTargets[]>(KEYS.targetsHistory, []);
  const match = history.find((t) => t.validFrom <= date) ?? history[0];
  if (match) return match;

  const profile = await getHealthProfile();
  if (profile) {
    return calculateDailyTargets({
      sex: profile.sex,
      age: profile.age,
      heightCm: profile.heightCm,
      currentWeightKg: profile.currentWeightKg,
      activity: profile.activity,
      goalType: profile.goalType,
      pace: profile.pace,
      goalKg: profile.goalKg,
      validFrom: date,
    });
  }

  // Safe adult fallback until user finishes setup
  return calculateDailyTargets({
    sex: "male",
    age: 24,
    heightCm: 175,
    currentWeightKg: 74.7,
    activity: "light",
    goalType: "lose",
    pace: "steady",
    goalKg: 70,
    validFrom: date,
  });
}

// ─── Custom Foods ──────────────────────────────────────────────

export async function getCustomFoods(): Promise<FoodItem[]> {
  return readJson<FoodItem[]>(KEYS.customFoods, []);
}

export async function saveCustomFood(food: FoodItem): Promise<void> {
  const list = await getCustomFoods();
  const next = [food, ...list.filter((f) => f.id !== food.id)];
  await writeJson(KEYS.customFoods, next);
  syncDocBackground(["custom_foods"], food.id, food);
}

// ─── Meal Slots (Editable daily template — starts empty for brand-new users) ──

export async function getMealSlots(): Promise<MealSlot[]> {
  const stored = await readJson<MealSlot[]>(KEYS.mealSlots, []);
  return [...stored].sort((a, b) => a.localTime.localeCompare(b.localTime));
}

/** Optional one-tap starter template — ONLY called if user explicitly taps "Load starter plan" */
export async function seedStarterMealSlots(): Promise<MealSlot[]> {
  const defaults = buildDefaultMealSlots();
  await writeJson(KEYS.mealSlots, defaults);
  for (const slot of defaults) {
    syncDocBackground(["meal_slots"], slot.id, slot);
  }
  return defaults;
}

export async function saveMealSlot(slot: MealSlot): Promise<MealSlot[]> {
  const list = await getMealSlots();
  const next = [...list.filter((s) => s.id !== slot.id), slot].sort((a, b) =>
    a.localTime.localeCompare(b.localTime),
  );
  const indexed = next.map((s, idx) => ({ ...s, position: idx }));
  await writeJson(KEYS.mealSlots, indexed);
  syncDocBackground(["meal_slots"], slot.id, slot);
  return indexed;
}

export async function deleteMealSlot(slotId: string): Promise<MealSlot[]> {
  const list = await getMealSlots();
  const next = list.filter((s) => s.id !== slotId);
  await writeJson(KEYS.mealSlots, next);
  return next;
}

// ─── Logged Meals ──────────────────────────────────────────────

export async function getAllMeals(): Promise<MealRecord[]> {
  return readJson<MealRecord[]>(KEYS.meals, []);
}

export async function getMealsForDate(date = todayISO()): Promise<MealRecord[]> {
  const all = await getAllMeals();
  return all
    .filter((m) => m.localDate === date)
    .sort((a, b) => a.eatenAt.localeCompare(b.eatenAt));
}

export async function saveMealRecord(meal: MealRecord): Promise<MealRecord> {
  const all = await getAllMeals();
  const next = [meal, ...all.filter((m) => m.id !== meal.id)].slice(0, 600);
  await writeJson(KEYS.meals, next);
  syncDocBackground(["health_meals"], meal.id, meal);
  return meal;
}

export async function deleteMealRecord(id: string): Promise<void> {
  const all = await getAllMeals();
  await writeJson(KEYS.meals, all.filter((m) => m.id !== id));
}

// ─── Water Logs ────────────────────────────────────────────────

export async function getAllWaterLogs(): Promise<WaterLog[]> {
  return readJson<WaterLog[]>(KEYS.waterLogs, []);
}

export async function getWaterLogsForDate(date = todayISO()): Promise<WaterLog[]> {
  const all = await getAllWaterLogs();
  return all
    .filter((w) => w.localDate === date)
    .sort((a, b) => b.drunkAt.localeCompare(a.drunkAt));
}

export async function addWaterLog(ml: number, date = todayISO()): Promise<WaterLog> {
  const clamped = Math.max(1, Math.min(2000, Math.round(ml)));
  const entry: WaterLog = {
    id: makeId("water"),
    ml: clamped,
    drunkAt: new Date().toISOString(),
    localDate: date,
  };
  const all = await getAllWaterLogs();
  const next = [entry, ...all].slice(0, 800);
  await writeJson(KEYS.waterLogs, next);
  syncDocBackground(["water_logs"], entry.id, entry);

  const dayMl = next.filter((w) => w.localDate === date).reduce((s, w) => s + w.ml, 0);
  void saveMetrics({ date, waterGlasses: Math.round(dayMl / 250) }).catch(() => { });
  return entry;
}

export async function deleteWaterLog(id: string): Promise<void> {
  const all = await getAllWaterLogs();
  const target = all.find((w) => w.id === id);
  const next = all.filter((w) => w.id !== id);
  await writeJson(KEYS.waterLogs, next);
  if (target) {
    const dayMl = next
      .filter((w) => w.localDate === target.localDate)
      .reduce((s, w) => s + w.ml, 0);
    void saveMetrics({ date: target.localDate, waterGlasses: Math.round(dayMl / 250) }).catch(
      () => { },
    );
  }
}

// ─── Steps ─────────────────────────────────────────────────────

export async function getStepDays(): Promise<Record<string, StepDay>> {
  return readJson<Record<string, StepDay>>(KEYS.stepDays, {});
}

export async function getStepDay(date = todayISO()): Promise<StepDay> {
  const map = await getStepDays();
  return (
    map[date] ?? {
      localDate: date,
      steps: 0,
      hourly: Array.from({ length: 24 }, () => 0),
      source: "manual",
      updatedAt: new Date().toISOString(),
    }
  );
}

export async function saveStepDay(stepDay: StepDay): Promise<void> {
  const map = await getStepDays();
  map[stepDay.localDate] = { ...stepDay, updatedAt: new Date().toISOString() };
  await writeJson(KEYS.stepDays, map);
  syncDocBackground(["step_days"], stepDay.localDate, map[stepDay.localDate]);
  void saveMetrics({ date: stepDay.localDate, steps: stepDay.steps }).catch(() => { });
}

// ─── Workouts ──────────────────────────────────────────────────

export async function getAllWorkouts(): Promise<WorkoutRecord[]> {
  return readJson<WorkoutRecord[]>(KEYS.workouts, []);
}

export async function saveWorkoutRecord(workout: WorkoutRecord): Promise<WorkoutRecord> {
  const all = await getAllWorkouts();
  const next = [workout, ...all.filter((w) => w.id !== workout.id)].slice(0, 300);
  await writeJson(KEYS.workouts, next);
  syncDocBackground(["health_workouts"], workout.id, workout);

  const dayMin = next
    .filter((w) => w.localDate === workout.localDate)
    .reduce((s, w) => s + w.minutes, 0);
  void saveMetrics({ date: workout.localDate, workoutMinutes: dayMin }).catch(() => { });
  return workout;
}

// ─── Sleep Logs ────────────────────────────────────────────────

export async function getAllSleepLogs(): Promise<SleepLog[]> {
  return readJson<SleepLog[]>(KEYS.sleepLogs, []);
}

export async function getActiveSleepLog(): Promise<SleepLog | null> {
  const all = await getAllSleepLogs();
  return all.find((s) => !s.wokeAt) ?? null;
}

export async function startSleepLog(plannedWakeTime = "07:00"): Promise<SleepLog> {
  const all = await getAllSleepLogs();
  const entry: SleepLog = {
    id: makeId("sleep"),
    sleptAt: new Date().toISOString(),
    wokeAt: null,
    wakeDate: null,
    plannedWakeTime,
    durationMin: 0,
    feel: null,
    source: "manual",
  };
  const next = [entry, ...all.filter((s) => s.wokeAt != null)].slice(0, 200);
  await writeJson(KEYS.sleepLogs, next);
  syncDocBackground(["sleep_logs"], entry.id, entry);
  return entry;
}

export async function finishSleepLog(
  log: SleepLog,
  wokeAtIso = new Date().toISOString(),
  feel?: SleepLog["feel"],
): Promise<SleepLog> {
  const durationMin = calculateSleepDurationMin(log.sleptAt, wokeAtIso);
  const wakeDate = wokeAtIso.slice(0, 10);
  const updated: SleepLog = {
    ...log,
    wokeAt: wokeAtIso,
    wakeDate,
    durationMin,
    feel: feel ?? log.feel ?? null,
  };
  const all = await getAllSleepLogs();
  const next = [updated, ...all.filter((s) => s.id !== log.id)].slice(0, 200);
  await writeJson(KEYS.sleepLogs, next);
  syncDocBackground(["sleep_logs"], updated.id, updated);
  if (durationMin > 0) {
    void saveMetrics({ date: wakeDate, sleepMinutes: durationMin }).catch(() => { });
  }
  return updated;
}

export async function saveSleepLog(entry: SleepLog): Promise<SleepLog> {
  const all = await getAllSleepLogs();
  const next = [entry, ...all.filter((s) => s.id !== entry.id)].slice(0, 200);
  await writeJson(KEYS.sleepLogs, next);
  syncDocBackground(["sleep_logs"], entry.id, entry);
  if (entry.wakeDate && entry.durationMin > 0) {
    void saveMetrics({ date: entry.wakeDate, sleepMinutes: entry.durationMin }).catch(() => { });
  }
  return entry;
}

// ─── Weight Logs ───────────────────────────────────────────────

export async function getAllWeightLogs(): Promise<WeightLog[]> {
  const list = await readJson<WeightLog[]>(KEYS.weightLogs, []);
  return [...list].sort((a, b) => a.localDate.localeCompare(b.localDate));
}

export async function saveWeightLog(kg: number, date = todayISO()): Promise<WeightLog> {
  const rounded = Math.round(kg * 10) / 10;
  const entry: WeightLog = {
    id: `weight_${date}`,
    kg: rounded,
    measuredAt: new Date().toISOString(),
    localDate: date,
  };
  const all = await getAllWeightLogs();
  const next = [...all.filter((w) => w.localDate !== date), entry].sort((a, b) =>
    a.localDate.localeCompare(b.localDate),
  );
  await writeJson(KEYS.weightLogs, next);
  syncDocBackground(["weight_logs"], entry.localDate, entry);

  // Update profile's current weight so future calculations stay live
  const profile = await getHealthProfile();
  if (profile) {
    const updatedProfile = { ...profile, currentWeightKg: rounded, updatedAt: entry.measuredAt };
    await writeJson(KEYS.profile, updatedProfile);
    syncDocBackground(["health_profile"], "state", updatedProfile);
  }
  void saveMetrics({ date, weightKg: rounded }).catch(() => { });
  return entry;
}

// ─── Energy Checks ─────────────────────────────────────────────

export async function getTodayEnergyCheck(date = todayISO()): Promise<EnergyCheckLevel | null> {
  const all = await readJson<EnergyCheck[]>(KEYS.energyChecks, []);
  return all.find((e) => e.localDate === date)?.level ?? null;
}

export async function saveEnergyCheck(level: EnergyCheckLevel, date = todayISO()): Promise<void> {
  const all = await readJson<EnergyCheck[]>(KEYS.energyChecks, []);
  const entry: EnergyCheck = {
    id: `energy_${date}`,
    localDate: date,
    level,
    createdAt: new Date().toISOString(),
  };
  const next = [entry, ...all.filter((e) => e.localDate !== date)].slice(0, 120);
  await writeJson(KEYS.energyChecks, next);
  syncDocBackground(["energy_checks"], entry.id, entry);

  const mapped = level === "full" ? "high" : level === "okay" ? "medium" : "low";
  void saveMetrics({ date, energyRating: mapped }).catch(() => { });
}

// ─── Reminders & Reports & AI Logs ─────────────────────────────

export async function getHealthReminders(): Promise<HealthReminderSettings> {
  const saved = await readJson<Partial<HealthReminderSettings> | null>(KEYS.reminders, null);
  return { ...DEFAULT_HEALTH_REMINDERS, ...(saved ?? {}) };
}

export async function saveHealthReminders(settings: HealthReminderSettings): Promise<void> {
  await writeJson(KEYS.reminders, settings);
  syncDocBackground(["health_reminders"], "state", settings);
}

export async function saveWeeklyCoachReport(report: WeeklyCoachReport): Promise<void> {
  const list = await readJson<WeeklyCoachReport[]>(KEYS.coachReports, []);
  const next = [report, ...list.filter((r) => r.weekStart !== report.weekStart)].slice(0, 16);
  await writeJson(KEYS.coachReports, next);
  syncDocBackground(["coach_reports"], report.weekStart, report);
}

export async function getLatestCoachReport(): Promise<WeeklyCoachReport | null> {
  const list = await readJson<WeeklyCoachReport[]>(KEYS.coachReports, []);
  return list[0] ?? null;
}

export async function getCoachAppliedActions(): Promise<string[]> {
  return readJson<string[]>(KEYS.coachActions, []);
}

export async function setCoachAppliedAction(
  actionKey: string,
  enabled: boolean,
): Promise<string[]> {
  const current = await getCoachAppliedActions();
  const set = new Set(current);
  if (enabled) set.add(actionKey);
  else set.delete(actionKey);
  const next = Array.from(set);
  await writeJson(KEYS.coachActions, next);
  syncDocBackground(["health_coach_actions"], "state", {
    actions: next,
    updatedAt: new Date().toISOString(),
  });
  return next;
}

export async function logHealthAiCall(entry: HealthAiCallLog): Promise<void> {
  const list = await readJson<HealthAiCallLog[]>(KEYS.aiCalls, []);
  await writeJson(KEYS.aiCalls, [entry, ...list].slice(0, 200));
  syncDocBackground(["ai_calls"], entry.id, entry);
}

export async function getAiCallsTodayCount(): Promise<number> {
  const day = todayISO();
  const list = await readJson<HealthAiCallLog[]>(KEYS.aiCalls, []);
  return list.filter((c) => c.createdAt.slice(0, 10) === day).length;
}

export async function getMealAiCache(key: string): Promise<any | null> {
  const map = await readJson<Record<string, any>>(KEYS.aiCache, {});
  return map[key] ?? null;
}

export async function setMealAiCache(key: string, value: any): Promise<void> {
  const map = await readJson<Record<string, any>>(KEYS.aiCache, {});
  const keys = Object.keys(map);
  if (keys.length > 60) {
    delete map[keys[0]];
  }
  map[key] = value;
  await writeJson(KEYS.aiCache, map);
}

// ─── Aggregated History Snapshots & Day Timeline ───────────────

function shiftIso(baseIso: string, deltaDays: number): string {
  const d = new Date(baseIso + "T12:00:00");
  d.setDate(d.getDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

export async function getDailySnapshotsRange(
  days = 14,
  endDate = todayISO(),
): Promise<DailyHealthSnapshot[]> {
  const [meals, water, stepsMap, workouts, sleeps, weights, energies] = await Promise.all([
    getAllMeals(),
    getAllWaterLogs(),
    getStepDays(),
    getAllWorkouts(),
    getAllSleepLogs(),
    getAllWeightLogs(),
    readJson<EnergyCheck[]>(KEYS.energyChecks, []),
  ]);

  const out: DailyHealthSnapshot[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = shiftIso(endDate, -i);
    const dayMeals = meals.filter((m) => m.localDate === date && m.status === "eaten");
    const dayWater = water.filter((w) => w.localDate === date);
    const dayWorkouts = workouts.filter((w) => w.localDate === date);
    const daySleep = sleeps.find((s) => s.wakeDate === date && s.durationMin > 0);
    const dayWeight = weights.find((w) => w.localDate === date);
    const dayEnergy = energies.find((e) => e.localDate === date);

    out.push({
      date,
      kcal: Math.round(dayMeals.reduce((s, m) => s + m.kcal, 0)),
      proteinG: Math.round(dayMeals.reduce((s, m) => s + m.proteinG, 0)),
      carbsG: Math.round(dayMeals.reduce((s, m) => s + m.carbsG, 0)),
      fatG: Math.round(dayMeals.reduce((s, m) => s + m.fatG, 0)),
      waterMl: dayWater.reduce((s, w) => s + w.ml, 0),
      steps: stepsMap[date]?.steps ?? 0,
      sleepMin: daySleep?.durationMin ?? 0,
      workoutMin: dayWorkouts.reduce((s, w) => s + w.minutes, 0),
      workoutKcal: dayWorkouts.reduce((s, w) => s + w.kcal, 0),
      weightKg: dayWeight?.kg ?? null,
      energyLevel: dayEnergy?.level ?? null,
    });
  }
  return out;
}

export async function getDayTimeline(date = todayISO()): Promise<DayTimelineItem[]> {
  const [meals, water, stepDay, workouts, sleeps] = await Promise.all([
    getMealsForDate(date),
    getWaterLogsForDate(date),
    getStepDay(date),
    getAllWorkouts(),
    getAllSleepLogs(),
  ]);

  const items: DayTimelineItem[] = [];

  for (const m of meals) {
    const d = new Date(m.eatenAt);
    items.push({
      id: m.id,
      hour: Number.isNaN(d.getTime()) ? 12 : d.getHours(),
      minute: Number.isNaN(d.getTime()) ? 0 : d.getMinutes(),
      type: "meal",
      title: m.title,
      subtitle: `${m.slotName} · ${m.status === "skipped" ? "Skipped" : `${Math.round(m.proteinG)} g protein`}`,
      metricLabel: m.status === "skipped" ? "Skipped" : `${m.kcal} kcal`,
    });
  }

  for (const w of water) {
    const d = new Date(w.drunkAt);
    items.push({
      id: w.id,
      hour: Number.isNaN(d.getTime()) ? 12 : d.getHours(),
      minute: Number.isNaN(d.getTime()) ? 0 : d.getMinutes(),
      type: "water",
      title: "Water",
      subtitle: "Hydration logged",
      metricLabel: `${w.ml} ml`,
    });
  }

  for (const wo of workouts.filter((x) => x.localDate === date)) {
    const d = new Date(wo.startedAt);
    items.push({
      id: wo.id,
      hour: Number.isNaN(d.getTime()) ? 18 : d.getHours(),
      minute: Number.isNaN(d.getTime()) ? 0 : d.getMinutes(),
      type: "workout",
      title: `${wo.type.charAt(0).toUpperCase() + wo.type.slice(1)}, ${wo.minutes} minutes`,
      subtitle: "Workout session",
      metricLabel: `−${wo.kcal} kcal`,
    });
  }

  const sleepWake = sleeps.find((s) => s.wakeDate === date && s.wokeAt);
  if (sleepWake && sleepWake.wokeAt) {
    const d = new Date(sleepWake.wokeAt);
    items.push({
      id: `${sleepWake.id}_wake`,
      hour: Number.isNaN(d.getTime()) ? 7 : d.getHours(),
      minute: Number.isNaN(d.getTime()) ? 0 : d.getMinutes(),
      type: "sleep",
      title: sleepWake.feel ? `Woke up, felt ${sleepWake.feel}` : "Woke up",
      subtitle: "Morning wake-up",
      metricLabel: `${Math.floor(sleepWake.durationMin / 60)} h ${sleepWake.durationMin % 60} min`,
    });
  }

  const sleepBed = sleeps.find((s) => {
    const sd = new Date(s.sleptAt);
    if (Number.isNaN(sd.getTime())) return false;
    const localIso = `${sd.getFullYear()}-${String(sd.getMonth() + 1).padStart(2, "0")}-${String(sd.getDate()).padStart(2, "0")}`;
    return localIso === date;
  });
  if (sleepBed) {
    const sd = new Date(sleepBed.sleptAt);
    items.push({
      id: `${sleepBed.id}_bed`,
      hour: sd.getHours(),
      minute: sd.getMinutes(),
      type: "sleep",
      title: "Went to sleep",
      subtitle: "Night rest started",
      metricLabel: "",
    });
  }

  if (stepDay.hourly.some((v) => v > 0)) {
    stepDay.hourly.forEach((count, hour) => {
      if (count >= 250) {
        items.push({
          id: `steps_${date}_${hour}`,
          hour,
          minute: 30,
          type: "steps",
          title: "Steps",
          subtitle: "Active hour",
          metricLabel: `${count.toLocaleString()} steps`,
        });
      }
    });
  }

  return items.sort((a, b) => a.hour * 60 + a.minute - (b.hour * 60 + b.minute));
}

export async function getDaySnapshot(date = todayISO()): Promise<{
  snapshot: DailyHealthSnapshot;
  targets: DailyTargets;
  goals: {
    waterGoalMl: number;
    stepsGoal: number;
    sleepGoalMin: number;
    heightCm: number;
    weightKg: number;
    goalKg: number;
  };
}> {
  const [range, targets, goals] = await Promise.all([
    getDailySnapshotsRange(1, date),
    getCurrentDailyTargets(),
    getGoalsOrDefaults(),
  ]);
  return {
    snapshot: range[0] ?? {
      date,
      kcal: 0,
      proteinG: 0,
      carbsG: 0,
      fatG: 0,
      waterMl: 0,
      steps: 0,
      sleepMin: 0,
      workoutMin: 0,
      workoutKcal: 0,
      weightKg: null,
      energyLevel: null,
    },
    targets,
    goals,
  };
}

export async function getGoalsOrDefaults(): Promise<{
  waterGoalMl: number;
  stepsGoal: number;
  sleepGoalMin: number;
  heightCm: number;
  weightKg: number;
  goalKg: number;
}> {
  const p = await getHealthProfile();
  return {
    waterGoalMl: p?.waterGoalMl ?? DEFAULT_WATER_GOAL_ML,
    stepsGoal: p?.stepsGoal ?? DEFAULT_STEPS_GOAL,
    sleepGoalMin: p?.sleepGoalMin ?? DEFAULT_SLEEP_GOAL_MIN,
    heightCm: p?.heightCm ?? 175,
    weightKg: p?.currentWeightKg ?? 74.7,
    goalKg: p?.goalKg ?? 70,
  };
}

/** Optional best-effort pull from Firestore when online to hydrate new devices */
export async function pullHealthProfileIfOnline(): Promise<HealthProfile | null> {
  const user = getCurrentFirebaseUser();
  const db = getFirestoreDb();
  if (!user || !db) return getHealthProfile();
  try {
    const snap = await Promise.race([
      getDocs(query(collection(db, "users", user.uid, "health_profile"), limit(1))),
      new Promise<null>((r) => setTimeout(() => r(null), 1500)),
    ]);
    if (snap && !snap.empty) {
      const data = snap.docs[0].data() as HealthProfile;
      await writeJson(KEYS.profile, data);
      return data;
    }
  } catch {
    // offline fallback
  }
  return getHealthProfile();
}

