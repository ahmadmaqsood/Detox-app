/**
 * Astronomical Prayer Times, Hijri Date, Qibla Bearing & Distance Engine.
 * 100% pure TypeScript — works completely offline with zero external API calls.
 */

import { addCalendarDays } from "@/lib/dateUtils";
import { CITIES_CATALOG, findMethodById } from "./spiritualCatalog";
import type {
  ActivePrayerWindow,
  AsrJuristic,
  CalculationMethodId,
  PrayerName,
  PrayerSchedule,
} from "./types";

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const KAABA_LAT = 21.422487;
const KAABA_LNG = 39.826206;

function dsin(d: number): number {
  return Math.sin(d * DEG2RAD);
}
function dcos(d: number): number {
  return Math.cos(d * DEG2RAD);
}
function dtan(d: number): number {
  return Math.tan(d * DEG2RAD);
}
function darcsin(x: number): number {
  return Math.asin(Math.max(-1, Math.min(1, x))) * RAD2DEG;
}
function darccos(x: number): number {
  return Math.acos(Math.max(-1, Math.min(1, x))) * RAD2DEG;
}
function darctan2(y: number, x: number): number {
  return Math.atan2(y, x) * RAD2DEG;
}
function darccot(x: number): number {
  return Math.atan(1 / x) * RAD2DEG;
}
function fixAngle(a: number): number {
  return ((a % 360) + 360) % 360;
}
function fixHour(h: number): number {
  return ((h % 24) + 24) % 24;
}

function julianDate(year: number, month: number, day: number): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + B - 1524.5;
}

function sunPosition(jd: number): { decl: number; eqt: number } {
  const D = jd - 2451545.0;
  const g = fixAngle(357.529 + 0.98560028 * D);
  const q = fixAngle(280.459 + 0.98564736 * D);
  const L = fixAngle(q + 1.915 * dsin(g) + 0.02 * dsin(2 * g));
  const e = 23.439 - 0.00000036 * D;
  const RA = darctan2(dcos(e) * dsin(L), dcos(L)) / 15;
  const eqt = q / 15 - fixHour(RA);
  const decl = darcsin(dsin(e) * dsin(L));
  return { decl, eqt };
}

function sunAngleTime(
  angleDeg: number,
  lat: number,
  decl: number,
  midDay: number,
  direction: "ccw" | "cw",
): number {
  const cosH =
    (-dsin(angleDeg) - dsin(lat) * dsin(decl)) / (dcos(lat) * dcos(decl));
  const clamped = Math.max(-0.9999, Math.min(0.9999, cosH));
  const t = darccos(clamped) / 15;
  return midDay + (direction === "ccw" ? -t : t);
}

function asrTime(factor: 1 | 2, lat: number, decl: number, midDay: number): number {
  const angle = -darccot(factor + dtan(Math.abs(lat - decl)));
  return sunAngleTime(angle, lat, decl, midDay, "cw");
}

function hoursToDate(isoDate: string, hoursFloat: number): Date {
  const [y, m, d] = isoDate.split("-").map(Number);
  // Isha can fall after midnight; it then belongs to the next calendar day
  return new Date(y, m - 1, d, 0, Math.round(hoursFloat * 60), 0, 0);
}

export function formatTime12h(date: Date): string {
  let h = date.getHours();
  const min = String(date.getMinutes()).padStart(2, "0");
  const suffix = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}:${min} ${suffix}`;
}

export function formatTimeShort(date: Date): string {
  const h = date.getHours() % 12 || 12;
  const min = String(date.getMinutes()).padStart(2, "0");
  return `${h}:${min}`;
}

const offsetCache = new Map<string, number>();

/** The city's clock on that day, so summer time is followed. `fallback` covers unknown places. */
function utcOffsetHours(lat: number, lng: number, isoDate: string, fallback: number): number {
  const timeZone = CITIES_CATALOG.find((c) => c.lat === lat && c.lng === lng)?.timeZone;
  if (!timeZone) return fallback;
  const cacheKey = `${timeZone}_${isoDate}`;
  const cached = offsetCache.get(cacheKey);
  if (cached !== undefined) return cached;
  let offset = fallback;
  try {
    const [y, m, d] = isoDate.split("-").map(Number);
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      hour12: false,
    }).formatToParts(new Date(Date.UTC(y, m - 1, d, 12)));
    const part = (type: string) => Number(parts.find((x) => x.type === type)?.value);
    const hours = (part("day") - d) * 24 + (part("hour") % 24) + part("minute") / 60 - 12;
    if (Number.isFinite(hours) && Math.abs(hours) <= 14) offset = hours;
  } catch {
    // no time zone data on this phone: keep the standard offset
  }
  offsetCache.set(cacheKey, offset);
  return offset;
}

/**
 * Computes accurate local prayer times for any date, coordinates, calculation method, and Asr juristic setting.
 */
export function computePrayerSchedule(params: {
  isoDate: string;
  lat: number;
  lng: number;
  timezoneOffsetHours: number;
  methodId: CalculationMethodId;
  asrJuristic: AsrJuristic;
  /** Minutes to add to each prayer, to match the user's masjid. */
  adjustMin?: Partial<Record<PrayerName, number>>;
}): PrayerSchedule {
  const { isoDate, lat, lng, methodId, asrJuristic } = params;
  const offsetHours = utcOffsetHours(lat, lng, isoDate, params.timezoneOffsetHours);
  const [y, m, d] = isoDate.split("-").map(Number);
  const method = findMethodById(methodId);

  const jd = julianDate(y, m, d) - lng / (15 * 24);
  const { decl, eqt } = sunPosition(jd + 0.5);
  const midDay = fixHour(12 - eqt) + offsetHours - lng / 15;

  const sunriseAngle = 0.833;
  const rawFajrH = sunAngleTime(method.fajrAngle, lat, decl, midDay, "ccw");
  const sunriseH = sunAngleTime(sunriseAngle, lat, decl, midDay, "ccw");
  const dhuhrH = midDay + 2 / 60; // 2-minute zenith precaution
  const asrFactor: 1 | 2 = asrJuristic === "hanafi" ? 2 : 1;
  const asrH = asrTime(asrFactor, lat, decl, midDay);
  const maghribH = method.maghribAngle
    ? sunAngleTime(method.maghribAngle, lat, decl, midDay, "cw")
    : sunAngleTime(sunriseAngle, lat, decl, midDay, "cw") + 1 / 60;
  // Far north the summer sky never gets fully dark: Fajr and Isha then use a seventh of the night
  const nightShare =
    Math.abs(lat) > 48
      ? (24 - (sunAngleTime(sunriseAngle, lat, decl, midDay, "cw") - sunriseH)) / 7
      : 12;
  const fajrH = Math.max(rawFajrH, sunriseH - nightShare);
  const ishaH =
    method.ishaAngle > 0
      ? Math.min(
          sunAngleTime(method.ishaAngle, lat, decl, midDay, "cw"),
          maghribH + nightShare,
        )
      : maghribH + (method.ishaIntervalMin ?? 90) / 60;

  const timeOf = (prayer: PrayerName, hours: number) =>
    hoursToDate(isoDate, hours + (params.adjustMin?.[prayer] ?? 0) / 60);
  const times: Record<PrayerName, Date> = {
    fajr: timeOf("fajr", fajrH),
    dhuhr: timeOf("dhuhr", dhuhrH),
    asr: timeOf("asr", asrH),
    maghrib: timeOf("maghrib", maghribH),
    isha: timeOf("isha", ishaH),
  };
  const sunrise = hoursToDate(isoDate, sunriseH);

  return {
    date: isoDate,
    times,
    sunrise,
    formatted: {
      fajr: formatTime12h(times.fajr),
      dhuhr: formatTime12h(times.dhuhr),
      asr: formatTime12h(times.asr),
      maghrib: formatTime12h(times.maghrib),
      isha: formatTime12h(times.isha),
    },
    formattedShort: {
      fajr: formatTimeShort(times.fajr),
      dhuhr: formatTimeShort(times.dhuhr),
      asr: formatTimeShort(times.asr),
      maghrib: formatTimeShort(times.maghrib),
      isha: formatTimeShort(times.isha),
    },
    sunriseFormatted: formatTime12h(sunrise),
  };
}

/** Which day's prayers `now` belongs to: until Fajr it is still last night's Isha. */
export function prayerDayIso(schedule: PrayerSchedule, now: Date = new Date()): string {
  return now.getTime() < schedule.times.fajr.getTime()
    ? addCalendarDays(schedule.date, -1)
    : schedule.date;
}

/**
 * Determines which prayer window is currently active, next prayer, countdown minutes,
 * and solar progress (0..1) along the sky arc.
 */
export function getActivePrayerWindow(
  schedule: PrayerSchedule,
  tomorrowSchedule: PrayerSchedule,
  now: Date = new Date(),
): ActivePrayerWindow {
  const t = now.getTime();
  const { fajr, dhuhr, asr, maghrib, isha } = schedule.times;
  const sunrise = schedule.sunrise;

  // Solar arc progress from Fajr (0.05) to Maghrib (0.95)
  const daySpan = Math.max(1, maghrib.getTime() - fajr.getTime());
  const rawProgress = (t - fajr.getTime()) / daySpan;
  const sunProgress = Math.max(0.06, Math.min(0.94, rawProgress));
  const isNight = t < fajr.getTime() || t >= maghrib.getTime();

  if (t < fajr.getTime()) {
    return {
      currentPrayer: "isha",
      scenePrayer: "isha",
      nextPrayer: "fajr",
      nextPrayerTime: fajr,
      windowEndTime: fajr,
      endLabel: "Fajr",
      isBetweenSunriseAndDhuhr: false,
      minutesRemaining: Math.max(1, Math.ceil((fajr.getTime() - t) / 60000)),
      sunProgress: 0.06,
      isNight: true,
    };
  }
  if (t < sunrise.getTime()) {
    return {
      currentPrayer: "fajr",
      scenePrayer: "fajr",
      nextPrayer: "dhuhr",
      nextPrayerTime: dhuhr,
      windowEndTime: sunrise,
      endLabel: "Sunrise",
      isBetweenSunriseAndDhuhr: false,
      minutesRemaining: Math.max(1, Math.ceil((sunrise.getTime() - t) / 60000)),
      sunProgress,
      isNight: false,
    };
  }
  if (t < dhuhr.getTime()) {
    return {
      currentPrayer: "fajr",
      scenePrayer: "dhuhr",
      nextPrayer: "dhuhr",
      nextPrayerTime: dhuhr,
      windowEndTime: dhuhr,
      endLabel: "Dhuhr",
      isBetweenSunriseAndDhuhr: true,
      minutesRemaining: Math.max(1, Math.ceil((dhuhr.getTime() - t) / 60000)),
      sunProgress,
      isNight: false,
    };
  }
  if (t < asr.getTime()) {
    return {
      currentPrayer: "dhuhr",
      scenePrayer: "dhuhr",
      nextPrayer: "asr",
      nextPrayerTime: asr,
      windowEndTime: asr,
      endLabel: "Asr",
      isBetweenSunriseAndDhuhr: false,
      minutesRemaining: Math.max(1, Math.ceil((asr.getTime() - t) / 60000)),
      sunProgress,
      isNight: false,
    };
  }
  if (t < maghrib.getTime()) {
    return {
      currentPrayer: "asr",
      scenePrayer: "asr",
      nextPrayer: "maghrib",
      nextPrayerTime: maghrib,
      windowEndTime: maghrib,
      endLabel: "Maghrib",
      isBetweenSunriseAndDhuhr: false,
      minutesRemaining: Math.max(1, Math.ceil((maghrib.getTime() - t) / 60000)),
      sunProgress,
      isNight: false,
    };
  }
  if (t < isha.getTime()) {
    return {
      currentPrayer: "maghrib",
      scenePrayer: "maghrib",
      nextPrayer: "isha",
      nextPrayerTime: isha,
      windowEndTime: isha,
      endLabel: "Isha",
      isBetweenSunriseAndDhuhr: false,
      minutesRemaining: Math.max(1, Math.ceil((isha.getTime() - t) / 60000)),
      sunProgress: 0.94,
      isNight: true,
    };
  }

  return {
    currentPrayer: "isha",
    scenePrayer: "isha",
    nextPrayer: "fajr",
    nextPrayerTime: tomorrowSchedule.times.fajr,
    windowEndTime: tomorrowSchedule.times.fajr,
    endLabel: "Fajr",
    isBetweenSunriseAndDhuhr: false,
    minutesRemaining: Math.max(
      1,
      Math.ceil((tomorrowSchedule.times.fajr.getTime() - t) / 60000),
    ),
    sunProgress: 0.94,
    isNight: true,
  };
}

// ─── Qibla Bearing & Haversine Distance ───────────────────────

/**
 * Where the top of a flat phone points (0..360 clockwise from true north), from the
 * magnetometer. `declination` is how far magnetic north is east of true north there.
 */
export function compassHeading(x: number, y: number, declination = 0): number {
  return fixAngle(Math.atan2(-x, y) * RAD2DEG + declination);
}

export interface QiblaInfo {
  bearingDeg: number; // 0..360 clockwise from North
  cardinal: string; // e.g. "west", "south-west"
  distanceKm: number;
}

export function computeQiblaInfo(lat: number, lng: number): QiblaInfo {
  const phi1 = lat * DEG2RAD;
  const phi2 = KAABA_LAT * DEG2RAD;
  const dLambda = (KAABA_LNG - lng) * DEG2RAD;

  const y = Math.sin(dLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);
  const bearingDeg = Math.round(fixAngle(Math.atan2(y, x) * RAD2DEG));

  // Haversine distance
  const R = 6371;
  const dPhi = (KAABA_LAT - lat) * DEG2RAD;
  const a =
    Math.sin(dPhi / 2) ** 2 +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLambda / 2) ** 2;
  const distanceKm = Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));

  const dirs = [
    "north",
    "north-east",
    "east",
    "south-east",
    "south",
    "south-west",
    "west",
    "north-west",
  ];
  const cardinal = dirs[Math.round(bearingDeg / 45) % 8];

  return { bearingDeg, cardinal, distanceKm };
}

// ─── Hijri Calendar Conversion (Kuwaiti Algorithmic, offset-aware) ─

export const HIJRI_MONTHS = [
  "Muharram",
  "Safar",
  "Rabi al-Awwal",
  "Rabi al-Thani",
  "Jumada al-Awwal",
  "Jumada al-Thani",
  "Rajab",
  "Sha'ban",
  "Ramadan",
  "Shawwal",
  "Dhu al-Qi'dah",
  "Dhu al-Hijjah",
] as const;

export interface HijriDateInfo {
  day: number;
  month: number; // 1..12 (9 = Ramadan)
  monthName: string;
  year: number;
  formatted: string; // e.g. "18 Rajab 1448"
  shortFormatted: string; // e.g. "18 Rajab"
}

export function gregorianToHijri(isoDate: string, offsetDays: number = 0): HijriDateInfo {
  const shiftedIso = offsetDays !== 0 ? addCalendarDays(isoDate, offsetDays) : isoDate;
  const [y, m, d] = shiftedIso.split("-").map(Number);

  // Tabular Islamic calendar (civil/Kuwaiti) — reliable offline across all platforms
  const jd = Math.floor(julianDate(y, m, d) + 0.5);
  let l = jd - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  l = l - 10631 * n + 354;
  const j =
    Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) +
    Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
  l =
    l -
    Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
    Math.floor(j / 16) * Math.floor((15238 * j) / 43) +
    29;
  const hMonth = Math.floor((24 * l) / 709);
  const hDay = l - Math.floor((709 * hMonth) / 24);
  const hYear = 30 * n + j - 30;
  const monthIdx = Math.max(0, Math.min(11, hMonth - 1));
  const monthName = HIJRI_MONTHS[monthIdx];

  return {
    day: hDay,
    month: monthIdx + 1,
    monthName,
    year: hYear,
    formatted: `${hDay} ${monthName} ${hYear}`,
    shortFormatted: `${hDay} ${monthName}`,
  };
}

/**
 * Estimates days until the next 1 Ramadan (or 0 if currently in Ramadan),
 * plus expected Gregorian start date and Eid date.
 */
export interface RamadanTimingInfo {
  isCurrentlyRamadan: boolean;
  currentRamadanDay: number; // 1..30 when in Ramadan, else 0
  daysUntilRamadan: number;
  targetHijriYear: number;
  expectedStartIso: string;
  expectedEidIso: string;
}

export function computeRamadanTiming(
  todayDateIso: string,
  hijriOffsetDays: number = 0,
  confirmedStartIso: string | null = null,
): RamadanTimingInfo {
  const hijriToday = gregorianToHijri(todayDateIso, hijriOffsetDays);

  let confirmedJustEnded = false;

  if (confirmedStartIso) {
    const [sy, sm, sd] = confirmedStartIso.split("-").map(Number);
    const [ty, tm, td] = todayDateIso.split("-").map(Number);
    const startMs = new Date(sy, sm - 1, sd).getTime();
    const todayMs = new Date(ty, tm - 1, td).getTime();
    const diffDays = Math.round((todayMs - startMs) / 86400000);
    if (diffDays >= 0 && diffDays < 30) {
      return {
        isCurrentlyRamadan: true,
        currentRamadanDay: diffDays + 1,
        daysUntilRamadan: 0,
        targetHijriYear: hijriToday.year,
        expectedStartIso: confirmedStartIso,
        expectedEidIso: addCalendarDays(confirmedStartIso, 30),
      };
    }
    if (diffDays < 0 && diffDays >= -3) {
      // The moon was sighted this evening: the first fast is tomorrow
      return {
        isCurrentlyRamadan: false,
        currentRamadanDay: 0,
        daysUntilRamadan: -diffDays,
        targetHijriYear: gregorianToHijri(addCalendarDays(confirmedStartIso, 5), hijriOffsetDays).year,
        expectedStartIso: confirmedStartIso,
        expectedEidIso: addCalendarDays(confirmedStartIso, 30),
      };
    }
    // The confirmed month is over, even if the calendar is a day behind
    confirmedJustEnded = diffDays >= 30 && diffDays < 60;
  }

  if (hijriToday.month === 9 && !confirmedJustEnded) {
    const startIso = addCalendarDays(todayDateIso, -(hijriToday.day - 1));
    return {
      isCurrentlyRamadan: true,
      currentRamadanDay: Math.min(30, hijriToday.day),
      daysUntilRamadan: 0,
      targetHijriYear: hijriToday.year,
      expectedStartIso: startIso,
      expectedEidIso: addCalendarDays(startIso, 30),
    };
  }

  // Walk forward up to 360 days to find exact next 1 Ramadan under same Hijri offset
  for (let delta = 1; delta <= 360; delta++) {
    const candidate = addCalendarDays(todayDateIso, delta);
    const h = gregorianToHijri(candidate, hijriOffsetDays);
    if (h.month === 9 && h.day === 1) {
      return {
        isCurrentlyRamadan: false,
        currentRamadanDay: 0,
        daysUntilRamadan: delta,
        targetHijriYear: h.year,
        expectedStartIso: candidate,
        expectedEidIso: addCalendarDays(candidate, 30),
      };
    }
  }

  // Fallback safeguard
  const fallbackStart = addCalendarDays(todayDateIso, 43);
  return {
    isCurrentlyRamadan: false,
    currentRamadanDay: 0,
    daysUntilRamadan: 43,
    targetHijriYear: hijriToday.year + (hijriToday.month > 9 ? 1 : 0),
    expectedStartIso: fallbackStart,
    expectedEidIso: addCalendarDays(fallbackStart, 30),
  };
}

/** The Hijri year whose Ramadan we are tracking. It stays on the past one until Dhu al-Hijjah. */
export function ramadanSeasonYear(todayDateIso: string): number {
  const h = gregorianToHijri(todayDateIso);
  return h.month === 12 ? h.year + 1 : h.year;
}

/**
 * Like `computeRamadanTiming`, but in the weeks after Eid it keeps the Ramadan that just
 * ended, for the screens that look back (30 fasts, Eid, Shawwal).
 */
export function ramadanSeason(
  todayDateIso: string,
  hijriOffsetDays: number = 0,
  confirmedStartIso: string | null = null,
): RamadanTimingInfo {
  const timing = computeRamadanTiming(todayDateIso, hijriOffsetDays, confirmedStartIso);
  if (timing.isCurrentlyRamadan) return timing;
  const back = (startIso: string): RamadanTimingInfo => ({
    ...timing,
    expectedStartIso: startIso,
    expectedEidIso: addCalendarDays(startIso, 30),
  });
  if (
    confirmedStartIso &&
    confirmedStartIso <= todayDateIso &&
    confirmedStartIso > addCalendarDays(todayDateIso, -89)
  ) {
    return back(confirmedStartIso);
  }
  const { month } = gregorianToHijri(todayDateIso, hijriOffsetDays);
  if (month !== 10 && month !== 11) return timing;
  for (let ago = 29; ago < 95; ago++) {
    const day = addCalendarDays(todayDateIso, -ago);
    const h = gregorianToHijri(day, hijriOffsetDays);
    if (h.month === 9 && h.day === 1) return back(day);
  }
  return timing;
}

/**
 * Formats an ISO date nicely, e.g. "Monday, 28 December" or "9 February 2027".
 */
const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export function formatReadableDate(isoDate: string, includeYear = false): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const wd = WEEKDAY_NAMES[dt.getDay()];
  const mn = MONTH_NAMES[dt.getMonth()];
  return includeYear ? `${wd}, ${d} ${mn} ${y}` : `${wd}, ${d} ${mn}`;
}

export function formatDayMonth(isoDate: string, includeYear = false): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const mn = MONTH_NAMES[(m || 1) - 1] ?? "January";
  return includeYear ? `${d} ${mn} ${y}` : `${d} ${mn}`;
}

export function formatShortDayMonth(isoDate: string): string {
  const [, m, d] = isoDate.split("-").map(Number);
  const mn = MONTH_SHORT[(m || 1) - 1] ?? "Jan";
  return `${d} ${mn}`;
}

export function getNextWeekdayIso(todayDateIso: string, targetJsDay: number): string {
  const [y, m, d] = todayDateIso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const current = dt.getDay();
  let diff = (targetJsDay - current + 7) % 7;
  if (diff === 0) diff = 7;
  return addCalendarDays(todayDateIso, diff);
}

