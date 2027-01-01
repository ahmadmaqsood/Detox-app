import Storage from "@/lib/userScopedStorage";
import { addCalendarDays, todayISO, toLocalISO } from "@/lib/dateUtils";
import { getFirebaseAuth, getFirestoreDb, isFirebaseConfigured } from "@/lib/firebase";
import { getSavedOnboardingAnswers } from "@/lib/onboarding/savedAnswers";
import {
  STARTER_PLACES,
  starterHabitAppearance,
  starterHabitsForPlace,
} from "@/lib/onboarding/starterHabits";
import type { OnboardingAnswers } from "@/lib/onboarding/types";
import { defaultHabits } from "@/lib/seed";
import { habitSource } from "@/lib/habitLink";
import type { StartOverScope } from "@/lib/settings/types";
import { getDeenSettings, isExcusedDay } from "@/lib/spiritual/spiritualStorage";
import { MASTER_ACHIEVEMENTS, MASTER_CHALLENGES } from "@/lib/seed/masterCatalog";
import type {
  AchievementCategoryTag,
  AchievementDefinition,
  BodyWeightEntry,
  Challenge,
  ChallengeCategory,
  ChallengeCompletionRecord,
  ChallengesStateDoc,
  ChallengeStats,
  ChallengeStatus,
  CoachExchange,
  CompletedChallengeItem,
  DailyCoachChatDoc,
  DailyHabitEntry,
  DailyInterventionDoc,
  DailyProgressEntry,
  DailyReset,
  DeepWorkCategory,
  DeepWorkSession,
  DeepWorkTask,
  DeepWorkTaskType,
  DietMeal,
  DietMealTag,
  DietRules,
  EnergyLevel,
  ExerciseEntry,
  Habit,
  HabitDifficultyLevels,
  HabitDifficultyTier,
  HabitIcon,
  HabitLifecycleStage,
  LifeArea,
  MealQuality,
  Metrics,
  Mode,
  MoodState,
  RecoveryActionEntry,
  RelapseEvent,
  RoutineExperiment,
  SpiritualCadence,
  SpiritualChallengeDashboard,
  TimeBlock,
  TimeSlot,
  UnlockedAchievementItem,
  UrgeGentleReminderPref,
  UrgeLog,
  UrgeSessionRecord,
  UrgeSupportContact,
  UserProfile
} from "@/lib/types";
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  documentId,
  getDoc,
  getDocFromServer,
  onSnapshot,
  getDocs,
  getDocsFromServer,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  startAfter,
  Timestamp,
  updateDoc,
  where,
  writeBatch
} from "firebase/firestore";
import { Platform } from "react-native";

async function forEachDocInBatches(
  q: ReturnType<typeof query>,
  onBatch: (docs: Array<{ id: string; data: () => unknown }>) => void | Promise<void>,
  maxDocs = 50_000,
): Promise<void> {
  let last: any | null = null;
  let seen = 0;
  while (true) {
    const qy = last ? query(q, startAfter(last), limit(10_000)) : query(q, limit(10_000));
    const snap = await getDocs(qy);
    if (snap.empty) return;
    await onBatch(snap.docs as any);
    seen += snap.size;
    if (seen >= maxDocs) return;
    last = snap.docs[snap.docs.length - 1];
    if (snap.size < 10_000) return;
  }
}

export async function requireUid(): Promise<string> {
  if (!isFirebaseConfigured()) {
    throw new Error("Firebase not configured. Check app.json expo.extra.firebase.webConfig.");
  }
  const u = getFirebaseAuth()?.currentUser;
  if (!u) throw new Error("AUTH_REQUIRED");
  if (habitCacheUid !== u.uid) {
    invalidateHabitsCache();
    habitCacheUid = u.uid;
  }
  return u.uid;
}

function userRoot(uid: string) {
  const db = getFirestoreDb();
  if (!db) throw new Error("Firestore unavailable.");
  return {
    db,
    meta: collection(db, "users", uid, "meta"),
    habits: collection(db, "users", uid, "habits"),
    entries: collection(db, "users", uid, "entries"),
    interventions: collection(db, "users", uid, "interventions"),
    appOpens: collection(db, "users", uid, "app_open_events"),
    challenges: collection(db, "users", uid, "challenges"),
    challengeHistory: collection(db, "users", uid, "challenge_completion_history"),
    challengeLogs: collection(db, "users", uid, "challenge_logs"),
    insightSnapshots: collection(db, "users", uid, "insight_snapshots"),
    achievements: collection(db, "users", uid, "achievements"),
    deepWorkTasks: collection(db, "users", uid, "deep_work_tasks"),
    deepWorkSessions: collection(db, "users", uid, "deep_work_sessions"),
    coachDailyChats: collection(db, "users", uid, "coach_daily_chats"),
    spiritual: collection(db, "users", uid, "spiritual"),
    timeBlocks: collection(db, "users", uid, "time_blocks"),
    timeBlockLogs: collection(db, "users", uid, "time_block_logs"),
    bodyWeights: collection(db, "users", uid, "body_weights"),
    bodyExercise: collection(db, "users", uid, "body_exercise"),
    dietMeals: collection(db, "users", uid, "diet_meals"),
    urgeLogs: collection(db, "users", uid, "urge_logs"),
    urgeSessions: collection(db, "users", uid, "urge_sessions"),
    dailyReset: collection(db, "users", uid, "daily_reset"),
  };
}

function metaStateRef(db: ReturnType<typeof getFirestoreDb> extends infer T ? any : any, uid: string) {
  return doc(db, "users", uid, "meta", "state");
}

async function migrateMetaDocsToState(uid: string): Promise<void> {
  const { db } = userRoot(uid);
  const stateRef = doc(db, "users", uid, "meta", "state");
  const stateSnap = await getDoc(stateRef);
  const state = (stateSnap.data() as any) ?? {};

  // Pull legacy meta docs (best-effort) and merge into the single state doc.
  const legacyIds = [
    "seeded",
    "_counters",
    "mode",
    "detox_enabled",
    "detox_started_at",
    "hard_mode",
    "focus_lock_enabled",
    "onboarding_complete",
    "last_active",
    "user_level",
    "insights",
  ] as const;

  const legacySnaps = await Promise.all(
    legacyIds.map((id) => getDoc(doc(db, "users", uid, "meta", id))),
  );

  const patch: Record<string, unknown> = {};
  // If state doc doesn't exist, we build a full state from legacy docs.
  // If it exists, we only fill missing fields.
  const setIfMissing = (key: string, value: unknown) => {
    if (state[key] === undefined && value !== undefined) patch[key] = value;
  };

  for (let i = 0; i < legacyIds.length; i++) {
    const id = legacyIds[i];
    const snap = legacySnaps[i];
    if (!snap.exists()) continue;
    const data = snap.data() as any;
    switch (id) {
      case "seeded":
        setIfMissing("seeded", { value: Boolean(data?.value), seededAt: data?.seededAt ?? null });
        break;
      case "_counters":
        setIfMissing("counters", data ?? {});
        break;
      case "mode":
        setIfMissing("mode", data?.currentMode ?? "hostel");
        break;
      case "detox_enabled":
        setIfMissing("detox_enabled", Boolean(data?.value));
        break;
      case "detox_started_at":
        setIfMissing("detox_started_at", data?.value ?? null);
        break;
      case "hard_mode":
        setIfMissing("hard_mode", Boolean(data?.value));
        break;
      case "focus_lock_enabled":
        setIfMissing("focus_lock_enabled", Boolean(data?.value));
        break;
      case "onboarding_complete":
        setIfMissing("onboarding_complete", Boolean(data?.value));
        break;
      case "last_active":
        setIfMissing("last_active_at", data?.at ?? null);
        break;
      case "user_level":
        setIfMissing("user_level", data ?? {});
        break;
      case "insights":
        setIfMissing("insights", data ?? {});
        break;
    }
  }

  if (!stateSnap.exists()) {
    // Initialize defaults if missing.
    if (patch.seeded === undefined) patch.seeded = { value: false, seededAt: null };
    if (patch.counters === undefined) patch.counters = {};
    // `mode` stays empty here: `ensureSeeded` sets the place chosen in onboarding.
    if (patch.detox_enabled === undefined) patch.detox_enabled = false;
    if (patch.hard_mode === undefined) patch.hard_mode = false;
    if (patch.focus_lock_enabled === undefined) patch.focus_lock_enabled = false;
    if (patch.onboarding_complete === undefined) patch.onboarding_complete = false;
  }

  if (Object.keys(patch).length > 0) {
    await setDoc(stateRef, { ...patch, updatedAt: serverTimestamp() }, { merge: true });
  }
}

async function allocId(uid: string, key: string): Promise<number> {
  const { db } = userRoot(uid);
  const stateRef = doc(db, "users", uid, "meta", "state");
  const field = `next_${key}`;
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(stateRef);
      const data = (snap.data() as any) ?? {};
      const counters = (data.counters ?? {}) as any;
      const cur = (typeof counters[field] === "number" ? counters[field] : null) as number | null;
      const next = typeof cur === "number" ? cur + 1 : 1;
      tx.set(stateRef, { counters: { ...counters, [field]: next } }, { merge: true });
      return next;
    });
  } catch (e) {
    console.warn(`allocId transaction for ${key} fallback to timestamp:`, e);
    return Date.now();
  }
}

const seededUsersCache = new Set<string>();

/** From this phone, or from the account when it is opened on another phone. */
async function loadOnboardingAnswers(uid: string): Promise<OnboardingAnswers | null> {
  const local = await getSavedOnboardingAnswers();
  if (local) return local;
  const { db } = userRoot(uid);
  const snap = await getDoc(doc(db, "users", uid));
  return (snap.data() as any)?.onboardingProfile ?? null;
}

/** First habits of a new account: built from the onboarding answers when there are any. */
function buildFirstHabits(answers: OnboardingAnswers | null) {
  if (!answers) {
    return defaultHabits.map((h) => ({ ...h, icon: JSON.stringify(h.icon) }));
  }
  return STARTER_PLACES.flatMap((place) =>
    starterHabitsForPlace(answers, place).map((h, index) => ({
      name: h.name,
      ...starterHabitAppearance(h),
      mode: place,
      lifeArea: h.lifeArea,
      targetPerDay: h.targetPerDay,
      timeSlot: h.timeSlot,
      sortOrder: (index + 1) * 10,
    })),
  );
}

async function ensureSeeded(uid: string): Promise<void> {
  if (seededUsersCache.has(uid)) return;

  const { db } = userRoot(uid);
  const stateRef = doc(db, "users", uid, "meta", "state");
  const stateSnap = await getDoc(stateRef);
  const seededVal = Boolean((stateSnap.data() as any)?.seeded?.value);
  if (seededVal) {
    seededUsersCache.add(uid);
    return;
  }

  await migrateMetaDocsToState(uid);
  const againSnap = await getDoc(stateRef);
  if (Boolean((againSnap.data() as any)?.seeded?.value)) {
    seededUsersCache.add(uid);
    return;
  }

  const answers = await loadOnboardingAnswers(uid);
  const firstHabits = buildFirstHabits(answers);

  await runTransaction(db, async (tx) => {
    const again = await tx.get(stateRef);
    const againSeeded = Boolean((again.data() as any)?.seeded?.value);
    if (againSeeded) {
      seededUsersCache.add(uid);
      return;
    }

    // Seed habits with stable numeric ids.
    let i = 0;
    for (const h of firstHabits) {
      i++;
      const hid = i;
      tx.set(doc(db, "users", uid, "habits", String(hid)), {
        ...h,
        id: hid,
        createdAt: todayISO(),
      });
    }

    // Initialize consolidated challenges/state and achievements/state documents
    tx.set(
      doc(db, "users", uid, "challenges", "state"),
      {
        activeChallengeId: 1,
        currentProgress: 0,
        lastCompletedDate: null,
        completedChallenges: [],
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
    tx.set(
      doc(db, "users", uid, "achievements", "state"),
      {
        unlockedAchievements: [],
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );

    const data = (again.data() as any) ?? {};
    const counters = (data.counters ?? {}) as any;
    tx.set(
      stateRef,
      {
        seeded: { value: true, seededAt: serverTimestamp() },
        mode: data.mode ?? answers?.primaryPlace ?? "hostel",
        detox_enabled: Boolean(data.detox_enabled ?? false),
        counters: {
          ...counters,
          next_habit: firstHabits.length,
          next_intervention: 0,
          next_urge_session: 0,
          next_challenge_history: 0,
        },
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  });
  seededUsersCache.add(uid);
}

// ───────────────────────────────────────────────────────────────
// Public API (mirrors former SQLite layer where needed)
// ───────────────────────────────────────────────────────────────

export async function initDB(): Promise<void> {
  const uid = await requireUid();
  await ensureSeeded(uid);
  await recordLastActiveNow();
  // Consolidated insights history on `meta/insights` (replaces per-day `insight_snapshots`).
  try {
    await persistInsightsMeta(uid);
  } catch {
    // ignore
  }
  // Best-effort achievements sync on launch
  import("@/lib/firestoreAchievements")
    .then((m) => m.syncFirestoreAchievements())
    .catch(() => { });
  // Sync background steps from hardware pedometer sensor
  import("@/lib/pedometerService")
    .then((m) => m.syncPedometerSensorSteps())
    .catch(() => { });
}

// ─── Root User Profile Management (Stored directly at users/{uid} root) ─────────

export async function createUserProfile(
  uid: string,
  data: {
    firstName: string;
    email: string;
  },
): Promise<void> {
  const db = getFirestoreDb();
  if (!db) throw new Error("Firestore unavailable.");
  const userRef = doc(db, "users", uid);
  await setDoc(
    userRef,
    sanitizeFirestoreData({
      uid,
      firstName: data.firstName.trim(),
      email: data.email.trim().toLowerCase(),
      isDeleted: false,
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
    { merge: true },
  );
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const db = getFirestoreDb();
  if (!db) return null;
  try {
    const snap = await getDoc(doc(db, "users", uid));
    if (!snap.exists()) return null;
    return snap.data() as UserProfile;
  } catch (err: any) {
    const msg = String(err?.message ?? "");
    if (!msg.includes("client is offline") && err?.code !== "unavailable") {
      console.warn("Failed to get user profile from root document:", err);
    }
    return null;
  }
}

/** Like `getUserProfile`, but fails instead of returning null when the server can't be reached. */
export async function getUserProfileFromServer(uid: string): Promise<UserProfile | null> {
  const db = getFirestoreDb();
  if (!db) throw new Error("Firestore unavailable.");
  const snap = await getDocFromServer(doc(db, "users", uid));
  return snap.exists() ? (snap.data() as UserProfile) : null;
}

export function isProfileDeactivated(
  profile: Partial<UserProfile> | null | undefined,
): boolean {
  return profile?.isDeleted === true || profile?.isActive === false;
}

/** Calls back once the account is deactivated, also from another phone. */
export function watchAccountDeactivated(uid: string, onDeactivated: () => void): () => void {
  const db = getFirestoreDb();
  if (!db) return () => { };
  return onSnapshot(
    doc(db, "users", uid),
    (snap) => {
      if (isProfileDeactivated(snap.data() as UserProfile | undefined)) onDeactivated();
    },
    () => { }, // signed out or offline
  );
}

/**
 * Fills in what a signup that was cut short never saved. Only missing fields are written,
 * so it can't rename anyone or bring a deactivated account back.
 */
export async function repairUserProfile(
  uid: string,
  account: { email: string | null; displayName: string | null },
): Promise<void> {
  const db = getFirestoreDb();
  if (!db) return;
  const ref = doc(db, "users", uid);
  await runTransaction(db, async (tx) => {
    const data = ((await tx.get(ref)).data() as any) ?? {};
    const patch: Record<string, unknown> = {};
    if (!data.uid) patch.uid = uid;
    if (!data.firstName) patch.firstName = account.displayName?.trim() || "Friend";
    if (!data.email && account.email) patch.email = account.email.toLowerCase();
    if (data.isDeleted === undefined) patch.isDeleted = false;
    if (data.isActive === undefined) patch.isActive = data.isDeleted !== true;
    if (!data.createdAt) patch.createdAt = serverTimestamp();
    if (Object.keys(patch).length === 0) return;
    tx.set(ref, { ...patch, updatedAt: serverTimestamp() }, { merge: true });
  });
}

export async function softDeleteUserAccount(uid: string): Promise<void> {
  const db = getFirestoreDb();
  if (!db) throw new Error("Firestore unavailable.");
  const userRef = doc(db, "users", uid);
  // Mark isDeleted: true and isActive: false. Do NOT delete anything from the database.
  await setDoc(
    userRef,
    {
      isDeleted: true,
      isActive: false,
      deletedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}

export async function requestAccountReactivation(
  uid: string,
  email: string,
  firstName?: string,
): Promise<void> {
  const db = getFirestoreDb();
  if (!db) throw new Error("Firestore unavailable.");
  const batch = writeBatch(db); // one round trip: the email app is about to take over
  batch.set(
    doc(db, "users", uid),
    {
      reactivationRequested: true,
      reactivationRequestedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
  // Also record in root reactivation_requests collection for admin access
  batch.set(
    doc(db, "reactivation_requests", uid),
    {
      uid,
      email: email.trim().toLowerCase(),
      firstName: firstName ?? "",
      status: "pending",
      requestedAt: serverTimestamp(),
    },
    { merge: true },
  );
  await batch.commit();
}

/**
 * Older builds saved the password as readable text on `users/{uid}`.
 * Firebase Auth holds the real credential, so that copy is removed.
 */
export async function removeStoredPassword(uid: string): Promise<void> {
  const db = getFirestoreDb();
  if (!db) return;
  await setDoc(doc(db, "users", uid), { password: deleteField() }, { merge: true });
}

export async function recordLastActiveNow(): Promise<void> {
  if (!getFirebaseAuth()?.currentUser) return;
  const uid = await requireUid();
  const { db } = userRoot(uid);
  await migrateMetaDocsToState(uid);
  await setDoc(doc(db, "users", uid, "meta", "state"), { last_active_at: serverTimestamp() }, { merge: true });
}

export async function getFocusLockEnabled(): Promise<boolean> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  await migrateMetaDocsToState(uid);
  const snap = await getDoc(doc(db, "users", uid, "meta", "state"));
  return Boolean((snap.data() as any)?.focus_lock_enabled);
}

export async function setFocusLockEnabled(enabled: boolean): Promise<void> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  await migrateMetaDocsToState(uid);
  await setDoc(
    doc(db, "users", uid, "meta", "state"),
    { focus_lock_enabled: enabled, updatedAt: serverTimestamp() },
    { merge: true },
  );
}

export async function recordAppOpenEvent(): Promise<void> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const ref = doc(collection(db, "users", uid, "app_open_events"));
  await setDoc(ref, { openedAt: serverTimestamp() });
}

export async function getAppOpenCountSince(sinceIso: string): Promise<number> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const qy = query(
    collection(db, "users", uid, "app_open_events"),
    where("openedAt", ">=", new Date(sinceIso)),
  );
  const snap = await getDocs(qy);
  return snap.size;
}

export async function isOnboardingComplete(): Promise<boolean> {
  const { getLocalOnboardingComplete, setLocalOnboardingComplete } =
    await import("@/lib/onboardingLocal");
  const user = getFirebaseAuth()?.currentUser ?? null;
  if (!user) {
    return getLocalOnboardingComplete();
  }
  const db = getFirestoreDb();
  if (!db) return getLocalOnboardingComplete();
  try {
    await migrateMetaDocsToState(user.uid);
    const snap = await getDoc(doc(db, "users", user.uid, "meta", "state"));
    const done = Boolean((snap.data() as any)?.onboarding_complete);
    if (done) {
      await setLocalOnboardingComplete();
      return true;
    }
    return getLocalOnboardingComplete();
  } catch {
    // Offline or unreachable — fall back cleanly to local onboarding state
    return getLocalOnboardingComplete();
  }
}

/** Call after email/password sign-in if user finished onboarding before creating an account. */
export async function syncOnboardingFromLocalToFirestore(): Promise<void> {
  const { getLocalOnboardingComplete } = await import("@/lib/onboardingLocal");
  if (!(await getLocalOnboardingComplete())) return;
  const uid = await requireUid();
  const { db } = userRoot(uid);
  await migrateMetaDocsToState(uid);
  await setDoc(
    doc(db, "users", uid, "meta", "state"),
    { onboarding_complete: true, onboarding_completed_at: serverTimestamp() },
    { merge: true },
  );
}

export async function setOnboardingComplete(): Promise<void> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  await migrateMetaDocsToState(uid);
  await setDoc(doc(db, "users", uid, "meta", "state"), { onboarding_complete: true, onboarding_completed_at: serverTimestamp() }, { merge: true });
}

const MODES: Mode[] = ["home", "hostel", "office", "travel"];

export async function getMode(): Promise<Mode> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  await migrateMetaDocsToState(uid);
  await ensureSeeded(uid); // a new account has no place until then
  const snap = await getDoc(doc(db, "users", uid, "meta", "state"));
  const m = (snap.data() as any)?.mode;
  return MODES.includes(m) ? m : "hostel";
}

export async function setMode(mode: Mode): Promise<void> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  await migrateMetaDocsToState(uid);
  await setDoc(doc(db, "users", uid, "meta", "state"), { mode, updatedAt: serverTimestamp() }, { merge: true });
}

export async function getDetoxEnabled(): Promise<boolean> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  await migrateMetaDocsToState(uid);
  const snap = await getDoc(doc(db, "users", uid, "meta", "state"));
  return Boolean((snap.data() as any)?.detox_enabled);
}

export async function setDetoxEnabled(enabled: boolean): Promise<void> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const today = todayISO();
  await migrateMetaDocsToState(uid);
  await setDoc(doc(db, "users", uid, "meta", "state"), { detox_enabled: enabled, updatedAt: serverTimestamp() }, { merge: true });
  if (enabled) {
    await setDoc(doc(db, "users", uid, "meta", "state"), { detox_started_at: today }, { merge: true });
  }
  // Record detox status on today's daily entry in Firestore
  await setDoc(
    doc(db, "users", uid, "entries", today),
    { isDetoxDay: enabled, updatedAt: serverTimestamp() },
    { merge: true },
  );
  invalidateHabitsCache();
}

export async function getDetoxStartDate(): Promise<string | null> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  await migrateMetaDocsToState(uid);
  const snap = await getDoc(doc(db, "users", uid, "meta", "state"));
  return (snap.data() as any)?.detox_started_at ?? null;
}

/** Consecutive days where Detox Mode was activated and ≥75% of habits were completed. */
export async function getDetoxStreak(): Promise<number> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const entriesSnap = await getDocs(collection(db, "users", uid, "entries"));
  const entriesMap = new Map<string, any>();
  for (const d of entriesSnap.docs) {
    entriesMap.set(d.id, d.data());
  }

  const resetDate = await getStreakResetDate(uid);
  const checkDetoxDaySuccess = (dayKey: string): boolean => {
    if (dayKey <= resetDate) return false;
    const data = entriesMap.get(dayKey);
    if (!data) return false;
    const isDetox = Boolean(data.isDetoxDay);
    if (!isDetox) return false;
    const rate = typeof data.completionPercentage === "number" ? data.completionPercentage / 100 : 0;
    return rate >= 0.75;
  };

  const today = todayISO();
  let streak = 0;

  if (checkDetoxDaySuccess(today)) {
    streak += 1;
  }

  let checkDate = addCalendarDays(today, -1);
  while (true) {
    if (checkDetoxDaySuccess(checkDate)) {
      streak += 1;
      checkDate = addCalendarDays(checkDate, -1);
    } else {
      break;
    }
  }

  return streak;
}

export interface DetoxDayRecord {
  date: string;
  mode: Mode;
  completionPercentage: number;
  checkedHabits: number;
  totalHabits: number;
  successful: boolean;
}

export async function getDetoxDaysHistory(): Promise<DetoxDayRecord[]> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const snap = await getDocs(
    query(
      collection(db, "users", uid, "entries"),
      where("isDetoxDay", "==", true),
    ),
  );
  const records: DetoxDayRecord[] = [];
  for (const d of snap.docs) {
    const data = d.data() as any;
    const pct = Number(data.completionPercentage ?? 0);
    records.push({
      date: data.date || d.id,
      mode: data.mode ?? "home",
      completionPercentage: pct,
      checkedHabits: Number(data.checkedHabits ?? 0),
      totalHabits: Number(data.totalHabits ?? 0),
      successful: pct >= 75,
    });
  }
  return records.sort((a, b) => b.date.localeCompare(a.date));
}

export async function getHardMode(): Promise<boolean> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  await migrateMetaDocsToState(uid);
  const snap = await getDoc(doc(db, "users", uid, "meta", "state"));
  return Boolean((snap.data() as any)?.hard_mode);
}

export async function setHardMode(enabled: boolean): Promise<void> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  await migrateMetaDocsToState(uid);
  await setDoc(doc(db, "users", uid, "meta", "state"), { hard_mode: enabled, updatedAt: serverTimestamp() }, { merge: true });
}

export async function getHardModeStreak(): Promise<number> {
  return getOverallStreak();
}

// ───────────────────────────────────────────────────────────────
// In-Memory Habit & Progress Cache (Instant reads & 0ms screen switches)
// ───────────────────────────────────────────────────────────────

interface HabitCacheState {
  allHabits: Habit[] | null;
  todayHabits: Map<string, (Habit & { completed: number })[]>;
  todayEntry: DailyProgressEntry | null;
  modeStreaks: Map<Mode, number>;
  overallStreak: number | null;
  streakResetDate: string | null | undefined;
  lastFetchedAt: number;
}

const habitCache: HabitCacheState = {
  allHabits: null,
  todayHabits: new Map(),
  todayEntry: null,
  modeStreaks: new Map(),
  overallStreak: null,
  streakResetDate: undefined,
  lastFetchedAt: 0,
};

/** The account the cache belongs to. `requireUid` clears it when the account changes. */
let habitCacheUid: string | null = null;

/** Goes up with every change, so a read that began before one doesn't put the old data back. */
let habitChanges = 0;

export function invalidateHabitsCache(): void {
  habitChanges++;
  habitCache.allHabits = null;
  habitCache.todayHabits.clear();
  habitCache.todayEntry = null;
  habitCache.modeStreaks.clear();
  habitCache.overallStreak = null;
  habitCache.streakResetDate = undefined;
  habitCache.lastFetchedAt = 0;
}

/** Days up to and including this date don't count towards current streaks ("Start over"). */
async function getStreakResetDate(uid: string): Promise<string> {
  if (habitCache.streakResetDate === undefined) {
    const snap = await getDoc(metaStateRef(getFirestoreDb(), uid));
    habitCache.streakResetDate = (snap.data() as any)?.streak_reset_date ?? null;
  }
  return habitCache.streakResetDate ?? "";
}

const DAILY_LOG_COLLECTIONS = [
  "entries",
  "metrics_daily",
  "urge_logs",
  "urge_sessions",
  "relapse_events",
  "relapse_days",
  "deep_work_sessions",
  "time_block_logs",
  "daily_reset",
  "body_exercise",
  "diet_meals",
  "health_meals",
  "diet_days",
  "water_logs",
  "step_days",
  "health_workouts",
  "sleep_logs",
  "energy_checks",
  "spiritual",
  "interventions",
  "insight_snapshots",
];

const FIRST_DAY_COLLECTIONS = [
  "habits",
  "challenges",
  "challenge_logs",
  "challenge_completion_history",
  "achievements",
  "coach_daily_chats",
  "deep_work_tasks",
  "time_blocks",
  "body_weights",
  "weight_logs",
  "coach_reports",
  "health_coach_actions",
  "app_open_events",
];

/** Reads from the server on purpose: an offline read looks like an empty collection. */
async function deleteUserDocs(
  uid: string,
  name: string,
  shouldDelete: (id: string) => boolean = () => true,
): Promise<void> {
  const { db } = userRoot(uid);
  const snap = await getDocsFromServer(collection(db, "users", uid, name));
  const refs = snap.docs.filter((d) => shouldDelete(d.id)).map((d) => d.ref);
  for (let i = 0; i < refs.length; i += 400) {
    const batch = writeBatch(db);
    refs.slice(i, i + 400).forEach((ref) => batch.delete(ref));
    await batch.commit();
  }
}

/** Firestore side of "Start over". Only runs after the user types RESET. */
export async function resetCloudProgress(scope: StartOverScope): Promise<void> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const stateRef = metaStateRef(db, uid);
  const stateSnap = await getDocFromServer(stateRef);
  const state = (stateSnap.data() as any) ?? {};

  if (scope !== "streaks") {
    await Promise.all(DAILY_LOG_COLLECTIONS.map((c) => deleteUserDocs(uid, c)));
    await deleteUserDocs(
      uid,
      "spiritual_v2",
      (id) =>
        id.startsWith("prayers_") ||
        id.startsWith("adhkar_") ||
        id === "tasbih" ||
        (scope === "everything" && id !== "settings"),
    );
  }

  if (scope === "everything") {
    await Promise.all(FIRST_DAY_COLLECTIONS.map((c) => deleteUserDocs(uid, c)));
    await deleteUserDocs(uid, "meta");
    await setDoc(stateRef, {
      mode: state.mode ?? "hostel",
      onboarding_complete: true,
      updatedAt: serverTimestamp(),
    });
    seededUsersCache.delete(uid);
    invalidateHabitsCache();
    await ensureSeeded(uid);
    return;
  }

  const batch = writeBatch(db);
  batch.set(
    stateRef,
    {
      // After "history" there are no old days left to ignore, so today can count again.
      streak_reset_date: scope === "streaks" ? todayISO() : null,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
  batch.set(
    doc(db, "users", uid, "challenges", "state"),
    { currentProgress: 0, lastCompletedDate: null, updatedAt: serverTimestamp() },
    { merge: true },
  );
  await batch.commit();
  invalidateHabitsCache();
}

/** Thrown when there is no answer from the server: the change is kept and sent once back online. */
export class SavePendingError extends Error {
  /** `keptOnPhone`: also stored on the phone, so it survives closing the app. */
  constructor(readonly keptOnPhone = false) {
    super("Waiting for a connection");
    this.name = "SavePendingError";
  }
}

const SAVE_WAIT_MS = 8000;

/** Offline, a Firestore write never settles, so stop waiting for it after a while. */
async function confirmSaved(write: Promise<void>): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new SavePendingError()), SAVE_WAIT_MS);
  });
  try {
    await Promise.race([write, late]);
  } finally {
    clearTimeout(timer);
    write.catch((e) => console.warn("Habit change was not saved:", e));
  }
}

/** Runs tasks one after another, so each reads what the one before it saved. */
function createQueue() {
  let last: Promise<unknown> = Promise.resolve();
  return <T>(task: () => Promise<T>): Promise<T> => {
    const run = last.then(task);
    last = run.catch(() => {});
    return run;
  };
}

// ─── Ticks and new habits kept on the phone until the server has them ───

const PENDING_KEY = "@detox_pending_habits_v1";

type PendingChange = { at: string } & (
  | { kind: "add"; habit: Record<string, unknown> & { id: number } }
  | {
      kind: "tick";
      habitId: number;
      day: string;
      mode?: Mode;
      tier?: HabitDifficultyTier;
      steps: number;
    }
);

const inPendingOrder = createQueue();
let pendingSeq = 0;

async function readPending(): Promise<Record<string, PendingChange>> {
  try {
    return JSON.parse((await Storage.getItem(PENDING_KEY)) ?? "{}");
  } catch {
    return {};
  }
}

type NewPendingChange =
  | Omit<Extract<PendingChange, { kind: "add" }>, "at">
  | Omit<Extract<PendingChange, { kind: "tick" }>, "at">;

/** Waits for the server; until it answers, the change is also stored on the phone. */
async function confirmKept(
  key: string,
  change: NewPendingChange,
  write: Promise<void>,
): Promise<void> {
  const at = `${Date.now()}_${String(++pendingSeq).padStart(6, "0")}`;
  const kept = inPendingOrder(async () => {
    const all = await readPending();
    all[key] = { ...change, at } as PendingChange;
    await Storage.setItem(PENDING_KEY, JSON.stringify(all));
  }).then(
    () => true,
    () => false,
  );
  const forget = () => forgetPending(key, at);
  const settled = write.then(forget, async (e) => {
    await forget();
    throw e;
  });
  try {
    await confirmSaved(settled);
  } catch (e) {
    throw e instanceof SavePendingError ? new SavePendingError(await kept) : e;
  }
}

/** `at` is given when a newer change of the same habit must stay. */
async function forgetPending(key: string, at?: string): Promise<void> {
  await inPendingOrder(async () => {
    const all = await readPending();
    if (!all[key] || (at && all[key].at !== at)) return;
    delete all[key];
    await Storage.setItem(PENDING_KEY, JSON.stringify(all));
  }).catch(() => {});
}

let pendingResentFor: string | null = null;

/** Once per launch: sends what was still waiting when the app was last closed. */
async function resendPendingChanges(uid: string): Promise<void> {
  if (pendingResentFor === uid) return;
  pendingResentFor = uid;
  const { db } = userRoot(uid);
  const waiting = Object.entries(await readPending()).sort(([, a], [, b]) =>
    a.at.localeCompare(b.at),
  );
  for (const [key, change] of waiting) {
    try {
      if (change.kind === "add") {
        const ref = doc(db, "users", uid, "habits", String(change.habit.id));
        if ((await getDoc(ref)).exists()) {
          await forgetPending(key, change.at);
          continue;
        }
        const write = setDoc(ref, change.habit);
        invalidateHabitsCache();
        await confirmKept(key, { kind: "add", habit: change.habit }, write);
      } else {
        await setHabitSteps(
          change.habitId,
          change.day,
          change.mode,
          () => ({ steps: change.steps }),
          change.tier,
        );
      }
    } catch (e) {
      if (!(e instanceof SavePendingError)) {
        console.warn("A change made offline could not be sent yet:", e);
        pendingResentFor = null; // try again on the next load
      }
      return;
    }
  }
}

const inToggleOrder = createQueue();
const inXpOrder = createQueue();
const inChallengeOrder = createQueue();

export async function addHabit(
  habit: Pick<Habit, "name"> & {
    icon?: string | HabitIcon;
    color?: string;
    mode?: Mode;
    lifeArea?: Habit["lifeArea"];
    targetPerDay?: number;
    sortOrder?: number;
    detoxOnly?: boolean;
    difficultyLevels?: HabitDifficultyLevels;
    timeSlot?: TimeSlot;
    customLifeArea?: string;
    customLook?: boolean;
    stackedAfterHabitId?: number;
    stackAnchorName?: string;
    prerequisiteHabitIds?: number[];
    lifecycleStage?: HabitLifecycleStage;
    usefulnessRating?: number;
    achievementCategory?: AchievementCategoryTag;
  },
): Promise<number> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const id = await allocId(uid, "habit");
  const iconStr =
    typeof habit.icon === "object"
      ? JSON.stringify(habit.icon)
      : (habit.icon ??
        JSON.stringify({ ios: "star.fill", android: "star", web: "star" }));
  let sortOrder = habit.sortOrder;
  if (sortOrder === undefined) {
    try {
      const existingSnap = await getDocs(
        query(collection(db, "users", uid, "habits"), where("mode", "==", habit.mode ?? "home"))
      );
      const maxSort = existingSnap.docs.reduce(
        (m, d) => Math.max(m, Number((d.data() as any).sortOrder ?? 0)),
        0
      );
      sortOrder = maxSort + 10;
    } catch {
      sortOrder = 10;
    }
  }

  const docPayload: any = {
    id,
    name: habit.name,
    icon: iconStr,
    color: habit.color ?? "#4ADE80",
    mode: habit.mode ?? "home",
    lifeArea: habit.lifeArea ?? "mental",
    targetPerDay: habit.targetPerDay ?? 1,
    sortOrder,
    detoxOnly: Boolean(habit.detoxOnly),
    createdAt: todayISO(),
    lifecycleStage: habit.lifecycleStage ?? "building",
  };
  if (habit.difficultyLevels) docPayload.difficultyLevels = habit.difficultyLevels;
  if (habit.timeSlot) docPayload.timeSlot = habit.timeSlot;
  if (habit.customLook) docPayload.customLook = true;
  if (habit.customLifeArea) docPayload.customLifeArea = habit.customLifeArea;
  if (habit.stackedAfterHabitId != null) docPayload.stackedAfterHabitId = habit.stackedAfterHabitId;
  if (habit.stackAnchorName) docPayload.stackAnchorName = habit.stackAnchorName;
  if (habit.prerequisiteHabitIds?.length) docPayload.prerequisiteHabitIds = habit.prerequisiteHabitIds;
  if (habit.usefulnessRating != null) docPayload.usefulnessRating = habit.usefulnessRating;
  if (habit.achievementCategory) docPayload.achievementCategory = habit.achievementCategory;

  const write = setDoc(
    doc(db, "users", uid, "habits", String(id)),
    sanitizeFirestoreData(docPayload),
  );
  invalidateHabitsCache();
  await confirmKept(`add_${id}`, { kind: "add", habit: sanitizeFirestoreData(docPayload) }, write);
  return id;
}

export async function reorderHabits(orderedHabitIds: number[]): Promise<void> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const batch = writeBatch(db);
  orderedHabitIds.forEach((id, index) => {
    const sortOrder = (index + 1) * 10;
    batch.update(doc(db, "users", uid, "habits", String(id)), {
      sortOrder,
      updatedAt: serverTimestamp(),
    });
  });
  await batch.commit();
  invalidateHabitsCache();
}

export async function getAllHabits(
  mode?: Mode,
  forceRefresh = false,
  includeArchived = false,
): Promise<Habit[]> {
  const uid = await requireUid();
  const now = Date.now();
  if (!forceRefresh && habitCache.allHabits && now - habitCache.lastFetchedAt < 60000) {
    let cached = habitCache.allHabits;
    if (!includeArchived) {
      cached = cached.filter((h) => !h.archived);
    }
    if (mode) {
      return cached.filter((h) => h.mode === mode);
    }
    return cached;
  }

  await ensureSeeded(uid);
  const { db } = userRoot(uid);
  const snap = await getDocs(
    query(
      collection(db, "users", uid, "habits"),
      orderBy("mode", "asc"),
      orderBy("sortOrder", "asc"),
      orderBy("createdAt", "desc"),
    ),
  );
  const active = snap.docs
    .map((d) => d.data() as Habit & { deleted?: boolean })
    .filter((h) => h?.deleted !== true) as Habit[];

  // Cache archived habits too, so the result never depends on which caller ran first.
  habitCache.allHabits = active;
  habitCache.lastFetchedAt = Date.now();

  return active.filter(
    (h) => (includeArchived || !h.archived) && (!mode || h.mode === mode),
  );
}

export async function getHabitById(id: number): Promise<Habit | null> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const snap = await getDoc(doc(db, "users", uid, "habits", String(id)));
  return snap.exists() ? (snap.data() as Habit) : null;
}

/**
 * Strips all keys whose values are `undefined` recursively,
 * ensuring Firestore setDoc/updateDoc never fails on "Unsupported field value: undefined".
 */
export function sanitizeFirestoreData<T>(data: T): T {
  if (data === null || data === undefined) return data;
  if (Array.isArray(data)) {
    return data.map(sanitizeFirestoreData) as unknown as T;
  }
  // Plain objects only: copying a Timestamp, Date or serverTimestamp() would destroy it.
  if (typeof data === "object" && Object.getPrototypeOf(data) === Object.prototype) {
    const cleaned: any = {};
    for (const [key, value] of Object.entries(data)) {
      if (value !== undefined) {
        cleaned[key] = sanitizeFirestoreData(value);
      }
    }
    return cleaned;
  }
  return data;
}

export async function updateHabit(
  id: number,
  updates: Partial<
    Pick<
      Habit,
      | "name"
      | "color"
      | "mode"
      | "targetPerDay"
      | "lifeArea"
      | "sortOrder"
      | "detoxOnly"
      | "difficultyLevels"
      | "timeSlot"
      | "customLifeArea"
      | "customLook"
      | "stackedAfterHabitId"
      | "stackAnchorName"
      | "prerequisiteHabitIds"
      | "lifecycleStage"
      | "usefulnessRating"
      | "effectivenessScore"
      | "archived"
    > & {
      icon: string | HabitIcon;
    }
  >,
): Promise<void> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const rawPatch: any = { ...updates, updatedAt: serverTimestamp() };
  if (updates.icon && typeof updates.icon === "object") {
    rawPatch.icon = JSON.stringify(updates.icon);
  }
  const patch: any = sanitizeFirestoreData(rawPatch);
  // A field passed as undefined was cleared by the user
  for (const key of Object.keys(updates)) {
    if (updates[key as keyof typeof updates] === undefined) patch[key] = deleteField();
  }
  // mergeFields replaces each field whole, so a removed difficulty level is really gone
  const write = setDoc(doc(db, "users", uid, "habits", String(id)), patch, {
    mergeFields: Object.keys(patch),
  });
  invalidateHabitsCache();
  await confirmSaved(write);
}

export async function deleteHabit(id: number): Promise<void> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  // Soft delete (keeps old entries coherent). UI will stop showing it.
  const write = setDoc(doc(db, "users", uid, "habits", String(id)), { deleted: true, deletedAt: serverTimestamp() }, { merge: true });
  invalidateHabitsCache();
  void forgetPending(`add_${id}`);
  await confirmSaved(write);
}

export function getMotivationalMessage(percentage: number, pendingCount: number): string {
  if (percentage === 100) {
    return "Outstanding discipline! You completed 100% of your habits today. Pure mastery!";
  }
  if (percentage >= 80) {
    return `Almost at the finish line! ${percentage}% completed. Just ${pendingCount} more habit${pendingCount === 1 ? "" : "s"} left to conquer today!`;
  }
  if (percentage >= 50) {
    return `Great momentum! You're over halfway there at ${percentage}%. Put in that extra effort for the remaining ${pendingCount} habit${pendingCount === 1 ? "" : "s"}!`;
  }
  if (percentage > 0) {
    return `Good start at ${percentage}%! Build on this momentum—push forward to complete ${pendingCount} more habit${pendingCount === 1 ? "" : "s"} today!`;
  }
  return "The journey begins with a single step. Complete your first habit today to get the momentum going!";
}

/** The last day the server said had no entry yet, as `uid_day`. */
let emptyDay: string | null = null;

/**
 * A day's saved entry, or null when it has none. Offline, Firestore can't tell "none" from
 * "unknown" and throws; a day already seen empty is still empty, so its first tick can be kept.
 */
async function readDay(uid: string, day: string): Promise<Record<string, any> | null> {
  const key = `${uid}_${day}`;
  try {
    const snap = await getDoc(doc(userRoot(uid).db, "users", uid, "entries", day));
    if (snap.exists()) {
      if (emptyDay === key) emptyDay = null;
      return snap.data();
    }
    emptyDay = key;
    return null;
  } catch (e) {
    if (emptyDay === key) return null;
    throw e;
  }
}

export async function getDailyEntry(date?: string, forceRefresh = false): Promise<DailyProgressEntry | null> {
  const uid = await requireUid();
  const day = date ?? todayISO();
  const isToday = day === todayISO();
  if (
    !forceRefresh &&
    isToday &&
    habitCache.todayEntry?.date === day &&
    Date.now() - habitCache.lastFetchedAt < 60000
  ) {
    return habitCache.todayEntry;
  }
  const changesBefore = habitChanges;
  const data = (await readDay(uid, day)) as DailyProgressEntry | null;
  if (!data) return null;
  if (isToday && changesBefore === habitChanges) {
    habitCache.todayEntry = data;
  }
  return data;
}

export async function getTodayHabits(
  mode?: Mode,
  isDetox = false,
  forceRefresh = false,
  targetDate?: string,
): Promise<
  (Habit & {
    completed: number;
    completedTier?: HabitDifficultyTier;
    steps?: number;
    autoSteps?: number;
    /** Namaz on an Excused day: shown, but left out of the score. */
    excused?: boolean;
  })[]
> {
  const uid = await requireUid();
  const day = targetDate ?? todayISO();
  const isToday = day === todayISO();
  const cacheKey = `${mode ?? "all"}_detox_${isDetox ? "1" : "0"}_${day}`;
  const now = Date.now();

  if (!forceRefresh && isToday && habitCache.todayHabits.has(cacheKey) && now - habitCache.lastFetchedAt < 60000) {
    return habitCache.todayHabits.get(cacheKey)!;
  }

  await ensureSeeded(uid);
  await resendPendingChanges(uid);
  const { db } = userRoot(uid);

  const habitsQ = mode
    ? query(
      collection(db, "users", uid, "habits"),
      where("mode", "==", mode),
      orderBy("sortOrder", "asc"),
      orderBy("createdAt", "asc"),
    )
    : query(
      collection(db, "users", uid, "habits"),
      orderBy("sortOrder", "asc"),
      orderBy("createdAt", "asc"),
    );

  const changesBefore = habitChanges;
  // Parallel fetch: habits and daily entry document in ONE roundtrip
  const [habitsSnap, dayData] = await Promise.all([getDocs(habitsQ), readDay(uid, day)]);

  const rawHabits = habitsSnap.docs
    .map((d) => d.data() as any)
    .filter((h) => h?.deleted !== true && !h?.archived) as Habit[];

  // When Detox is OFF: hide detoxOnly tasks (they only activate during Detox).
  // When Detox is ON: show ALL mode habits PLUS any detoxOnly tasks!
  const activeIds = new Set(rawHabits.map((h) => Number(h.id)));
  const habits = (await habitsOnDay(uid, day, rawHabits, dayData?.habits)).filter(
    (h) => activeIds.has(Number(h.id)) && (!h.detoxOnly || isDetox),
  );

  if (dayData && isToday && changesBefore === habitChanges) {
    habitCache.todayEntry = dayData as DailyProgressEntry;
  }

  const dayHabitsMap = new Map<
    number,
    Pick<DailyHabitEntry, "completed" | "completedTier" | "steps" | "autoSteps">
  >();
  if (Array.isArray(dayData?.habits)) {
    for (const h of dayData.habits) {
      if (h?.id != null) {
        dayHabitsMap.set(Number(h.id), {
          completed: Boolean(h.completed),
          completedTier: h.completedTier,
          steps: h.steps,
          autoSteps: h.autoSteps,
        });
      }
    }
  }

  const excused = await namazExcusedOn(day);
  const entries = habits.map((h) => {
    const record = dayHabitsMap.get(h.id);
    return {
      ...h,
      ...(excused && isNamaz(h) ? { excused: true } : {}),
      completed: record?.completed ? 1 : 0,
      completedTier: record?.completedTier,
      steps: record?.completed ? Math.max(1, h.targetPerDay ?? 1) : (record?.steps ?? 0),
      autoSteps: record?.autoSteps ?? 0,
    };
  });

  if (isToday && changesBefore === habitChanges) {
    habitCache.todayHabits.set(cacheKey, entries);
    habitCache.lastFetchedAt = Date.now();
  }

  return entries;
}

const isNamaz = (h: { name?: string }) => habitSource(h.name ?? "") === "prayer";

const namazExcusedOn = async (day: string) => isExcusedDay(await getDeenSettings(), day);

/**
 * Days that neither count nor break a streak: Namaz was excused and there was no other habit
 * to do. With other habits, the day is judged by those.
 */
async function getNeutralDays(uid: string): Promise<(day: string, entry?: any) => boolean> {
  const settings = await getDeenSettings();
  if (!settings.excusedDaysEnabled && settings.excusedRanges.length === 0) return () => false;
  const { db } = userRoot(uid);
  const snap = await getDocs(collection(db, "users", uid, "habits"));
  const onlyNamaz = snap.docs
    .map((d) => d.data() as any)
    .filter((h) => h?.deleted !== true && !h?.archived)
    .every(isNamaz);
  return (day, entry) =>
    isExcusedDay(settings, day) && (entry ? Number(entry.totalHabits) === 0 : onlyNamaz);
}

/** Longest run of days in a row; neutral days in between don't break it. */
function longestRun(dates: string[], neutral: (day: string) => boolean): number {
  let longest = 0;
  let current = 0;
  let previous = "";
  for (const day of Array.from(new Set(dates)).sort()) {
    let next = previous && addCalendarDays(previous, 1);
    while (next && next < day && neutral(next)) next = addCalendarDays(next, 1);
    current = next === day ? current + 1 : 1;
    longest = Math.max(longest, current);
    previous = day;
  }
  return longest;
}

/** Tells Deen about a Namaz or Quran habit ticked by hand. Never delays or fails the tick. */
function tellDeen({ byHand, name, day, steps, target }: TickResult): void {
  if (!byHand) return;
  import("@/lib/spiritual/habitToDeen")
    .then((m) => m.applyHabitToDeen({ name, day, steps, target }))
    .catch((e) => console.warn("Deen was not updated from the habit:", e));
}

/**
 * Ticks run one at a time: a day's ticks share one document, so two quick taps
 * would otherwise both start from the same copy and the second would undo the first.
 */
export async function toggleHabit(
  habitId: number,
  targetDate?: string,
  activeMode?: Mode,
  tier?: HabitDifficultyTier,
  explicitCompleted?: boolean,
): Promise<boolean> {
  const result = await inToggleOrder(() =>
    writeHabitToggle(habitId, targetDate, activeMode, tier, explicitCompleted),
  );
  if (!result) return false;
  tellDeen(result);
  await confirmTick(habitId, activeMode, tier, result);
  return result.completed;
}

type StepChange = (current: { steps: number; autoSteps: number }) => {
  steps: number;
  autoSteps?: number;
} | null;

/**
 * Counts a habit done several times a day (Namaz 3 of 5). `change` gets the saved count and
 * returns the new one, or null to leave it. Returns false when nothing changed.
 */
export async function setHabitSteps(
  habitId: number,
  day: string,
  mode: Mode | undefined,
  change: StepChange,
  tier?: HabitDifficultyTier,
): Promise<boolean> {
  const result = await inToggleOrder(() =>
    writeHabitToggle(habitId, day, mode, tier, undefined, change),
  );
  if (!result) return false;
  tellDeen(result);
  await confirmTick(habitId, mode, tier, result);
  // Keep `users/{uid}/months/{YYYY-MM}` compact rollup in sync (non-blocking)
  void import("@/lib/monthsRollup")
    .then((m) =>
      m.recordHabitMonthMark({
        habitId,
        isoDate: day,
        done: Boolean(result.completed),
        place: mode,
      }),
    )
    .catch(() => {});
  // Keep `users/{uid}/days/{YYYY-MM-DD}` canonical daily snapshot in sync (non-blocking)
  void import("@/lib/schema/canonicalSync")
    .then((m) =>
      m.syncCanonicalDayDoc(day, {
        place: mode ?? "hostel",
        habits: {
          [String(habitId)]: {
            n: Number(result.steps ?? (result.completed ? 1 : 0)),
            of: 1,
            ...(tier ? { tier } : {}),
          },
        },
      }),
    )
    .catch(() => {});
  return true;
}

async function confirmTick(
  habitId: number,
  mode: Mode | undefined,
  tier: HabitDifficultyTier | undefined,
  { day, steps, write }: TickResult,
): Promise<void> {
  try {
    await confirmKept(
      `tick_${day}_${habitId}`,
      { kind: "tick", habitId, day, mode, tier, steps },
      write,
    );
  } catch (err) {
    if (!(err instanceof SavePendingError)) invalidateHabitsCache();
    throw err;
  }
}

type TickResult = {
  completed: boolean;
  day: string;
  steps: number;
  write: Promise<void>;
  name: string;
  target: number;
  /** Ticked by the user, not by a log in Deen, Fitness, Focus or Diet. */
  byHand: boolean;
};

/**
 * The habits a past day is judged by: those that existed then, even if paused or deleted since.
 * Habits added later would otherwise lower a day that was already finished.
 */
async function habitsOnDay(
  uid: string,
  day: string,
  current: Habit[],
  recorded: DailyHabitEntry[] | undefined,
  tickedId?: number,
): Promise<Habit[]> {
  if (day >= todayISO()) return current;
  const list = Array.isArray(recorded) ? recorded : [];
  const done = new Set(list.filter((h) => h.completed).map((h) => Number(h.id)));
  const existed = (h: Habit) => String(h.createdAt ?? "").slice(0, 10) <= day;
  const placesWithHistory = new Set(current.filter(existed).map((h) => h.mode ?? "home"));
  const then = current.filter(
    (h) =>
      existed(h) ||
      done.has(Number(h.id)) ||
      Number(h.id) === Number(tickedId) ||
      // Filling in days from before the app was used: judge by the habits of now
      !placesWithHistory.has(h.mode ?? "home"),
  );
  const known = new Set(current.map((h) => Number(h.id)));
  const { db } = userRoot(uid);
  const gone = await Promise.all(
    list
      .filter((h) => h?.id != null && !known.has(Number(h.id)))
      .map((h) => getDoc(doc(db, "users", uid, "habits", String(h.id))).catch(() => null)),
  );
  return [
    ...then,
    ...gone.filter((snap) => snap?.exists()).map((snap) => snap!.data() as Habit),
  ];
}

async function writeHabitToggle(
  habitId: number,
  targetDate?: string,
  activeMode?: Mode,
  tier?: HabitDifficultyTier,
  explicitCompleted?: boolean,
  change?: StepChange,
): Promise<TickResult | null> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const day = targetDate ?? todayISO();
  const entryRef = doc(db, "users", uid, "entries", day);
  const toggledAt = new Date().toISOString();

  // Use cached habits for ultra-fast response
  const allHabits = await getAllHabits();
  const targetHabit = allHabits.find((h) => Number(h.id) === Number(habitId));
  const habitName = targetHabit?.name ?? `Habit #${habitId}`;

  // Mode: prioritize activeMode -> targetHabit.mode -> getMode()
  const currentMode: Mode = activeMode ?? (targetHabit?.mode as Mode | undefined) ?? (await getMode());

  // 1. Read existing single daily document
  let existingData: any = null;
  try {
    existingData = await readDay(uid, day);
  } catch (err) {
    console.warn("Failed to get daily entry for toggle:", err);
    // Saving without knowing the day's other ticks would erase them
    if (habitCache.todayEntry?.date !== day) throw err;
  }

  // Also check memory cache if getDoc didn't return or was empty on today
  // (the date check stops yesterday's ticks being copied into a new day after midnight)
  if (!existingData && habitCache.todayEntry?.date === day) {
    existingData = habitCache.todayEntry;
  }

  // Detox being on now says nothing about an earlier day
  const isDetox = Boolean(
    existingData?.isDetoxDay ??
      (day === todayISO() && (await getDetoxEnabled().catch(() => false))),
  );

  // Habits of a place that day (include detoxOnly tasks if detox is active)
  const dayHabits = await habitsOnDay(uid, day, allHabits, existingData?.habits, habitId);
  const excused = await namazExcusedOn(day);
  const habitsOf = (place: Mode) =>
    dayHabits.filter((h) => (h.mode ?? "home") === place && (!h.detoxOnly || isDetox));
  const modeHabits = habitsOf(currentMode);

  const existingHabitsList: DailyHabitEntry[] = Array.isArray(existingData?.habits) ? existingData.habits : [];

  const existingMap = new Map<number, DailyHabitEntry>();
  for (const eh of existingHabitsList) {
    if (eh?.id != null) {
      const entryObj: DailyHabitEntry = {
        id: Number(eh.id),
        name: eh.name ?? `Habit #${eh.id}`,
        completed: Boolean(eh.completed),
        time: eh.time ?? null,
      };
      if (eh.completedTier) {
        entryObj.completedTier = eh.completedTier;
      }
      if (eh.steps != null) entryObj.steps = eh.steps;
      if (eh.autoSteps != null) entryObj.autoSteps = eh.autoSteps;
      existingMap.set(Number(eh.id), entryObj);
    }
  }

  // Ensure all habits in the active mode exist in the map
  for (const mh of modeHabits) {
    const hid = Number(mh.id);
    if (!existingMap.has(hid)) {
      existingMap.set(hid, {
        id: hid,
        name: mh.name ?? `Habit #${hid}`,
        completed: false,
        time: null,
      });
    }
  }

  // Determine target habit toggle state
  const currentEntry = existingMap.get(Number(habitId));
  const target = Math.max(1, targetHabit?.targetPerDay ?? 1);
  const currentSteps = currentEntry?.completed ? target : (currentEntry?.steps ?? 0);
  let autoSteps = currentEntry?.autoSteps;
  let nextSteps: number;
  let byHand = true;
  if (change) {
    const next = change({ steps: currentSteps, autoSteps: autoSteps ?? 0 });
    if (!next) return null;
    nextSteps = Math.max(0, Math.min(target, next.steps));
    byHand = next.autoSteps === undefined;
    autoSteps = next.autoSteps ?? autoSteps;
  } else {
    nextSteps = (explicitCompleted ?? !currentEntry?.completed) ? target : 0;
  }
  const nextCompleted = nextSteps >= target;

  const updatedTarget: DailyHabitEntry = {
    id: Number(habitId),
    name: targetHabit?.name ?? currentEntry?.name ?? habitName,
    completed: nextCompleted,
    time: nextCompleted ? toggledAt : null,
  };
  if (target > 1) updatedTarget.steps = nextSteps;
  if (autoSteps != null) updatedTarget.autoSteps = autoSteps;
  if (nextCompleted) {
    updatedTarget.completedTier = tier ?? currentEntry?.completedTier ?? "standard";
  }
  existingMap.set(Number(habitId), updatedTarget);

  const entryPayload = scoreDay({
    day,
    entries: Array.from(existingMap.values()),
    dayHabits,
    currentMode,
    isDetox,
    excused,
  });

  // 2. Persist to Firestore (toggleHabit waits for the answer; the next tick needn't)
  const write = setDoc(
    entryRef,
    sanitizeFirestoreData({
      ...entryPayload,
      updatedAt: serverTimestamp(),
    }),
    { merge: true },
  );

  // 3. Directly update in-memory cache so subsequent reads reflect this immediately!
  if (day === todayISO()) {
    habitChanges++;
    habitCache.todayEntry = entryPayload;
    // Update todayHabits for all cached modes
    for (const [cacheKey, list] of habitCache.todayHabits.entries()) {
      habitCache.todayHabits.set(
        cacheKey,
        list.map((h) =>
          Number(h.id) === Number(habitId)
            ? {
              ...h,
              completed: nextCompleted ? 1 : 0,
              completedTier: updatedTarget.completedTier,
              steps: nextSteps,
              autoSteps: autoSteps ?? 0,
            }
            : h
        ),
      );
    }
    habitCache.modeStreaks.clear();
    habitCache.overallStreak = null;
    habitCache.lastFetchedAt = Date.now();
  } else {
    invalidateHabitsCache();
  }

  if (day === todayISO()) {
    import("@/lib/smartNotifications")
      .then((m) => m.refreshHabitAlertsSoon())
      .catch(() => { });
  }

  // Update user progression + monthly achievements (best-effort).
  const wasCompleted = Boolean(currentEntry?.completed);
  const completedDelta = Number(nextCompleted) - Number(wasCompleted);
  write
    .then(() => (completedDelta !== 0 ? updateUserProgressAfterToggle(completedDelta) : undefined))
    .catch(() => { });
  return {
    completed: nextCompleted,
    day,
    steps: nextSteps,
    write,
    name: targetHabit?.name ?? habitName,
    target,
    byHand,
  };
}

/** A day's document: its ticks and how many habits of its best place were done. */
function scoreDay(input: {
  day: string;
  entries: DailyHabitEntry[];
  dayHabits: Habit[];
  currentMode: Mode;
  isDetox: boolean;
  excused: boolean;
}): DailyProgressEntry {
  const { day, dayHabits, currentMode, isDetox, excused } = input;
  const namazIds = new Set(excused ? dayHabits.filter(isNamaz).map((h) => Number(h.id)) : []);
  const entries = input.entries.map(({ excused: _, ...h }) =>
    namazIds.has(Number(h.id)) ? { ...h, excused: true } : h,
  );

  // The day is judged by the place that went best, so a finished day at home isn't
  // lost by ticking one habit at the office. The current place wins a tie.
  const doneIds = new Set(entries.filter((h) => h.completed).map((h) => Number(h.id)));
  const scoreOf = (place: Mode) => {
    const placeHabits = dayHabits.filter(
      (h) =>
        (h.mode ?? "home") === place &&
        (!h.detoxOnly || isDetox) &&
        !namazIds.has(Number(h.id)),
    );
    const checked = placeHabits.filter((h) => doneIds.has(Number(h.id))).length;
    return { place, checked, total: placeHabits.length };
  };
  const rateOf = (s: { checked: number; total: number }) => (s.total > 0 ? s.checked / s.total : 0);
  const best = Array.from(new Set(dayHabits.map((h) => (h.mode ?? "home") as Mode)))
    .map(scoreOf)
    .reduce((a, b) => (rateOf(b) > rateOf(a) ? b : a), scoreOf(currentMode));
  const leftHabits = Math.max(0, best.total - best.checked);
  const completionPercentage = best.total > 0 ? Math.round((best.checked / best.total) * 100) : 0;

  return {
    date: day,
    mode: best.place,
    isDetoxDay: isDetox,
    totalHabits: best.total,
    checkedHabits: best.checked,
    leftHabits,
    completionPercentage,
    motivationalMessage: getMotivationalMessage(completionPercentage, leftHabits),
    habits: entries,
  };
}

/** Works out today's score again after Excused days was switched. */
export async function recountToday(): Promise<void> {
  const uid = await requireUid();
  await inToggleOrder(async () => {
    const day = todayISO();
    const ref = doc(userRoot(uid).db, "users", uid, "entries", day);
    const entry = (await getDoc(ref)).data() as DailyProgressEntry | undefined;
    if (entry?.habits) {
      const next = scoreDay({
        day,
        entries: entry.habits,
        dayHabits: await getAllHabits(),
        currentMode: await getMode(),
        isDetox: Boolean(entry.isDetoxDay),
        excused: await namazExcusedOn(day),
      });
      // Not awaited: offline it is sent later
      void setDoc(ref, sanitizeFirestoreData({ ...next, updatedAt: serverTimestamp() }), {
        merge: true,
      }).catch(() => { });
    }
    invalidateHabitsCache();
  });
  const { refreshHabitAlertsSoon } = await import("@/lib/smartNotifications");
  refreshHabitAlertsSoon();
}

async function updateUserProgressAfterToggle(completedDelta: number): Promise<void> {
  const uid = await requireUid();
  await addXpToUser(uid, completedDelta * 8);

  const streak = await getGlobalStreak();
  const milestones = [
    { days: 30, id: "month_1", name: "Month 1 — Discipline" },
    { days: 60, id: "month_2", name: "Month 2 — Momentum" },
    { days: 90, id: "month_3", name: "Month 3 — Transformation" },
    { days: 120, id: "month_4", name: "Month 4 — Identity" },
    { days: 150, id: "month_5", name: "Month 5 — Mastery" },
    { days: 180, id: "month_6", name: "Month 6 — Pro Level" },
  ];
  for (const m of milestones) {
    if (streak < m.days) continue;
    await unlockAchievement(m.id, { title: m.name });
  }
}

export async function getHabitHistory(
  habitId: number,
  days: number = 30,
): Promise<
  { date: string; completed: number; completedTier?: HabitDifficultyTier; excused?: boolean }[]
> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const excused = await excusedDaysOf(uid, habitId);
  const to = todayISO();
  const from = new Date();
  from.setDate(from.getDate() - days + 1);
  const fromISO = toLocalISO(from);

  // Read single daily documents in range
  const snaps = await Promise.all(
    Array.from({ length: days }, (_, i) => {
      const d = new Date(fromISO + "T00:00:00");
      d.setDate(d.getDate() + i);
      const iso = toLocalISO(d);
      return getDoc(doc(db, "users", uid, "entries", iso));
    }),
  );
  const habitSnap = await getDoc(doc(db, "users", uid, "habits", String(habitId)));
  const createdAt = String((habitSnap.data() as any)?.createdAt ?? "").slice(0, 10);

  const rows = await Promise.all(
    snaps.map(async (snap, i) => {
      const d = new Date(fromISO + "T00:00:00");
      d.setDate(d.getDate() + i);
      const iso = toLocalISO(d);
      const dayData = snap.exists() ? (snap.data() as any) : null;
      if (Array.isArray(dayData?.habits)) {
        const found = dayData.habits.find((h: any) => h.id === habitId);
        return {
          date: iso,
          completed: found?.completed ? 1 : 0,
          completedTier: found?.completedTier as HabitDifficultyTier | undefined,
        };
      }
      // Legacy doc fallback
      const legSnap = await getDoc(doc(db, "users", uid, "entries", `${habitId}_${iso}`));
      return { date: iso, completed: (legSnap.data() as any)?.completed === true ? 1 : 0 };
    }),
  );
  return rows
    // Days before the habit existed weren't missed
    .filter((r) => r.date <= to && (r.completed === 1 || r.date >= createdAt))
    .map((r) => (excused(r.date) ? { ...r, excused: true } : r))
    .sort((a, b) => (a.date < b.date ? 1 : -1));
}

// ─── Routine Experiments (A/B Routine Testing — System 1) ─────

export async function getRoutineExperiments(): Promise<RoutineExperiment[]> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  try {
    const snap = await getDoc(doc(db, "users", uid, "meta", "experiments"));
    if (!snap.exists()) return [];
    return (snap.data()?.experiments as RoutineExperiment[]) ?? [];
  } catch {
    return [];
  }
}

export async function saveRoutineExperiment(experiment: RoutineExperiment): Promise<void> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const current = await getRoutineExperiments();
  const idx = current.findIndex((e) => e.id === experiment.id);
  const updated = idx >= 0
    ? current.map((e, i) => (i === idx ? experiment : e))
    : [experiment, ...current];
  await setDoc(
    doc(db, "users", uid, "meta", "experiments"),
    {
      experiments: updated,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}

export async function completeRoutineExperiment(
  id: string,
  winner: "A" | "B" | "inconclusive",
  recommendation?: string,
  results?: { completionRateA: number; completionRateB: number },
): Promise<void> {
  const current = await getRoutineExperiments();
  const target = current.find((e) => e.id === id);
  if (!target) return;
  target.status = "completed";
  target.winner = winner;
  target.results = {
    completionRateA: results?.completionRateA ?? target.results?.completionRateA ?? 0,
    completionRateB: results?.completionRateB ?? target.results?.completionRateB ?? 0,
    recommendation: recommendation ?? target.results?.recommendation ?? "Experiment concluded.",
  };
  await saveRoutineExperiment(target);
}

export async function cancelRoutineExperiment(id: string): Promise<void> {
  const current = await getRoutineExperiments();
  const target = current.find((e) => e.id === id);
  if (!target) return;
  target.status = "cancelled";
  await saveRoutineExperiment(target);
}

export async function deleteRoutineExperiment(id: string): Promise<void> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const current = await getRoutineExperiments();
  const updated = current.filter((e) => e.id !== id);
  await setDoc(
    doc(db, "users", uid, "meta", "experiments"),
    {
      experiments: updated,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}

export async function getRecentDailyEntries(days: number = 21): Promise<DailyProgressEntry[]> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const from = new Date();
  from.setDate(from.getDate() - days + 1);
  const fromISO = toLocalISO(from);

  const snaps = await Promise.all(
    Array.from({ length: days }, (_, i) => {
      const d = new Date(fromISO + "T00:00:00");
      d.setDate(d.getDate() + i);
      const iso = toLocalISO(d);
      return getDoc(doc(db, "users", uid, "entries", iso));
    }),
  );

  const entries: DailyProgressEntry[] = [];
  snaps.forEach((s) => {
    if (s.exists()) {
      entries.push(s.data() as DailyProgressEntry);
    }
  });
  return entries;
}

/** Every day with ticks since `fromIso`, newest first. */
export async function getDailyEntriesSince(fromIso: string): Promise<DailyProgressEntry[]> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const snap = await getDocs(
    query(
      collection(db, "users", uid, "entries"),
      where("date", ">=", fromIso),
      where("date", "<=", todayISO()),
    ),
  );
  return snap.docs
    .map((d) => d.data() as DailyProgressEntry)
    .filter((e) => Array.isArray(e.habits))
    .sort((x, y) => y.date.localeCompare(x.date));
}

async function getCompletedDatesForHabit(uid: string, habitId: number): Promise<string[]> {
  const { db } = userRoot(uid);
  const snap = await getDocs(collection(db, "users", uid, "entries"));
  const dates = new Set<string>();
  for (const d of snap.docs) {
    const data = d.data() as any;
    const date = data.date || d.id;
    if (typeof date !== "string") continue;
    if (Array.isArray(data.habits)) {
      if (data.habits.some((h: any) => h.id === habitId && h.completed)) {
        dates.add(date);
      }
    } else if (data.habitId === habitId && data.completed) {
      dates.add(date);
    }
  }
  return Array.from(dates);
}

/** The days a habit was excused: only a Namaz habit ever is. */
async function excusedDaysOf(uid: string, habitId: number): Promise<(day: string) => boolean> {
  const settings = await getDeenSettings();
  if (!settings.excusedDaysEnabled && settings.excusedRanges.length === 0) return () => false;
  const habit = await getDoc(doc(userRoot(uid).db, "users", uid, "habits", String(habitId)));
  if (!isNamaz((habit.data() as any) ?? {})) return () => false;
  return (day) => isExcusedDay(settings, day);
}

export async function getHabitCompletionRate(habitId: number): Promise<number> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const [snap, habitSnap] = await Promise.all([
    getDocs(collection(db, "users", uid, "entries")),
    getDoc(doc(db, "users", uid, "habits", String(habitId))),
  ]);
  const excused = await excusedDaysOf(uid, habitId);
  let totalDays = 0;
  let completedDays = 0;
  const datesWithTicks = new Set<string>();
  for (const d of snap.docs) {
    const data = d.data() as any;
    datesWithTicks.add(String(data.date || d.id));
    if (Array.isArray(data.habits)) {
      // Days before the habit existed, or spent in another place, don't list it
      const entry = data.habits.find((h: any) => h.id === habitId);
      if (!entry || entry.excused || excused(String(data.date || d.id))) continue;
      totalDays++;
      if (entry.completed) completedDays++;
    } else if (data.habitId === habitId) {
      totalDays++;
      if (data.completed) completedDays++;
    }
  }
  // A day when nothing at all was ticked has no document, but the habit was missed
  const createdAt = String((habitSnap.data() as any)?.createdAt ?? "").slice(0, 10);
  const today = todayISO();
  for (let day = createdAt; day && day < today; day = addCalendarDays(day, 1)) {
    if (!datesWithTicks.has(day) && !excused(day)) totalDays++;
  }
  if (totalDays === 0) return 0;
  return Math.round((completedDays / totalDays) * 100);
}

export async function getStreak(habitId: number): Promise<number> {
  const uid = await requireUid();
  const rows = await getCompletedDatesForHabit(uid, habitId);
  const resetDate = await getStreakResetDate(uid);
  const dateSet = new Set(rows.filter((d) => d > resetDate));
  const excused = await excusedDaysOf(uid, habitId);

  let streak = 0;
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);
  // Today isn't over yet, so an unticked today doesn't break the streak
  if (!dateSet.has(toLocalISO(cursor))) cursor.setDate(cursor.getDate() - 1);
  while (true) {
    const iso = toLocalISO(cursor);
    if (dateSet.has(iso)) streak++;
    else if (!excused(iso)) break;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export async function getLongestStreak(habitId: number): Promise<number> {
  const uid = await requireUid();
  const rows = await getCompletedDatesForHabit(uid, habitId);
  return longestRun(rows, await excusedDaysOf(uid, habitId));
}

/**
 * Overall streak: consecutive strong days (≥50% habits completed across all routines).
 * If today has not yet reached 50%, preserves the active unbroken streak carried over from yesterday.
 */
export async function getOverallStreak(uid?: string): Promise<number> {
  const resolvedUid = uid ?? (await requireUid());
  const { db } = userRoot(resolvedUid);

  if (
    !uid &&
    habitCache.overallStreak !== null &&
    Date.now() - habitCache.lastFetchedAt < 60000
  ) {
    return habitCache.overallStreak;
  }

  const entriesSnap = await getDocs(collection(db, "users", resolvedUid, "entries"));
  const entriesMap = new Map<string, any>();
  for (const d of entriesSnap.docs) {
    entriesMap.set(d.id, d.data());
  }

  const today = todayISO();

  const resetDate = await getStreakResetDate(resolvedUid);
  const isDaySuccess = (dayKey: string): boolean => {
    if (dayKey <= resetDate) return false;
    let data: any = entriesMap.get(dayKey);
    if (dayKey === today && habitCache.todayEntry && habitCache.todayEntry.date === today) {
      data = habitCache.todayEntry;
    }
    if (!data) return false;

    if (typeof data.completionPercentage === "number") {
      return data.completionPercentage >= 50;
    }
    const total = Number(data.totalHabits ?? 0);
    const checked = Number(data.checkedHabits ?? data.completedCount ?? 0);
    if (total > 0) {
      return (checked / total) >= 0.5;
    }
    if (data.isDetoxDay && checked >= 1) {
      return true;
    }
    return false;
  };

  // Today is still in progress, so without success it is only skipped
  const neutral = await getNeutralDays(resolvedUid);
  let streak = isDaySuccess(today) ? 1 : 0;
  for (let day = addCalendarDays(today, -1); ; day = addCalendarDays(day, -1)) {
    if (isDaySuccess(day)) streak += 1;
    else if (day <= resetDate || !neutral(day, entriesMap.get(day))) break;
  }

  if (!uid) {
    habitCache.overallStreak = streak;
  }
  return streak;
}

// Mode streak: how many strong days of the active unbroken streak were spent in this mode.
export async function getModeStreak(mode: Mode): Promise<number> {
  const uid = await requireUid();
  const { db } = userRoot(uid);

  if (habitCache.modeStreaks.has(mode) && Date.now() - habitCache.lastFetchedAt < 60000) {
    return habitCache.modeStreaks.get(mode)!;
  }

  const habitsSnap = await getDocs(
    query(collection(db, "users", uid, "habits"), where("mode", "==", mode)),
  );
  const modeHabits = habitsSnap.docs
    .map((d) => d.data() as any)
    .filter((h) => h?.deleted !== true && !h?.archived);
  const modeHabitIds = new Set(modeHabits.map((h) => Number(h.id)));

  // Query entries subcollection
  const entriesSnap = await getDocs(collection(db, "users", uid, "entries"));
  const entriesMap = new Map<string, any>();
  for (const d of entriesSnap.docs) {
    entriesMap.set(d.id, d.data());
  }

  const today = todayISO();

  const resetDate = await getStreakResetDate(uid);
  const isDayOverallSuccess = (dayKey: string): boolean => {
    if (dayKey <= resetDate) return false;
    let data: any = entriesMap.get(dayKey);
    if (dayKey === today && habitCache.todayEntry && habitCache.todayEntry.date === today) {
      data = habitCache.todayEntry;
    }
    if (!data) return false;

    if (typeof data.completionPercentage === "number") {
      return data.completionPercentage >= 50;
    }
    const total = Number(data.totalHabits ?? 0);
    const checked = Number(data.checkedHabits ?? data.completedCount ?? 0);
    if (total > 0) {
      return (checked / total) >= 0.5;
    }
    if (data.isDetoxDay && checked >= 1) {
      return true;
    }
    return false;
  };

  // Find all consecutive dates belonging to the current active unbroken streak
  const neutral = await getNeutralDays(uid);
  const streakDates: string[] = isDayOverallSuccess(today) ? [today] : [];
  for (let day = addCalendarDays(today, -1); ; day = addCalendarDays(day, -1)) {
    if (isDayOverallSuccess(day)) streakDates.push(day);
    else if (day <= resetDate || !neutral(day, entriesMap.get(day))) break;
  }

  if (streakDates.length === 0) {
    habitCache.modeStreaks.set(mode, 0);
    return 0;
  }

  const isModeSuccess = (dayKey: string): boolean => {
    let data: any = entriesMap.get(dayKey);
    if (dayKey === today && habitCache.todayEntry && habitCache.todayEntry.date === today) {
      data = habitCache.todayEntry;
    }
    if (!data) return false;

    // Check if mode recorded on the entry matches target mode
    const entryMode: Mode = (data.mode as Mode) ?? "home";
    const pct = typeof data.completionPercentage === "number" ? data.completionPercentage : null;
    const checked = Number(data.checkedHabits ?? data.completedCount ?? 0);
    const total = Number(data.totalHabits ?? 0);
    const dayPass = pct !== null ? pct >= 50 : total > 0 ? (checked / total) >= 0.5 : (data.isDetoxDay ? checked >= 1 : false);

    if (entryMode === mode && dayPass) {
      return true;
    }

    // Also check if habits array had >= 50% completed for this mode's habits
    if (Array.isArray(data.habits) && data.habits.length > 0 && modeHabits.length > 0) {
      const done = data.habits.filter((h: any) => modeHabitIds.has(Number(h.id)) && h.completed).length;
      if (done > 0 && (done / modeHabits.length) >= 0.5) {
        return true;
      }
    }

    return false;
  };

  let modeCount = 0;
  for (const d of streakDates) {
    if (isModeSuccess(d)) {
      modeCount++;
    }
  }

  habitCache.modeStreaks.set(mode, modeCount);
  return modeCount;
}

// ─── Analytics for streaks/insights screens ────────────────────

export interface PeriodStats {
  label: string;
  total: number;
  done: number;
  rate: number;
}

export type ModeComparison = {
  mode: Mode;
  total: number;
  done: number;
  rate: number;
};

export type ScreenTimeDiscipline = {
  date: string;
  screenTime: number;
  completionRate: number;
};

export interface InsightSignals {
  metricsDaysWithData: number;
  avgScreenOnRelapseDays: number | null;
  avgScreenOnCleanDays: number | null;
  relapseDaysHighScreen: number;
  totalRelapseDays: number;
  homeRate: number;
  hostelRate: number;
  homeTotal: number;
  hostelTotal: number;
  heatmapLast7Avg: number;
  heatmapPrior7Avg: number;
  currentStreak: number;
  longestStreak: number;
  todayDone: number;
  todayTotal: number;
}

export async function getGlobalStreak(): Promise<number> {
  return getHardModeStreak();
}

export async function getGlobalLongestStreak(): Promise<number> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const snap = await getDocs(collection(db, "users", uid, "entries"));
  const qualifyingDates: string[] = [];
  const byDate = new Map(snap.docs.map((d) => [d.id, d.data() as any]));
  for (const d of snap.docs) {
    const data = d.data() as any;
    const date = data.date || d.id;
    if (typeof date !== "string") continue;
    const rate = typeof data.completionPercentage === "number"
      ? data.completionPercentage / 100
      : ((data.completedCount ?? 0) / Math.max(1, data.totalHabits ?? 1));
    if (rate >= 0.5) {
      qualifyingDates.push(date);
    }
  }
  const neutral = await getNeutralDays(uid);
  return longestRun(qualifyingDates, (day) => neutral(day, byDate.get(day)));
}

export async function getHeatmapData(days: number = 49, onlyDetox?: boolean): Promise<{ date: string; rate: number }[]> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const to = todayISO();
  const from = new Date();
  from.setDate(from.getDate() - days + 1);
  const fromISO = toLocalISO(from);

  const snap = await getDocs(collection(db, "users", uid, "entries"));
  const rateByDate = new Map<string, number>();
  for (const d of snap.docs) {
    const data = d.data() as any;
    const date = data.date || d.id;
    if (typeof date === "string" && date >= fromISO && date <= to) {
      if (onlyDetox && !data.isDetoxDay) {
        continue;
      }
      const rate = typeof data.completionPercentage === "number"
        ? Math.min(1, Math.max(0, data.completionPercentage / 100))
        : 0;
      rateByDate.set(date, rate);
    }
  }

  const result: { date: string; rate: number }[] = [];
  const cursor = new Date(fromISO + "T00:00:00");
  const end = new Date(to + "T00:00:00");
  while (cursor <= end) {
    const iso = toLocalISO(cursor);
    result.push({ date: iso, rate: rateByDate.get(iso) ?? 0 });
    cursor.setDate(cursor.getDate() + 1);
  }
  return result;
}


export async function getWeeklyStats(weeks: number = 4): Promise<PeriodStats[]> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const [heat, habitsSnap, entriesSnap] = await Promise.all([
    getHeatmapData(weeks * 7),
    getDocs(collection(db, "users", uid, "habits")),
    getDocs(collection(db, "users", uid, "entries")),
  ]);
  const entryDates = entriesSnap.docs.map((d) => String((d.data() as any).date || d.id));
  const start = firstHabitDay(habitsSnap.docs.map((d) => d.data() as any), entryDates);
  const today = todayISO();
  // Days before joining weren't missed, and today isn't over until something is ticked
  const counts = (date: string) => date >= start && (date < today || entryDates.includes(today));
  const out: PeriodStats[] = [];
  for (let w = 0; w < weeks; w++) {
    const slice = heat.slice(-(w + 1) * 7, -w * 7 || undefined).filter((x) => counts(x.date));
    const done = slice.reduce((s, x) => s + x.rate, 0);
    const avg = slice.length ? done / slice.length : 0;
    const label = w === 0 ? "This Week" : w === 1 ? "Last Week" : `${w}w ago`;
    out.push({ label, total: slice.length, done: Math.round(avg * slice.length), rate: Math.round(avg * 100) });
  }
  return out;
}

export async function getMonthlyStats(months: number = 6): Promise<PeriodStats[]> {
  // Approx: use heatmap of last 31*months days and bucket by month label.
  const heat = await getHeatmapData(months * 31);
  const bucket = new Map<string, { total: number; sum: number }>();
  for (const d of heat) {
    const m = d.date.slice(0, 7); // YYYY-MM
    const b = bucket.get(m) ?? { total: 0, sum: 0 };
    b.total += 1;
    b.sum += d.rate;
    bucket.set(m, b);
  }
  const keys = Array.from(bucket.keys()).sort().slice(-months);
  return keys
    .reverse()
    .map((k) => {
      const b = bucket.get(k)!;
      const avg = b.total ? b.sum / b.total : 0;
      return { label: k, total: b.total, done: Math.round(avg * b.total), rate: Math.round(avg * 100) };
    });
}

export async function getYearlyStats(): Promise<PeriodStats[]> {
  const heat = await getHeatmapData(366);
  const bucket = new Map<string, { total: number; sum: number }>();
  for (const d of heat) {
    const y = d.date.slice(0, 4);
    const b = bucket.get(y) ?? { total: 0, sum: 0 };
    b.total += 1;
    b.sum += d.rate;
    bucket.set(y, b);
  }
  const keys = Array.from(bucket.keys()).sort().slice(-3).reverse();
  return keys.map((y) => {
    const b = bucket.get(y)!;
    const avg = b.total ? b.sum / b.total : 0;
    return { label: y, total: b.total, done: Math.round(avg * b.total), rate: Math.round(avg * 100) };
  });
}

export async function getModeComparisonStats(): Promise<ModeComparison[]> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const habitsSnap = await getDocs(query(collection(db, "users", uid, "habits")));
  const habits = habitsSnap.docs
    .map((d) => d.data() as Habit)
    .filter((h) => (h as any)?.deleted !== true);
  const homeHabits = habits.filter((h) => h.mode === "home");
  const hostelHabits = habits.filter((h) => h.mode === "hostel");
  const day = todayISO();

  const dayDoc = await getDoc(doc(db, "users", uid, "entries", day));
  const dayData = dayDoc.exists() ? (dayDoc.data() as any) : null;
  const habitsArray = Array.isArray(dayData?.habits) ? dayData.habits : [];
  const completedIdSet = new Set(
    habitsArray.filter((h: any) => h.completed).map((h: any) => h.id),
  );

  const homeDone = homeHabits.filter((h) => completedIdSet.has(h.id)).length;
  const hostelDone = hostelHabits.filter((h) => completedIdSet.has(h.id)).length;
  const homeTotal = homeHabits.length;
  const hostelTotal = hostelHabits.length;

  return [
    { mode: "home", total: homeTotal, done: homeDone, rate: homeTotal ? Math.round((homeDone / homeTotal) * 100) : 0 },
    { mode: "hostel", total: hostelTotal, done: hostelDone, rate: hostelTotal ? Math.round((hostelDone / hostelTotal) * 100) : 0 },
  ];
}

export async function getScreenTimeVsDiscipline(_days: number = 14): Promise<ScreenTimeDiscipline[]> {
  // Screen time tracking is currently disabled in UI; return empty series.
  return [];
}

/** Aggregates `metrics_daily` for relapse vs screen-time insights. */
async function loadRelapseMetricsSlice(uid: string): Promise<{
  metricsDaysWithData: number;
  avgScreenOnRelapseDays: number | null;
  avgScreenOnCleanDays: number | null;
  relapseDaysHighScreen: number;
  totalRelapseDays: number;
}> {
  const { db } = userRoot(uid);
  const snap = await getDocs(query(collection(db, "users", uid, "metrics_daily"), limit(2500)));
  let metricsDaysWithData = 0;
  const relapseScreens: number[] = [];
  const cleanScreens: number[] = [];
  let relapseDaysHighScreen = 0;
  let totalRelapseDays = 0;
  for (const d of snap.docs) {
    const m = d.data() as Record<string, unknown>;
    const st = Number(m.screenTime ?? 0);
    const rel = Boolean(m.relapse);
    const hasAny =
      st > 0 ||
      Number(m.sleepMinutes ?? 0) > 0 ||
      Number(m.steps ?? 0) > 0 ||
      rel;
    if (hasAny) metricsDaysWithData++;
    if (rel) {
      totalRelapseDays++;
      if (st > 0) relapseScreens.push(st);
      if (st >= 200) relapseDaysHighScreen++;
    } else if (st > 0) {
      cleanScreens.push(st);
    }
  }
  const avg = (arr: number[]): number | null =>
    arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null;
  return {
    metricsDaysWithData,
    avgScreenOnRelapseDays: avg(relapseScreens),
    avgScreenOnCleanDays: avg(cleanScreens),
    relapseDaysHighScreen,
    totalRelapseDays,
  };
}

export async function getInsightSignals(): Promise<InsightSignals> {
  const uid = await requireUid();
  const [place, detox] = await Promise.all([getMode(), getDetoxEnabled()]);
  const [modeComp, streak, longest, heatmap, todayHabits, entry, relSlice] = await Promise.all([
    getModeComparisonStats(),
    getGlobalStreak(),
    getGlobalLongestStreak(),
    getHeatmapData(14),
    getTodayHabits(place, detox),
    getDailyEntry(),
    loadRelapseMetricsSlice(uid),
  ]);

  const home = modeComp.find((m) => m.mode === "home");
  const hostel = modeComp.find((m) => m.mode === "hostel");
  const last7 = heatmap.slice(-7);
  const prior7 = heatmap.slice(-14, -7);
  const avg7 = (a: { rate: number }[]) => (a.length ? a.reduce((s, x) => s + x.rate, 0) / a.length : 0);

  // Only this place's habits, or the place where today already went better
  const counted = todayHabits.filter((h) => !h.excused);
  let todayDone = counted.filter((h) => h.completed).length;
  let todayTotal = counted.length;
  const entryTotal = Number(entry?.totalHabits ?? 0);
  if (entry && entryTotal > 0 && entry.checkedHabits / entryTotal > todayDone / Math.max(1, todayTotal)) {
    todayDone = entry.checkedHabits;
    todayTotal = entryTotal;
  }

  return {
    ...relSlice,
    homeRate: home?.rate ?? 0,
    hostelRate: hostel?.rate ?? 0,
    homeTotal: home?.total ?? 0,
    hostelTotal: hostel?.total ?? 0,
    heatmapLast7Avg: avg7(last7),
    heatmapPrior7Avg: avg7(prior7),
    currentStreak: streak,
    longestStreak: longest,
    todayDone,
    todayTotal,
  };
}

// ─── Daily AI Coach Chat (Phone-only privacy: never uploaded to Firestore) ─────

const LOCAL_COACH_CHAT_PREFIX = "@detox_coach_chat_v1_";
const LOCAL_COACH_CHAT_INDEX_KEY = "@detox_coach_chat_dates_v1";

async function readLocalCoachChatDates(): Promise<string[]> {
  try {
    const raw = await Storage.getItem(LOCAL_COACH_CHAT_INDEX_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter((d) => typeof d === "string") : [];
  } catch {
    return [];
  }
}

async function writeLocalCoachChatDates(dates: string[]): Promise<void> {
  try {
    const unique = Array.from(new Set(dates)).sort();
    await Storage.setItem(LOCAL_COACH_CHAT_INDEX_KEY, JSON.stringify(unique));
  } catch {
    // ignore local write failures
  }
}

async function readLocalCoachChat(date: string): Promise<DailyCoachChatDoc | null> {
  try {
    const raw = await Storage.getItem(`${LOCAL_COACH_CHAT_PREFIX}${date}`);
    if (!raw) return null;
    return JSON.parse(raw) as DailyCoachChatDoc;
  } catch {
    return null;
  }
}

async function writeLocalCoachChat(docData: DailyCoachChatDoc): Promise<void> {
  try {
    await Storage.setItem(
      `${LOCAL_COACH_CHAT_PREFIX}${docData.date}`,
      JSON.stringify(docData),
    );
    const existingDates = await readLocalCoachChatDates();
    if (!existingDates.includes(docData.date)) {
      await writeLocalCoachChatDates([...existingDates, docData.date]);
    }
  } catch {
    // ignore local write failures
  }
}

export async function getDailyCoachChat(date: string = todayISO()): Promise<DailyCoachChatDoc | null> {
  return readLocalCoachChat(date);
}

export async function saveCoachExchange(
  exchange: CoachExchange,
  date: string = todayISO(),
): Promise<void> {
  // Stored strictly on-device (server only holds compact 120-word memory in server/coach)
  const localExisting = await readLocalCoachChat(date);
  const baseList = localExisting?.exchanges ?? [];
  const idx = baseList.findIndex((e) => e.id === exchange.id);
  const updatedExchanges =
    idx >= 0
      ? baseList.map((e, i) => (i === idx ? exchange : e))
      : [...baseList, exchange];

  const nextLocalDoc: DailyCoachChatDoc = {
    date,
    createdAt: localExisting?.createdAt ?? Date.now(),
    exchanges: updatedExchanges,
  };
  await writeLocalCoachChat(nextLocalDoc);
}

export async function getAllCoachDailyChats(): Promise<DailyCoachChatDoc[]> {
  try {
    const dates = await readLocalCoachChatDates();
    const docs = await Promise.all(dates.map((d) => readLocalCoachChat(d)));
    return docs
      .filter((d): d is DailyCoachChatDoc => Boolean(d))
      .sort((a, b) => a.date.localeCompare(b.date));
  } catch {
    return [];
  }
}

export async function getCoachChatsOlderThan(daysOld: number = 30): Promise<DailyCoachChatDoc[]> {
  try {
    const cutoffDate = addCalendarDays(todayISO(), -daysOld);
    const all = await getAllCoachDailyChats();
    return all.filter((doc) => doc.date < cutoffDate);
  } catch {
    return [];
  }
}

export async function deleteCoachChatDays(dates: string[]): Promise<void> {
  if (!dates || dates.length === 0) return;
  for (const d of dates) {
    await Storage.removeItem(`${LOCAL_COACH_CHAT_PREFIX}${d}`).catch(() => {});
  }
  const existing = await readLocalCoachChatDates();
  const removeSet = new Set(dates);
  await writeLocalCoachChatDates(existing.filter((d) => !removeSet.has(d)));
}


// ─── Interventions (single daily document per date) ─────────────

export async function getDailyIntervention(date?: string): Promise<DailyInterventionDoc | null> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const day = date ?? todayISO();
  const snap = await getDoc(doc(db, "users", uid, "interventions", day));
  if (!snap.exists()) return null;
  return snap.data() as DailyInterventionDoc;
}

export async function recordDailyInterventionAction(
  actionLabel: string,
  totalPlanActions = 5,
  targetDate?: string,
): Promise<DailyInterventionDoc> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const day = targetDate ?? todayISO();
  const docRef = doc(db, "users", uid, "interventions", day);
  const nowIso = new Date().toISOString();

  // Read existing document for this date
  const snap = await getDoc(docRef);
  const existingData = snap.exists() ? (snap.data() as any) : null;
  const existingActions: RecoveryActionEntry[] = Array.isArray(existingData?.actions)
    ? existingData.actions
    : [];

  const existingIndex = existingActions.findIndex(
    (a) => a.action === actionLabel || a.actionName === actionLabel,
  );
  let updatedActions: RecoveryActionEntry[];

  if (existingIndex >= 0) {
    updatedActions = existingActions.map((a, i) =>
      i === existingIndex
        ? {
          ...a,
          action: actionLabel,
          actionName: actionLabel,
          completed: true,
          timestamp: nowIso,
        }
        : a,
    );
  } else {
    updatedActions = [
      ...existingActions,
      {
        action: actionLabel,
        actionName: actionLabel,
        completed: true,
        timestamp: nowIso,
      },
    ];
  }

  const completedActions = updatedActions.filter((a) => a.completed).length;
  const totalActions = totalPlanActions;
  const leftActions = Math.max(0, totalActions - completedActions);

  const docData: DailyInterventionDoc = {
    date: day,
    totalActions,
    completedActions,
    leftActions,
    actions: updatedActions,
  };

  await setDoc(
    docRef,
    {
      ...docData,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );

  return docData;
}

export async function addIntervention(action: string): Promise<number> {
  await recordDailyInterventionAction(action);
  return Date.now();
}

export async function completeIntervention(_id: number): Promise<void> {
  // Marked completed inside recordDailyInterventionAction
}

// ─── Achievements unlocked (consolidated in users/{uid}/achievements/state) ───

export async function getUnlockedAchievementIds(): Promise<{ achievementId: string; unlockedAt: string }[]> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const ref = doc(db, "users", uid, "achievements", "state");
  const snap = await getDoc(ref);
  if (!snap.exists()) return [];
  const data = snap.data() as any;
  const list = Array.isArray(data?.unlockedAchievements) ? data.unlockedAchievements : [];
  return list
    .map((a: any) => ({
      achievementId: String(a.id ?? ""),
      unlockedAt: String(a.unlockedAt ?? ""),
    }))
    .filter((r: any) => r.achievementId);
}

export async function unlockAchievement(
  id: string,
  meta?: {
    title?: string;
    description?: string;
    icon?: { ios: string; android: string; web: string };
    type?: string;
  },
): Promise<void> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const ref = doc(db, "users", uid, "achievements", "state");
  const snap = await getDoc(ref);
  const data = (snap.data() as any) ?? {};
  const currentList: UnlockedAchievementItem[] = Array.isArray(data.unlockedAchievements)
    ? data.unlockedAchievements
    : [];
  if (currentList.some((item) => item.id === id)) return;
  const newItem: UnlockedAchievementItem = {
    id,
    title: meta?.title ?? id,
    unlockedAt: new Date().toISOString(),
  };
  await setDoc(
    ref,
    {
      unlockedAchievements: [...currentList, newItem],
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}

/** Achievement catalog from static master catalog (instant reads, no separate subcollection). */
export async function getAchievementDefinitions(): Promise<AchievementDefinition[]> {
  return MASTER_ACHIEVEMENTS.map((a) => ({
    id: a.id,
    type: a.type,
    title: a.title,
    description: a.description,
    icon: a.icon,
  }));
}

/** `total`: days with ticks, `done`: days at least half finished, `rate`: average of all days so far. */
export async function getEntriesCompletionSummary(): Promise<{ total: number; done: number; rate: number }> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const snap = await getDocs(query(collection(db, "users", uid, "entries"), limit(10000)));
  const rates = new Map<string, number>();
  for (const d of snap.docs) {
    const data = d.data() as any;
    if (!(Number(data.totalHabits) > 0)) continue;
    rates.set(data.date || d.id, Number(data.completionPercentage ?? 0));
  }
  if (rates.size === 0) return { total: 0, done: 0, rate: 0 };
  const start = Array.from(rates.keys()).sort()[0];
  const today = todayISO();
  // A day without ticks has no document, but it was still missed
  const days = Math.max(rates.size, dateDiffInDays(start, today) + (rates.has(today) ? 1 : 0));
  const values = Array.from(rates.values());
  return {
    total: rates.size,
    done: values.filter((pct) => pct >= 50).length,
    rate: Math.round(values.reduce((sum, pct) => sum + pct, 0) / days),
  };
}

/** The first day the user had habits. Days before it weren't missed. */
export function firstHabitDay(habits: { createdAt?: unknown }[], entryDates: string[]): string {
  const days = habits
    .map((h) => String(h.createdAt ?? "").slice(0, 10))
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d));
  return [...days, ...entryDates].sort()[0] ?? todayISO();
}

export async function getTotalHabitsCount(): Promise<number> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const snap = await getDocs(query(collection(db, "users", uid, "habits")));
  return snap.docs.filter((d) => (d.data() as any)?.deleted !== true).length;
}

export async function getTotalChallengesCompleted(): Promise<number> {
  const uid = await requireUid();
  const state = await getChallengesState(uid);
  return state.completedChallenges.length;
}

export async function hasCompletedRecoveryPlanOnce(): Promise<boolean> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  // Check if any daily intervention document has completed actions >= 5
  const [interventionsSnap, sessionsSnap] = await Promise.all([
    getDocs(query(collection(db, "users", uid, "interventions"), limit(100))),
    getDocs(query(collection(db, "users", uid, "urge_sessions"), limit(50))).catch(() => null),
  ]);
  for (const d of interventionsSnap.docs) {
    const data = d.data() as any;
    if (typeof data?.completedActions === "number" && data.completedActions >= 5) {
      return true;
    }
    if (Array.isArray(data?.actions) && data.actions.filter((a: any) => a.completed).length >= 5) {
      return true;
    }
  }
  if (sessionsSnap) {
    for (const d of sessionsSnap.docs) {
      const data = d.data() as any;
      if (data?.status === "resisted") {
        return true;
      }
    }
  }
  return false;
}

// Urge session helpers (kept for backwards compatibility)
export async function startUrgeToolSession(_sessionId?: number): Promise<number> {
  return Date.now();
}

export async function endUrgeToolSession(_sessionId: number): Promise<void> { }

export async function recordUrgeToolActionCompletion(_sessionId: number, _actionLabel: string): Promise<void> { }

// Essential habits: simple name allowlist (shared with existing)
const ESSENTIAL = new Set([
  "No Explicit Content",
  "No phone usage",
  "No phone after 10 PM",
  "Namaz",
  "Quran",
  "Quran Reading",
  "Surah Mulk",
  "Fajr",
  "Zuhr",
  "Asr",
  "Maghrib",
  "Isha",
]);

export async function getEssentialHabitsToday(mode?: Mode) {
  const all = await getTodayHabits(mode);
  return all.filter((h) => ESSENTIAL.has(h.name));
}

// ─── Challenges (consolidated in users/{uid}/challenges/state) ─────────

function dateDiffInDays(d1: string, d2: string): number {
  const t1 = new Date(d1 + "T00:00:00").getTime();
  const t2 = new Date(d2 + "T00:00:00").getTime();
  return Math.round((t2 - t1) / 86400000);
}

async function addXpToUser(uid: string, xpAmount: number): Promise<void> {
  await inXpOrder(() => writeXp(uid, xpAmount));
}

async function writeXp(uid: string, xpAmount: number): Promise<void> {
  const { db } = userRoot(uid);
  const stateRef = doc(db, "users", uid, "meta", "state");
  try {
    const snap = await getDoc(stateRef);
    const cur = (snap.data() as any)?.user_level?.xp ?? 0;
    const xp = Math.max(0, cur + xpAmount);
    const rank =
      xp >= 2000
        ? "pro"
        : xp >= 900
          ? "advanced"
          : xp >= 250
            ? "intermediate"
            : "beginner";
    await setDoc(stateRef, { user_level: { xp, rank, updatedAt: serverTimestamp() } }, { merge: true });
  } catch (e) {
    console.warn("Failed to add XP to user:", e);
  }
}

export async function getChallengesState(uid?: string): Promise<ChallengesStateDoc> {
  const resolvedUid = uid ?? (await requireUid());
  const { db } = userRoot(resolvedUid);
  const ref = doc(db, "users", resolvedUid, "challenges", "state");
  const snap = await getDoc(ref);
  if (snap.exists()) {
    const data = snap.data() as any;
    return {
      activeChallengeId: typeof data.activeChallengeId === "number" ? data.activeChallengeId : 1,
      currentProgress: typeof data.currentProgress === "number" ? data.currentProgress : 0,
      lastCompletedDate: typeof data.lastCompletedDate === "string" ? data.lastCompletedDate : null,
      completedChallenges: Array.isArray(data.completedChallenges) ? data.completedChallenges : [],
    };
  }
  const defaultState: ChallengesStateDoc = {
    activeChallengeId: 1,
    currentProgress: 0,
    lastCompletedDate: null,
    completedChallenges: [],
  };
  await setDoc(ref, { ...defaultState, updatedAt: serverTimestamp() }, { merge: true });
  return defaultState;
}

type ChallengeCompletion = { completedChallenge?: CompletedChallengeItem; nextChallengeId?: number };

/** A finished challenge nobody has congratulated the user for yet. */
let uncelebrated: { uid: string; completion: ChallengeCompletion } | null = null;

/** Updates the challenge, then returns a newly finished one, once, so it can be celebrated. */
export async function syncAutoChallengeProgress(): Promise<ChallengeCompletion | null> {
  const uid = await requireUid();
  await updateChallengeProgress(uid);
  const completion = uncelebrated?.uid === uid ? uncelebrated.completion : null;
  uncelebrated = null;
  return completion;
}

async function updateChallengeProgress(uid: string): Promise<void> {
  await inChallengeOrder(async () => {
    const completion = await runChallengeSync(uid);
    if (completion) uncelebrated = { uid, completion };
  });
}

async function runChallengeSync(resolvedUid: string): Promise<ChallengeCompletion | null> {
  const { db } = userRoot(resolvedUid);
  const today = todayISO();

  let targetEntry: DailyProgressEntry | null = null;
  if (habitCache.todayEntry && habitCache.todayEntry.date === today) {
    targetEntry = habitCache.todayEntry;
  } else {
    const entrySnap = await getDoc(doc(db, "users", resolvedUid, "entries", today));
    if (entrySnap.exists()) {
      targetEntry = entrySnap.data() as DailyProgressEntry;
    }
  }

  const state = await getChallengesState(resolvedUid);
  let stateChanged = false;

  // Real unbroken overall streak based on historical entries
  const realStreak = await getOverallStreak(resolvedUid);

  // Challenges are streak milestones, so the progress is always the real streak: it restarts
  // after a missed day and follows a tick that is taken back.
  if (state.currentProgress !== realStreak) {
    state.currentProgress = realStreak;
    stateChanged = true;
  }

  // Check if today qualifies as a success day (≥50%)
  const isSuccessDay = (targetEntry?.completionPercentage ?? 0) >= 50;
  if (isSuccessDay && state.lastCompletedDate !== today) {
    state.lastCompletedDate = today;
    stateChanged = true;
  }

  let completedItem: CompletedChallengeItem | undefined;
  let completedCount = 0;

  // 3. Milestone progression:
  // Evaluate active challenge. Because challenges are streak milestones (1d, 3d, 5d, 7d...),
  // when a milestone is completed, advance to next challenge BUT DO NOT wipe currentProgress to 0!
  // The user carries their unbroken streak onward (e.g. 3 days carries into 5-day challenge, so Day 3/5).
  let activeDef =
    MASTER_CHALLENGES.find((c) => c.id === state.activeChallengeId) ??
    MASTER_CHALLENGES[0];

  while (
    activeDef &&
    state.currentProgress >= activeDef.duration &&
    state.activeChallengeId <= MASTER_CHALLENGES.length
  ) {
    const alreadyCompleted = state.completedChallenges.some((c) => c.id === activeDef.id);
    if (!alreadyCompleted) {
      completedItem = {
        id: activeDef.id,
        defId: activeDef.defId,
        name: activeDef.name,
        duration: activeDef.duration,
        xp: activeDef.xp,
        completedAt: new Date().toISOString(),
      };
      state.completedChallenges.push(completedItem);

      // The badge of the same name has its own condition (see achievementProgress)
      await addXpToUser(resolvedUid, activeDef.xp);
      completedCount++;
      stateChanged = true;
    }

    if (state.activeChallengeId < MASTER_CHALLENGES.length) {
      state.activeChallengeId += 1;
      stateChanged = true;
      activeDef =
        MASTER_CHALLENGES.find((c) => c.id === state.activeChallengeId) ??
        MASTER_CHALLENGES[MASTER_CHALLENGES.length - 1];
    } else {
      break;
    }
  }

  if (stateChanged) {
    await setDoc(
      doc(db, "users", resolvedUid, "challenges", "state"),
      {
        activeChallengeId: state.activeChallengeId,
        currentProgress: state.currentProgress,
        lastCompletedDate: state.lastCompletedDate,
        completedChallenges: state.completedChallenges,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  }

  // One notification, even when a streak finishes several challenges at once
  if (completedItem && Platform.OS !== "web") {
    try {
      const { shouldNotifyBadges } = await import("@/lib/notificationRules");
      if (await shouldNotifyBadges()) {
        const Notifications = await import("expo-notifications");
        await Notifications.scheduleNotificationAsync({
          content: {
            title: "🏆 Challenge Completed!",
            body:
              completedCount > 1
                ? `You completed ${completedCount} challenges. Next challenge unlocked!`
                : `You completed "${completedItem.name}". Next challenge unlocked!`,
            sound: true,
            data: { route: "/(drawer)/(tabs)/challenges" },
          },
          trigger: null,
        });
      }
    } catch { }
  }

  return completedItem
    ? { completedChallenge: completedItem, nextChallengeId: state.activeChallengeId }
    : null;
}

export async function getChallenges(): Promise<Challenge[]> {
  const uid = await requireUid();
  await updateChallengeProgress(uid).catch((err: any) => {
    const msg = String(err?.message ?? "");
    if (!msg.includes("client is offline") && err?.code !== "unavailable") {
      console.warn("Challenge update in getChallenges error:", err);
    }
  });
  const state = await getChallengesState(uid);

  // Check if streak was broken since lastCompletedDate
  const today = todayISO();
  if (state.lastCompletedDate && state.currentProgress > 0) {
    const diff = dateDiffInDays(state.lastCompletedDate, today);
    if (diff > 1) {
      const realStreak = await getOverallStreak(uid);
      if (realStreak === 0) {
        state.currentProgress = 0;
        const { db } = userRoot(uid);
        await setDoc(
          doc(db, "users", uid, "challenges", "state"),
          { currentProgress: 0, updatedAt: serverTimestamp() },
          { merge: true },
        );
      } else {
        state.currentProgress = realStreak;
      }
    }
  }

  const completedMap = new Map<number, CompletedChallengeItem>();
  for (const c of state.completedChallenges) {
    completedMap.set(c.id, c);
  }

  return MASTER_CHALLENGES.map((mc) => {
    const completed = completedMap.get(mc.id);
    const isCompleted = !!completed;
    const isActive = mc.id === state.activeChallengeId && !isCompleted;

    let status: ChallengeStatus = "locked";
    let progress = 0;
    let startedAt: string | null = null;
    let completedAt: string | null = null;

    if (isCompleted) {
      status = "completed";
      progress = mc.duration;
      completedAt = completed.completedAt;
      startedAt = completed.completedAt;
    } else if (isActive) {
      status = "active";
      progress = state.currentProgress;
      startedAt = state.lastCompletedDate ?? new Date().toISOString();
      completedAt = null;
    } else {
      status = "locked";
      progress = 0;
      startedAt = null;
      completedAt = null;
    }

    return {
      id: mc.id,
      defId: mc.defId,
      name: mc.name,
      description: mc.description,
      duration: mc.duration,
      progress,
      startedAt,
      completedAt,
      category: mc.category as ChallengeCategory,
      rules: mc.rules,
      difficulty: mc.difficulty,
      xp: mc.xp,
      status,
    };
  });
}

export async function startChallenge(id: number): Promise<void> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const realStreak = await getOverallStreak(uid);
  await setDoc(
    doc(db, "users", uid, "challenges", "state"),
    { activeChallengeId: id, currentProgress: realStreak, updatedAt: serverTimestamp() },
    { merge: true },
  );
}

export async function incrementChallengeProgress(id: number): Promise<boolean> {
  const uid = await requireUid();
  const state = await getChallengesState(uid);
  if (state.activeChallengeId !== id) return false;
  const activeDef = MASTER_CHALLENGES.find((c) => c.id === id) ?? MASTER_CHALLENGES[0];
  const next = state.currentProgress + 1;
  const finished = next >= activeDef.duration;
  state.currentProgress = next;
  if (finished) {
    state.completedChallenges.push({
      id: activeDef.id,
      defId: activeDef.defId,
      name: activeDef.name,
      duration: activeDef.duration,
      xp: activeDef.xp,
      completedAt: new Date().toISOString(),
    });
    if (state.activeChallengeId < MASTER_CHALLENGES.length) {
      state.activeChallengeId += 1;
    }
  }
  const { db } = userRoot(uid);
  await setDoc(
    doc(db, "users", uid, "challenges", "state"),
    {
      activeChallengeId: state.activeChallengeId,
      currentProgress: state.currentProgress,
      completedChallenges: state.completedChallenges,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
  return finished;
}

export async function resetChallenge(id: number): Promise<void> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  await setDoc(
    doc(db, "users", uid, "challenges", "state"),
    { currentProgress: 0, updatedAt: serverTimestamp() },
    { merge: true },
  );
}

export async function getChallengeStats(): Promise<ChallengeStats> {
  const uid = await requireUid();
  const state = await getChallengesState(uid);
  const totalCompleted = state.completedChallenges.length;
  const totalDaysCompleted =
    state.completedChallenges.reduce((s, r) => s + (r.duration ?? 0), 0) +
    state.currentProgress;
  return { totalCompleted, totalDaysCompleted };
}

export async function getChallengeCompletionHistory(limitN = 50): Promise<ChallengeCompletionRecord[]> {
  const uid = await requireUid();
  const state = await getChallengesState(uid);
  return state.completedChallenges
    .slice(-limitN)
    .reverse()
    .map((c) => ({
      id: c.id,
      sourceChallengeId: c.id,
      // Saved under an older name; the list shows today's
      name: MASTER_CHALLENGES.find((m) => m.id === c.id)?.name ?? c.name,
      duration: c.duration,
      completedAt: c.completedAt,
    }));
}

// ─── Metrics (daily vitals / screen time) — Firestore `metrics_daily` ─────

/**
 * Writes only the values given; the day's other values stay as they are. Nothing is read first,
 * so it also works offline and two saves at once can't put back each other's old numbers.
 */
export async function saveMetrics(
  data: Partial<Omit<Metrics, "date">> & { date?: string },
): Promise<void> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const { date: day = todayISO(), relapse, ...values } = data;
  await setDoc(
    doc(db, "users", uid, "metrics_daily", day),
    sanitizeFirestoreData({
      ...values,
      ...(relapse !== undefined ? { relapse: relapse ? 1 : 0 } : {}),
      date: day,
      updatedAt: serverTimestamp(),
    }),
    { merge: true },
  );
}

export async function getMetrics(date?: string): Promise<Metrics | null> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const day = date ?? todayISO();
  const snap = await getDoc(doc(db, "users", uid, "metrics_daily", day));
  if (!snap.exists()) return null;
  const m = snap.data() as Record<string, unknown>;
  return {
    date: day,
    screenTime: Number(m.screenTime ?? 0),
    riskScore: Number(m.riskScore ?? 0),
    relapse: Number(m.relapse ? 1 : 0),
    sleepMinutes: Number(m.sleepMinutes ?? 0),
    steps: Number(m.steps ?? 0),
    waterGlasses: m.waterGlasses !== undefined ? Number(m.waterGlasses) : undefined,
    heightCm: m.heightCm !== undefined ? Number(m.heightCm) : undefined,
    weightKg: m.weightKg !== undefined ? Number(m.weightKg) : undefined,
    bedTime: m.bedTime as string | undefined,
    wakeTime: m.wakeTime as string | undefined,
    energyRating: m.energyRating as EnergyLevel | undefined,
    moodRating: m.moodRating as MoodState | undefined,
    outdoorMinutes: m.outdoorMinutes !== undefined ? Number(m.outdoorMinutes) : undefined,
    stretchingMinutes: m.stretchingMinutes !== undefined ? Number(m.stretchingMinutes) : undefined,
    workoutMinutes: m.workoutMinutes !== undefined ? Number(m.workoutMinutes) : undefined,
    walkMinutes: m.walkMinutes !== undefined ? Number(m.walkMinutes) : undefined,
    deepWorkMinutes: m.deepWorkMinutes !== undefined ? Number(m.deepWorkMinutes) : undefined,
  };
}

export async function getMetricsRange(from: string, to: string): Promise<Metrics[]> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const snap = await getDocs(query(collection(db, "users", uid, "metrics_daily"), limit(4000)));
  const rows: Metrics[] = [];
  for (const d of snap.docs) {
    const day = String(d.id);
    if (day < from || day > to) continue;
    const m = d.data() as Record<string, unknown>;
    rows.push({
      date: day,
      screenTime: Number(m.screenTime ?? 0),
      riskScore: Number(m.riskScore ?? 0),
      relapse: Number(m.relapse ? 1 : 0),
      sleepMinutes: Number(m.sleepMinutes ?? 0),
      steps: Number(m.steps ?? 0),
      waterGlasses: m.waterGlasses !== undefined ? Number(m.waterGlasses) : undefined,
      heightCm: m.heightCm !== undefined ? Number(m.heightCm) : undefined,
      weightKg: m.weightKg !== undefined ? Number(m.weightKg) : undefined,
      bedTime: m.bedTime as string | undefined,
      wakeTime: m.wakeTime as string | undefined,
      energyRating: m.energyRating as EnergyLevel | undefined,
      moodRating: m.moodRating as MoodState | undefined,
      outdoorMinutes: m.outdoorMinutes !== undefined ? Number(m.outdoorMinutes) : undefined,
      stretchingMinutes: m.stretchingMinutes !== undefined ? Number(m.stretchingMinutes) : undefined,
      workoutMinutes: m.workoutMinutes !== undefined ? Number(m.workoutMinutes) : undefined,
      walkMinutes: m.walkMinutes !== undefined ? Number(m.walkMinutes) : undefined,
      deepWorkMinutes: m.deepWorkMinutes !== undefined ? Number(m.deepWorkMinutes) : undefined,
    });
  }
  return rows.sort((a, b) => a.date.localeCompare(b.date));
}

// ─── Relapse logging & stats ───────────────────────────────────

export async function logRelapseEvent(opts: { triggerTag: string; note?: string }): Promise<void> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const now = new Date();
  const day = todayISO();
  const hour = now.getHours();
  const evRef = doc(collection(db, "users", uid, "relapse_events"));
  const mRef = doc(db, "users", uid, "metrics_daily", day);
  // A batch, because a transaction needs the internet and a slip can be logged without it
  const batch = writeBatch(db);
  batch.set(evRef, {
    occurredAt: serverTimestamp(),
    date: day,
    triggerTag: opts.triggerTag,
    note: opts.note ?? "",
    hourOfDay: hour,
    createdAt: serverTimestamp(),
  });
  batch.set(
    doc(db, "users", uid, "relapse_days", day),
    { date: day, updatedAt: serverTimestamp() },
    { merge: true },
  );
  batch.set(mRef, { date: day, relapse: 1, updatedAt: serverTimestamp() }, { merge: true });
  await confirmSaved(batch.commit());
}

function timestampToIso(v: unknown): string {
  if (v instanceof Timestamp) return v.toDate().toISOString();
  if (typeof v === "string") return v;
  return "";
}

export async function getRelapseEvents(max = 50): Promise<RelapseEvent[]> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const snap = await getDocs(query(collection(db, "users", uid, "relapse_events"), limit(200)));
  const rows = snap.docs
    .map((d) => {
      const x = d.data() as Record<string, unknown>;
      const at = timestampToIso(x.occurredAt ?? x.createdAt);
      return {
        atMs: at ? Date.parse(at) : 0,
        row: {
          id: 0,
          occurredAt: at,
          triggerTag: String(x.triggerTag ?? ""),
          note: String(x.note ?? ""),
          hourOfDay: Number(x.hourOfDay ?? 0),
        } as RelapseEvent,
      };
    })
    .sort((a, b) => b.atMs - a.atMs)
    .slice(0, max);
  return rows.map((r, i) => ({ ...r.row, id: i }));
}

export async function getRelapseCount(): Promise<number> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const snap = await getDocs(collection(db, "users", uid, "relapse_days"));
  return snap.size;
}

export async function getRelapseCountsLastTwoWindows(): Promise<{
  last30: number;
  prev30: number;
}> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const end = todayISO();
  const lastStart = addCalendarDays(end, -29);
  const prevEnd = addCalendarDays(end, -30);
  const prevStart = addCalendarDays(end, -59);
  const [lastSnap, prevSnap] = await Promise.all([
    getDocs(
      query(
        collection(db, "users", uid, "relapse_days"),
        where(documentId(), ">=", lastStart),
        where(documentId(), "<=", end),
      ),
    ),
    getDocs(
      query(
        collection(db, "users", uid, "relapse_days"),
        where(documentId(), ">=", prevStart),
        where(documentId(), "<=", prevEnd),
      ),
    ),
  ]);
  return { last30: lastSnap.size, prev30: prevSnap.size };
}

export async function getTopRelapseTrigger(): Promise<{ tag: string; count: number } | null> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const snap = await getDocs(query(collection(db, "users", uid, "relapse_events"), limit(400)));
  const counts = new Map<string, number>();
  for (const d of snap.docs) {
    const tag = String((d.data() as any).triggerTag ?? "");
    if (!tag) continue;
    counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  let best: { tag: string; count: number } | null = null;
  for (const [tag, count] of counts) {
    if (!best || count > best.count) best = { tag, count };
  }
  return best;
}

export async function getRiskiestRelapseHour(): Promise<{ hour: number; count: number } | null> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const snap = await getDocs(query(collection(db, "users", uid, "relapse_events"), limit(400)));
  const counts = new Map<number, number>();
  for (const d of snap.docs) {
    const h = Number((d.data() as any).hourOfDay ?? 0);
    counts.set(h, (counts.get(h) ?? 0) + 1);
  }
  let best: { hour: number; count: number } | null = null;
  for (const [hour, count] of counts) {
    if (!best || count > best.count) best = { hour, count };
  }
  return best;
}

export type LifeAreaBalanceRow = {
  lifeArea: LifeArea;
  total: number;
  done: number;
};

export async function getLifeAreaBalance(days = 7): Promise<LifeAreaBalanceRow[]> {
  const uid = await requireUid();
  await ensureSeeded(uid);
  const { db } = userRoot(uid);
  const to = todayISO();
  const from = addCalendarDays(to, -days + 1);
  const habitsSnap = await getDocs(query(collection(db, "users", uid, "habits"), orderBy("sortOrder", "asc")));
  const habits = habitsSnap.docs
    .map((d) => d.data() as Habit)
    .filter((h) => (h as any)?.deleted !== true);
  const byHabit = new Map<number, { total: number; done: number }>();
  await forEachDocInBatches(
    query(collection(db, "users", uid, "entries"), orderBy(documentId())),
    async (docs) => {
      for (const d of docs) {
        const e = d.data() as any;
        const date = e.date || d.id;
        if (!date || date < from || date > to) continue;
        if (Array.isArray(e.habits)) {
          for (const h of e.habits) {
            if (typeof h?.id !== "number" || h.excused) continue;
            const row = byHabit.get(h.id) ?? { total: 0, done: 0 };
            row.total += 1;
            if (h.completed) row.done += 1;
            byHabit.set(h.id, row);
          }
        } else if (typeof e.habitId === "number") {
          const row = byHabit.get(e.habitId) ?? { total: 0, done: 0 };
          row.total += 1;
          if (e.completed) row.done += 1;
          byHabit.set(e.habitId, row);
        }
      }
    },
  );
  const areas: LifeArea[] = ["spiritual", "physical", "mental", "work"];
  const agg = new Map<LifeArea, { total: number; done: number }>();
  for (const a of areas) agg.set(a, { total: 0, done: 0 });
  for (const h of habits) {
    const b = byHabit.get(h.id) ?? { total: 0, done: 0 };
    const area: LifeArea =
      h.lifeArea && agg.has(h.lifeArea as LifeArea)
        ? (h.lifeArea as LifeArea)
        : "mental";
    const cur = agg.get(area) ?? { total: 0, done: 0 };
    cur.total += b.total;
    cur.done += b.done;
    agg.set(area, cur);
  }
  return areas.map((lifeArea) => {
    const r = agg.get(lifeArea)!;
    return { lifeArea, total: r.total, done: r.done };
  });
}

export type WeekdayWeekendStats = {
  weekdayRate: number;
  weekendRate: number;
  weekdayTotal: number;
  weekendTotal: number;
};

export async function getWeekdayWeekendCompletion(): Promise<WeekdayWeekendStats> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  let weekdayTotal = 0;
  let weekdayDone = 0;
  let weekendTotal = 0;
  let weekendDone = 0;
  await forEachDocInBatches(
    query(collection(db, "users", uid, "entries"), orderBy(documentId())),
    async (docs) => {
      for (const d of docs) {
        const e = d.data() as any;
        const date = e.date || d.id;
        if (!date) continue;
        const w = new Date(date + "T12:00:00").getDay();
        const weekend = w === 0 || w === 6;
        if (Array.isArray(e.habits)) {
          const counted = e.habits.filter((h: any) => !h.excused);
          const total = counted.length;
          const done = counted.filter((h: any) => h.completed).length;
          if (weekend) {
            weekendTotal += total;
            weekendDone += done;
          } else {
            weekdayTotal += total;
            weekdayDone += done;
          }
        } else if (e.date) {
          if (weekend) {
            weekendTotal += 1;
            if (e.completed) weekendDone += 1;
          } else {
            weekdayTotal += 1;
            if (e.completed) weekdayDone += 1;
          }
        }
      }
    },
  );
  return {
    weekdayRate: weekdayTotal > 0 ? Math.round((weekdayDone / weekdayTotal) * 100) : 0,
    weekendRate: weekendTotal > 0 ? Math.round((weekendDone / weekendTotal) * 100) : 0,
    weekdayTotal,
    weekendTotal,
  };
}

export async function getMostMissedHabit(): Promise<{ name: string; missed: number } | null> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const habitsSnap = await getDocs(collection(db, "users", uid, "habits"));
  const habitNames = new Map<number, string>();
  for (const d of habitsSnap.docs) {
    const h = d.data() as Habit & { deleted?: boolean };
    if (h.deleted) continue;
    habitNames.set(h.id, h.name);
  }
  const snap = await getDocs(
    query(collection(db, "users", uid, "entries"), limit(8000)),
  );
  const missedBy = new Map<number, number>();
  for (const d of snap.docs) {
    const e = d.data() as any;
    if (Array.isArray(e.habits)) {
      for (const h of e.habits) {
        if (!h.completed && !h.excused) {
          missedBy.set(h.id, (missedBy.get(h.id) ?? 0) + 1);
        }
      }
    } else if (typeof e.habitId === "number" && !e.completed) {
      missedBy.set(e.habitId, (missedBy.get(e.habitId) ?? 0) + 1);
    }
  }
  let best: { id: number; n: number } | null = null;
  for (const [hid, n] of missedBy) {
    if (!best || n > best.n) best = { id: hid, n };
  }
  if (!best) return null;
  const name = habitNames.get(best.id);
  if (!name) return null;
  return { name, missed: best.n };
}

export async function getMemberSinceYear(): Promise<number | null> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const snap = await getDocs(collection(db, "users", uid, "habits"));
  let minIso: string | null = null;
  for (const d of snap.docs) {
    const h = d.data() as { createdAt?: string; deleted?: boolean };
    if (h.deleted) continue;
    const c = h.createdAt;
    if (typeof c === "string" && (!minIso || c < minIso)) minIso = c;
  }
  if (!minIso) return null;
  const y = new Date(minIso + "T12:00:00").getFullYear();
  return Number.isFinite(y) ? y : null;
}


/** Persists latest insight signals + rolling daily map under `meta/insights`. */
async function persistInsightsMeta(uid: string): Promise<void> {
  const { db } = userRoot(uid);
  const day = todayISO();
  const sig = await getInsightSignals();
  await migrateMetaDocsToState(uid);
  const stateRef = doc(db, "users", uid, "meta", "state");
  const prevSnap = await getDoc(stateRef);
  const prev = prevSnap.data() as { insights?: { daily?: Record<string, Record<string, number>> } } | undefined;
  const daily = { ...(prev?.insights?.daily ?? {}) };
  daily[day] = {
    homeRate: sig.homeRate,
    hostelRate: sig.hostelRate,
    heatmapLast7Avg: sig.heatmapLast7Avg,
    heatmapPrior7Avg: sig.heatmapPrior7Avg,
    currentStreak: sig.currentStreak,
    todayDone: sig.todayDone,
    todayTotal: sig.todayTotal,
    totalRelapseDays: sig.totalRelapseDays,
  };
  const keys = Object.keys(daily).sort();
  for (const k of keys.slice(0, Math.max(0, keys.length - 120))) {
    delete daily[k];
  }
  await setDoc(
    stateRef,
    {
      updatedAt: serverTimestamp(),
      insights: {
        updatedAt: serverTimestamp(),
        lastComputedDay: day,
        latest: {
          metricsDaysWithData: sig.metricsDaysWithData,
          avgScreenOnRelapseDays: sig.avgScreenOnRelapseDays,
          avgScreenOnCleanDays: sig.avgScreenOnCleanDays,
          relapseDaysHighScreen: sig.relapseDaysHighScreen,
          totalRelapseDays: sig.totalRelapseDays,
          homeRate: sig.homeRate,
          hostelRate: sig.hostelRate,
          homeTotal: sig.homeTotal,
          hostelTotal: sig.hostelTotal,
          heatmapLast7Avg: sig.heatmapLast7Avg,
          heatmapPrior7Avg: sig.heatmapPrior7Avg,
          currentStreak: sig.currentStreak,
          longestStreak: sig.longestStreak,
          todayDone: sig.todayDone,
          todayTotal: sig.todayTotal,
        },
        daily,
      },
    },
    { merge: true },
  );
}

// ─── Deep Work & Focus — Firestore `deep_work_tasks` & `deep_work_sessions` ─────

const DEFAULT_DEEP_WORK_TASKS: Array<{
  title: string;
  category: DeepWorkCategory;
  type: DeepWorkTaskType;
  eventTime?: string;
  targetMinutes: number;
}> = [
    { title: "Design Sprint: Wireframing UX", category: "work", type: "event", eventTime: "10:30 am", targetMinutes: 50 },
    { title: "Fix Auth State Crash in Deep Work", category: "programming", type: "todo", targetMinutes: 25 },
    { title: "Review React Native Reanimated v3", category: "learning", type: "todo", targetMinutes: 25 },
    { title: "Deep Work Book - Chapter 4 Notes", category: "reading", type: "todo", targetMinutes: 25 },
  ];

export async function getDeepWorkTasks(date: string = todayISO()): Promise<DeepWorkTask[]> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const tasksRef = collection(db, "users", uid, "deep_work_tasks");

  try {
    const q = query(tasksRef, where("date", "==", date));
    const snap = await getDocs(q);

    // If no tasks exist for today, check if this user ever seeded tasks
    if (snap.empty && date === todayISO()) {
      const anyTasksSnap = await getDocs(query(tasksRef, limit(1)));
      if (anyTasksSnap.empty) {
        // Seed initial default tasks for today
        const createdList: DeepWorkTask[] = [];
        const batch = writeBatch(db);
        for (const t of DEFAULT_DEEP_WORK_TASKS) {
          const docRef = doc(tasksRef);
          const item: DeepWorkTask = {
            id: docRef.id,
            title: t.title,
            category: t.category,
            type: t.type,
            eventTime: t.eventTime ?? null,
            date: date,
            completed: 0,
            targetMinutes: t.targetMinutes,
            completedMinutes: 0,
            createdAt: new Date().toISOString(),
          };
          batch.set(docRef, {
            ...item,
            updatedAt: serverTimestamp(),
          });
          createdList.push(item);
        }
        await batch.commit();
        return createdList;
      }
    }

    const tasks: DeepWorkTask[] = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        title: String(data.title ?? ""),
        category: (data.category as DeepWorkCategory) ?? "other",
        type: (data.type as DeepWorkTaskType) ?? "todo",
        eventTime: data.eventTime ? String(data.eventTime) : null,
        date: String(data.date ?? date),
        completed: Number(data.completed ?? 0),
        targetMinutes: Number(data.targetMinutes ?? 25),
        completedMinutes: Number(data.completedMinutes ?? 0),
        createdAt: String(data.createdAt ?? ""),
      };
    });

    // Sort: events first, then by createdAt
    return tasks.sort((a, b) => {
      if (a.type !== b.type) return a.type === "event" ? -1 : 1;
      return (a.createdAt || "").localeCompare(b.createdAt || "");
    });
  } catch (e) {
    console.warn("getDeepWorkTasks failed in Firestore:", e);
    return [];
  }
}

export async function addDeepWorkTask(
  task: Omit<DeepWorkTask, "id" | "createdAt" | "completedMinutes" | "completed"> & {
    id?: string | number;
    completedMinutes?: number;
    completed?: number;
  },
): Promise<string> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const tasksRef = collection(db, "users", uid, "deep_work_tasks");
  const docRef = doc(tasksRef);
  const now = new Date().toISOString();

  await setDoc(docRef, {
    title: task.title,
    category: task.category,
    type: task.type,
    eventTime: task.eventTime ?? null,
    date: task.date,
    completed: task.completed ?? 0,
    targetMinutes: task.targetMinutes,
    completedMinutes: task.completedMinutes ?? 0,
    createdAt: now,
    updatedAt: serverTimestamp(),
  });

  return docRef.id;
}

export async function toggleDeepWorkTask(
  id: string | number,
  completed: boolean,
): Promise<void> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const ref = doc(db, "users", uid, "deep_work_tasks", String(id));
  await updateDoc(ref, {
    completed: completed ? 1 : 0,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteDeepWorkTask(id: string | number): Promise<void> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const ref = doc(db, "users", uid, "deep_work_tasks", String(id));
  await deleteDoc(ref);
}

export async function updateDeepWorkTaskMinutes(
  id: string | number,
  addedMinutes: number,
): Promise<void> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const ref = doc(db, "users", uid, "deep_work_tasks", String(id));
  const snap = await getDoc(ref);
  if (snap.exists()) {
    const data = snap.data();
    const current = Number(data.completedMinutes ?? 0);
    await updateDoc(ref, {
      completedMinutes: current + addedMinutes,
      updatedAt: serverTimestamp(),
    });
  }
}

export async function saveDeepWorkSession(
  session: Omit<DeepWorkSession, "id">,
): Promise<string> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const sessionsRef = collection(db, "users", uid, "deep_work_sessions");
  const docRef = doc(sessionsRef);

  await setDoc(docRef, {
    taskId: session.taskId != null ? String(session.taskId) : null,
    taskTitle: session.taskTitle,
    category: session.category,
    scheduledMinutes: session.scheduledMinutes,
    actualMinutes: session.actualMinutes,
    status: session.status,
    abandonReason: session.abandonReason ?? null,
    interruptionCount: session.interruptionCount,
    date: session.date,
    startedAt: session.startedAt,
    endedAt: session.endedAt,
    createdAt: serverTimestamp(),
  });

  if (session.taskId && session.actualMinutes > 0) {
    try {
      await updateDeepWorkTaskMinutes(session.taskId, session.actualMinutes);
    } catch (e) {
      console.warn("Failed updating task minutes in Firestore:", e);
    }
  }

  // Update daily metrics with focus minutes
  try {
    const currentMetrics = await getMetrics(session.date);
    const existingMins = Number(currentMetrics?.deepWorkMinutes ?? 0);
    await saveMetrics({
      date: session.date,
      deepWorkMinutes: existingMins + session.actualMinutes,
    });
  } catch (e) {
    console.warn("Failed updating daily metrics with deep work minutes:", e);
  }

  if (session.status === "completed") {
    import("@/lib/habitAutoTick").then((m) => m.autoTickSoon()).catch(() => { });
  }
  return docRef.id;
}

export async function getDeepWorkSessions(
  date?: string,
): Promise<DeepWorkSession[]> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const sessionsRef = collection(db, "users", uid, "deep_work_sessions");

  try {
    const q = date
      ? query(sessionsRef, where("date", "==", date), limit(200))
      : query(sessionsRef, limit(200));

    const snap = await getDocs(q);
    const list: DeepWorkSession[] = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        taskId: data.taskId != null ? String(data.taskId) : null,
        taskTitle: String(data.taskTitle ?? "Focus Session"),
        category: (data.category as DeepWorkCategory) ?? "other",
        scheduledMinutes: Number(data.scheduledMinutes ?? 25),
        actualMinutes: Number(data.actualMinutes ?? 0),
        status: (data.status as DeepWorkSession["status"]) ?? "completed",
        abandonReason: data.abandonReason ? String(data.abandonReason) : null,
        interruptionCount: Number(data.interruptionCount ?? 0),
        date: String(data.date ?? todayISO()),
        startedAt: String(data.startedAt ?? ""),
        endedAt: String(data.endedAt ?? ""),
      };
    });

    // Sort by startedAt or endedAt descending
    return list.sort((a, b) => (b.startedAt || b.endedAt || "").localeCompare(a.startedAt || a.endedAt || ""));
  } catch (e) {
    console.warn("getDeepWorkSessions failed in Firestore:", e);
    return [];
  }
}

export async function getLastDeepWorkSession(): Promise<DeepWorkSession | null> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const sessionsRef = collection(db, "users", uid, "deep_work_sessions");

  try {
    const q = query(sessionsRef, limit(50));
    const snap = await getDocs(q);
    if (snap.empty) return null;

    const list: DeepWorkSession[] = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        taskId: data.taskId != null ? String(data.taskId) : null,
        taskTitle: String(data.taskTitle ?? "Focus Session"),
        category: (data.category as DeepWorkCategory) ?? "other",
        scheduledMinutes: Number(data.scheduledMinutes ?? 25),
        actualMinutes: Number(data.actualMinutes ?? 0),
        status: (data.status as DeepWorkSession["status"]) ?? "completed",
        abandonReason: data.abandonReason ? String(data.abandonReason) : null,
        interruptionCount: Number(data.interruptionCount ?? 0),
        date: String(data.date ?? todayISO()),
        startedAt: String(data.startedAt ?? ""),
        endedAt: String(data.endedAt ?? ""),
      };
    });

    list.sort((a, b) => (b.endedAt || b.startedAt || "").localeCompare(a.endedAt || a.startedAt || ""));
    return list[0] ?? null;
  } catch (e) {
    console.warn("getLastDeepWorkSession failed in Firestore:", e);
    return null;
  }
}

export async function getDeepWorkWeeklySummary(
  endDate: string = todayISO(),
): Promise<{ date: string; minutes: number }[]> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const sessionsRef = collection(db, "users", uid, "deep_work_sessions");

  const dates: string[] = [];
  for (let i = 6; i >= 0; i--) {
    dates.push(addCalendarDays(endDate, -i));
  }

  const out: Record<string, number> = {};
  for (const d of dates) {
    out[d] = 0;
  }

  try {
    const q = query(sessionsRef, limit(300));
    const snap = await getDocs(q);
    for (const d of snap.docs) {
      const data = d.data() as Record<string, unknown>;
      const sDate = String(data.date ?? "");
      if (out[sDate] !== undefined) {
        out[sDate] += Number(data.actualMinutes ?? 0);
      }
    }
  } catch (e) {
    console.warn("getDeepWorkWeeklySummary failed in Firestore:", e);
  }

  return dates.map((d) => ({ date: d, minutes: out[d] ?? 0 }));
}

export async function getDeepWorkDailyTargetMinutes(): Promise<number> {
  try {
    const uid = await requireUid();
    const { db } = userRoot(uid);
    const stateRef = doc(db, "users", uid, "meta", "state");
    const snap = await getDoc(stateRef);
    if (!snap.exists()) return 120;
    const data = snap.data() as Record<string, unknown>;
    const val = Number(data.deep_work_daily_target_minutes);
    return !isNaN(val) && val > 0 ? val : 120;
  } catch (e) {
    console.warn("getDeepWorkDailyTargetMinutes failed in Firestore:", e);
    return 120;
  }
}

export async function setDeepWorkDailyTargetMinutes(min: number): Promise<void> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const stateRef = doc(db, "users", uid, "meta", "state");
  await setDoc(
    stateRef,
    {
      deep_work_daily_target_minutes: min,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}

// ─── Spiritual challenges (Firestore) ─────────────────────────

function mondayOfISOWeek(iso: string): string {
  const d = new Date(iso + "T12:00:00");
  const dow = d.getDay();
  const offset = dow === 0 ? -6 : 1 - dow;
  d.setDate(d.getDate() + offset);
  return toLocalISO(d);
}

function spiritualDailyStreakFromDates(dates: string[]): number {
  if (dates.length === 0) return 0;
  const dateSet = new Set(dates);
  const sortedDesc = [...dates].sort((a, b) => b.localeCompare(a));
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);
  const firstDate = new Date(sortedDesc[0] + "T00:00:00");
  if (cursor.getTime() - firstDate.getTime() > 86_400_000) {
    return 0;
  }
  let streak = 0;
  while (true) {
    const iso = toLocalISO(cursor);
    if (!dateSet.has(iso)) break;
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

function spiritualWeekDaysInCurrentWeek(dates: string[], todayIso: string): number {
  const dateSet = new Set(dates);
  const mon = mondayOfISOWeek(todayIso);
  let n = 0;
  for (let i = 0; i < 7; i++) {
    if (dateSet.has(addCalendarDays(mon, i))) n++;
  }
  return n;
}

function spiritualWeeklyStreakFromDates(dates: string[]): number {
  if (dates.length === 0) return 0;
  const byWeek = new Map<string, Set<string>>();
  for (const dt of dates) {
    const m = mondayOfISOWeek(dt);
    if (!byWeek.has(m)) byWeek.set(m, new Set());
    byWeek.get(m)!.add(dt);
  }
  const fullWeekMondays: string[] = [];
  for (const [mon, days] of byWeek) {
    if (days.size >= 7) fullWeekMondays.push(mon);
  }
  fullWeekMondays.sort((a, b) => a.localeCompare(b));
  if (fullWeekMondays.length === 0) return 0;
  let streak = 1;
  for (let i = fullWeekMondays.length - 1; i > 0; i--) {
    const latest = fullWeekMondays[i];
    const before = fullWeekMondays[i - 1];
    if (addCalendarDays(before, 7) === latest) streak++;
    else break;
  }
  return streak;
}

const DEFAULT_SPIRITUAL_CHALLENGES: Array<{
  id: number;
  slug: string;
  title: string;
  description: string;
  cadence: SpiritualCadence;
  sortOrder: number;
}> = [
    {
      id: 1,
      slug: "quran_5_ruku",
      title: "Quran (5 rukū)",
      description: "Read at least five rukū today.",
      cadence: "daily",
      sortOrder: 10,
    },
    {
      id: 2,
      slug: "surah_yaseen",
      title: "Surah Yaseen (morning)",
      description: "Recite Surah Yaseen in the morning.",
      cadence: "daily",
      sortOrder: 20,
    },
    {
      id: 3,
      slug: "surah_mulk",
      title: "Surah Mulk (night)",
      description: "Recite Surah Mulk at night.",
      cadence: "daily",
      sortOrder: 30,
    },
    {
      id: 4,
      slug: "azkar",
      title: "Azkar",
      description: "Morning and evening adhkar.",
      cadence: "daily",
      sortOrder: 40,
    },
    {
      id: 5,
      slug: "quran_consistency_week",
      title: "Quran consistency challenge",
      description:
        "Stay consistent with Quran all week — log each day. Streak counts full Mon–Sun weeks.",
      cadence: "weekly",
      sortOrder: 50,
    },
    {
      id: 6,
      slug: "namaz_completion_week",
      title: "Namaz completion challenge",
      description:
        "Complete all five prayers every day. Streak counts full weeks with 7/7 days logged.",
      cadence: "weekly",
      sortOrder: 60,
    },
  ];

export async function getSpiritualChallengesDashboard(
  date: string = todayISO(),
): Promise<SpiritualChallengeDashboard[]> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const ref = doc(db, "users", uid, "spiritual", "state");
  const snap = await getDoc(ref);
  const data = (snap.data() as { completions?: Record<string, string[]> }) ?? {};
  const completions = data.completions ?? {};

  return DEFAULT_SPIRITUAL_CHALLENGES.map((def) => {
    const ds = completions[String(def.id)] ?? [];
    const completedToday = ds.includes(date);
    const streak =
      def.cadence === "weekly"
        ? spiritualWeeklyStreakFromDates(ds)
        : spiritualDailyStreakFromDates(ds);
    const weekDaysComplete =
      def.cadence === "weekly"
        ? spiritualWeekDaysInCurrentWeek(ds, date)
        : 0;

    return {
      ...def,
      completedToday,
      streak,
      weekDaysComplete,
    };
  });
}

export async function toggleSpiritualChallengeDay(
  challengeId: number,
  date?: string,
): Promise<boolean> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const day = date ?? todayISO();
  const ref = doc(db, "users", uid, "spiritual", "state");

  return await runTransaction(db, async (txn) => {
    const snap = await txn.get(ref);
    const data = (snap.data() as { completions?: Record<string, string[]> }) ?? {};
    const completions = { ...(data.completions ?? {}) };
    const key = String(challengeId);
    const currentList = Array.isArray(completions[key]) ? [...completions[key]] : [];

    const idx = currentList.indexOf(day);
    let isCompletedNow = false;
    if (idx >= 0) {
      currentList.splice(idx, 1);
      isCompletedNow = false;
    } else {
      currentList.push(day);
      isCompletedNow = true;
    }
    completions[key] = currentList;
    txn.set(ref, { completions, updatedAt: serverTimestamp() }, { merge: true });
    return isCompletedNow;
  });
}

// ─── Time blocks (Firestore) ───────────────────────────────────

export async function getTimeBlocks(activeOnly = false): Promise<TimeBlock[]> {
  try {
    const uid = await requireUid();
    const { db } = userRoot(uid);
    const col = collection(db, "users", uid, "time_blocks");
    const snap = await getDocs(col);
    const blocks: TimeBlock[] = [];
    for (const d of snap.docs) {
      const data = d.data() as any;
      const b: TimeBlock = {
        id: Number(data.id ?? d.id),
        category: data.category,
        label: data.label ?? "",
        startTime: data.startTime ?? "",
        endTime: data.endTime ?? "",
        sortOrder: Number(data.sortOrder ?? 0),
        active: Number(data.active ?? 1),
      };
      if (!activeOnly || b.active === 1) {
        blocks.push(b);
      }
    }
    blocks.sort((a, b) => {
      if (a.category !== b.category) return a.category.localeCompare(b.category);
      if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
      return a.id - b.id;
    });
    return blocks;
  } catch (e) {
    console.warn("getTimeBlocks failed in Firestore:", e);
    return [];
  }
}

export async function addTimeBlock(
  b: Omit<TimeBlock, "id" | "active"> & { active?: number },
): Promise<number> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const id = Date.now();
  const ref = doc(db, "users", uid, "time_blocks", String(id));
  await setDoc(ref, {
    id,
    category: b.category,
    label: b.label,
    startTime: b.startTime,
    endTime: b.endTime,
    sortOrder: b.sortOrder ?? 0,
    active: b.active ?? 1,
    createdAt: serverTimestamp(),
  });
  return id;
}

export async function updateTimeBlock(
  id: number,
  updates: Partial<
    Pick<
      TimeBlock,
      "label" | "startTime" | "endTime" | "sortOrder" | "active" | "category"
    >
  >,
): Promise<void> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const ref = doc(db, "users", uid, "time_blocks", String(id));
  await updateDoc(ref, {
    ...updates,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteTimeBlock(id: number): Promise<void> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  await deleteDoc(doc(db, "users", uid, "time_blocks", String(id)));
}

export async function getTimeBlockLog(
  blockId: number,
  date: string,
): Promise<boolean> {
  try {
    const uid = await requireUid();
    const { db } = userRoot(uid);
    const ref = doc(db, "users", uid, "time_block_logs", `${blockId}_${date}`);
    const snap = await getDoc(ref);
    if (!snap.exists()) return false;
    const data = snap.data() as any;
    return Number(data.completed ?? 0) === 1;
  } catch {
    return false;
  }
}

export async function setTimeBlockLog(
  blockId: number,
  date: string,
  completed: boolean,
): Promise<void> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const ref = doc(db, "users", uid, "time_block_logs", `${blockId}_${date}`);
  await setDoc(
    ref,
    {
      blockId,
      date,
      completed: completed ? 1 : 0,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}

// ─── Body Weight & Goal (Firestore) ───────────────────────────

export async function logBodyWeight(date: string, kg: number): Promise<void> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const numKg = Number(kg);
  if (!Number.isFinite(numKg) || numKg <= 0) return;
  const ref = doc(db, "users", uid, "body_weights", date);
  await setDoc(ref, { date, kg: numKg, updatedAt: serverTimestamp() }, { merge: true });
  // Also keep metrics_daily synced
  await saveMetrics({ weightKg: numKg, date }).catch(() => { });
}

export async function getBodyWeights(
  from: string,
  to: string,
): Promise<BodyWeightEntry[]> {
  try {
    const uid = await requireUid();
    const { db } = userRoot(uid);
    const col = collection(db, "users", uid, "body_weights");
    const snap = await getDocs(query(col, limit(500)));
    const list: BodyWeightEntry[] = [];
    for (const d of snap.docs) {
      const data = d.data() as any;
      const dt = String(data.date ?? d.id);
      if (dt >= from && dt <= to) {
        list.push({ date: dt, kg: Number(data.kg ?? 0) });
      }
    }
    list.sort((a, b) => a.date.localeCompare(b.date));
    return list;
  } catch (e) {
    console.warn("getBodyWeights failed in Firestore:", e);
    return [];
  }
}

export async function getGoalWeightKg(): Promise<number | null> {
  try {
    const uid = await requireUid();
    const { db } = userRoot(uid);
    const snap = await getDoc(doc(db, "users", uid, "meta", "state"));
    if (!snap.exists()) return null;
    const val = (snap.data() as any)?.body_goal_kg;
    const n = parseFloat(String(val));
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

export async function setGoalWeightKg(kg: number | null): Promise<void> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  await setDoc(
    doc(db, "users", uid, "meta", "state"),
    {
      body_goal_kg: kg !== null ? kg : null,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}

// ─── Body Exercise (Firestore) ────────────────────────────────

export async function addExerciseEntry(
  date: string,
  type: string,
  durationMinutes: number,
  extra?: { sets?: number; reps?: number; weightKg?: number; isPR?: boolean },
): Promise<number> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const id = Date.now();
  const minutes = Math.max(0, Math.round(durationMinutes));
  const ref = doc(db, "users", uid, "body_exercise", String(id));
  const payload: Record<string, unknown> = {
    id,
    date,
    type,
    durationMinutes: minutes,
    createdAt: serverTimestamp(),
  };
  if (extra?.sets != null) payload.sets = extra.sets;
  if (extra?.reps != null) payload.reps = extra.reps;
  if (extra?.weightKg != null) payload.weightKg = extra.weightKg;
  if (extra?.isPR != null) payload.isPR = Boolean(extra.isPR);
  await setDoc(ref, payload);
  return id;
}

export async function getExerciseEntries(
  from: string,
  to: string,
): Promise<ExerciseEntry[]> {
  try {
    const uid = await requireUid();
    const { db } = userRoot(uid);
    const col = collection(db, "users", uid, "body_exercise");
    const snap = await getDocs(query(col, limit(500)));
    const list: ExerciseEntry[] = [];
    for (const d of snap.docs) {
      const data = d.data() as any;
      const dt = String(data.date ?? "");
      if (dt >= from && dt <= to) {
        list.push({
          id: Number(data.id ?? d.id),
          date: dt,
          type: String(data.type ?? ""),
          durationMinutes: Number(data.durationMinutes ?? 0),
          ...(data.sets != null ? { sets: Number(data.sets) } : {}),
          ...(data.reps != null ? { reps: Number(data.reps) } : {}),
          ...(data.weightKg != null ? { weightKg: Number(data.weightKg) } : {}),
          ...(data.isPR != null ? { isPR: Boolean(data.isPR) } : {}),
        });
      }
    }
    list.sort((a, b) => {
      if (b.date !== a.date) return b.date.localeCompare(a.date);
      return b.id - a.id;
    });
    return list;
  } catch {
    return [];
  }
}

export async function getExerciseMinutesForDate(date: string): Promise<number> {
  try {
    const entries = await getExerciseEntries(date, date);
    return entries.reduce((acc, curr) => acc + curr.durationMinutes, 0);
  } catch {
    return 0;
  }
}

export async function getExerciseMinutesByDay(
  from: string,
  to: string,
): Promise<{ date: string; minutes: number }[]> {
  try {
    const entries = await getExerciseEntries(from, to);
    const map = new Map<string, number>();
    for (const e of entries) {
      map.set(e.date, (map.get(e.date) ?? 0) + e.durationMinutes);
    }
    const res: { date: string; minutes: number }[] = [];
    for (const [dt, min] of map.entries()) {
      res.push({ date: dt, minutes: min });
    }
    res.sort((a, b) => a.date.localeCompare(b.date));
    return res;
  } catch {
    return [];
  }
}

export async function deleteExerciseEntry(id: number): Promise<void> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  await deleteDoc(doc(db, "users", uid, "body_exercise", String(id)));
}

// ─── Diet Meals & Rules (Firestore) ───────────────────────────

export async function addDietMeal(opts: {
  date: string;
  slot?: string;
  quality: MealQuality;
  overeating: boolean;
  hour: number;
  tags?: DietMealTag[];
}): Promise<number> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const id = Date.now();
  const ref = doc(db, "users", uid, "diet_meals", String(id));
  await setDoc(ref, {
    id,
    date: opts.date,
    slot: opts.slot ?? "meal",
    quality: opts.quality,
    overeating: opts.overeating ? 1 : 0,
    hour: Math.min(23, Math.max(0, Math.round(opts.hour))),
    ...(opts.tags && opts.tags.length > 0 ? { tags: opts.tags } : {}),
    createdAt: serverTimestamp(),
  });
  return id;
}

export async function getDietMealsForDate(date: string): Promise<DietMeal[]> {
  try {
    const uid = await requireUid();
    const { db } = userRoot(uid);
    const col = collection(db, "users", uid, "diet_meals");
    const snap = await getDocs(query(col, limit(500)));
    const list: DietMeal[] = [];
    for (const d of snap.docs) {
      const data = d.data() as any;
      if (data.date === date) {
        list.push({
          id: Number(data.id ?? d.id),
          date: data.date,
          slot: data.slot ?? "meal",
          quality: data.quality,
          overeating: Number(data.overeating ?? 0),
          hour: Number(data.hour ?? 12),
          ...(Array.isArray(data.tags) ? { tags: data.tags as DietMealTag[] } : {}),
        });
      }
    }
    list.sort((a, b) => {
      if (a.hour !== b.hour) return a.hour - b.hour;
      return a.id - b.id;
    });
    return list;
  } catch {
    return [];
  }
}

export async function getDietMealsRange(
  from: string,
  to: string,
): Promise<DietMeal[]> {
  try {
    const uid = await requireUid();
    const { db } = userRoot(uid);
    const col = collection(db, "users", uid, "diet_meals");
    const snap = await getDocs(query(col, limit(500)));
    const list: DietMeal[] = [];
    for (const d of snap.docs) {
      const data = d.data() as any;
      const dt = String(data.date ?? "");
      if (dt >= from && dt <= to) {
        list.push({
          id: Number(data.id ?? d.id),
          date: dt,
          slot: data.slot ?? "meal",
          quality: data.quality,
          overeating: Number(data.overeating ?? 0),
          hour: Number(data.hour ?? 12),
          ...(Array.isArray(data.tags) ? { tags: data.tags as DietMealTag[] } : {}),
        });
      }
    }
    list.sort((a, b) => {
      if (b.date !== a.date) return b.date.localeCompare(a.date);
      return b.hour - a.hour;
    });
    return list;
  } catch {
    return [];
  }
}

export async function deleteDietMeal(id: number): Promise<void> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  await deleteDoc(doc(db, "users", uid, "diet_meals", String(id)));
}

const defaultDietRules: DietRules = {
  noLateEating: true,
  lateHour: 21,
  lightDinner: true,
  noJunkWeekdays: false,
};

export async function getDietRules(): Promise<DietRules> {
  try {
    const uid = await requireUid();
    const { db } = userRoot(uid);
    const snap = await getDoc(doc(db, "users", uid, "meta", "state"));
    if (!snap.exists()) return { ...defaultDietRules };
    const saved = (snap.data() as any)?.diet_rules as Partial<DietRules> | undefined;
    if (!saved) return { ...defaultDietRules };
    return {
      noLateEating: Boolean(saved.noLateEating ?? defaultDietRules.noLateEating),
      lateHour: typeof saved.lateHour === "number" ? saved.lateHour : defaultDietRules.lateHour,
      lightDinner: Boolean(saved.lightDinner ?? defaultDietRules.lightDinner),
      noJunkWeekdays: Boolean(saved.noJunkWeekdays ?? defaultDietRules.noJunkWeekdays),
    };
  } catch {
    return { ...defaultDietRules };
  }
}

export async function setDietRules(rules: DietRules): Promise<void> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  await setDoc(
    doc(db, "users", uid, "meta", "state"),
    {
      diet_rules: rules,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}

// ─── Urge Logs (Firestore) ────────────────────────────────────

export async function logUrge(opts: {
  intensity: number;
  triggerTag?: string;
  note?: string;
  loggedAt?: string;
}): Promise<number> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const id = Date.now();
  const iso = opts.loggedAt ?? new Date().toISOString();
  const inten = Math.min(10, Math.max(1, Math.round(opts.intensity)));
  const ref = doc(db, "users", uid, "urge_logs", String(id));
  await setDoc(ref, {
    id,
    loggedAt: iso,
    intensity: inten,
    triggerTag: opts.triggerTag ?? "",
    note: opts.note ?? "",
    createdAt: serverTimestamp(),
  });
  return id;
}

export async function getUrgeLogs(limitCount = 300): Promise<UrgeLog[]> {
  try {
    const uid = await requireUid();
    const { db } = userRoot(uid);
    const col = collection(db, "users", uid, "urge_logs");
    const snap = await getDocs(query(col, limit(limitCount)));
    const list: UrgeLog[] = [];
    for (const d of snap.docs) {
      const data = d.data() as any;
      list.push({
        id: Number(data.id ?? d.id),
        loggedAt: String(data.loggedAt ?? ""),
        intensity: Number(data.intensity ?? 5),
        triggerTag: String(data.triggerTag ?? ""),
        note: String(data.note ?? ""),
      });
    }
    list.sort((a, b) => b.id - a.id);
    return list.slice(0, limitCount);
  } catch {
    return [];
  }
}

export async function deleteUrgeLog(id: number): Promise<void> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  await deleteDoc(doc(db, "users", uid, "urge_logs", String(id)));
}

// ─── Urge Mode Sessions & Support Contact (Firestore) ─────────

export async function saveUrgeSession(session: UrgeSessionRecord): Promise<number> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const ref = doc(db, "users", uid, "urge_sessions", String(session.id));
  await setDoc(
    ref,
    sanitizeFirestoreData({
      ...session,
      updatedAt: serverTimestamp(),
      createdAt: serverTimestamp(),
    }),
    { merge: true },
  );
  return session.id;
}

export async function getUrgeSessions(limitCount = 100): Promise<UrgeSessionRecord[]> {
  try {
    const uid = await requireUid();
    const { db } = userRoot(uid);
    const snap = await getDocs(
      query(collection(db, "users", uid, "urge_sessions"), limit(limitCount)),
    );
    const list: UrgeSessionRecord[] = [];
    for (const d of snap.docs) {
      const data = d.data() as any;
      list.push({
        id: Number(data.id ?? d.id),
        startedAt: String(data.startedAt ?? ""),
        endedAt: String(data.endedAt ?? ""),
        durationSeconds: Number(data.durationSeconds ?? 0),
        triggers: Array.isArray(data.triggers) ? data.triggers : [],
        location: (data.location ?? "home") as Mode,
        startIntensity: Number(data.startIntensity ?? 5),
        endIntensity: Number(data.endIntensity ?? 5),
        plannedSteps: Array.isArray(data.plannedSteps) ? data.plannedSteps : [],
        completedSteps: Array.isArray(data.completedSteps) ? data.completedSteps : [],
        skippedSteps: Array.isArray(data.skippedSteps) ? data.skippedSteps : [],
        helpedMost: Array.isArray(data.helpedMost) ? data.helpedMost : [],
        focusLockUsed: Boolean(data.focusLockUsed),
        xpEarned: Number(data.xpEarned ?? 0),
        status: (data.status ?? "left_early") as UrgeSessionRecord["status"],
        supportContactCalled: Boolean(data.supportContactCalled),
        supportContactNotified: Boolean(data.supportContactNotified),
        planTier:
          data.planTier === "quick" ||
          data.planTier === "steady" ||
          data.planTier === "strong"
            ? data.planTier
            : undefined,
        rechecks: Array.isArray(data.rechecks) ? data.rechecks : undefined,
        stepLogs: Array.isArray(data.stepLogs) ? data.stepLogs : undefined,
        sharePrefs:
          data.sharePrefs && typeof data.sharePrefs === "object"
            ? {
                steps: Boolean(data.sharePrefs.steps),
                strength: Boolean(data.sharePrefs.strength),
                time: Boolean(data.sharePrefs.time),
                why: Boolean(data.sharePrefs.why),
              }
            : undefined,
      });
    }
    list.sort((a, b) => b.id - a.id);
    return list.slice(0, limitCount);
  } catch {
    return [];
  }
}

export async function deleteUrgeSession(id: number): Promise<void> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  await deleteDoc(doc(db, "users", uid, "urge_sessions", String(id)));
}

export async function getSupportContactFromFirestore(): Promise<UrgeSupportContact | null> {
  try {
    const uid = await requireUid();
    const { db } = userRoot(uid);
    const snap = await getDoc(doc(db, "users", uid, "meta", "state"));
    const data = snap.data() as any;
    const sc = data?.urge_support_contact;
    if (sc && typeof sc.name === "string" && typeof sc.phone === "string") {
      return { name: sc.name, phone: sc.phone };
    }
    return null;
  } catch {
    return null;
  }
}

export async function setSupportContactInFirestore(contact: UrgeSupportContact): Promise<void> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  await setDoc(
    doc(db, "users", uid, "meta", "state"),
    {
      urge_support_contact: {
        name: contact.name.trim(),
        phone: contact.phone.trim(),
      },
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}

export async function getUrgeReminderPrefFromFirestore(): Promise<UrgeGentleReminderPref | null> {
  try {
    const uid = await requireUid();
    const { db } = userRoot(uid);
    const snap = await getDoc(doc(db, "users", uid, "meta", "state"));
    const data = snap.data() as any;
    const pref = data?.urge_gentle_reminder;
    if (pref && typeof pref.hour === "number" && typeof pref.minute === "number") {
      return {
        enabled: Boolean(pref.enabled),
        hour: pref.hour,
        minute: pref.minute,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function setUrgeReminderPrefInFirestore(pref: UrgeGentleReminderPref): Promise<void> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  await setDoc(
    doc(db, "users", uid, "meta", "state"),
    {
      urge_gentle_reminder: pref,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}

// ─── Daily Reset Journal (Firestore) ──────────────────────────

export async function getDailyReset(date = todayISO()): Promise<DailyReset | null> {
  try {
    const uid = await requireUid();
    const { db } = userRoot(uid);
    const snap = await getDoc(doc(db, "users", uid, "daily_reset", date));
    if (!snap.exists()) return null;
    const data = snap.data() as any;
    return {
      date,
      morningPlan: String(data.morningPlan ?? ""),
      nightReflection: String(data.nightReflection ?? ""),
      morningSavedAt: data.morningSavedAt ?? null,
      nightSavedAt: data.nightSavedAt ?? null,
    };
  } catch {
    return null;
  }
}

export async function saveDailyMorning(
  date: string,
  plan: string,
): Promise<void> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const iso = new Date().toISOString();
  await setDoc(
    doc(db, "users", uid, "daily_reset", date),
    {
      date,
      morningPlan: plan,
      morningSavedAt: iso,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}

export async function saveDailyNight(
  date: string,
  reflection: string,
): Promise<void> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  const iso = new Date().toISOString();
  await setDoc(
    doc(db, "users", uid, "daily_reset", date),
    {
      date,
      nightReflection: reflection,
      nightSavedAt: iso,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}

// ─── Anti-Laziness Toggle (Firestore) ─────────────────────────

export async function getAntiLazinessEnabled(): Promise<boolean> {
  try {
    const uid = await requireUid();
    const { db } = userRoot(uid);
    const snap = await getDoc(doc(db, "users", uid, "meta", "state"));
    if (!snap.exists()) return false;
    return Boolean((snap.data() as any)?.anti_laziness_enabled);
  } catch {
    return false;
  }
}

export async function setAntiLazinessEnabled(enabled: boolean): Promise<void> {
  const uid = await requireUid();
  const { db } = userRoot(uid);
  await setDoc(
    doc(db, "users", uid, "meta", "state"),
    {
      anti_laziness_enabled: enabled,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}

export async function getHabitCompletionForDate(
  date: string,
): Promise<{ total: number; done: number }> {
  try {
    const entry = await getDailyEntry(date);
    if (!entry || !entry.habits) {
      return { total: 0, done: 0 };
    }
    const total = entry.habits.length;
    const done = entry.habits.filter((h) => h.completed).length;
    return { total, done };
  } catch {
    return { total: 0, done: 0 };
  }
}



