/**
 * Spiritual / Deen & Ramadan Local Notification Scheduler.
 *
 * Safe across Android & iOS:
 * - Only cancels/replaces notifications tagged with `spiritualTag: "deen_v2_*"`.
 * - Caps total spiritual pending notifications at 14 so combined Detox + Urge + Health + Spiritual
 *   stays safely below iOS's 64 pending notification ceiling.
 * - Schedules:
 *   1. Next 24h prayer Adhan alerts (respects excusedDaysEnabled & adhanEnabled)
 *   2. 30-minute "Before time runs out" alerts (if enabled)
 *   3. Sehri alarm + 10-min pre-Fajr nudge (when Ramadan mode is active & alarm enabled)
 *   4. Friday Surah Al-Kahf reminder (if enabled)
 */

import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import { addCalendarDays, todayISO } from "@/lib/dateUtils";
import {
  ensureNotificationHandler,
  requestNotificationPermissions,
} from "@/lib/smartNotifications";
import { computePrayerSchedule } from "./prayerMath";
import { PRAYERS_META } from "./spiritualCatalog";
import { getDeenSettings, getQuranState, getRamadanState } from "./spiritualStorage";

const SPIRITUAL_NOTIF_PREFIX = "deen_v2_";
const MAX_SPIRITUAL_NOTIFS = 14;
const SPIRITUAL_CHANNEL = "deen-prayers";

export async function ensureSpiritualNotificationChannel(): Promise<void> {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync(SPIRITUAL_CHANNEL, {
    name: "Deen & Prayer Reminders",
    importance: Notifications.AndroidImportance.HIGH,
    sound: "default",
    vibrationPattern: [0, 250, 200, 250],
    lightColor: "#7CF2C8",
  }).catch(() => {});
}

export async function rebuildSpiritualNotifications(): Promise<number> {
  if (Platform.OS === "web") return 0;

  try {
    ensureNotificationHandler();
    await ensureSpiritualNotificationChannel();
    const granted = await requestNotificationPermissions();
    if (!granted) return 0;

    // Cancel ONLY spiritual-owned alerts
    const existing = await Notifications.getAllScheduledNotificationsAsync();
    for (const item of existing) {
      const tag = String(item.content.data?.spiritualTag ?? "");
      if (tag.startsWith(SPIRITUAL_NOTIF_PREFIX)) {
        await Notifications.cancelScheduledNotificationAsync(item.identifier).catch(() => {});
      }
    }

    const [settings, quran, ramadan] = await Promise.all([
      getDeenSettings(),
      getQuranState(),
      getRamadanState(),
    ]);

    if (!settings.muslimModeEnabled) return 0;

    const now = new Date();
    const today = todayISO();
    const tomorrow = addCalendarDays(today, 1);

    const scheduleToday = computePrayerSchedule({
      isoDate: today,
      lat: settings.lat,
      lng: settings.lng,
      timezoneOffsetHours: settings.timezoneOffsetHours,
      methodId: settings.calculationMethod,
      asrJuristic: settings.asrJuristic,
    });
    const scheduleTomorrow = computePrayerSchedule({
      isoDate: tomorrow,
      lat: settings.lat,
      lng: settings.lng,
      timezoneOffsetHours: settings.timezoneOffsetHours,
      methodId: settings.calculationMethod,
      asrJuristic: settings.asrJuristic,
    });

    interface PendingSpiritualAlert {
      at: Date;
      tag: string;
      title: string;
      body: string;
      route: string;
    }

    const alerts: PendingSpiritualAlert[] = [];

    // 1. Adhan & before-end reminders (paused during excused days)
    if (!settings.excusedDaysEnabled) {
      const pairs = [
        { sched: scheduleToday, dayKey: today },
        { sched: scheduleTomorrow, dayKey: tomorrow },
      ];
      for (const { sched, dayKey } of pairs) {
        for (let idx = 0; idx < PRAYERS_META.length; idx++) {
          const meta = PRAYERS_META[idx];
          const at = sched.times[meta.key];
          if (settings.adhanEnabled && at.getTime() > now.getTime() + 30_000) {
            alerts.push({
              at,
              tag: `${SPIRITUAL_NOTIF_PREFIX}adhan_${dayKey}_${meta.key}`,
              title: `${meta.label} time`,
              body:
                meta.key === "fajr"
                  ? "Fajr has begun. Rise with peace and start your day strong."
                  : `${meta.label} adhan (${sched.formatted[meta.key]}). Take a calm pause to pray.`,
              route: `/deenPrayerLog?prayer=${meta.key}`,
            });
          }

          if (settings.beforeEndReminderEnabled) {
            const nextTime =
              meta.key === "fajr"
                ? sched.sunrise
                : idx < PRAYERS_META.length - 1
                  ? sched.times[PRAYERS_META[idx + 1].key]
                  : null;
            if (nextTime) {
              const remindAt = new Date(
                nextTime.getTime() - (settings.beforeEndMinutes || 30) * 60_000,
              );
              if (remindAt.getTime() > now.getTime() + 30_000) {
                alerts.push({
                  at: remindAt,
                  tag: `${SPIRITUAL_NOTIF_PREFIX}end_${dayKey}_${meta.key}`,
                  title: `${meta.label} ends in ${settings.beforeEndMinutes || 30} min`,
                  body: `A gentle nudge before ${meta.label} time closes.`,
                  route: `/deenPrayerLog?prayer=${meta.key}`,
                });
              }
            }
          }
        }
      }
    }

    // 2. Ramadan Sehri alarm + 10-min pre-Fajr nudge
    if (settings.ramadanModeEnabled && ramadan.sehriAlarmEnabled) {
      const [hStr, mStr] = (ramadan.sehriAlarmTime || "05:00").split(":");
      const sh = Number(hStr) || 5;
      const sm = Number(mStr) || 0;
      const [ty, tm, td] = tomorrow.split("-").map(Number);
      const sehriAlarmDate = new Date(ty, tm - 1, td, sh, sm, 0, 0);
      if (sehriAlarmDate.getTime() > now.getTime() + 30_000) {
        alerts.push({
          at: sehriAlarmDate,
          tag: `${SPIRITUAL_NOTIF_PREFIX}sehri_${tomorrow}`,
          title: "Sehri time",
          body: "Wake up for sehri, hydrate well, and make your intention for today's fast.",
          route: "/ramadanMeals",
        });
      }
      const preFajr = new Date(scheduleTomorrow.times.fajr.getTime() - 10 * 60_000);
      if (preFajr.getTime() > now.getTime() + 30_000) {
        alerts.push({
          at: preFajr,
          tag: `${SPIRITUAL_NOTIF_PREFIX}sehri_end_${tomorrow}`,
          title: "10 minutes until Fajr",
          body: "Finish your water and wrap up sehri calmly.",
          route: "/ramadanHome",
        });
      }
    }

    // 3. Friday Surah Al-Kahf reminder (next Friday 10:00 AM)
    if (quran.alKahfReminderEnabled) {
      const daysUntilFri = (5 - now.getDay() + 7) % 7;
      const friIso = addCalendarDays(today, daysUntilFri === 0 && now.getHours() >= 10 ? 7 : daysUntilFri);
      const [fy, fm, fd] = friIso.split("-").map(Number);
      const friAt = new Date(fy, fm - 1, fd, 10, 0, 0, 0);
      if (friAt.getTime() > now.getTime() + 30_000) {
        alerts.push({
          at: friAt,
          tag: `${SPIRITUAL_NOTIF_PREFIX}alkahf_${friIso}`,
          title: "Friday · Surah Al-Kahf",
          body: "Light between two Fridays. Take a few quiet minutes to read Al-Kahf.",
          route: "/deenQuran",
        });
      }
    }

    // Sort chronologically and cap safely
    alerts.sort((a, b) => a.at.getTime() - b.at.getTime());
    const capped = alerts.slice(0, MAX_SPIRITUAL_NOTIFS);

    const channelId = Platform.OS === "android" ? SPIRITUAL_CHANNEL : undefined;
    let scheduled = 0;

    for (const alert of capped) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: alert.title,
          body: alert.body,
          sound: true,
          data: {
            spiritualTag: alert.tag,
            route: alert.route,
          },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: alert.at,
          channelId,
        },
      }).catch(() => {});
      scheduled++;
    }

    return scheduled;
  } catch {
    return 0;
  }
}

