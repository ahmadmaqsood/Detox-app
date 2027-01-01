/**
 * Canonical Firebase Firestore Schema (v1) — 100% Exact Alignment with
 * "Detox app: Firebase database schema aur backend plan" (Pages 3–16).
 *
 * All 15 Collections:
 *  1. users/{uid}                        — Root profile, settings, modules, body, coachAccess, live
 *  2. users/{uid}/data/{name}            — 8 module docs: habits, progress, deen, diet, fitness, focus, urge, weight
 *  3. users/{uid}/days/{YYYY-MM-DD}      — 1 doc per day (all daily logs combined)
 *  4. users/{uid}/months/{YYYY-MM}       — 1 doc per month (calendar bitstrings + daily summary)
 *  5. users/{uid}/urges/{id}             — 1 doc per urge event (1 composite index: outcome + at)
 *  6. users/{uid}/workouts/{id}          — 1 doc per workout
 *  7. users/{uid}/ramadan/{year}         — 1 doc per Hijri year (e.g. "1448")
 *  8. users/{uid}/devices/{installId}    — 1 doc per installed phone
 *  9. users/{uid}/server/{coach|usage}   — 2 server-only docs
 * 10. config/app                         — 1 global admin config doc
 * 11. shares/{id} & shareOwners/{id}     — 30-day public share cards (server)
 * 12. deletions/{uid}                    — 30-day scheduled deletion queue (server)
 * 13. purchases/{hash}                   — Paid subscription webhook receipts (server)
 * 14. feedback/{id}                      — User bug reports / feedback (app creates)
 * 15. stats/{date} & adminLogs/{id}      — Daily DAU stats & admin audit log (server)
 */

export const SCHEMA_VERSION = 1 as const;

export type DataBucketName =
  | "habits"
  | "progress"
  | "deen"
  | "diet"
  | "fitness"
  | "focus"
  | "urge"
  | "weight";

export interface BaseFirestoreDoc {
  v: number; // Schema version (1)
  updatedAt?: unknown; // serverTimestamp()
}

/** 1. `users/{uid}` — Root profile & settings */
export interface CanonicalUserDoc extends BaseFirestoreDoc {
  name: string;
  lang: "en" | "ur-Latn" | "ur";
  tz: string; // e.g. "Asia/Karachi"
  photoPath: string | null; // Storage path ("avatars/{uid}/me.webp"), never URL
  status?: "active" | "deleting"; // Server-only
  plan?: {
    tier: "free" | "pro";
    until?: number | null;
    store?: "play" | "appstore" | null;
  }; // Server-only
  onboarding?: {
    goals: string[];
    work: string;
    hardTime: string;
    checkInAt: string;
  };
  modules?: {
    deen: boolean;
    diet: boolean;
    fitness: boolean;
    focus: boolean;
    challenges: boolean;
    coach: boolean;
  };
  body?: {
    sex?: "male" | "female" | "other";
    birthYear?: number;
    heightCm?: number;
    weightKg?: number;
    goalKg?: number;
  };
  settings?: {
    theme: "light" | "dark" | "auto";
    quietFrom: string;
    quietTo: string;
    discreet: boolean;
    notificationsEnabled?: boolean;
  };
  coachAccess?: {
    habits: boolean;
    urges: boolean;
    prayers: boolean;
    food: boolean;
  };
  live?: {
    streak: number;
    best: number;
    xp: number;
    badges: number;
    urgesResisted: number;
  };
  createdAt?: unknown;
  lastActiveAt?: unknown; // Updated at most once per local day
}

/** 2a. `users/{uid}/data/habits` — All habits (up to 60) & places (up to 10) */
export interface CanonicalHabitItem {
  name: string;
  icon: string;
  color: string;
  places: string[];
  days: number[]; // 1..7
  times: number;
  when: string; // morning | afternoon | evening | night | anytime
  area: string;
  anchor?: string | null;
  remindAt?: string | null;
  tiers?: { min?: string; std?: string; max?: string };
  detoxOnly: boolean;
  source: "self" | "deen" | "fitness" | "focus";
  order: number;
  pausedAt: unknown | null;
}

export interface CanonicalHabitsDoc extends BaseFirestoreDoc {
  placeNow: string;
  places: Record<string, { name: string; icon: string; order: number }>;
  items: Record<string, CanonicalHabitItem>;
}

/** 2b. `users/{uid}/data/progress` — Streaks, XP, badges */
export interface CanonicalProgressDoc extends BaseFirestoreDoc {
  xp: number;
  from: string; // "Streaks only" reset date
  streak: { now: number; best: number; last: string };
  places: Record<string, { now: number; best: number }>;
  habits: Record<string, { now: number; best: number }>;
  totals: {
    goodDays: number;
    perfectDays: number;
    detoxDays: number;
    urgesResisted: number;
  };
  badges: Record<string, string>; // badgeId -> YYYY-MM-DD
}

/** 2c. `users/{uid}/data/deen` */
export interface CanonicalDeenDoc extends BaseFirestoreDoc {
  city: string;
  method: string;
  asr: string;
  adjust: Record<string, number>;
  adhan: Record<string, boolean>;
  owe: { prayers: number; fasts: number };
  quran: { dailyGoalPages: number; currentPage: number };
  private?: { zakatGiven?: boolean };
}

/** 2d. `users/{uid}/data/diet` */
export interface CanonicalDietDoc extends BaseFirestoreDoc {
  goal: number; // kcal
  pace: string;
  waterMl: number;
  plan: Array<{ slot: string; time: string; label?: string }>;
  usual: Array<{ id: string; name: string; kcal: number; p?: number; c?: number; f?: number }>;
}

/** 2e. `users/{uid}/data/fitness` */
export interface CanonicalFitnessDoc extends BaseFirestoreDoc {
  stepGoal: number;
  sleepGoalMins: number;
  wakeAt: string;
  week: Record<string, string>;
  records: Record<string, { val: number; date: string }>;
}

/** 2f. `users/{uid}/data/weight` */
export interface CanonicalWeightDoc extends BaseFirestoreDoc {
  start: { date: string; kg: number } | null;
  points: Array<{ date: string; kg: number }>;
}

/** 2g. `users/{uid}/data/focus` */
export interface CanonicalFocusDoc extends BaseFirestoreDoc {
  timer: { focusMins: number; breakMins: number };
  block: { videos: boolean; social: boolean; games: boolean };
  limits: Record<string, number>;
  screenLimitMins: number;
  day: Array<{ id: string; title: string; start: string; mins: number; done?: boolean }>;
}

/** 2h. `users/{uid}/data/urge` */
export interface CanonicalUrgeSummaryDoc extends BaseFirestoreDoc {
  resisted: number;
  slips: number;
  triggers: Record<string, number>;
  hours: Record<string, number>;
  helped: Record<string, number>;
  contacts: Array<{ name: string; phone: string; role?: string }>;
  checkInAt: string; // e.g. "00:45"
}

/** 3. `users/{uid}/days/{YYYY-MM-DD}` — Complete daily snapshot */
export interface CanonicalDayDoc extends BaseFirestoreDoc {
  date: string; // YYYY-MM-DD in user's local timezone
  tz: string;
  place: string;
  habits?: Record<
    string,
    { n: number; of: number; tier?: string; why?: string }
  >;
  sum?: { done: number; total: number; early: boolean };
  deen?: {
    prayers?: Record<string, { how?: string; rakat?: number }>;
    quran?: { pages: number; goal: number; toPage?: number };
    tasbih?: number;
    adhkar?: { morning?: boolean; evening?: boolean };
    fast?: string | null;
  };
  food?: {
    goal: number;
    kcal: number;
    p: number;
    c: number;
    f: number;
    meals?: Record<
      string,
      {
        slot: string;
        name: string;
        kcal: number;
        items?: Array<{ n: string; g?: number }>;
        photo: string | null;
        by?: "photo" | "text" | "usual";
      }
    >;
  };
  water?: { ml: number; log?: Array<{ at: string; ml: number }> };
  sleep?: { mins: number; feel?: string };
  move?: { steps: number; km?: number; kcal?: number };
  energy?: string;
  focus?: { mins: number };
  screen?: { mins: number; limit?: number };
  detox?: { active?: boolean; tasksDone?: number; opensBlocked?: number };
  urges?: { n: number; won: number };
}

/** 4. `users/{uid}/months/{YYYY-MM}` — Monthly calendar & insights rollup */
export interface CanonicalMonthDoc extends BaseFirestoreDoc {
  month: string; // YYYY-MM
  days: Record<
    string,
    {
      d: number;
      t: number;
      pl?: string;
      e?: boolean;
      x?: boolean;
      off?: boolean;
      p?: number;
      q?: number;
      sl?: number;
      st?: number;
      sc?: number;
      fo?: number;
      w?: number;
      k?: number;
    }
  >;
  marks: Record<string, string>; // habitId -> '1' | '0' | 'x' per day
}

/** 5. `users/{uid}/urges/{id}` — Individual urge event */
export interface CanonicalUrgeEventDoc extends BaseFirestoreDoc {
  at: unknown; // serverTimestamp() / epoch ms
  date: string; // YYYY-MM-DD
  outcome: "open" | "resisted" | "slip";
  from: number; // initial strength 1..10
  to: number; // final strength 1..10
  mins: number;
  triggers: string[];
  place: string;
  steps: Array<{ id: string; mins?: number; done: boolean }>;
  helped: string;
  note: string; // max 500 chars — strictly private, never sent to coach or share cards
}

/** 6. `users/{uid}/workouts/{id}` — Individual workout log */
export interface CanonicalWorkoutDoc extends BaseFirestoreDoc {
  at: unknown;
  date: string;
  type: string;
  name: string;
  mins: number;
  kcal: number;
  moves: Array<{ name: string; sets: number; kg?: number; reps?: number }>;
}

/** 7. `users/{uid}/ramadan/{year}` — Yearly Ramadan doc (e.g. "1448") */
export interface CanonicalRamadanDoc extends BaseFirestoreDoc {
  year: string;
  startOn: string;
  fasts: Record<string, string>;
  taraweeh: Record<string, number>;
  plan: Record<string, unknown>;
  lastTen: Record<string, unknown>;
  eid: Record<string, unknown>;
  shawwal: number;
  fidya: Record<string, unknown>;
}

/** 8. `users/{uid}/devices/{installId}` */
export interface CanonicalDeviceDoc extends BaseFirestoreDoc {
  token: string | null;
  platform: "ios" | "android" | "web";
  appVersion: string;
}

/** 9. `users/{uid}/server/{coach|usage}` (Server-only) */
export interface CanonicalServerCoachDoc extends BaseFirestoreDoc {
  memory: string; // <= 120 words
}

export interface CanonicalServerUsageDoc extends BaseFirestoreDoc {
  day: string; // YYYY-MM-DD
  coach: number;
  scan: number;
}

/** 10. `config/app` (Admin-only write, app read) */
export interface CanonicalConfigAppDoc extends BaseFirestoreDoc {
  minVersion: string;
  ai: {
    off: boolean;
    model: string;
    dailyLimit: number;
    scanLimit: number;
  };
  limits: {
    maxHabits: number;
    maxPlaces: number;
  };
  ramadan: { currentHijriYear: string; startDate: string };
  fitrana: number;
  silverPerGram: number;
}

/** Canonical path builders — single source of truth for all 15 collections */
export const FS_PATHS = {
  user: (uid: string) => `users/${uid}`,
  data: (uid: string, name: DataBucketName) => `users/${uid}/data/${name}`,
  day: (uid: string, isoDate: string) => `users/${uid}/days/${isoDate}`,
  month: (uid: string, yyyyMm: string) => `users/${uid}/months/${yyyyMm}`,
  urges: (uid: string) => `users/${uid}/urges`,
  workouts: (uid: string) => `users/${uid}/workouts`,
  ramadan: (uid: string, hijriYear: string) =>
    `users/${uid}/ramadan/${hijriYear}`,
  device: (uid: string, installId: string) =>
    `users/${uid}/devices/${installId}`,
  server: (uid: string, name: "coach" | "usage") =>
    `users/${uid}/server/${name}`,
  configApp: () => `config/app`,
  share: (id: string) => `shares/${id}`,
  shareOwner: (id: string) => `shareOwners/${id}`,
  deletion: (uid: string) => `deletions/${uid}`,
  purchase: (hash: string) => `purchases/${hash}`,
  feedback: () => `feedback`,
  stats: (isoDate: string) => `stats/${isoDate}`,
  adminLogs: () => `adminLogs`,
} as const;
