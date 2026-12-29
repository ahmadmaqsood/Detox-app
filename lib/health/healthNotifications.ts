import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import { todayISO } from "@/lib/dateUtils";
import {
  getGoalsOrDefaults,
  getHealthReminders,
  getMealSlots,
  getMealsForDate,
  getWaterLogsForDate,
  getActiveSleepLog,
} from "./healthStorage";
import { ensureNotificationHandler, requestNotificationPermissions } from "@/lib/smartNotifications";

const HEALTH_NOTIF_PREFIX = "health_v2_";
const MAX_PENDING = 42; // Budgets iOS 64 pending ceiling alongside Detox (6), Urge (1) & Spiritual (14)

export const HEALTH_CHANNELS = {
  meals: "health-meals",
  water: "health-water",
  sleep: "health-sleep",
  coach: "health-coach",
};

export async function ensureHealthNotificationSetup(): Promise<void> {
  if (Platform.OS === "web") return;
  ensureNotificationHandler();

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(HEALTH_CHANNELS.meals, {
      name: "Meal Alarms & Reminders",
      importance: Notifications.AndroidImportance.MAX,
      sound: "default",
      vibrationPattern: [0, 300, 200, 300],
      lightColor: "#7AF1C7",
    }).catch(() => {});
    await Notifications.setNotificationChannelAsync(HEALTH_CHANNELS.water, {
      name: "Water Reminders",
      importance: Notifications.AndroidImportance.HIGH,
      sound: "default",
      lightColor: "#2F7FE0",
    }).catch(() => {});
    await Notifications.setNotificationChannelAsync(HEALTH_CHANNELS.sleep, {
      name: "Sleep & Wake-Up",
      importance: Notifications.AndroidImportance.MAX,
      sound: "default",
      lightColor: "#4F3EEF",
    }).catch(() => {});
    await Notifications.setNotificationChannelAsync(HEALTH_CHANNELS.coach, {
      name: "Weekly Coach & Weigh-In",
      importance: Notifications.AndroidImportance.DEFAULT,
      lightColor: "#7AF1C7",
    }).catch(() => {});
  }

  // Register max 3 action buttons per category (Android limit = 3!)
  await Notifications.setNotificationCategoryAsync("meal_alarm", [
    { identifier: "meal_ate", buttonTitle: "I ate this", options: { opensAppToForeground: false } },
    { identifier: "meal_other", buttonTitle: "Something else", options: { opensAppToForeground: true } },
    { identifier: "meal_snooze", buttonTitle: "In 15 min", options: { opensAppToForeground: false } },
  ]).catch(() => {});

  await Notifications.setNotificationCategoryAsync("water_alert", [
    { identifier: "water_250", buttonTitle: "250 ml", options: { opensAppToForeground: false } },
    { identifier: "water_500", buttonTitle: "500 ml", options: { opensAppToForeground: false } },
    { identifier: "water_more", buttonTitle: "More sizes", options: { opensAppToForeground: true } },
  ]).catch(() => {});

  await Notifications.setNotificationCategoryAsync("bedtime_alert", [
    { identifier: "sleep_start", buttonTitle: "Going to sleep", options: { opensAppToForeground: true } },
    { identifier: "sleep_later", buttonTitle: "Later", options: { opensAppToForeground: false } },
  ]).catch(() => {});

  await Notifications.setNotificationCategoryAsync("wake_alert", [
    { identifier: "sleep_awake", buttonTitle: "I'm awake", options: { opensAppToForeground: true } },
    { identifier: "sleep_snooze", buttonTitle: "Snooze", options: { opensAppToForeground: false } },
  ]).catch(() => {});
}

function isQuietHour(hour: number, quietStart: number, quietEnd: number): boolean {
  if (quietStart === quietEnd) return false;
  if (quietStart > quietEnd) {
    return hour >= quietStart || hour < quietEnd;
  }
  return hour >= quietStart && hour < quietEnd;
}

function jsDayToIsoWeekday(jsDay: number): number {
  return jsDay === 0 ? 7 : jsDay; // Monday = 1 .. Sunday = 7
}

interface PendingAlertItem {
  at: Date;
  title: string;
  body: string;
  channelId: string;
  categoryIdentifier?: string;
  data: Record<string, any>;
}

/**
 * Rebuilds all Health/Diet/Fitness one-off dated notifications for the next 3 days.
 * Keeps <= 60 pending (iOS limit 64), removes logged meals, stops water after goal,
 * respects quiet hours (except wake-up alarm), and skips water if drank within 30 min.
 */
export async function rebuildHealthNotifications(): Promise<number> {
  if (Platform.OS === "web") return 0;

  try {
    await ensureHealthNotificationSetup();
    const granted = await requestNotificationPermissions();
    if (!granted) return 0;

    // Cancel ONLY health-owned pending notifications (preserve Detox & Urge alerts!)
    const existing = await Notifications.getAllScheduledNotificationsAsync();
    for (const item of existing) {
      const tag = String(item.content.data?.healthTag ?? "");
      if (tag.startsWith(HEALTH_NOTIF_PREFIX)) {
        await Notifications.cancelScheduledNotificationAsync(item.identifier).catch(() => {});
      }
    }

    const [settings, slots, todayMeals, todayWater, activeSleep, goals] = await Promise.all([
      getHealthReminders(),
      getMealSlots(),
      getMealsForDate(todayISO()),
      getWaterLogsForDate(todayISO()),
      getActiveSleepLog(),
      getGoalsOrDefaults(),
    ]);

    const now = new Date();
    const todayWaterMl = todayWater.reduce((s, w) => s + w.ml, 0);
    const lastDrinkMs = todayWater[0] ? new Date(todayWater[0].drunkAt).getTime() : 0;
    const drankRecently = lastDrinkMs > 0 && now.getTime() - lastDrinkMs < 30 * 60_000;

    const alerts: PendingAlertItem[] = [];

    for (let dayOffset = 0; dayOffset < 3; dayOffset++) {
      const base = new Date(now);
      base.setDate(base.getDate() + dayOffset);
      base.setSeconds(0, 0);
      const isoDay = `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, "0")}-${String(base.getDate()).padStart(2, "0")}`;
      const isoWd = jsDayToIsoWeekday(base.getDay());
      const jsWd = base.getDay();

      // 1. Meal Alarms + Heads-up + Hourly repeat until next meal / quiet hours
      if (settings.mealAlarmsEnabled) {
        const foodSlots = slots
          .filter((s) => !s.isGymMarker && s.alarm && s.weekdays.includes(isoWd))
          .sort((a, b) => a.localTime.localeCompare(b.localTime));

        foodSlots.forEach((slot, idx) => {
          const alreadyLoggedToday =
            dayOffset === 0 &&
            todayMeals.some((m) => m.slotId === slot.id || m.slotName === slot.name);
          if (alreadyLoggedToday) return;

          const [hh, mm] = slot.localTime.split(":").map((x) => Number(x) || 0);
          const slotDate = new Date(base);
          slotDate.setHours(hh, mm, 0, 0);

          // Heads-up (10 min before)
          if (settings.mealHeadsUpMin > 0) {
            const headsUp = new Date(slotDate.getTime() - settings.mealHeadsUpMin * 60_000);
            if (headsUp > now && !isQuietHour(headsUp.getHours(), settings.quietStartHour, settings.quietEndHour)) {
              alerts.push({
                at: headsUp,
                title: `${slot.name} in ${settings.mealHeadsUpMin} min`,
                body: slot.items.map((i) => i.name).slice(0, 3).join(", ") || "Planned meal coming up.",
                channelId: HEALTH_CHANNELS.meals,
                data: { healthTag: `${HEALTH_NOTIF_PREFIX}headsup_${slot.id}_${isoDay}`, screen: "diet", slotId: slot.id },
              });
            }
          }

          // Main Alarm
          if (slotDate > now && !isQuietHour(slotDate.getHours(), settings.quietStartHour, settings.quietEndHour)) {
            alerts.push({
              at: slotDate,
              title: `Time for ${slot.name}`,
              body: slot.items.map((i) => `${i.grams}g ${i.name}`).slice(0, 3).join(" · ") || "Log your meal now.",
              channelId: HEALTH_CHANNELS.meals,
              categoryIdentifier: "meal_alarm",
              data: { healthTag: `${HEALTH_NOTIF_PREFIX}meal_${slot.id}_${isoDay}`, screen: "mealAlarm", slotId: slot.id },
            });
          }

          // Hourly Ask-Again (stops at next meal time or quiet hours)
          const nextSlot = foodSlots[idx + 1];
          const nextMs = nextSlot
            ? (() => {
                const [nh, nm] = nextSlot.localTime.split(":").map((x) => Number(x) || 0);
                const nd = new Date(base);
                nd.setHours(nh, nm, 0, 0);
                return nd.getTime();
              })()
            : base.getTime() + 24 * 3600_000;

          if (settings.mealRepeatMin > 0) {
            for (let r = 1; r <= 3; r++) {
              const rep = new Date(slotDate.getTime() + r * settings.mealRepeatMin * 60_000);
              if (rep.getTime() >= nextMs) break;
              if (rep > now && !isQuietHour(rep.getHours(), settings.quietStartHour, settings.quietEndHour)) {
                alerts.push({
                  at: rep,
                  title: `Did you eat ${slot.name}?`,
                  body: "Tap to log it in one tap or skip.",
                  channelId: HEALTH_CHANNELS.meals,
                  categoryIdentifier: "meal_alarm",
                  data: { healthTag: `${HEALTH_NOTIF_PREFIX}rep_${slot.id}_${r}_${isoDay}`, screen: "mealAlarm", slotId: slot.id },
                });
              }
            }
          }
        });
      }

      // 2. Water Alerts (stop once daily goal reached; skip if drank <30 min ago)
      if (settings.waterEnabled && !(dayOffset === 0 && todayWaterMl >= goals.waterGoalMl)) {
        const scheduledWaterHours = new Set<number>();
        const stepMin = Math.max(45, settings.waterIntervalMin || 60);
        for (let m = settings.waterStartHour * 60; m <= settings.waterEndHour * 60; m += stepMin) {
          const wh = Math.floor(m / 60);
          const wm = m % 60;
          if (isQuietHour(wh, settings.quietStartHour, settings.quietEndHour)) continue;
          const wt = new Date(base);
          wt.setHours(wh, wm, 0, 0);
          if (wt <= now) continue;
          if (dayOffset === 0 && drankRecently && wt.getTime() - now.getTime() < 45 * 60_000) {
            continue;
          }
          scheduledWaterHours.add(wh);
          alerts.push({
            at: wt,
            title: "Time for water",
            body: `Goal: ${goals.waterGoalMl} ml. Tap a quick size to log.`,
            channelId: HEALTH_CHANNELS.water,
            categoryIdentifier: "water_alert",
            data: { healthTag: `${HEALTH_NOTIF_PREFIX}water_${isoDay}_${wh}_${wm}`, screen: "water" },
          });
        }

        // Extra targeted water alerts (e.g. 2 PM & 6 PM from Weekly Coach Report)
        for (const extraHr of settings.extraWaterAlertHours ?? []) {
          if (scheduledWaterHours.has(extraHr)) continue;
          if (isQuietHour(extraHr, settings.quietStartHour, settings.quietEndHour)) continue;
          const wt = new Date(base);
          wt.setHours(extraHr, 0, 0, 0);
          if (wt <= now) continue;
          if (dayOffset === 0 && drankRecently && wt.getTime() - now.getTime() < 30 * 60_000) {
            continue;
          }
          alerts.push({
            at: wt,
            title: "Hydration check",
            body: `Extra rest-day nudge — goal is ${goals.waterGoalMl} ml.`,
            channelId: HEALTH_CHANNELS.water,
            categoryIdentifier: "water_alert",
            data: { healthTag: `${HEALTH_NOTIF_PREFIX}water_extra_${isoDay}_${extraHr}`, screen: "water" },
          });
        }
      }

      // 3. Bedtime Reminder (skips today if already sleeping)
      if (settings.bedtimeEnabled && !(dayOffset === 0 && activeSleep)) {
        const bt = new Date(base);
        bt.setHours(settings.bedtimeHour, settings.bedtimeMinute, 0, 0);
        if (bt > now && !isQuietHour(bt.getHours(), settings.quietStartHour, settings.quietEndHour)) {
          alerts.push({
            at: bt,
            title: "Wind down for sleep",
            body: "Aim for 7+ hours tonight. Tap before you sleep.",
            channelId: HEALTH_CHANNELS.sleep,
            categoryIdentifier: "bedtime_alert",
            data: { healthTag: `${HEALTH_NOTIF_PREFIX}bed_${isoDay}`, screen: "sleepNight" },
          });
        }
      }

      // 4. Wake-up Alarm (NEVER blocked by quiet hours!)
      if (settings.wakeEnabled) {
        const wk = new Date(base);
        wk.setHours(settings.wakeHour, settings.wakeMinute, 0, 0);
        if (wk > now) {
          alerts.push({
            at: wk,
            title: "Good morning",
            body: "Tap when you're awake to record your sleep.",
            channelId: HEALTH_CHANNELS.sleep,
            categoryIdentifier: "wake_alert",
            data: { healthTag: `${HEALTH_NOTIF_PREFIX}wake_${isoDay}`, screen: "sleepMorning" },
          });
        }
      }

      // 5. Weekly Weigh-in (Friday 7:00 AM default)
      if (settings.weighInEnabled && jsWd === settings.weighInWeekday) {
        const wi = new Date(base);
        wi.setHours(settings.weighInHour, 0, 0, 0);
        if (wi > now) {
          alerts.push({
            at: wi,
            title: "Weekly weigh-in",
            body: "Step on the scale before breakfast for your trend.",
            channelId: HEALTH_CHANNELS.coach,
            data: { healthTag: `${HEALTH_NOTIF_PREFIX}weigh_${isoDay}`, screen: "weight" },
          });
        }
      }

      // 6. Weekly Coach Report (Sunday 8:00 PM default)
      if (settings.weeklyReportEnabled && jsWd === settings.weeklyReportWeekday) {
        const wr = new Date(base);
        wr.setHours(settings.weeklyReportHour, 0, 0, 0);
        if (wr > now) {
          alerts.push({
            at: wr,
            title: "Your weekly coach report is ready",
            body: "See up to 3 data-backed findings linking sleep, diet & steps.",
            channelId: HEALTH_CHANNELS.coach,
            data: { healthTag: `${HEALTH_NOTIF_PREFIX}report_${isoDay}`, screen: "coachReport" },
          });
        }
      }
    }

    alerts.sort((a, b) => a.at.getTime() - b.at.getTime());
    const toSchedule = alerts.slice(0, MAX_PENDING);

    for (const item of toSchedule) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: item.title,
          body: item.body,
          sound: true,
          categoryIdentifier: item.categoryIdentifier,
          data: item.data,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: item.at,
          channelId: Platform.OS === "android" ? item.channelId : undefined,
        },
      }).catch(() => {});
    }

    return toSchedule.length;
  } catch (err) {
    console.warn("rebuildHealthNotifications failed:", err);
    return 0;
  }
}

