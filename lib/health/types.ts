export type BiologicalSex = "male" | "female";

export type ActivityLevel = "sitting" | "light" | "active" | "athlete";

export type WeightGoalType = "lose" | "maintain" | "gain";

export type WeightPace = "gentle" | "steady";

export interface HealthProfile {
  sex: BiologicalSex;
  birthDate: string; // YYYY-MM-DD
  age: number;
  heightCm: number;
  currentWeightKg: number;
  activity: ActivityLevel;
  goalType: WeightGoalType;
  pace: WeightPace;
  goalKg: number;
  timezone: string;
  waterGoalMl: number;
  stepsGoal: number;
  sleepGoalMin: number;
  hasMedicalNoticeAck?: boolean;
  setupCompleted: boolean;
  aiPhotoConsentGiven?: boolean;
  updatedAt: string;
}

export interface DailyTargets {
  id: string;
  validFrom: string; // YYYY-MM-DD
  bmr: number;
  burn: number;
  floor: number;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  kgPerWeek: number;
  proteinPerKg: number; // Confirmed: 1.7 g/kg
  warnings: string[];
  createdAt: string;
}

export type FoodState = "cooked" | "raw" | "drink" | "packaged";

export interface FoodItem {
  id: string;
  nameEn: string;
  nameLocal?: string | null;
  aliases: string[];
  state: FoodState;
  kcal: number; // per 100g
  protein: number;
  carbs: number;
  fat: number;
  unitName?: string | null; // e.g. "egg", "chapati", "medium banana"
  unitGrams?: number | null;
  category?: "protein" | "carb" | "dairy" | "fruit" | "dish" | "drink" | "fat" | "other";
  source: "usda" | "local" | "custom" | "estimate";
  dishVisual?: DishVisualKind;
}

export type DishVisualKind =
  | "tea"
  | "coffee"
  | "biryani"
  | "eggs"
  | "banana"
  | "apple"
  | "orange"
  | "strawberry"
  | "mango"
  | "oats"
  | "rice_daal"
  | "chicken_roti"
  | "pudding"
  | "pasta"
  | "plate";

export interface MealSlotItem {
  id: string;
  foodId: string;
  name: string;
  grams: number;
  // Cached macro snapshot for offline/fast slot display
  kcalPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  unitName?: string | null;
  unitGrams?: number | null;
}

export interface MealSlot {
  id: string;
  name: string;
  localTime: string; // HH:MM (24h)
  weekdays: number[]; // 1 = Monday .. 7 = Sunday
  alarm: boolean;
  headsUpMin: number; // default 10
  repeatMin: number; // default 60
  position: number;
  items: MealSlotItem[];
  dishVisual?: DishVisualKind;
  isGymMarker?: boolean;
}

export type MealSource = "plan" | "photo" | "text" | "voice" | "manual";
export type MealStatus = "eaten" | "skipped";

export interface MealItemRecord {
  id: string;
  foodId?: string | null;
  name: string;
  grams: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  kcalPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  isEstimate: boolean;
}

export interface MealRecord {
  id: string;
  slotId?: string | null;
  slotName: string;
  title: string;
  eatenAt: string; // ISO
  localDate: string; // YYYY-MM-DD
  source: MealSource;
  status: MealStatus;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  items: MealItemRecord[];
  dishVisual?: DishVisualKind;
  createdAt: string;
  updatedAt: string;
}

/** One day of eating next to that day's targets. Kept long after the meals themselves. */
export interface DietDay {
  localDate: string; // YYYY-MM-DD
  meals: number;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  targetKcal: number;
  targetProteinG: number;
  targetCarbsG: number;
  targetFatG: number;
  updatedAt: string;
}

export interface MealParseItemDraft {
  id: string;
  nameEn: string;
  nameLocal?: string | null;
  state: FoodState;
  grams: number;
  gramsSource: "user" | "photo_guess";
  confidence: number;
  foodId?: string | null;
  isEstimate: boolean;
  kcalPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
}

export interface MealParseDraft {
  isFood: boolean;
  dishName: string;
  question: string | null;
  items: MealParseItemDraft[];
  source: "photo" | "text" | "voice" | "manual";
  modelUsed: string;
  fromCache?: boolean;
}

export interface WaterLog {
  id: string;
  ml: number;
  drunkAt: string; // ISO
  localDate: string; // YYYY-MM-DD
}

export interface StepDay {
  localDate: string; // YYYY-MM-DD
  steps: number;
  hourly: number[]; // length 24
  source: "sensor" | "manual";
  /** The part of `hourly` that the phone counted; the rest was typed in. */
  sensorHourly?: number[];
  updatedAt: string;
}

export type WorkoutType = "gym" | "run" | "home" | "walk";

export interface WorkoutRecord {
  id: string;
  type: WorkoutType;
  startedAt: string; // ISO
  endedAt: string; // ISO
  localDate: string; // YYYY-MM-DD
  minutes: number;
  kcal: number;
}

export type SleepFeel = "tired" | "okay" | "rested";

export interface SleepLog {
  id: string;
  sleptAt: string; // ISO
  wokeAt: string | null; // ISO (null while sleeping)
  wakeDate: string | null; // YYYY-MM-DD
  plannedWakeTime?: string; // HH:MM
  durationMin: number;
  feel?: SleepFeel | null;
  source: "manual" | "auto";
}

export interface WeightLog {
  id: string;
  kg: number;
  measuredAt: string; // ISO
  localDate: string; // YYYY-MM-DD
}

export type EnergyCheckLevel = "low" | "okay" | "full";

export interface EnergyCheck {
  id: string;
  localDate: string;
  level: EnergyCheckLevel;
  createdAt: string;
}

export interface HealthReminderSettings {
  mealAlarmsEnabled: boolean;
  mealHeadsUpMin: number; // default 10
  mealRepeatMin: number; // default 60
  waterEnabled: boolean;
  waterIntervalMin: number; // default 60
  waterStartHour: number; // default 9
  waterEndHour: number; // default 21
  bedtimeEnabled: boolean;
  bedtimeHour: number; // default 22
  bedtimeMinute: number; // default 45
  wakeEnabled: boolean;
  wakeHour: number; // default 7
  wakeMinute: number; // default 0
  weighInEnabled: boolean;
  weighInWeekday: number; // 5 = Friday
  weighInHour: number; // default 7
  weeklyReportEnabled: boolean;
  weeklyReportWeekday: number; // 0 = Sunday
  weeklyReportHour: number; // default 20
  quietStartHour: number; // default 23
  quietEndHour: number; // default 7
  extraWaterAlertHours?: number[]; // e.g. [14, 18] from Coach Report
}

export type InsightId =
  | "sleep_calories"
  | "sleep_steps"
  | "rest_day_protein"
  | "rest_day_water"
  | "plan_protein_gap"
  | "late_dinner"
  | "weight_pace";

export interface InsightComparison {
  badLabel: string;
  badValue: number;
  badDisplay: string;
  goodLabel: string;
  goodValue: number;
  goodDisplay: string;
  goodColor: string;
}

export interface CoachInsight {
  id: InsightId;
  title: string;
  finding: string;
  evidence: string;
  effectSize: number;
  numbers: Record<string, number>;
  comparison?: InsightComparison;
  actionLabel: string;
  doneActionLabel?: string;
  actionType:
    | "bedtime_reminder"
    | "add_rest_protein"
    | "add_water_alerts"
    | "fix_plan_protein"
    | "move_dinner"
    | "explain_pace";
}

export interface WeeklyCoachReport {
  id: string;
  weekStart: string; // YYYY-MM-DD
  insights: CoachInsight[];
  focus: string;
  actionsTaken: string[];
  generatedAt: string;
  wordedByAi?: boolean;
}

export interface HealthAiCallLog {
  id: string;
  kind: "meal_photo" | "meal_text" | "report_wording";
  model: string;
  ms: number;
  ok: boolean;
  tokens?: number;
  createdAt: string;
}

export interface DailyHealthSnapshot {
  date: string;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  waterMl: number;
  steps: number;
  sleepMin: number;
  workoutMin: number;
  workoutKcal: number;
  weightKg: number | null;
  energyLevel: EnergyCheckLevel | null;
}

export interface DayTimelineItem {
  id: string;
  hour: number;
  minute: number;
  type: "meal" | "water" | "steps" | "workout" | "sleep" | "weight";
  /** The saved record behind it, when it can be removed. */
  recordId?: string;
  title: string;
  subtitle: string;
  metricLabel: string;
}

