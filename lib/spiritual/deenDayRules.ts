/**
 * How the Deen settings affect the rest of the app's reminders: food and water wait for
 * iftar on a fasting day, and other reminders wait until prayer is over.
 */

import { addCalendarDays, toLocalISO } from "@/lib/dateUtils";
import { computePrayerSchedule, computeRamadanTiming } from "./prayerMath";
import { getDeenSettings, getFastingState, getRamadanState } from "./spiritualStorage";
import type { DeenSettings, FastingState, PrayerSchedule, RamadanState } from "./types";

export function scheduleFor(settings: DeenSettings, isoDate: string): PrayerSchedule {
  const [y, m, d] = isoDate.split("-").map(Number);
  return computePrayerSchedule({
    isoDate,
    lat: settings.lat,
    lng: settings.lng,
    // At the phone's own location the phone's clock is the right one, summer time included
    timezoneOffsetHours: settings.useMyLocation
      ? -new Date(y, m - 1, d, 12).getTimezoneOffset() / 60
      : settings.timezoneOffsetHours,
    adjustMin: settings.prayerAdjustMin,
    methodId: settings.calculationMethod,
    asrJuristic: settings.asrJuristic,
  });
}

/** Day 1..30 of the Ramadan the user started in the app, or 0. */
export function ramadanDayOn(
  settings: DeenSettings,
  ramadan: RamadanState,
  isoDate: string,
): number {
  if (!settings.ramadanModeEnabled && !ramadan.moonConfirmed) return 0;
  return computeRamadanTiming(
    isoDate,
    settings.hijriOffsetDays,
    ramadan.startDateIso ?? settings.ramadanStartIso,
  ).currentRamadanDay;
}

export function isFastingDay(
  settings: DeenSettings,
  ramadan: RamadanState,
  fasting: FastingState,
  isoDate: string,
): boolean {
  if (!settings.muslimModeEnabled || settings.excusedDaysEnabled) return false;
  if (fasting.excusedFastDates.includes(isoDate)) return false;
  const day = ramadanDayOn(settings, ramadan, isoDate);
  if (day > 0) return (ramadan.fastDays[day] ?? 0) < 2;
  return fasting.plannedSunnahDates.includes(isoDate);
}

export interface DeenDayRules {
  /** Between Fajr and Maghrib of a fasting day. */
  isFastingAt: (at: Date) => boolean;
  /** The same time, or the end of the prayer's quiet minutes when it falls inside them. */
  afterPrayer: (at: Date) => Date;
}

export async function getDeenDayRules(): Promise<DeenDayRules> {
  const [settings, ramadan, fasting] = await Promise.all([
    getDeenSettings(),
    getRamadanState(),
    getFastingState(),
  ]);
  const cache = new Map<string, PrayerSchedule>();
  const scheduleOn = (isoDate: string) => {
    const known = cache.get(isoDate) ?? scheduleFor(settings, isoDate);
    cache.set(isoDate, known);
    return known;
  };

  return {
    isFastingAt: (at) => {
      const isoDate = toLocalISO(at);
      if (!isFastingDay(settings, ramadan, fasting, isoDate)) return false;
      const { fajr, maghrib } = scheduleOn(isoDate).times;
      return at >= fajr && at < maghrib;
    },
    afterPrayer: (at) => {
      if (!settings.muslimModeEnabled || !settings.quietPhoneEnabled || settings.excusedDaysEnabled) {
        return at;
      }
      const isoDate = toLocalISO(at);
      const quietMs = (settings.quietPhoneMinutes || 10) * 60_000;
      const starts = [
        ...Object.values(scheduleOn(isoDate).times),
        scheduleOn(addCalendarDays(isoDate, -1)).times.isha,
      ];
      const prayer = starts.find((t) => at >= t && at.getTime() < t.getTime() + quietMs);
      return prayer ? new Date(prayer.getTime() + quietMs) : at;
    },
  };
}
