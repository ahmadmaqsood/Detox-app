import { UserAsyncStorage as AsyncStorage } from "@/lib/userScopedStorage";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { todayISO } from "@/lib/dateUtils";
import {
  saveDeepWorkSession,
  getDeepWorkSessions,
  getLastDeepWorkSession,
  getDeepWorkTasks,
  addDeepWorkTask,
  toggleDeepWorkTask,
  deleteDeepWorkTask,
  getDeepWorkWeeklySummary,
  getDeepWorkDailyTargetMinutes,
  setDeepWorkDailyTargetMinutes,
} from "@/lib/firestoreDatabase";
import type {
  DeepWorkCategory,
  DeepWorkSession,
  DeepWorkTask,
  DeepWorkTaskType,
  DeepWorkAbandonReason,
} from "@/lib/types";

export const FOCUS_PRESETS = [25, 50, 90] as const;
export const DURATION_GRID = [5, 10, 15, 20, 25, 30, 45, 50, 90] as const;

export interface ActiveDeepWorkSession {
  taskId: string | number | null;
  taskTitle: string;
  category: DeepWorkCategory;
  durationMinutes: number;
  startedAtTimestamp: number;
  isPaused: boolean;
  remainingSeconds: number;
  interruptionCount: number;
}

const ACTIVE_SESSION_STORAGE_KEY = "@detox/deep_work_active_session_v1";

export const CATEGORY_INFO: Record<
  DeepWorkCategory,
  { label: string; iconIos: string; iconMaterial: string; color: string }
> = {
  programming: {
    label: "Programming",
    iconIos: "chevron.left.forwardslash.chevron.right",
    iconMaterial: "code",
    color: "#38BDF8",
  },
  learning: {
    label: "Learning",
    iconIos: "book.closed.fill",
    iconMaterial: "school",
    color: "#A78BFA",
  },
  reading: {
    label: "Reading",
    iconIos: "text.book.closed.fill",
    iconMaterial: "menu-book",
    color: "#34D399",
  },
  work: {
    label: "Work",
    iconIos: "briefcase.fill",
    iconMaterial: "work",
    color: "#F59E0B",
  },
  other: {
    label: "Other",
    iconIos: "sparkles",
    iconMaterial: "bolt",
    color: "#94A3B8",
  },
};

export const ABANDON_REASONS: {
  key: DeepWorkAbandonReason;
  label: string;
  emoji: string;
}[] = [
  { key: "distraction_urge", label: "Urge / Social Media", emoji: "📱" },
  { key: "phone_notification", label: "Phone Call / Alert", emoji: "🔔" },
  { key: "mental_fatigue", label: "Mental Fatigue / Boredom", emoji: "🥱" },
  { key: "external_interruption", label: "External Interruption", emoji: "👥" },
  { key: "other", label: "Other Reason", emoji: "⚡" },
];

/** Persist running timer so user never loses state across navigation */
export async function saveActiveSession(session: ActiveDeepWorkSession): Promise<void> {
  try {
    await AsyncStorage.setItem(
      ACTIVE_SESSION_STORAGE_KEY,
      JSON.stringify(session),
    );
  } catch {
    // ignore
  }
}

export async function getActiveSession(): Promise<ActiveDeepWorkSession | null> {
  try {
    const raw = await AsyncStorage.getItem(ACTIVE_SESSION_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function clearActiveSession(): Promise<void> {
  try {
    await AsyncStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY);
  } catch {
    // ignore
  }
}

/** Schedule completion notification */
export async function scheduleFocusCompleteNotification(
  taskTitle: string,
  durationMinutes: number,
): Promise<string | null> {
  if (Platform.OS === "web") return null;
  try {
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: "🎯 Deep Work Complete!",
        body: `You crushed ${durationMinutes} minutes of focus on "${taskTitle}". Great job!`,
        sound: true,
        priority: Notifications.AndroidNotificationPriority.HIGH,
        data: { keep: true, route: "/(drawer)/focusMode" },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: Math.max(1, durationMinutes * 60),
      },
    });
    return id;
  } catch {
    return null;
  }
}

export async function cancelFocusNotification(notificationId: string): Promise<void> {
  if (Platform.OS === "web") return;
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  } catch {
    // ignore
  }
}

// ─── Data Access Layer: Firestore ─────────────────────────────────

export {
  saveDeepWorkSession,
  getDeepWorkSessions,
  getLastDeepWorkSession,
  getDeepWorkTasks,
  addDeepWorkTask,
  toggleDeepWorkTask,
  deleteDeepWorkTask,
  getDeepWorkWeeklySummary,
  getDeepWorkDailyTargetMinutes,
  setDeepWorkDailyTargetMinutes,
};

