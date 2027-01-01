/**
 * Offline-first App Settings Storage Layer.
 *
 * Efficiency highlights:
 * - Single JSON key in `expo-sqlite/kv-store` (`@detox_app_settings_v2`) for instant zero-latency reads.
 * - Single compact Firestore document (`users/{uid}/settings_v2/app`) written non-blockingly
 *   so Firebase reads/writes & storage stay minimal and offline emulators never hang.
 * - Cross-syncs master notifications with `lib/notificationPrefs.ts` & `rescheduleSmartNotifications()`,
 *   and syncs Deen module toggle with `updateDeenSettings({ muslimModeEnabled })`.
 */

import Storage, { UserAsyncStorage } from "@/lib/userScopedStorage";
import { doc, setDoc } from "firebase/firestore";

import { getCurrentFirebaseUser, getFirestoreDb } from "@/lib/firebase";
import { resetCloudProgress } from "@/lib/firestoreDatabase";
import { setNotificationsEnabled } from "@/lib/notificationPrefs";
import { updateDeenSettings } from "@/lib/spiritual/spiritualStorage";
import type {
  AppSettingsState,
  ModulesPrefs,
  NotificationSettingsPrefs,
  PrivacyPrefs,
  StartOverScope,
} from "./types";

const SETTINGS_KEY = "@detox_app_settings_v2";

export function createDefaultAppSettings(): AppSettingsState {
  return {
    vibrationEnabled: true,
    backupEnabled: true,
    lastBackupAt: null,
    modules: {
      deen: true,
      diet: true,
      fitness: true,
      focus: true,
      challenges: true,
      coach: true,
    },
    notifications: {
      allowNotifications: true,
      morningPlan: true,
      morningTime: "07:30",
      eveningCheck: true,
      eveningTime: "21:00",
      streakAtRisk: false,
      streakRiskTime: "20:00",
      beforeRiskyTime: true,
      riskyTime: "00:45",
      coachTip: true,
      mealsAndWater: true,
      workoutReminder: true,
      badgesAndChallenges: true,
      quietHoursEnabled: true,
      quietStart: "23:00",
      quietEnd: "05:30",
    },
    privacy: {
      lockWithFingerprint: false,
      hideInRecentApps: false,
      discreetNotifications: true,
      coachReadHabits: true,
      coachReadUrges: true,
      coachReadPrayers: false,
      coachReadMeals: true,
      allowShareCards: true,
    },
    updatedAt: 0,
  };
}

function syncSettingsDocBackground(state: AppSettingsState): void {
  if (!state.backupEnabled) return;
  const user = getCurrentFirebaseUser();
  const db = getFirestoreDb();
  if (!user || !db) return;
  try {
    const ref = doc(db, "users", user.uid, "settings_v2", "app");
    void setDoc(ref, JSON.parse(JSON.stringify(state)), { merge: true }).catch(() => {});
    // Mirror canonical `modules`, `settings`, and `coachAccess` onto root `users/{uid}` (0 extra reads for Settings/Privacy)
    void import("@/lib/schema/canonicalSync")
      .then((m) =>
        m.syncCanonicalUserDoc({
          modules: {
            deen: state.modules.deen,
            diet: state.modules.diet,
            fitness: state.modules.fitness,
            focus: state.modules.focus,
            challenges: state.modules.challenges,
            coach: state.modules.coach,
          },
          settings: {
            theme: "auto",
            quietFrom: state.notifications.quietStart,
            quietTo: state.notifications.quietEnd,
            discreet: state.privacy.discreetNotifications,
            notificationsEnabled: state.notifications.allowNotifications,
          },
          coachAccess: {
            habits: state.privacy.coachReadHabits,
            urges: state.privacy.coachReadUrges,
            prayers: state.privacy.coachReadPrayers,
            food: state.privacy.coachReadMeals,
          },
        }),
      )
      .catch(() => {});
  } catch {
    // offline safe
  }
}

// Loaded on demand: the notification modules read these settings, so a normal import would loop.
function rescheduleInBackground(): void {
  void import("@/lib/smartNotifications")
    .then((m) => m.rescheduleSmartNotifications())
    .catch(() => {});
}

type SettingsListener = (settings: AppSettingsState) => void;
const settingsListeners = new Set<SettingsListener>();

/** Runs on every saved change, so switches take effect without reopening a screen. */
export function onAppSettingsChange(listener: SettingsListener): () => void {
  settingsListeners.add(listener);
  return () => {
    settingsListeners.delete(listener);
  };
}

export async function getAppSettings(): Promise<AppSettingsState> {
  const defaults = createDefaultAppSettings();
  try {
    const raw = await Storage.getItem(SETTINGS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<AppSettingsState>;
    return {
      ...defaults,
      ...parsed,
      modules: { ...defaults.modules, ...(parsed.modules ?? {}) },
      notifications: { ...defaults.notifications, ...(parsed.notifications ?? {}) },
      privacy: { ...defaults.privacy, ...(parsed.privacy ?? {}) },
    };
  } catch {
    return defaults;
  }
}

export async function updateAppSettings(
  patch: Partial<AppSettingsState>,
): Promise<AppSettingsState> {
  const current = await getAppSettings();
  const now = Date.now();
  const next: AppSettingsState = {
    ...current,
    ...patch,
    modules: { ...current.modules, ...(patch.modules ?? {}) },
    notifications: { ...current.notifications, ...(patch.notifications ?? {}) },
    privacy: { ...current.privacy, ...(patch.privacy ?? {}) },
    lastBackupAt: (patch.backupEnabled ?? current.backupEnabled) ? now : current.lastBackupAt,
    updatedAt: now,
  };
  await Storage.setItem(SETTINGS_KEY, JSON.stringify(next)).catch(() => {});
  syncSettingsDocBackground(next);
  settingsListeners.forEach((listener) => listener(next));
  return next;
}

export async function updateModulesPrefs(
  patch: Partial<ModulesPrefs>,
): Promise<AppSettingsState> {
  const current = await getAppSettings();
  const next = await updateAppSettings({
    modules: { ...current.modules, ...patch },
  });
  if (patch.deen !== undefined) {
    await updateDeenSettings({ muslimModeEnabled: patch.deen }).catch(() => {});
  }
  rescheduleInBackground();
  return next;
}

export async function updateNotificationPrefs(
  patch: Partial<NotificationSettingsPrefs>,
): Promise<AppSettingsState> {
  const current = await getAppSettings();
  const merged = { ...current.notifications, ...patch };
  const next = await updateAppSettings({ notifications: merged });

  if (patch.allowNotifications !== undefined) {
    await setNotificationsEnabled(patch.allowNotifications).catch(() => {});
  }
  if (patch.beforeRiskyTime !== undefined) {
    // Keep the time chosen in onboarding or Urge Mode; only the switch changes here.
    const { getUrgeReminderPref, scheduleUrgeGentleReminder } = await import(
      "@/lib/urgeSupportService"
    );
    const saved = await getUrgeReminderPref();
    const [hour, minute] = merged.riskyTime.split(":").map(Number);
    await scheduleUrgeGentleReminder({
      hour: saved?.hour ?? hour,
      minute: saved?.minute ?? minute,
      enabled: patch.beforeRiskyTime,
    }).catch(() => {});
  }
  rescheduleInBackground();
  return next;
}

export async function updatePrivacyPrefs(
  patch: Partial<PrivacyPrefs>,
): Promise<AppSettingsState> {
  const current = await getAppSettings();
  return updateAppSettings({
    privacy: { ...current.privacy, ...patch },
  });
}

export function formatBackupTimeLabel(lastBackupAt: number | null): string {
  if (!lastBackupAt) return "Synced automatically";
  const d = new Date(lastBackupAt);
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  let h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, "0");
  const suf = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return sameDay ? `Saved today at ${h}:${m} ${suf}` : `Last saved at ${h}:${m} ${suf}`;
}

export function formatEnabledModulesSummary(m: ModulesPrefs): string {
  const active: string[] = [];
  if (m.deen) active.push("Deen");
  if (m.diet) active.push("Diet");
  if (m.fitness) active.push("Fitness");
  if (m.focus) active.push("Focus");
  if (active.length === 0) return "Core habits only";
  if (active.length === 1) return `${active[0]} is on`;
  const last = active.pop();
  return `${active.join(", ")} and ${last} are on`;
}

/**
 * "Start over" reset, in Firestore first and then on this phone:
 * - "streaks": counts go to 0; history & badges stay.
 * - "history": erases daily ticks/logs; habits & profile stay.
 * - "everything": back to the first day; the account and profile stay.
 *
 * Throws when Firestore can't be reached, before anything on the phone is cleared.
 */
export async function performStartOverReset(scope: StartOverScope): Promise<void> {
  await resetCloudProgress(scope);

  const streakKeys = ["@detox_deen_tasbih_v2"];
  const historyKeys = [
    "@detox_deen_prayers_map_v2",
    "@detox_deen_adhkar_map_v2",
    "@detox_hp_meals_v1",
    "@detox_hp_diet_days_v1",
    "@detox_hp_water_logs_v1",
    "@detox_hp_step_days_v1",
    "@detox_hp_workouts_v1",
    "@detox_hp_sleep_logs_v1",
    "@detox_hp_energy_checks_v1",
    "@detox_urge_sessions_local_v1",
    "@detox_urge_logs_local_v1",
  ];
  const everythingKeys = [
    ...historyKeys,
    ...streakKeys,
    "@detox_deen_quran_v2",
    "@detox_deen_fasting_v2",
    "@detox_deen_ramadan_plan_v2",
    "@detox_deen_ramadan_v2",
    "@detox_deen_zakat_v2",
    "@detox_hp_weight_logs_v1",
    "@detox_hp_coach_reports_v1",
    "@detox_hp_coach_actions_v1",
    "@detox_habits_paused_meta_v2",
    // Already used for the fresh habits; the account keeps its own copy
    "@detox_onboarding_answers_v2",
  ];

  const toClear =
    scope === "streaks"
      ? streakKeys
      : scope === "history"
        ? [...streakKeys, ...historyKeys]
        : everythingKeys;

  if (scope !== "streaks") {
    const stepKeys = (await UserAsyncStorage.getAllKeys()).filter((k) =>
      k.startsWith("detox_steps_daily_"),
    );
    await Promise.all(stepKeys.map((k) => UserAsyncStorage.removeItem(k)));
  }
  if (scope === "everything") {
    const chatKeys = (await Storage.getAllKeys()).filter((k) =>
      k.startsWith("@detox_coach_chat_v1_"),
    );
    toClear.push(...chatKeys);
  }
  await Promise.all(toClear.map((k) => Storage.removeItem(k)));

  rescheduleInBackground();

  // Mirror reset marker on Firestore user doc (soft audit timestamp, never deletes account!)
  const user = getCurrentFirebaseUser();
  const db = getFirestoreDb();
  if (user && db) {
    void setDoc(
      doc(db, "users", user.uid, "settings_v2", "app"),
      { lastResetScope: scope, lastResetAt: Date.now() },
      { merge: true },
    ).catch(() => {});
  }
}
