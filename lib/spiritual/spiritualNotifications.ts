/**
 * Deen reminders: prayer times, "ends soon", sehri, planned fasts, Al-Kahf and fitrana.
 *
 * Only touches notifications tagged `deen_v2_*`. They are dated one by one, so they cover the
 * next few days and are rebuilt whenever the app opens, a setting changes or a prayer is logged.
 */

import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import { addCalendarDays, todayISO } from "@/lib/dateUtils";
import { isInQuietHours } from "@/lib/notificationRules";
import { getAppSettings } from "@/lib/settings/settingsStorage";
import {
  ensureNotificationHandler,
  requestNotificationPermissions,
} from "@/lib/smartNotifications";
import { isFastingDay, ramadanDayOn, scheduleFor } from "./deenDayRules";
import { ramadanSeason } from "./prayerMath";
import { PRAYERS_META } from "./spiritualCatalog";
import { isPrayerDone } from "./spiritualCalculations";
import {
  getDailyPrayerRecord,
  getDeenSettings,
  getFastingState,
  getQuranState,
  getRamadanState,
} from "./spiritualStorage";

const SPIRITUAL_NOTIF_PREFIX = "deen_v2_";
// iOS keeps 64 pending notifications for the whole app; Android has room for more days.
const MAX_SPIRITUAL_NOTIFS = Platform.OS === "ios" ? 16 : 70;
const DAYS_AHEAD = Platform.OS === "ios" ? 3 : 7;
const SPIRITUAL_CHANNEL = "deen-prayers";
const SIREN_CHANNEL = "fasting-siren";
const SIREN_SOUND = "fasting_siren.wav"; // bundled through app.json, 29 seconds

export async function ensureSpiritualNotificationChannel(): Promise<void> {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync(SPIRITUAL_CHANNEL, {
    name: "Deen & Prayer Reminders",
    importance: Notifications.AndroidImportance.HIGH,
    sound: "default",
    vibrationPattern: [0, 250, 200, 250],
    lightColor: "#7CF2C8",
  }).catch(() => {});
  await Notifications.setNotificationChannelAsync(SIREN_CHANNEL, {
    name: "Sehri & iftar siren",
    importance: Notifications.AndroidImportance.MAX,
    sound: SIREN_SOUND,
    // An alarm: heard on the alarm volume, also when the phone is on silent
    audioAttributes: {
      usage: Notifications.AndroidAudioUsage.ALARM,
      contentType: Notifications.AndroidAudioContentType.SONIFICATION,
    },
    vibrationPattern: [0, 700, 400, 700, 400, 700, 400, 700],
    lightColor: "#FFC76B",
  }).catch(() => {});
}

let rebuilding: Promise<unknown> = Promise.resolve();

/** One rebuild at a time, so two at once can't leave double reminders. */
export function rebuildSpiritualNotifications(): Promise<number> {
  const run = rebuilding.then(rebuild, rebuild);
  rebuilding = run;
  return run;
}

async function rebuild(): Promise<number> {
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

    const [settings, quran, ramadan, fasting] = await Promise.all([
      getDeenSettings(),
      getQuranState(),
      getRamadanState(),
      getFastingState(),
    ]);

    const appSettings = await getAppSettings();
    if (!settings.muslimModeEnabled || !appSettings.notifications.allowNotifications) return 0;

    const now = new Date();
    const today = todayISO();
    const days = await Promise.all(
      Array.from({ length: DAYS_AHEAD }, async (_, i) => {
        const dayKey = addCalendarDays(today, i);
        return {
          dayKey,
          sched: scheduleFor(settings, dayKey),
          record: await getDailyPrayerRecord(dayKey),
        };
      }),
    );
    const isAhead = (at: Date) => at.getTime() > now.getTime() + 30_000;

    interface PendingSpiritualAlert {
      at: Date;
      tag: string;
      title: string;
      body: string;
      route: string;
      siren?: boolean;
    }

    const alerts: PendingSpiritualAlert[] = [];

    // The siren when sehri ends and when the fast can be broken, on every fasting day.
    // It takes the place of the ordinary Fajr and Maghrib alert.
    const sirens = new Set<string>();
    for (const { sched, dayKey } of days) {
      if (!isFastingDay(settings, ramadan, fasting, dayKey)) continue;
      const add = (kind: "sehri" | "iftar", at: Date, title: string, body: string) => {
        if (!isAhead(at)) return;
        sirens.add(`${dayKey}_${kind === "sehri" ? "fajr" : "maghrib"}`);
        alerts.push({
          at,
          tag: `${SPIRITUAL_NOTIF_PREFIX}siren_${kind}_${dayKey}`,
          title,
          body,
          route: `/fastingSiren?kind=${kind}&day=${dayKey}`,
          siren: true,
        });
      };
      if (settings.sehriSirenEnabled) {
        add(
          "sehri",
          sched.times.fajr,
          "Sehri time is over",
          `Fajr began at ${sched.formatted.fajr}. Stop eating and make your intention.`,
        );
      }
      if (settings.iftarSirenEnabled) {
        add(
          "iftar",
          sched.times.maghrib,
          "Iftar time",
          `Maghrib began at ${sched.formatted.maghrib}. Break your fast. Tap for the dua.`,
        );
      }
    }

    // 1. Adhan & before-end reminders (paused during excused days)
    if (!settings.excusedDaysEnabled) {
      for (const { sched, dayKey, record } of days) {
        for (let idx = 0; idx < PRAYERS_META.length; idx++) {
          const meta = PRAYERS_META[idx];
          const at = sched.times[meta.key];
          if (settings.adhanEnabled && isAhead(at) && !sirens.has(`${dayKey}_${meta.key}`)) {
            alerts.push({
              at,
              tag: `${SPIRITUAL_NOTIF_PREFIX}adhan_${dayKey}_${meta.key}`,
              title: `${meta.label} time`,
              body:
                meta.key === "fajr"
                  ? "Fajr has begun. Rise with peace and start your day strong."
                  : `${meta.label} began at ${sched.formatted[meta.key]}. Take a calm pause to pray.`,
              route: `/deenPrayerLog?prayer=${meta.key}`,
            });
          }

          if (settings.beforeEndReminderEnabled && !isPrayerDone(record, meta.key)) {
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
              if (isAhead(remindAt)) {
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

    // 2. Sehri on fasting days: Ramadan, or a fast planned on the Fasting screen
    for (const { sched, dayKey } of days) {
      if (!isFastingDay(settings, ramadan, fasting, dayKey)) continue;
      const inRamadan = ramadanDayOn(settings, ramadan, dayKey) > 0;
      if (inRamadan && !ramadan.sehriAlarmEnabled) continue;
      const fajrMs = sched.times.fajr.getTime();
      const sehriAt = new Date(fajrMs - ramadan.sehriMinutesBefore * 60_000);
      if (isAhead(sehriAt)) {
        alerts.push({
          at: sehriAt,
          tag: `${SPIRITUAL_NOTIF_PREFIX}sehri_${dayKey}`,
          title: "Sehri time",
          body: inRamadan
            ? `Fajr is at ${sched.formatted.fajr}. Eat, drink water and make your intention.`
            : `You planned to fast today. Fajr is at ${sched.formatted.fajr}.`,
          route: inRamadan ? "/ramadanMeals" : "/deenRamadan",
        });
      }
      const preFajr = new Date(fajrMs - 10 * 60_000);
      if (inRamadan && isAhead(preFajr)) {
        alerts.push({
          at: preFajr,
          tag: `${SPIRITUAL_NOTIF_PREFIX}sehri_end_${dayKey}`,
          title: "10 minutes until Fajr",
          body: "Finish your water and wrap up sehri calmly.",
          route: "/ramadanHome",
        });
      }
    }

    // Fitrana, on day 27 of Ramadan (skipped once "Fitrana given" is ticked)
    if (ramadanDayOn(settings, ramadan, today) > 0 && !ramadan.eidChecklist[0]) {
      const { expectedStartIso } = ramadanSeason(
        today,
        settings.hijriOffsetDays,
        ramadan.startDateIso ?? settings.ramadanStartIso,
      );
      const [y, m, d] = addCalendarDays(expectedStartIso, 26).split("-").map(Number);
      const at = new Date(y, m - 1, d, 11, 0, 0, 0);
      if (isAhead(at)) {
        alerts.push({
          at,
          tag: `${SPIRITUAL_NOTIF_PREFIX}fitrana`,
          title: "Give your fitrana",
          body: "Give it before the Eid prayer. Tap to see the total for your home.",
          route: "/ramadanZakat",
        });
      }
    }

    // 3. Friday Surah Al-Kahf reminder (next Friday 10:00 AM)
    if (quran.alKahfReminderEnabled) {
      const daysUntilFri = (5 - now.getDay() + 7) % 7;
      const friIso = addCalendarDays(today, daysUntilFri === 0 && now.getHours() >= 10 ? 7 : daysUntilFri);
      const [fy, fm, fd] = friIso.split("-").map(Number);
      const friAt = new Date(fy, fm - 1, fd, 10, 0, 0, 0);
      if (isAhead(friAt) && !quran.alKahfDoneDates.includes(friIso)) {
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
    // Quiet hours let the Fajr adhan and the sehri alarms through.
    const allowed = alerts.filter(
      (a) =>
        a.tag.endsWith("_fajr") ||
        a.siren ||
        a.tag.includes("sehri_") ||
        !isInQuietHours(appSettings, a.at.getHours(), a.at.getMinutes()),
    );
    // When there isn't room for everything, "ends soon" gives way first
    const isEndsSoon = (a: PendingSpiritualAlert) =>
      a.tag.startsWith(`${SPIRITUAL_NOTIF_PREFIX}end_`);
    const byTime = (a: PendingSpiritualAlert, b: PendingSpiritualAlert) =>
      a.at.getTime() - b.at.getTime();
    const siren = allowed.filter((a) => a.siren);
    const main = allowed.filter((a) => !isEndsSoon(a) && !a.siren).sort(byTime);
    const endsSoon = allowed.filter(isEndsSoon).sort(byTime);
    const roomForEnds = Platform.OS === "ios" ? 4 : 20;
    const capped = [
      ...siren,
      ...main.slice(
        0,
        MAX_SPIRITUAL_NOTIFS - siren.length - Math.min(roomForEnds, endsSoon.length),
      ),
      ...endsSoon.slice(0, roomForEnds),
    ];

    const channelOf = (a: PendingSpiritualAlert) =>
      Platform.OS !== "android" ? undefined : a.siren ? SIREN_CHANNEL : SPIRITUAL_CHANNEL;
    let scheduled = 0;

    for (const alert of capped) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: alert.title,
          body: alert.body,
          sound: alert.siren ? SIREN_SOUND : true,
          data: {
            spiritualTag: alert.tag,
            route: alert.route,
            ...(alert.siren ? { siren: true } : {}),
          },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: alert.at,
          channelId: channelOf(alert),
        },
      }).catch(() => {});
      scheduled++;
    }

    return scheduled;
  } catch {
    return 0;
  }
}

