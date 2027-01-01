export type Mode = 'home' | 'hostel' | 'office' | 'travel';

export type LifeArea = 'spiritual' | 'physical' | 'mental' | 'work' | 'walk' | 'learning' | 'cold_shower' | 'reading' | 'meditation' | 'stretching' | 'food';

export type TimeBlockCategory = 'morning_routine' | 'work_block' | 'night_routine';

export type HabitDifficultyTier = 'minimum' | 'standard' | 'ambitious';

export interface HabitDifficultyLevels {
  minimum?: string;
  standard?: string;
  ambitious?: string;
}

export type TimeSlot = 'morning' | 'afternoon' | 'evening' | 'night' | 'anytime';

export type HabitLifecycleStage = 'trial' | 'building' | 'maintaining' | 'adopted' | 'archived';

export interface RoutineExperiment {
  id: string;
  name: string;
  habitId: number;
  variantA: { label: string; timeSlot?: TimeSlot; difficulty?: HabitDifficultyTier };
  variantB: { label: string; timeSlot?: TimeSlot; difficulty?: HabitDifficultyTier };
  startDate: string;
  durationDays: number;
  status: 'active' | 'completed' | 'cancelled';
  winner?: 'A' | 'B' | 'inconclusive';
  results?: {
    completionRateA: number;
    completionRateB: number;
    recommendation: string;
  };
}

export interface HabitIcon {
  ios: string;
  android: string;
  web: string;
  library?: 'MaterialCommunityIcons' | 'AntDesign' | 'Ionicons' | 'MaterialIcons';
}

/** Catalog row for achievements (Firestore `achievement_defs` + UI). */
export type AchievementUnlockType = 'streak' | 'detox' | 'consistency' | 'special' | 'phase';

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  icon: HabitIcon;
  type: AchievementUnlockType;
}

export type AchievementCategoryTag = 'mental' | 'spiritual' | 'physical' | 'discipline' | 'gym' | 'diet';

export interface Habit {
  id: number;
  name: string;
  icon: string;       // JSON-encoded HabitIcon
  color: string;
  /** The user picked this icon and colour, so show them instead of ones guessed from the name */
  customLook?: boolean;
  mode: Mode;
  lifeArea: LifeArea;
  targetPerDay: number;
  /** Lower sorts first; used for Home daily order. */
  sortOrder: number;
  createdAt: string;
  /** True if this habit is an extra task activated during Detox Protocol */
  detoxOnly?: boolean;

  // ─── Adaptive Habits & Routines (System 1) ─────────────────
  /** Elastic difficulty tier descriptions */
  difficultyLevels?: HabitDifficultyLevels;
  /** The user's own name for the life area; `lifeArea` holds the closest built-in one */
  customLifeArea?: string;
  /** Preferred time-of-day slot */
  timeSlot?: TimeSlot;
  /** Habit stacking: Anchor habit ID or event name */
  stackedAfterHabitId?: number;
  stackAnchorName?: string;
  /** Prerequisite habit IDs that must happen before this habit */
  prerequisiteHabitIds?: number[];
  /** Habit lifecycle stage */
  lifecycleStage?: HabitLifecycleStage;
  /** User-perceived usefulness rating (1 to 5 stars) */
  usefulnessRating?: number;
  /** Multi-factor effectiveness score (0 to 100) */
  effectivenessScore?: number;
  /** Optional achievement category link so custom-named habits count toward badges */
  achievementCategory?: AchievementCategoryTag;
  /** Soft archival flag */
  archived?: boolean;
}

export function parseHabitIcon(raw: string): HabitIcon {
  try {
    return JSON.parse(raw);
  } catch {
    return { ios: 'star.fill', android: 'star', web: 'star' };
  }
}

export interface Entry {
  id: number;
  habitId: number;
  date: string;
  completed: number; // 0 | 1 (SQLite has no boolean)
}

export interface DailyHabitEntry {
  id: number;
  name: string;
  completed: boolean;
  time: string | null;
  detoxOnly?: boolean;
  completedTier?: HabitDifficultyTier;
  /** Times done so far, for habits done several times a day */
  steps?: number;
  /** The part of `steps` that came from Deen, Fitness, Focus or Diet */
  autoSteps?: number;
  /** Namaz on an Excused day: left out of the day's score */
  excused?: boolean;
}

export interface DailyProgressEntry {
  date: string;
  mode: Mode;
  totalHabits: number;
  checkedHabits: number;
  leftHabits: number;
  completionPercentage: number;
  motivationalMessage: string;
  habits: DailyHabitEntry[];
  isDetoxDay?: boolean;
  updatedAt?: any;
}

export interface RecoveryActionEntry {
  action: string;
  actionName?: string;
  completed: boolean;
  timestamp: string;
}

export interface DailyInterventionDoc {
  date: string;
  totalActions: number;
  completedActions: number;
  leftActions: number;
  actions: RecoveryActionEntry[];
  updatedAt?: any;
}

export type EnergyLevel = 'low' | 'medium' | 'high';
export type MoodState = 'great' | 'balanced' | 'stressed' | 'low';

export interface Metrics {
  date: string;
  screenTime: number;
  riskScore: number;
  relapse: number; // 0 | 1
  /** Minutes slept (logged on Body screen). */
  sleepMinutes: number;
  /** Step count for the day. */
  steps: number;
  /** Water glasses consumed today (250ml each). */
  waterGlasses?: number;
  /** Height in centimeters for BMI. */
  heightCm?: number;
  /** Weight in kilograms. */
  weightKg?: number;
  /** Bedtime string, e.g. "23:00". */
  bedTime?: string;
  /** Wake time string, e.g. "06:30". */
  wakeTime?: string;
  /** Daily energy rating. */
  energyRating?: EnergyLevel;
  /** Daily mood rating. */
  moodRating?: MoodState;
  /** Minutes spent outdoors / in sunlight. */
  outdoorMinutes?: number;
  /** Minutes spent stretching. */
  stretchingMinutes?: number;
  /** Minutes of intentional workout / gym. */
  workoutMinutes?: number;
  /** Minutes of walking logged. */
  walkMinutes?: number;
  /** Minutes of deep work focus logged. */
  deepWorkMinutes?: number;
}

export interface ModeRow {
  currentMode: Mode;
}

export type ChallengeDifficulty = 'easy' | 'medium' | 'hard';

export type ChallengeCategory =
  | 'discipline'
  | 'physical'
  | 'mental'
  | 'spiritual'
  | 'detox'
  | 'streak'
  | 'consistency'
  | 'special';

export type ChallengeStatus = 'locked' | 'active' | 'completed';

export interface Challenge {
  id: number;
  /** Stable id from catalog (e.g. streak_7). */
  defId?: string;
  name: string;
  description: string;
  duration: number;
  progress: number;
  startedAt: string | null;
  completedAt: string | null;
  category: ChallengeCategory;
  /** Short rule text shown on the card (e.g. “No social apps”). */
  rules: string;
  difficulty?: ChallengeDifficulty;
  xp?: number;
  status?: ChallengeStatus;
}

/** An item in the completedChallenges array inside users/{uid}/challenges/state. */
export interface CompletedChallengeItem {
  id: number;
  defId: string;
  name: string;
  duration: number;
  xp: number;
  completedAt: string;
}

/** Single consolidated document at users/{uid}/challenges/state */
export interface ChallengesStateDoc {
  activeChallengeId: number;
  currentProgress: number;
  lastCompletedDate: string | null;
  completedChallenges: CompletedChallengeItem[];
  updatedAt?: any;
}

/** An item in the unlockedAchievements array inside users/{uid}/achievements/state. */
export interface UnlockedAchievementItem {
  id: string; // defId (e.g. "streak_1")
  title: string;
  unlockedAt: string;
}

/** Single consolidated document at users/{uid}/achievements/state */
export interface AchievementsStateDoc {
  unlockedAchievements: UnlockedAchievementItem[];
  updatedAt?: any;
}

/** One finished challenge run (persisted; not removed on template reset). */
export interface ChallengeCompletionRecord {
  id: number;
  sourceChallengeId: number | null;
  name: string;
  duration: number;
  completedAt: string;
}

/** Lifetime aggregates; survives per-challenge reset. */
export interface ChallengeStats {
  totalCompleted: number;
  totalDaysCompleted: number;
}

export type SpiritualCadence = 'daily' | 'weekly';

export interface SpiritualChallengeDef {
  id: number;
  slug: string;
  title: string;
  description: string;
  cadence: SpiritualCadence;
  sortOrder: number;
}

/** Spiritual tracker row with today’s completion and streak. */
export interface SpiritualChallengeDashboard extends SpiritualChallengeDef {
  completedToday: boolean;
  /** Consecutive days (daily) or consecutive full ISO weeks (weekly). */
  streak: number;
  /** Distinct days completed in the current ISO week (Mon–Sun); weekly cadence only. */
  weekDaysComplete: number;
}

export type MealQuality = 'healthy' | 'junk';

export type DietMealTag =
  | 'sugarFree'
  | 'noSoda'
  | 'hasProtein'
  | 'hasVeggies'
  | 'hasFruit'
  | 'waterBeforeMeal'
  | 'homeCooked'
  | 'sunnahThirds';

export interface DietMeal {
  id: number;
  date: string;
  slot: string;
  quality: MealQuality;
  overeating: number; // 0 | 1
  /** Hour of day (0–23) when the meal was eaten — used for late-eating insights. */
  hour: number;
  /** Optional granular diet achievement tags. */
  tags?: DietMealTag[];
}

export interface DietRules {
  noLateEating: boolean;
  /** Meals at or after this hour count as “late” (default 21). */
  lateHour: number;
  lightDinner: boolean;
  noJunkWeekdays: boolean;
}

export interface BodyWeightEntry {
  date: string;
  kg: number;
}

export interface ExerciseEntry {
  id: number;
  date: string;
  type: string;
  durationMinutes: number;
  sets?: number;
  reps?: number;
  weightKg?: number;
  isPR?: boolean;
}

export interface UrgeLog {
  id: number;
  loggedAt: string;
  intensity: number;
  triggerTag: string;
  note: string;
}

export type UrgeTriggerKey =
  | 'bored'
  | 'lonely'
  | 'stressed'
  | 'tired'
  | 'late_night'
  | 'anxious'
  | 'angry'
  | 'idle_scrolling';

export type UrgeStepKind =
  | 'breathing'
  | 'pushups'
  | 'squats'
  | 'call'
  | 'walk'
  | 'prayer'
  | 'wudu'
  | 'ground'
  | 'dhikr'
  | 'cold_water'
  | 'stretch';

export type UrgePlanTier = 'quick' | 'steady' | 'strong';

export interface UrgeRecheckEntry {
  afterStepId: string;
  afterStepLabel: string;
  value: number;
  timestamp: string;
}

export interface UrgeStepLogEntry {
  stepId: string;
  kind: UrgeStepKind;
  title: string;
  durationLabel: string;
  durationSeconds: number;
  status: 'done' | 'skipped';
  repsCompleted?: number;
}

export interface UrgeSharePrefs {
  steps: boolean;
  strength: boolean;
  time: boolean;
  why: boolean;
}

export interface UrgeSupportContact {
  name: string;
  phone: string;
}

export interface UrgeGentleReminderPref {
  enabled: boolean;
  hour: number;
  minute: number;
}

export type UrgeSessionStatus = 'resisted' | 'logged_only' | 'left_early';

export interface UrgeSessionRecord {
  id: number;
  startedAt: string;
  endedAt: string;
  durationSeconds: number;
  triggers: UrgeTriggerKey[];
  location: Mode;
  startIntensity: number;
  endIntensity: number;
  plannedSteps: string[];
  completedSteps: string[];
  skippedSteps: string[];
  helpedMost: string[];
  focusLockUsed: boolean;
  xpEarned: number;
  status: UrgeSessionStatus;
  supportContactCalled: boolean;
  supportContactNotified: boolean;
  /** v2 adaptive plan & history details (optional for backward compatibility) */
  planTier?: UrgePlanTier;
  rechecks?: UrgeRecheckEntry[];
  stepLogs?: UrgeStepLogEntry[];
  sharePrefs?: UrgeSharePrefs;
}

export interface DailyReset {
  date: string;
  morningPlan: string;
  nightReflection: string;
  morningSavedAt: string | null;
  nightSavedAt: string | null;
}

export interface Intervention {
  id: number;
  date: string;
  action: string;
  completed: number; // 0 | 1
}

export type ChatSender = 'user' | 'ai';

export interface ChatMessage {
  id: string;
  text: string;
  sender: ChatSender;
  timestamp: number;
}

export interface CoachExchange {
  id: string;
  userMessage: string;
  userTimestamp: number;
  assistantReply: string;
  assistantTimestamp: number;
}

export interface DailyCoachChatDoc {
  date: string; // YYYY-MM-DD
  createdAt: number;
  updatedAt?: any;
  exchanges: CoachExchange[];
}

export interface RelapseEvent {
  id: number;
  occurredAt: string;
  triggerTag: string;
  note: string;
  hourOfDay: number;
}

export interface TimeBlock {
  id: number;
  category: TimeBlockCategory;
  label: string;
  startTime: string;
  endTime: string;
  sortOrder: number;
  active: number;
}

export interface AchievementUnlockRow {
  achievementId: string;
  unlockedAt: string;
}

export type DeepWorkCategory = 'programming' | 'learning' | 'reading' | 'work' | 'other';
export type DeepWorkTaskType = 'todo' | 'event';
export type DeepWorkSessionStatus = 'completed' | 'abandoned';
export type DeepWorkAbandonReason =
  | 'distraction_urge'
  | 'phone_notification'
  | 'mental_fatigue'
  | 'external_interruption'
  | 'other';

export interface DeepWorkTask {
  id: string | number;
  title: string;
  category: DeepWorkCategory;
  type: DeepWorkTaskType;
  eventTime?: string | null;
  date: string;
  completed: number; // 0 | 1
  targetMinutes: number;
  completedMinutes: number;
  createdAt: string;
}

export interface DeepWorkSession {
  id: string | number;
  taskId?: string | number | null;
  taskTitle: string;
  category: DeepWorkCategory;
  scheduledMinutes: number;
  actualMinutes: number;
  status: DeepWorkSessionStatus;
  abandonReason?: string | null;
  interruptionCount: number;
  date: string;
  startedAt: string;
  endedAt: string;
}

export interface UserProfile {
  uid: string;
  firstName: string;
  email: string;
  createdAt: any;
  updatedAt: any;
  isDeleted: boolean;
  isActive: boolean;
  deletedAt?: any;
  reactivationRequested?: boolean;
  reactivationRequestedAt?: any;
}
