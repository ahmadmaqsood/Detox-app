/**
 * Offline-first Profile, Places, Habit Pause Metadata & Support Contact Storage.
 * - Instant local persistence via `expo-sqlite/kv-store`.
 * - Non-blocking background Firestore mirror (`users/{uid}/profile_v2/*`).
 * - Live aggregators for App Drawer & Profile Screen (zero dummy numbers for new users).
 */

import Storage from "expo-sqlite/kv-store";
import { doc, setDoc } from "firebase/firestore";

import { addCalendarDays, todayISO } from "@/lib/dateUtils";
import { getCurrentFirebaseUser, getFirestoreDb } from "@/lib/firebase";
import {
  getAllHabits,
  getDeepWorkSessions,
  getGlobalStreak,
  getRecentDailyEntries,
  getUnlockedAchievementIds,
  getUrgeSessions,
  updateHabit,
} from "@/lib/firestoreDatabase";
import {
  getAllWorkouts,
  getCurrentDailyTargets,
  getMealsForDate,
  getStepDay,
} from "@/lib/health/healthStorage";
import type { MealRecord, WorkoutRecord } from "@/lib/health/types";
import { MASTER_ACHIEVEMENTS } from "@/lib/seed/masterCatalog";
import { countPrayersDone } from "@/lib/spiritual/spiritualCalculations";
import {
  getDailyPrayerRecord,
  updateDeenSettings,
} from "@/lib/spiritual/spiritualStorage";
import type { DeepWorkSession, Habit, Mode } from "@/lib/types";
import {
  getLocalUrgeSessions,
  getSupportContact,
  mergeUrgeSessions,
  saveSupportContact,
} from "@/lib/urgeSupportService";
import type {
  CustomPlace,
  DrawerLiveSummary,
  PlacesPrefs,
  SevenDayHabitDot,
  SupportContactPrefs,
  UserProfilePrefs,
} from "./types";

const KEYS = {
  profilePrefs: "@detox_profile_prefs_v2",
  supportPrefs: "@detox_support_prefs_v2",
  placesPrefs: "@detox_places_prefs_v2",
  pausedMeta: "@detox_habits_paused_meta_v2", // Record<habitId, isoDate>
};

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
    // ignore storage errors
  }
}

function syncProfileDocBackground(docId: string, data: Record<string, any>): void {
  const user = getCurrentFirebaseUser();
  const db = getFirestoreDb();
  if (!user || !db) return;
  try {
    const ref = doc(db, "users", user.uid, "profile_v2", docId);
    void setDoc(ref, JSON.parse(JSON.stringify(data)), { merge: true }).catch(() => { });
  } catch {
    // offline safe
  }
}

// ─── User Profile Prefs ───────────────────────────────────────

export async function getUserProfilePrefs(): Promise<UserProfilePrefs> {
  const fbUser = getCurrentFirebaseUser();
  const creationIso = fbUser?.metadata?.creationTime
    ? fbUser.metadata.creationTime.slice(0, 10)
    : todayISO();

  const defaults: UserProfilePrefs = {
    displayName: fbUser?.displayName?.trim() || "",
    avatarColor: "#7CF2C8",
    language: "en",
    memberSinceIso: creationIso,
    updatedAt: 0,
  };

  const stored = await readJson<Partial<UserProfilePrefs> | null>(KEYS.profilePrefs, null);
  return { ...defaults, ...(stored ?? {}) };
}

export async function updateUserProfilePrefs(
  patch: Partial<UserProfilePrefs>,
): Promise<UserProfilePrefs> {
  const current = await getUserProfilePrefs();
  const next: UserProfilePrefs = {
    ...current,
    ...patch,
    updatedAt: Date.now(),
  };
  await writeJson(KEYS.profilePrefs, next);
  syncProfileDocBackground("prefs", next);

  // Also mirror displayName into main user doc cleanly in background
  const fbUser = getCurrentFirebaseUser();
  const db = getFirestoreDb();
  if (fbUser && db && patch.displayName !== undefined) {
    void setDoc(
      doc(db, "users", fbUser.uid),
      { name: patch.displayName.trim(), displayName: patch.displayName.trim() },
      { merge: true },
    ).catch(() => { });
  }

  return next;
}

// ─── Support Contact Prefs (synced with Urge Mode!) ──────────

export async function getSupportContactPrefs(): Promise<SupportContactPrefs> {
  const [stored, urgeContact] = await Promise.all([
    readJson<Partial<SupportContactPrefs> | null>(KEYS.supportPrefs, null),
    getSupportContact().catch(() => null),
  ]);

  const defaults: SupportContactPrefs = {
    primaryName: urgeContact?.name || "Ramzan",
    primaryRelation: "Friend",
    primaryPhone: urgeContact?.phone || "03217275747",
    showCallInUrgeMode: true,
    offerIMadeItInUrgeMode: true,
    secondaryName: "",
    secondaryRelation: "Friend",
    secondaryPhone: "",
    updatedAt: 0,
  };

  return { ...defaults, ...(stored ?? {}) };
}

export async function updateSupportContactPrefs(
  patch: Partial<SupportContactPrefs>,
): Promise<SupportContactPrefs> {
  const current = await getSupportContactPrefs();
  const next: SupportContactPrefs = {
    ...current,
    ...patch,
    updatedAt: Date.now(),
  };
  await writeJson(KEYS.supportPrefs, next);
  syncProfileDocBackground("support_contact", next);

  // Keep Urge Mode's active support contact 100% synced!
  if (next.primaryName.trim() && next.primaryPhone.trim()) {
    await saveSupportContact({
      name: next.primaryName.trim(),
      phone: next.primaryPhone.trim(),
    }).catch(() => { });
  }

  return next;
}

// ─── Places Prefs (Home, Hostel, Travel + Custom Places) ─────

export async function getPlacesPrefs(fallbackMode: Mode = "hostel"): Promise<PlacesPrefs> {
  const safeMode = fallbackMode === "office" ? "hostel" : fallbackMode;
  const defaults: PlacesPrefs = {
    activePlaceId: safeMode,
    autoSwitchEnabled: false,
    customPlaces: [],
    updatedAt: 0,
  };
  const stored = await readJson<Partial<PlacesPrefs> | null>(KEYS.placesPrefs, null);
  const merged = { ...defaults, ...(stored ?? {}) };
  if (merged.activePlaceId === "office") merged.activePlaceId = "hostel";
  return merged;
}

export async function updatePlacesPrefs(
  patch: Partial<PlacesPrefs>,
): Promise<PlacesPrefs> {
  const current = await getPlacesPrefs();
  const next: PlacesPrefs = {
    ...current,
    ...patch,
    updatedAt: Date.now(),
  };
  await writeJson(KEYS.placesPrefs, next);
  syncProfileDocBackground("places", next);

  // Auto-sync Travel mode with Deen Qasr setting whenever activePlaceId changes!
  if (patch.activePlaceId !== undefined) {
    const isTravel = patch.activePlaceId === "travel";
    await updateDeenSettings({ travelModeEnabled: isTravel }).catch(() => { });
  }

  return next;
}

export async function addCustomPlace(
  name: string,
  icon: CustomPlace["icon"] = "location-outline",
): Promise<PlacesPrefs> {
  const current = await getPlacesPrefs();
  const item: CustomPlace = {
    id: `place_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim(),
    icon,
    mappedMode: "hostel",
    createdAt: Date.now(),
  };
  return updatePlacesPrefs({
    customPlaces: [...current.customPlaces, item],
  });
}

export async function removeCustomPlace(placeId: string): Promise<PlacesPrefs> {
  const current = await getPlacesPrefs();
  return updatePlacesPrefs({
    activePlaceId: current.activePlaceId === placeId ? "hostel" : current.activePlaceId,
    customPlaces: current.customPlaces.filter((p) => p.id !== placeId),
  });
}

export function resolvePlaceLabel(prefs: PlacesPrefs, currentMode: Mode): string {
  const active = prefs.activePlaceId || currentMode;
  if (active === "home") return "Home";
  if (active === "hostel") return "Hostel";
  if (active === "travel") return "Travel";
  const found = prefs.customPlaces.find((p) => p.id === active);
  return found?.name ?? "Hostel";
}

// ─── Habit Pause / Resume (Preserves Full History!) ───────────

export async function getPausedHabitsMeta(): Promise<Record<number, string>> {
  return readJson<Record<number, string>>(KEYS.pausedMeta, {});
}

export async function toggleHabitPaused(
  habit: Habit,
  paused: boolean,
): Promise<Record<number, string>> {
  const meta = await getPausedHabitsMeta();
  const nextMeta = { ...meta };
  if (paused) {
    nextMeta[habit.id] = todayISO();
  } else {
    delete nextMeta[habit.id];
  }
  await writeJson(KEYS.pausedMeta, nextMeta);
  await updateHabit(habit.id, {
    archived: paused,
    lifecycleStage: paused ? "archived" : "maintaining",
  }).catch(() => { });
  return nextMeta;
}

// ─── Last 7 Days Habit Completion Dots ────────────────────────

const DAY_LETTERS = ["S", "M", "T", "W", "T", "F", "S"];

export function buildLastSevenDayDots(
  entries: Awaited<ReturnType<typeof getRecentDailyEntries>>,
  todayDateIso: string = todayISO(),
): SevenDayHabitDot[] {
  const byDate = new Map(entries.map((e) => [e.date, e]));
  const dots: SevenDayHabitDot[] = [];

  for (let offset = -6; offset <= 0; offset++) {
    const iso = addCalendarDays(todayDateIso, offset);
    const [y, m, d] = iso.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    const entry = byDate.get(iso);
    const done = entry?.checkedHabits ?? 0;
    const total = entry?.totalHabits ?? 0;
    const metHalf = total > 0 && done >= Math.ceil(total / 2);

    dots.push({
      isoDate: iso,
      letter: DAY_LETTERS[dt.getDay()],
      doneCount: done,
      totalCount: total,
      metHalf,
    });
  }
  return dots;
}

// ─── Live Aggregator for App Drawer ───────────────────────────

export async function loadDrawerLiveSummary(
  todayDateIso: string = todayISO(),
): Promise<DrawerLiveSummary> {
  const [
    profilePrefs,
    streak,
    todayPrayers,
    targets,
    mealsToday,
    stepDay,
    workoutsToday,
    focusSessions,
    remoteUrges,
    localUrges,
    unlockedIds,
  ] = await Promise.all([
    getUserProfilePrefs(),
    getGlobalStreak().catch(() => 0),
    getDailyPrayerRecord(todayDateIso).catch(() => ({
      date: todayDateIso,
      prayers: {},
      updatedAt: 0,
    })),
    getCurrentDailyTargets(todayDateIso).catch(() => null),
    getMealsForDate(todayDateIso).catch(() => [] as MealRecord[]),
    getStepDay(todayDateIso).catch(() => null),
    getAllWorkouts().catch(() => [] as WorkoutRecord[]),
    getDeepWorkSessions().catch(() => [] as DeepWorkSession[]),
    getUrgeSessions(100).catch(() => []),
    getLocalUrgeSessions().catch(() => []),
    getUnlockedAchievementIds().catch(() => [] as Array<{ achievementId: string; unlockedAt: string }>),
  ]);

  const prayersDoneToday = countPrayersDone(todayPrayers);

  const eatenKcal = mealsToday.reduce((sum: number, m: MealRecord) => sum + (m.kcal || 0), 0);
  const kcalLeft =
    targets && targets.kcal > 0 ? Math.max(0, Math.round(targets.kcal - eatenKcal)) : null;

  const workoutMin = workoutsToday
    .filter((w: WorkoutRecord) => w.localDate === todayDateIso)
    .reduce((sum: number, w: WorkoutRecord) => sum + (w.minutes || 0), 0);
  const steps = stepDay?.steps ?? 0;
  const fitnessSubtitle =
    workoutMin > 0
      ? `${workoutMin} min workout today`
      : steps > 0
        ? `${steps.toLocaleString("en-US")} steps today`
        : "Steps, workout & sleep";

  const focusMinToday = focusSessions
    .filter((s: DeepWorkSession) => (s.date || "").slice(0, 10) === todayDateIso)
    .reduce((sum: number, s: DeepWorkSession) => sum + (s.actualMinutes || 0), 0);

  const mergedUrges = mergeUrgeSessions(remoteUrges, localUrges);
  const urgesResisted = mergedUrges.filter((u) => u.status === "resisted").length;
  const xp = unlockedIds.length * 25 + urgesResisted * 25 + streak * 5;

  return {
    displayName: profilePrefs.displayName,
    avatarColor: profilePrefs.avatarColor,
    streak,
    xp,
    prayersDoneToday,
    kcalLeft,
    fitnessSubtitle,
    focusMinToday,
    urgesResisted,
    badgesUnlocked: unlockedIds.length,
    badgesTotal: MASTER_ACHIEVEMENTS.length,
  };
}

export async function getActiveAndPausedHabitCounts(): Promise<{
  active: number;
  paused: number;
}> {
  const habits = await getAllHabits().catch(() => [] as Habit[]);
  const active = habits.filter((h) => !h.archived && h.mode !== "office").length;
  const paused = habits.filter((h) => Boolean(h.archived) && h.mode !== "office").length;
  return { active, paused };
}
