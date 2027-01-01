import Storage from "@/lib/userScopedStorage";
import {
  collection,
  deleteDoc,
  doc,
  getDocsFromServer,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  where,
} from "firebase/firestore";

import { addCalendarDays, toLocalISO, todayISO } from "@/lib/dateUtils";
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
  DietDay,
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
  dietDays: "@detox_hp_diet_days_v1",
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

/**
 * Fails when the phone's storage can't be read. An unreadable list must never look empty:
 * the next change would save over it.
 */
async function readLocal<T>(key: string, fallback: T): Promise<T> {
  const raw = await Storage.getItem(key).catch(() => Storage.getItem(key));
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/** Reads this phone's copy. On a new phone it first waits for the account's cloud copy. */
async function readJson<T>(key: string, fallback: T): Promise<T> {
  await ensureRestored();
  return readLocal(key, fallback);
}

async function writeJson<T>(key: string, value: T): Promise<void> {
  try {
    await Storage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

let queue: Promise<unknown> = Promise.resolve();

/** Changes run one after another, so quick taps never overwrite each other. */
function inOrder<T>(work: () => Promise<T>): Promise<T> {
  const run = queue.then(work, work);
  queue = run.catch(() => { });
  return run;
}

/** Reads what is saved, changes it and saves it, then sends the named cloud documents. */
async function change<T>(
  key: string,
  fallback: T,
  next: (current: T) => T,
  collectionName: string,
  docIds: (value: T, before: T) => string[],
): Promise<T> {
  await ensureRestored();
  return inOrder(async () => {
    const before = await readLocal(key, fallback);
    const value = next(before);
    await writeJson(key, value);
    await send(docIds(value, before).map((id) => `${collectionName}/${id}`));
    return value;
  });
}

// ─── Cloud copy ────────────────────────────────────────────────

type AnyDoc = Record<string, any>;

interface CloudList {
  key: string;
  idOf: (item: AnyDoc) => string;
  /** Newest first by this field; `keep` is how many this phone holds. */
  sortBy?: string;
  keep?: number;
}

/** Collections that hold one document per item of a local list. */
const CLOUD_LISTS: Record<string, CloudList> = {
  daily_targets: { key: KEYS.targetsHistory, idOf: (x) => x.validFrom, sortBy: "validFrom", keep: 200 },
  custom_foods: { key: KEYS.customFoods, idOf: (x) => x.id },
  meal_slots: { key: KEYS.mealSlots, idOf: (x) => x.id },
  health_meals: { key: KEYS.meals, idOf: (x) => x.id, sortBy: "eatenAt", keep: 600 },
  water_logs: { key: KEYS.waterLogs, idOf: (x) => x.id, sortBy: "drunkAt", keep: 800 },
  health_workouts: { key: KEYS.workouts, idOf: (x) => x.id, sortBy: "startedAt", keep: 300 },
  sleep_logs: { key: KEYS.sleepLogs, idOf: (x) => x.id, sortBy: "sleptAt", keep: 200 },
  weight_logs: { key: KEYS.weightLogs, idOf: (x) => x.localDate, sortBy: "localDate", keep: 500 },
  energy_checks: { key: KEYS.energyChecks, idOf: (x) => x.id, sortBy: "localDate", keep: 120 },
  diet_days: { key: KEYS.dietDays, idOf: (x) => x.localDate, sortBy: "localDate", keep: 800 },
  coach_reports: { key: KEYS.coachReports, idOf: (x) => x.weekStart, sortBy: "weekStart", keep: 16 },
};
/** One "state" document each. */
const CLOUD_STATES: Record<string, string> = {
  health_profile: KEYS.profile,
  health_reminders: KEYS.reminders,
  health_coach_actions: KEYS.coachActions,
};

/** "new" or "used" until the cloud copy was joined once, then "done". */
const RESTORE_KEY = "@detox_hp_restore_v1";
/** Cloud documents still waiting to be sent: "collection/id" -> number of the latest try. */
const UNSENT_KEY = "@detox_hp_unsent_v1";

let sendNumber = 0;

/** What this phone holds for a cloud document, or null when it was deleted here. */
async function localDoc(path: string): Promise<AnyDoc | null> {
  const [name, id] = path.split("/");
  if (name === "health_coach_actions") {
    return { actions: await readLocal<string[]>(KEYS.coachActions, []) };
  }
  if (CLOUD_STATES[name]) return readLocal<AnyDoc | null>(CLOUD_STATES[name], null);
  if (name === "step_days") return (await readLocal<AnyDoc>(KEYS.stepDays, {}))[id] ?? null;
  const list = CLOUD_LISTS[name];
  return (await readLocal<AnyDoc[]>(list.key, [])).find((x) => list.idOf(x) === id) ?? null;
}

/**
 * Notes the documents as unsent and sends them in the background. What can't be sent now is
 * sent the next time the app opens. Runs inside `inOrder`; never waits for the network.
 */
async function send(paths: string[]): Promise<void> {
  const uid = getCurrentFirebaseUser()?.uid;
  if (!uid || paths.length === 0) return;
  const unsent = await readLocal<Record<string, number>>(UNSENT_KEY, {});
  const ticket = ++sendNumber;
  for (const path of paths) unsent[path] = ticket;
  await writeJson(UNSENT_KEY, unsent);
  for (const path of paths) void upload(uid, path, await localDoc(path), ticket);
}

async function upload(uid: string, path: string, data: AnyDoc | null, ticket: number) {
  const db = getFirestoreDb();
  if (!db || getCurrentFirebaseUser()?.uid !== uid) return;
  try {
    const ref = doc(db, "users", uid, ...path.split("/"));
    if (data) await setDoc(ref, JSON.parse(JSON.stringify(data)), { merge: true });
    else await deleteDoc(ref);
    await inOrder(async () => {
      if (getCurrentFirebaseUser()?.uid !== uid) return;
      const unsent = await readLocal<Record<string, number>>(UNSENT_KEY, {});
      if (unsent[path] !== ticket) return; // changed again meanwhile
      delete unsent[path];
      await writeJson(UNSENT_KEY, unsent);
    });
  } catch {
    // stays on the unsent list for the next launch
  }
}

async function readCloudList(uid: string, name: string, sortBy?: string, keep?: number) {
  const ref = collection(getFirestoreDb()!, "users", uid, name);
  const snap = await getDocsFromServer(
    sortBy && keep ? query(ref, orderBy(sortBy, "desc"), limit(keep)) : ref,
  );
  return snap.docs;
}

/**
 * Joins the account's cloud copy into this phone, once. A phone that already had records keeps
 * its own (a record missing there may have been deleted) and only sends what the cloud lacks.
 */
async function joinWithCloud(uid: string, isNewPhone: boolean): Promise<void> {
  const listNames = Object.keys(CLOUD_LISTS);
  const [lists, steps, states] = await Promise.all([
    Promise.all(listNames.map((n) => readCloudList(uid, n, CLOUD_LISTS[n].sortBy, CLOUD_LISTS[n].keep))),
    readCloudList(uid, "step_days", "localDate", 400),
    Promise.all(Object.keys(CLOUD_STATES).map((n) => readCloudList(uid, n))),
  ]);

  await inOrder(async () => {
    if (getCurrentFirebaseUser()?.uid !== uid) return;
    const waiting = await readLocal<Record<string, number>>(UNSENT_KEY, {});
    const toSend: string[] = [];

    for (const [i, name] of listNames.entries()) {
      const { key, idOf, sortBy, keep } = CLOUD_LISTS[name];
      const local = await readLocal<AnyDoc[]>(key, []);
      const cloudIds = new Set(lists[i].map((d) => d.id));
      const oldestInCloud = sortBy && lists[i].length === keep ? lists[i].at(-1)?.data()[sortBy] : "";
      for (const item of local) {
        // Older than what was read: it may well be in the cloud
        if (!cloudIds.has(idOf(item)) && (!sortBy || String(item[sortBy]) >= String(oldestInCloud))) {
          toSend.push(`${name}/${idOf(item)}`);
        }
      }
      if (!isNewPhone) continue;
      const localIds = new Set(local.map(idOf));
      const joined = [
        ...local,
        ...lists[i]
          .filter((d) => !localIds.has(d.id) && waiting[`${name}/${d.id}`] === undefined)
          .map((d) => d.data()),
      ];
      if (sortBy) joined.sort((a, b) => String(b[sortBy]).localeCompare(String(a[sortBy])));
      if (joined.length > 0) await writeJson(key, joined.slice(0, keep));
    }

    const localSteps = await readLocal<AnyDoc>(KEYS.stepDays, {});
    const cloudSteps = Object.fromEntries(steps.map((d) => [d.id, d.data()]));
    for (const day of Object.keys(localSteps)) {
      if (!cloudSteps[day] && steps.length < 400) toSend.push(`step_days/${day}`);
    }
    if (isNewPhone && steps.length > 0) {
      const joined: AnyDoc = { ...cloudSteps };
      for (const [day, own] of Object.entries(localSteps)) {
        if ((own.steps ?? 0) >= (joined[day]?.steps ?? 0)) joined[day] = own;
      }
      await writeJson(KEYS.stepDays, joined);
    }

    for (const [i, name] of Object.keys(CLOUD_STATES).entries()) {
      const cloud = states[i].find((d) => d.id === "state")?.data();
      const own = await Storage.getItem(CLOUD_STATES[name]);
      if (!own && cloud && isNewPhone) {
        await writeJson(CLOUD_STATES[name], name === "health_coach_actions" ? (cloud.actions ?? []) : cloud);
      } else if (own && !cloud) toSend.push(`${name}/state`);
    }

    await Storage.setItem(RESTORE_KEY, "done");
    await send(Array.from(new Set([...Object.keys(waiting), ...toSend])));
  });
}

const RESTORE_WAIT_MS = 5000;
/** Offline, the join with the cloud copy is tried again after this. */
const RESTORE_RETRY_MS = 60_000;
let joining: Promise<unknown> = Promise.resolve();
let restore: { uid: string; ready: Promise<void> } | null = null;

/** Once per launch: joins the cloud copy if that never happened, and sends what was waiting. */
function ensureRestored(): Promise<void> {
  const uid = getCurrentFirebaseUser()?.uid;
  if (!uid || !getFirestoreDb()) return Promise.resolve();
  if (restore?.uid !== uid) {
    const attempt = { uid, ready: startRestore(uid) };
    restore = attempt;
  }
  return restore!.ready;
}

/** Resolves when this phone's copy may be read: a new phone waits, but never long. */
async function startRestore(uid: string): Promise<void> {
  let state = await Storage.getItem(RESTORE_KEY);
  if (state === "done") {
    void inOrder(async () => {
      const waiting = Object.keys(await readLocal<Record<string, number>>(UNSENT_KEY, {}));
      if (getCurrentFirebaseUser()?.uid === uid) await send(waiting);
    });
    return;
  }
  if (!state) {
    const saved = await Promise.all(
      [KEYS.stepDays, ...Object.values(CLOUD_STATES), ...Object.values(CLOUD_LISTS).map((l) => l.key)].map(
        (key) => Storage.getItem(key),
      ),
    );
    state = saved.some(Boolean) ? "used" : "new";
    await Storage.setItem(RESTORE_KEY, state);
  }
  const isNewPhone = state === "new";
  const joined = (joining = joinWithCloud(uid, isNewPhone)
    .then(() => {
      if (!isNewPhone) return;
      // The restored meal times and goals have reminders of their own
      import("./healthNotifications").then((m) => m.rebuildHealthNotifications()).catch(() => { });
    })
    .catch(() => {
      // Offline: try again in a minute
      setTimeout(() => {
        if (restore?.uid === uid) restore = null;
      }, RESTORE_RETRY_MS);
    }));
  if (isNewPhone) {
    await Promise.race([joined, new Promise((resolve) => setTimeout(resolve, RESTORE_WAIT_MS))]);
  }
}

// ─── Changes made on another phone ─────────────────────────────

/** How far back another phone's changes are followed, by each list's own date. */
const LIVE_DAYS = 7;
const LIVE_DATE: Record<string, string> = {
  health_meals: "localDate",
  water_logs: "localDate",
  health_workouts: "localDate",
  sleep_logs: "sleptAt",
  weight_logs: "localDate",
  energy_checks: "localDate",
  diet_days: "localDate",
  daily_targets: "validFrom",
  meal_slots: "",
  custom_foods: "",
};

/** Saves what the cloud holds, except where this phone has a newer change still to send. */
async function takeFromCloud(
  uid: string,
  name: string,
  docs: Map<string, AnyDoc>,
  isGone: (id: string, item: AnyDoc) => boolean,
): Promise<boolean> {
  return inOrder(async () => {
    if (getCurrentFirebaseUser()?.uid !== uid) return false;
    const unsent = await readLocal<Record<string, number>>(UNSENT_KEY, {});
    const mine = (id: string) => unsent[`${name}/${id}`] !== undefined;

    if (CLOUD_STATES[name]) {
      const cloud = docs.get("state");
      if (!cloud || mine("state")) return false;
      const value = name === "health_coach_actions" ? (cloud.actions ?? []) : cloud;
      const own = await readLocal<unknown>(CLOUD_STATES[name], null);
      if (sameData(own, value)) return false;
      await writeJson(CLOUD_STATES[name], value);
      return true;
    }
    if (name === "step_days") {
      const own = await readLocal<AnyDoc>(KEYS.stepDays, {});
      // Each phone counts for itself, so the one that counted more is right
      const ahead = Array.from(docs).filter(
        ([id, d]) => !mine(id) && (d.steps ?? 0) > (own[id]?.steps ?? 0),
      );
      if (ahead.length === 0) return false;
      await writeJson(KEYS.stepDays, { ...own, ...Object.fromEntries(ahead) });
      return true;
    }
    const { key, idOf, sortBy, keep } = CLOUD_LISTS[name];
    const own = await readLocal<AnyDoc[]>(key, []);
    let changed = false;
    const next = own.flatMap((item) => {
      const id = idOf(item);
      const cloud = docs.get(id);
      docs.delete(id);
      if (mine(id)) return [item];
      if (cloud && !sameData(item, cloud)) {
        changed = true;
        return [cloud];
      }
      if (!cloud && isGone(id, item)) {
        changed = true;
        return [];
      }
      return [item];
    });
    for (const [id, cloud] of docs) {
      if (mine(id)) continue; // deleted here, not sent yet
      next.push(cloud);
      changed = true;
    }
    if (!changed) return false;
    if (sortBy) next.sort((a, b) => String(b[sortBy]).localeCompare(String(a[sortBy])));
    await writeJson(key, next.slice(0, keep));
    return true;
  });
}

/** Same content, whatever the order of the fields. */
function sameData(a: unknown, b: unknown): boolean {
  const flat = (v: unknown): unknown =>
    Array.isArray(v)
      ? v.map(flat)
      : v && typeof v === "object"
        ? Object.entries(v)
            .filter(([, x]) => x !== undefined)
            .sort(([x], [y]) => x.localeCompare(y))
            .map(([k, x]) => [k, flat(x)])
        : v;
  return JSON.stringify(flat(a)) === JSON.stringify(flat(b));
}

/** Follows the account's Diet and Fitness records while the app is open. */
export function followHealthCloud(uid: string, onChange: () => void): () => void {
  let stopped = false;
  const stops: (() => void)[] = [];
  const isJoined = async () => (await Storage.getItem(RESTORE_KEY)) === "done";
  void ensureRestored(); // sends what was waiting
  void (async () => {
    // A new phone on a slow connection shows its screens before the records are here
    if (!(await isJoined())) {
      while (true) {
        await ensureRestored();
        await joining;
        if (stopped) return;
        if (await isJoined()) break;
        await new Promise((resolve) => setTimeout(resolve, RESTORE_RETRY_MS + 1000));
      }
      onChange();
    }
    const db = getFirestoreDb();
    if (stopped || !db) return;
    const since = addCalendarDays(todayISO(), -LIVE_DAYS);
    const names = [...Object.keys(LIVE_DATE), "step_days", ...Object.keys(CLOUD_STATES)];
    for (const name of names) {
      const field = name === "step_days" ? "localDate" : LIVE_DATE[name];
      const all = collection(db, "users", uid, name);
      stops.push(
        onSnapshot(
          field ? query(all, where(field, ">=", since)) : all,
          { includeMetadataChanges: true },
          (snap) => {
            if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) return;
            const docs = new Map(snap.docs.map((d) => [d.id, d.data() as AnyDoc]));
            const isGone = (_: string, item: AnyDoc) => !field || String(item[field]) >= since;
            void takeFromCloud(uid, name, docs, isGone)
              .then((changed) => changed && !stopped && onChange())
              .catch(() => { });
          },
          () => { },
        ),
      );
    }
  })().catch(() => { });
  return () => {
    stopped = true;
    stops.forEach((stop) => stop());
  };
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

async function patchProfile(patch: Partial<HealthProfile>): Promise<void> {
  await change<HealthProfile | null>(
    KEYS.profile,
    null,
    (p) => ({ ...(p ?? STARTER_PROFILE), ...patch, updatedAt: new Date().toISOString() }),
    "health_profile",
    () => ["state"],
  );
}

/** For someone who sets a goal in Fitness before the Diet setup. */
const STARTER_PROFILE: HealthProfile = {
  sex: "male",
  birthDate: "",
  age: 24,
  heightCm: 175,
  currentWeightKg: 74.7,
  activity: "light",
  goalType: "lose",
  pace: "steady",
  goalKg: 70,
  timezone: "",
  waterGoalMl: DEFAULT_WATER_GOAL_ML,
  stepsGoal: DEFAULT_STEPS_GOAL,
  sleepGoalMin: DEFAULT_SLEEP_GOAL_MIN,
  setupCompleted: false,
  updatedAt: "",
};

export const allowMealPhotos = () => patchProfile({ aiPhotoConsentGiven: true });

export const setWaterGoal = (ml: number) =>
  patchProfile({ waterGoalMl: Math.max(1000, Math.min(6000, Math.round(ml))) });

export const setStepsGoal = (steps: number) =>
  patchProfile({ stepsGoal: Math.max(1000, Math.min(50_000, Math.round(steps / 500) * 500)) });

export const setSleepGoal = (minutes: number) =>
  patchProfile({ sleepGoalMin: Math.max(240, Math.min(720, Math.round(minutes / 15) * 15)) });

export async function saveHealthProfile(profile: HealthProfile): Promise<DailyTargets> {
  const updated: HealthProfile = {
    ...profile,
    setupCompleted: true,
    updatedAt: new Date().toISOString(),
  };
  await change<HealthProfile | null>(KEYS.profile, null, () => updated, "health_profile", () => [
    "state",
  ]);

  const target = await saveTargetsFor(updated);

  // Seed default meal slots on first setup
  await change<MealSlot[]>(
    KEYS.mealSlots,
    [],
    (slots) => (slots.length === 0 ? buildDefaultMealSlots() : slots),
    "meal_slots",
    (slots, before) => (before.length === 0 ? slots.map((x) => x.id) : []),
  );

  // Mirror weight/height into legacy metrics for existing Coach/LifeHub
  void saveMetrics({
    date: todayISO(),
    weightKg: updated.currentWeightKg,
    heightCm: updated.heightCm,
  }).catch(() => { });

  return target;
}

/** Adds a dated target row, so earlier days keep the targets they had. */
async function saveTargetsFor(p: HealthProfile): Promise<DailyTargets> {
  const target = calculateDailyTargets({
    sex: p.sex,
    age: p.age,
    heightCm: p.heightCm,
    currentWeightKg: p.currentWeightKg,
    activity: p.activity,
    goalType: p.goalType,
    pace: p.pace,
    goalKg: p.goalKg,
    validFrom: todayISO(),
  });
  await change<DailyTargets[]>(
    KEYS.targetsHistory,
    [],
    (history) =>
      [target, ...history.filter((t) => t.validFrom !== target.validFrom)].sort((a, b) =>
        b.validFrom.localeCompare(a.validFrom),
      ),
    "daily_targets",
    () => [target.validFrom],
  );
  await recordDietDay(target.validFrom);
  return target;
}

export async function getCurrentDailyTargets(date = todayISO()): Promise<DailyTargets> {
  const history = await readJson<DailyTargets[]>(KEYS.targetsHistory, []);
  const match = history.find((t) => t.validFrom <= date) ?? history[history.length - 1];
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
  await change<FoodItem[]>(
    KEYS.customFoods,
    [],
    (list) => [food, ...list.filter((f) => f.id !== food.id)],
    "custom_foods",
    () => [food.id],
  );
}

// ─── Meal Slots (Editable daily template — starts empty for brand-new users) ──

export async function getMealSlots(): Promise<MealSlot[]> {
  const stored = await readJson<MealSlot[]>(KEYS.mealSlots, []);
  return [...stored].sort((a, b) => a.localTime.localeCompare(b.localTime));
}

/** Optional one-tap starter template — ONLY called if user explicitly taps "Load starter plan" */
export async function seedStarterMealSlots(): Promise<MealSlot[]> {
  // Also names the replaced ones, so the cloud drops them
  return change<MealSlot[]>(KEYS.mealSlots, [], buildDefaultMealSlots, "meal_slots", (next, before) =>
    Array.from(new Set([...before, ...next].map((x) => x.id))),
  );
}

export async function saveMealSlot(slot: MealSlot): Promise<MealSlot[]> {
  return change<MealSlot[]>(
    KEYS.mealSlots,
    [],
    (list) =>
      [...list.filter((s) => s.id !== slot.id), slot]
        .sort((a, b) => a.localTime.localeCompare(b.localTime))
        .map((s, idx) => ({ ...s, position: idx })),
    "meal_slots",
    () => [slot.id],
  );
}

export async function deleteMealSlot(slotId: string): Promise<MealSlot[]> {
  const next = await change<MealSlot[]>(
    KEYS.mealSlots,
    [],
    (list) => list.filter((s) => s.id !== slotId),
    "meal_slots",
    () => [slotId],
  );
  return next.sort((a, b) => a.localTime.localeCompare(b.localTime));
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
  await change<MealRecord[]>(
    KEYS.meals,
    [],
    (all) => [meal, ...all.filter((m) => m.id !== meal.id)].slice(0, 600),
    "health_meals",
    () => [meal.id],
  );
  await recordDietDay(meal.localDate);
  return meal;
}

export async function deleteMealRecord(id: string): Promise<void> {
  let day: string | undefined;
  await change<MealRecord[]>(
    KEYS.meals,
    [],
    (all) => {
      day = all.find((m) => m.id === id)?.localDate;
      return all.filter((m) => m.id !== id);
    },
    "health_meals",
    () => [id],
  );
  if (day) await recordDietDay(day);
}

// ─── Diet days (what was eaten against the target, day by day) ─

async function summariseDay(date: string, meals: MealRecord[]): Promise<DietDay | null> {
  const eaten = meals.filter((m) => m.localDate === date && m.status === "eaten");
  if (eaten.length === 0) return null;
  const target = await getCurrentDailyTargets(date);
  const sum = (of: (m: MealRecord) => number) => Math.round(eaten.reduce((n, m) => n + of(m), 0));
  return {
    localDate: date,
    meals: eaten.length,
    kcal: sum((m) => m.kcal),
    proteinG: sum((m) => m.proteinG),
    carbsG: sum((m) => m.carbsG),
    fatG: sum((m) => m.fatG),
    targetKcal: target.kcal,
    targetProteinG: target.proteinG,
    targetCarbsG: target.carbsG,
    targetFatG: target.fatG,
    updatedAt: new Date().toISOString(),
  };
}

async function recordDietDay(date: string): Promise<void> {
  const day = await summariseDay(date, await getAllMeals());
  await change<DietDay[]>(
    KEYS.dietDays,
    [],
    (all) =>
      [...(day ? [day] : []), ...all.filter((d) => d.localDate !== date)]
        .sort((a, b) => b.localDate.localeCompare(a.localDate))
        .slice(0, 800),
    "diet_days",
    (_, before) => (day || before.some((d) => d.localDate === date) ? [date] : []),
  );
}

/** Every day with food, newest first. Days logged before this list existed are added once. */
export async function getDietDays(): Promise<DietDay[]> {
  const [saved, meals] = await Promise.all([
    readJson<DietDay[]>(KEYS.dietDays, []),
    getAllMeals(),
  ]);
  const known = new Set(saved.map((d) => d.localDate));
  const missing = Array.from(
    new Set(meals.filter((m) => m.status === "eaten").map((m) => m.localDate)),
  ).filter((d) => !known.has(d));
  if (missing.length === 0) return saved;
  for (const date of missing) await recordDietDay(date);
  return readJson<DietDay[]>(KEYS.dietDays, []);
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
  const next = await change<WaterLog[]>(
    KEYS.waterLogs,
    [],
    (all) => [entry, ...all].slice(0, 800),
    "water_logs",
    () => [entry.id],
  );

  const dayMl = next.filter((w) => w.localDate === date).reduce((s, w) => s + w.ml, 0);
  void saveMetrics({ date, waterGlasses: Math.round(dayMl / 250) }).catch(() => { });
  import("@/lib/habitAutoTick").then((m) => m.autoTickSoon()).catch(() => { });
  return entry;
}

export async function deleteWaterLog(id: string): Promise<void> {
  let target: WaterLog | undefined;
  const next = await change<WaterLog[]>(
    KEYS.waterLogs,
    [],
    (all) => {
      target = all.find((w) => w.id === id);
      return all.filter((w) => w.id !== id);
    },
    "water_logs",
    () => [id],
  );
  if (target) {
    const date = target.localDate;
    const dayMl = next.filter((w) => w.localDate === date).reduce((s, w) => s + w.ml, 0);
    void saveMetrics({ date, waterGlasses: Math.round(dayMl / 250) }).catch(
      () => { },
    );
  }
  import("@/lib/habitAutoTick").then((m) => m.autoTickSoon(undefined, true)).catch(() => { });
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

async function changeStepDay(date: string, next: (day: StepDay) => StepDay): Promise<StepDay> {
  const empty = await getStepDay(date);
  const map = await change<Record<string, StepDay>>(
    KEYS.stepDays,
    {},
    (days) => ({
      ...days,
      [date]: { ...next(days[date] ?? empty), localDate: date, updatedAt: new Date().toISOString() },
    }),
    "step_days",
    () => [date],
  );
  void saveMetrics({ date, steps: map[date].steps }).catch(() => { });
  import("@/lib/habitAutoTick").then((m) => m.autoTickSoon(date)).catch(() => { });
  return map[date];
}

const noHours = () => Array.from({ length: 24 }, () => 0);

/** Steps the user typed in for one hour. A negative number takes some back. */
export function addManualSteps(steps: number, hour: number, date = todayISO()): Promise<StepDay> {
  return changeStepDay(date, (day) => {
    const hourly = [...day.hourly];
    const typed = hourly[hour] - (sensorPart(day)[hour] ?? 0);
    const add = Math.max(-typed, Math.min(50_000, Math.round(steps)));
    hourly[hour] += add;
    return { ...day, sensorHourly: sensorPart(day), hourly, steps: day.steps + add };
  });
}

/** Saved before both parts were kept apart: a synced day was all sensor. */
const sensorPart = (day: StepDay) =>
  day.sensorHourly ?? (day.source === "sensor" ? [...day.hourly] : noHours());

/** What the phone counted. It only grows, and typed-in steps stay on top of it. */
export async function saveSensorSteps(
  date: string,
  count: (before: number[]) => number[],
): Promise<void> {
  const day = await getStepDay(date);
  const now = sensorPart(day);
  if (count(now).every((n, h) => Math.round(n) <= now[h])) return;
  await changeStepDay(date, (current) => {
    const before = sensorPart(current);
    const sensorHourly = count(before).map((n, h) => Math.max(before[h], Math.round(n)));
    const hourly = current.hourly.map((n, h) => n - before[h] + sensorHourly[h]);
    return {
      ...current,
      sensorHourly,
      hourly,
      steps: hourly.reduce((a, b) => a + b, 0),
      source: "sensor",
    };
  });
}

// ─── Workouts ──────────────────────────────────────────────────

export async function getAllWorkouts(): Promise<WorkoutRecord[]> {
  return readJson<WorkoutRecord[]>(KEYS.workouts, []);
}

export async function saveWorkoutRecord(workout: WorkoutRecord): Promise<WorkoutRecord> {
  const next = await change<WorkoutRecord[]>(
    KEYS.workouts,
    [],
    (all) => [workout, ...all.filter((w) => w.id !== workout.id)].slice(0, 300),
    "health_workouts",
    () => [workout.id],
  );

  const dayMin = next
    .filter((w) => w.localDate === workout.localDate)
    .reduce((s, w) => s + w.minutes, 0);
  void saveMetrics({ date: workout.localDate, workoutMinutes: dayMin }).catch(() => { });
  import("@/lib/habitAutoTick").then((m) => m.autoTickSoon(workout.localDate)).catch(() => { });
  return workout;
}

export async function deleteWorkout(id: string): Promise<void> {
  let day: string | undefined;
  const next = await change<WorkoutRecord[]>(
    KEYS.workouts,
    [],
    (all) => {
      day = all.find((w) => w.id === id)?.localDate;
      return all.filter((w) => w.id !== id);
    },
    "health_workouts",
    () => [id],
  );
  if (!day) return;
  const minutes = next.filter((w) => w.localDate === day).reduce((n, w) => n + w.minutes, 0);
  void saveMetrics({ date: day, workoutMinutes: minutes }).catch(() => { });
  import("@/lib/habitAutoTick").then((m) => m.autoTickSoon(day, true)).catch(() => { });
}

// ─── Sleep Logs ────────────────────────────────────────────────

export async function getAllSleepLogs(): Promise<SleepLog[]> {
  return readJson<SleepLog[]>(KEYS.sleepLogs, []);
}

export async function getActiveSleepLog(): Promise<SleepLog | null> {
  const all = await getAllSleepLogs();
  return all.find((s) => !s.wokeAt) ?? null;
}

/** The evening a night belongs to: going to bed at 1 AM is still yesterday's night. */
export function nightOf(sleptAt: string): string {
  return toLocalISO(new Date(new Date(sleptAt).getTime() - 6 * 3600_000));
}

/** Takes back "I'm going to sleep" pressed by mistake, or removes a saved night. */
export async function deleteSleepLog(id: string): Promise<void> {
  let gone: SleepLog | undefined;
  await change<SleepLog[]>(
    KEYS.sleepLogs,
    [],
    (all) => {
      gone = all.find((s) => s.id === id);
      return all.filter((s) => s.id !== id);
    },
    "sleep_logs",
    () => [id],
  );
  if (!gone) return;
  if (gone.wakeDate) void saveMetrics({ date: gone.wakeDate, sleepMinutes: 0 }).catch(() => { });
  const days = Array.from(new Set([nightOf(gone.sleptAt), gone.wakeDate ?? ""].filter(Boolean)));
  import("@/lib/habitAutoTick")
    .then((m) => days.forEach((d) => m.autoTickSoon(d, true)))
    .catch(() => { });
}

export async function startSleepLog(plannedWakeTime = "07:00"): Promise<SleepLog> {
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
  await change<SleepLog[]>(
    KEYS.sleepLogs,
    [],
    (all) => [entry, ...all.filter((s) => s.wokeAt != null)].slice(0, 200),
    "sleep_logs",
    // An unfinished night it replaces goes from the cloud too
    (_, before) => [entry.id, ...before.filter((s) => s.wokeAt == null).map((s) => s.id)],
  );
  import("@/lib/habitAutoTick").then((m) => m.autoTickSoon(nightOf(entry.sleptAt))).catch(() => { });
  return entry;
}

export async function saveSleepLog(entry: SleepLog): Promise<SleepLog> {
  await change<SleepLog[]>(
    KEYS.sleepLogs,
    [],
    (all) => [entry, ...all.filter((s) => s.id !== entry.id)].slice(0, 200),
    "sleep_logs",
    () => [entry.id],
  );
  if (entry.wakeDate && entry.durationMin > 0) {
    void saveMetrics({ date: entry.wakeDate, sleepMinutes: entry.durationMin }).catch(() => { });
  }
  const days = Array.from(new Set([nightOf(entry.sleptAt), entry.wakeDate ?? ""].filter(Boolean)));
  import("@/lib/habitAutoTick")
    .then((m) => days.forEach((d) => m.autoTickSoon(d)))
    .catch(() => { });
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
  await change<WeightLog[]>(
    KEYS.weightLogs,
    [],
    (all) => [...all.filter((w) => w.localDate !== date), entry],
    "weight_logs",
    () => [date],
  );

  await followLatestWeight();
  void saveMetrics({ date, weightKg: rounded }).catch(() => { });
  return entry;
}

export async function deleteWeightLog(date: string): Promise<void> {
  await change<WeightLog[]>(
    KEYS.weightLogs,
    [],
    (all) => all.filter((w) => w.localDate !== date),
    "weight_logs",
    () => [date],
  );
  await followLatestWeight();
}

/** The profile keeps the newest weigh-in, and today's calorie and protein targets follow it. */
async function followLatestWeight(): Promise<void> {
  const kg = (await getAllWeightLogs()).at(-1)?.kg;
  const profile = await getHealthProfile();
  if (!kg || !profile || profile.currentWeightKg === kg) return;
  await patchProfile({ currentWeightKg: kg });
  if (profile.setupCompleted) await saveTargetsFor({ ...profile, currentWeightKg: kg });
}

// ─── Energy Checks ─────────────────────────────────────────────

export async function getTodayEnergyCheck(date = todayISO()): Promise<EnergyCheckLevel | null> {
  const all = await readJson<EnergyCheck[]>(KEYS.energyChecks, []);
  return all.find((e) => e.localDate === date)?.level ?? null;
}

export async function saveEnergyCheck(level: EnergyCheckLevel, date = todayISO()): Promise<void> {
  const entry: EnergyCheck = {
    id: `energy_${date}`,
    localDate: date,
    level,
    createdAt: new Date().toISOString(),
  };
  await change<EnergyCheck[]>(
    KEYS.energyChecks,
    [],
    (all) => [entry, ...all.filter((e) => e.localDate !== date)].slice(0, 120),
    "energy_checks",
    () => [entry.id],
  );

  const mapped = level === "full" ? "high" : level === "okay" ? "medium" : "low";
  void saveMetrics({ date, energyRating: mapped }).catch(() => { });
}

// ─── Reminders & Reports & AI Logs ─────────────────────────────

export async function getHealthReminders(): Promise<HealthReminderSettings> {
  const saved = await readJson<Partial<HealthReminderSettings> | null>(KEYS.reminders, null);
  return { ...DEFAULT_HEALTH_REMINDERS, ...(saved ?? {}) };
}

export async function saveHealthReminders(settings: HealthReminderSettings): Promise<void> {
  await change(KEYS.reminders, settings, () => settings, "health_reminders", () => ["state"]);
}

export async function saveWeeklyCoachReport(report: WeeklyCoachReport): Promise<void> {
  await change<WeeklyCoachReport[]>(
    KEYS.coachReports,
    [],
    (list) => [report, ...list.filter((r) => r.weekStart !== report.weekStart)].slice(0, 16),
    "coach_reports",
    () => [report.weekStart],
  );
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
  return change<string[]>(
    KEYS.coachActions,
    [],
    (current) => [...current.filter((x) => x !== actionKey), ...(enabled ? [actionKey] : [])],
    "health_coach_actions",
    () => ["state"],
  );
}

export async function logHealthAiCall(entry: HealthAiCallLog): Promise<void> {
  await inOrder(async () => {
    const list = await readLocal<HealthAiCallLog[]>(KEYS.aiCalls, []);
    await writeJson(KEYS.aiCalls, [entry, ...list].slice(0, 200));
  });
  const uid = getCurrentFirebaseUser()?.uid;
  if (uid) void upload(uid, `ai_calls/${entry.id}`, entry, 0);
}

export async function getAiCallsTodayCount(): Promise<number> {
  const day = todayISO();
  const list = await readJson<HealthAiCallLog[]>(KEYS.aiCalls, []);
  return list.filter((c) => toLocalISO(new Date(c.createdAt)) === day).length;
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
    const date = addCalendarDays(endDate, -i);
    const dayMeals = meals.filter((m) => m.localDate === date && m.status === "eaten");
    const dayWater = water.filter((w) => w.localDate === date);
    const dayWorkouts = workouts.filter((w) => w.localDate === date);
    const daySleep = sleeps.filter((s) => s.wakeDate === date).reduce((n, s) => n + s.durationMin, 0);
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
      sleepMin: daySleep,
      workoutMin: dayWorkouts.reduce((s, w) => s + w.minutes, 0),
      workoutKcal: dayWorkouts.reduce((s, w) => s + w.kcal, 0),
      weightKg: dayWeight?.kg ?? null,
      energyLevel: dayEnergy?.level ?? null,
    });
  }
  return out;
}

export async function getDayTimeline(date = todayISO()): Promise<DayTimelineItem[]> {
  const [meals, water, stepDay, workouts, sleeps, weights] = await Promise.all([
    getMealsForDate(date),
    getWaterLogsForDate(date),
    getStepDay(date),
    getAllWorkouts(),
    getAllSleepLogs(),
    getAllWeightLogs(),
  ]);

  const items: DayTimelineItem[] = [];

  for (const m of meals) {
    const d = new Date(m.eatenAt);
    items.push({
      id: m.id,
      recordId: m.id,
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
      recordId: w.id,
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
      recordId: wo.id,
      hour: Number.isNaN(d.getTime()) ? 18 : d.getHours(),
      minute: Number.isNaN(d.getTime()) ? 0 : d.getMinutes(),
      type: "workout",
      title: `${wo.type.charAt(0).toUpperCase() + wo.type.slice(1)}, ${wo.minutes} minutes`,
      subtitle: "Workout session",
      metricLabel: `−${wo.kcal} kcal`,
    });
  }

  const weighIn = weights.find((w) => w.localDate === date);
  if (weighIn) {
    const d = new Date(weighIn.measuredAt);
    items.push({
      id: weighIn.id,
      recordId: weighIn.localDate,
      hour: d.getHours(),
      minute: d.getMinutes(),
      type: "weight",
      title: "Weighed in",
      subtitle: "Weight",
      metricLabel: `${weighIn.kg.toFixed(1)} kg`,
    });
  }

  for (const sleepWake of sleeps.filter((s) => s.wakeDate === date)) {
    if (!sleepWake.wokeAt) continue;
    const d = new Date(sleepWake.wokeAt);
    items.push({
      id: `${sleepWake.id}_wake`,
      recordId: sleepWake.id,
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
    getCurrentDailyTargets(date),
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
  const [p, weights] = await Promise.all([getHealthProfile(), getAllWeightLogs()]);
  return {
    waterGoalMl: p?.waterGoalMl ?? DEFAULT_WATER_GOAL_ML,
    stepsGoal: p?.stepsGoal ?? DEFAULT_STEPS_GOAL,
    sleepGoalMin: p?.sleepGoalMin ?? DEFAULT_SLEEP_GOAL_MIN,
    heightCm: p?.heightCm ?? 175,
    weightKg: weights.at(-1)?.kg ?? p?.currentWeightKg ?? 74.7,
    goalKg: p?.goalKg ?? 70,
  };
}
