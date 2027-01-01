import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import { getFirebaseAuth } from "@/lib/firebase";
import {
  getAntiLazinessEnabled,
  getHardMode,
  getInsightSignals,
  getMetrics,
} from "@/lib/firestoreDatabase";
import { getNotificationsEnabled } from "@/lib/notificationPrefs";
import {
  DISCREET_CHECK_IN,
  isInQuietHours,
  parseClock,
} from "@/lib/notificationRules";
import { getAppSettings } from "@/lib/settings/settingsStorage";

let handlerInstalled = false;

export function ensureNotificationHandler(): void {
  if (handlerInstalled || Platform.OS === "web") return;
  handlerInstalled = true;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async (notification) => {
        // With the app open, the siren screen appears and plays the sound itself
        const siren = notification.request.content.data?.siren === true;
        return {
          shouldShowBanner: !siren,
          shouldShowList: true,
          shouldPlaySound: !siren,
          shouldSetBadge: false,
        };
      },
    });
  } catch (err) {
    console.warn("ensureNotificationHandler failed:", err);
  }
}

export async function requestNotificationPermissions(): Promise<boolean> {
  if (Platform.OS === "web") return false;
  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === "granted") return true;
  const { status } = await Notifications.requestPermissionsAsync();
  return status === "granted";
}

function buildSmartBodies(
  s: Pick<
    Awaited<ReturnType<typeof getInsightSignals>>,
    "currentStreak" | "todayDone" | "todayTotal"
  >,
  riskScore: number,
  hardMode: boolean,
) {
  const prefix = hardMode ? "⚔️ HARD MODE — " : "";
  // These repeat every day, also when the app isn't opened, so they can't quote today's numbers
  let midday =
    s.todayTotal > 0
      ? "Half the day is gone. Tick what's done and pick the next habit."
      : "Open Life Hub for your full system. Finish habits — no skipping.";

  if (riskScore >= (hardMode ? 55 : 65)) {
    midday = `${prefix}${midday}`;
  }

  const evening =
    riskScore >= (hardMode ? 52 : 70)
      ? `${prefix}High risk — night window. Log screen time. Do one habit before bed.`
      : "Night = higher urge window. Put the phone down early; log screen time if you slipped.";

  const morning =
    s.currentStreak > 0
      ? `${prefix}Protect your streak — win the morning with one habit before noon.`
      : `${prefix}New day: one habit before noon. No negotiation.`;

  return { midday, evening, morning };
}

const HABIT_TAG = "habit_v1_";
/** Evening alerts depend on today's ticks, so they are dated and planned a few days ahead. */
const HABIT_ALERT_DAYS = Platform.OS === "ios" ? 3 : 7;

async function ensureDefaultChannel(): Promise<string | undefined> {
  if (Platform.OS !== "android") return undefined;
  await Notifications.setNotificationChannelAsync("detox-default", {
    name: "Detox reminders",
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: "#4ADE80",
  });
  return "detox-default";
}

/** "Evening check" (habits left) and "Streak at risk" (under half done). */
async function scheduleHabitAlerts(
  todayDone: number,
  todayTotal: number,
  eveningBody: string,
): Promise<void> {
  const pending = await Notifications.getAllScheduledNotificationsAsync();
  for (const item of pending) {
    if (String(item.content.data?.habitTag ?? "").startsWith(HABIT_TAG)) {
      await Notifications.cancelScheduledNotificationAsync(item.identifier);
    }
  }

  const settings = await getAppSettings();
  const n = settings.notifications;
  const discreet = settings.privacy.discreetNotifications;
  const channelId = await ensureDefaultChannel();
  const allDone = todayTotal > 0 && todayDone >= todayTotal;
  const halfDone = todayTotal > 0 && todayDone / todayTotal >= 0.5;

  const alerts = [
    {
      key: "evening",
      on: n.eveningCheck,
      time: n.eveningTime,
      doneToday: allDone,
      title: "Evening check",
      body: discreet ? "You still have habits left today." : eveningBody,
    },
    {
      key: "risk",
      on: n.streakAtRisk,
      time: n.streakRiskTime,
      doneToday: halfDone,
      title: "Your streak needs you",
      body: "You are under half of today's habits. One tap each.",
    },
  ];

  for (const alert of alerts) {
    const { hour, minute } = parseClock(alert.time);
    if (!alert.on || isInQuietHours(settings, hour, minute)) continue;
    for (let day = 0; day < HABIT_ALERT_DAYS; day++) {
      if (day === 0 && alert.doneToday) continue;
      const at = new Date();
      at.setDate(at.getDate() + day);
      at.setHours(hour, minute, 0, 0);
      if (at.getTime() <= Date.now()) continue;
      await Notifications.scheduleNotificationAsync({
        content: {
          title: alert.title,
          body: alert.body,
          sound: true,
          data: { habitTag: `${HABIT_TAG}${alert.key}`, route: "/(drawer)/(tabs)/today" },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: at,
          channelId,
        },
      });
    }
  }
}

let habitRefreshTimer: ReturnType<typeof setTimeout> | null = null;

/** Call after a habit is ticked. Waits a moment so quick taps cause one refresh. */
export function refreshHabitAlertsSoon(): void {
  if (Platform.OS === "web") return;
  if (habitRefreshTimer) clearTimeout(habitRefreshTimer);
  habitRefreshTimer = setTimeout(() => {
    habitRefreshTimer = null;
    void runExclusive(async () => {
      if (!getFirebaseAuth()?.currentUser) return;
      if (!(await getNotificationsEnabled())) return;
      const { status } = await Notifications.getPermissionsAsync();
      if (status !== "granted") return;
      const signals = await getInsightSignals();
      await scheduleHabitAlerts(
        signals.todayDone,
        signals.todayTotal,
        buildSmartBodies(signals, 0, false).evening,
      );
    });
  }, 3000);
}

let queue: Promise<void> = Promise.resolve();

/** One scheduler at a time: overlapping runs would each add their own copy of every alert. */
function runExclusive(task: () => Promise<void>): Promise<void> {
  queue = queue.then(task).catch((err) => {
    console.warn("Scheduling notifications failed:", err);
  });
  return queue;
}

/**
 * Clears scheduled local notifications and schedules the next batch using current data
 * and the user's notification settings. Call on app launch and when settings change.
 * No-op on web.
 */
export function rescheduleSmartNotifications(): Promise<void> {
  if (Platform.OS === "web") return Promise.resolve();
  return runExclusive(rebuildAllNotifications);
}

async function cancelRebuildableNotifications(keepTimers: boolean): Promise<void> {
  const pending = await Notifications.getAllScheduledNotificationsAsync();
  for (const item of pending) {
    // Running timers and snoozes can't be rebuilt from saved data, so leave them alone.
    if (keepTimers && item.content.data?.keep === true) continue;
    await Notifications.cancelScheduledNotificationAsync(item.identifier);
  }
}

async function rebuildAllNotifications(): Promise<void> {
  ensureNotificationHandler();

  const signedIn = Boolean(getFirebaseAuth()?.currentUser);
  await cancelRebuildableNotifications(signedIn);
  if (!signedIn || !(await getNotificationsEnabled())) return;
  if (!(await requestNotificationPermissions())) return;

  const channelId = await ensureDefaultChannel();
  const [settings, signals, metrics, hardMode, antiLazy] = await Promise.all([
    getAppSettings(),
    getInsightSignals().catch(() => ({
      currentStreak: 0,
      todayDone: 0,
      todayTotal: 0,
    })),
    getMetrics().catch(() => null),
    getHardMode().catch(() => false),
    getAntiLazinessEnabled().catch(() => false),
  ]);
  const n = settings.notifications;
  const discreet = settings.privacy.discreetNotifications;
  const { midday, evening, morning } = buildSmartBodies(
    signals,
    metrics?.riskScore ?? 0,
    hardMode,
  );

  const daily: {
    hour: number;
    minute: number;
    title: string;
    body: string;
    route?: string;
    ignoreQuietHours?: boolean;
  }[] = [];

  if (n.morningPlan) {
    daily.push({
      ...parseClock(n.morningTime),
      title: "Morning plan",
      body: discreet ? "Pick one habit to finish before noon." : morning,
    });
  }
  if (n.coachTip && settings.modules.coach) {
    daily.push({
      hour: 12,
      minute: 0,
      title: "Coach tip",
      body: discreet ? "Your tip for today is ready." : midday,
      route: "/(drawer)/(tabs)/coach",
    });
  }
  if (antiLazy) {
    daily.push(
      {
        hour: 12,
        minute: 30,
        title: "Stand up now",
        body: "Anti-laziness: 2-min walk, stretch, or water. Move before you scroll.",
      },
      {
        hour: 16,
        minute: 0,
        title: "Movement break",
        body: "You've been still too long. Walk one room or 20 squats.",
      },
    );
  }

  const { getUrgeReminderPref } = await import("@/lib/urgeSupportService");
  const urgePref = await getUrgeReminderPref();
  if (n.beforeRiskyTime && urgePref?.enabled !== false) {
    const at = urgePref ?? parseClock(n.riskyTime);
    daily.push({
      hour: at.hour,
      minute: at.minute,
      ...(discreet
        ? DISCREET_CHECK_IN
        : {
            title: "Gentle check-in",
            body: "Your toughest urge window is coming up soon. Put the phone away early and protect your streak.",
          }),
      ignoreQuietHours: true,
    });
  }

  const { getDeenDayRules } = await import("@/lib/spiritual/deenDayRules");
  const deen = await getDeenDayRules();
  for (const slot of daily) {
    if (!slot.ignoreQuietHours && isInQuietHours(settings, slot.hour, slot.minute)) {
      continue;
    }
    const at = new Date();
    at.setHours(slot.hour, slot.minute, 0, 0);
    const shifted = deen.afterPrayer(at);
    await Notifications.scheduleNotificationAsync({
      content: {
        title: slot.title,
        body: slot.body,
        sound: true,
        data: { route: slot.route ?? "/(drawer)/(tabs)/today" },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: shifted.getHours(),
        minute: shifted.getMinutes(),
        channelId,
      },
    });
  }

  await scheduleHabitAlerts(signals.todayDone, signals.todayTotal, evening);

  // Each module rebuilds its own alerts, which were cancelled above.
  const { rebuildHealthNotifications } = await import("@/lib/health/healthNotifications");
  await rebuildHealthNotifications().catch(() => {});
  const { rebuildSpiritualNotifications } = await import("@/lib/spiritual/spiritualNotifications");
  await rebuildSpiritualNotifications().catch(() => {});
}
