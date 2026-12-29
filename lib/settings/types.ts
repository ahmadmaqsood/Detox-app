/**
 * Settings, Modules, Notifications, Privacy, Backup & Export Domain Types.
 * Stored offline-first in `expo-sqlite/kv-store` and mirrored to a single compact
 * Firestore document `users/{uid}/settings_v2/app` to minimize reads/writes and storage.
 */

export interface ModulesPrefs {
  deen: boolean;
  diet: boolean;
  fitness: boolean;
  focus: boolean;
  challenges: boolean;
  coach: boolean;
}

export interface NotificationSettingsPrefs {
  allowNotifications: boolean;
  morningPlan: boolean;
  morningTime: string; // "07:30"
  eveningCheck: boolean;
  eveningTime: string; // "21:00"
  streakAtRisk: boolean;
  streakRiskTime: string; // "20:00"
  beforeRiskyTime: boolean;
  riskyTime: string; // "00:45"
  coachTip: boolean;
  mealsAndWater: boolean;
  workoutReminder: boolean;
  badgesAndChallenges: boolean;
  quietHoursEnabled: boolean;
  quietStart: string; // "23:00"
  quietEnd: string; // "05:30"
}

export interface PrivacyPrefs {
  lockWithFingerprint: boolean;
  hideInRecentApps: boolean;
  discreetNotifications: boolean;
  coachReadHabits: boolean;
  coachReadUrges: boolean;
  coachReadPrayers: boolean;
  coachReadMeals: boolean;
  allowShareCards: boolean;
}

export interface AppSettingsState {
  vibrationEnabled: boolean;
  backupEnabled: boolean;
  lastBackupAt: number | null; // epoch ms
  modules: ModulesPrefs;
  notifications: NotificationSettingsPrefs;
  privacy: PrivacyPrefs;
  updatedAt: number;
}

export type ExportRange = "30d" | "3m" | "all";
export type ExportFormat = "pdf" | "csv";

export interface ExportSelection {
  habits: boolean;
  deen: boolean;
  diet: boolean;
  workouts: boolean;
  urges: boolean;
  range: ExportRange;
  format: ExportFormat;
}

export type StartOverScope = "streaks" | "history" | "everything";

