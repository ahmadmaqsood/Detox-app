/**
 * Which part of the app a habit belongs to. Logging a prayer in Deen, a workout in Fitness,
 * a session in Focus or water in Diet moves the matching habit forward by itself.
 * Matched by name, so habits people type themselves are linked too. Pure TypeScript.
 */

import type { PrayerName } from "@/lib/spiritual/types";

export type HabitSource =
  | "prayer"
  | "quran"
  | "workout"
  | "focus"
  | "water"
  | "steps"
  | "walk"
  | "sleep"
  | "bedtime";

/** Where each source is logged, as shown to the user. */
export const HABIT_SOURCE_LABEL: Record<HabitSource, string> = {
  prayer: "Deen",
  quran: "Deen",
  workout: "Fitness",
  focus: "Focus",
  water: "Diet",
  steps: "Fitness",
  walk: "Fitness",
  sleep: "Fitness",
  bedtime: "Fitness",
};

const SINGLE_PRAYERS: [RegExp, PrayerName][] = [
  [/\bfaj[ae]?r\b/, "fajr"],
  [/\b(dhuhr|zuhr|zohar|zuhar)\b/, "dhuhr"],
  [/\basr\b/, "asr"],
  [/\bma[gh]+h?rib\b/, "maghrib"],
  [/\bisha\b/, "isha"],
];

/** The prayers a habit names ("Fajr and Isha"). Empty when it means all five. */
export function namedPrayers(name: string): PrayerName[] {
  const lower = name.toLowerCase();
  return SINGLE_PRAYERS.filter(([word]) => word.test(lower)).map(([, prayer]) => prayer);
}

/** Prayers that aren't one of the daily five, so logging those says nothing about them. */
const OTHER_PRAYERS =
  /\b(tahajj?ud|tahajud|taraweeh|taraweh|tarawih|witr|nafl|nafil|nawafil|duha|chasht|ishraq|awwabin|istikhara|jum+ah?|friday|eid|janazah?|for)\b/;

/** Pages one step of a Quran habit stands for: "Quran 2 pages", "Read a juz". */
export function quranPagesPerStep(name: string): number {
  const lower = name.toLowerCase();
  const pages = lower.match(/(\d+)\s*(pages?|safh\w*)/);
  if (pages) return Math.max(1, Math.min(604, Number(pages[1])));
  const juz = lower.match(/(\d+)?\s*\b(juz|para|sipara|siparah)\b/);
  return juz ? 20 * Math.max(1, Math.min(30, Number(juz[1] ?? 1))) : 1;
}

/** "8,000 steps" or "10k steps" -> the number. Null means the Fitness goal. */
export function namedSteps(name: string): number | null {
  const found = name.toLowerCase().match(/(\d[\d,.]*)\s*(k)?\s*steps\b/);
  if (!found) return null;
  const n = found[2] ? parseFloat(found[1]) * 1000 : Number(found[1].replace(/[,.]/g, ""));
  return n > 0 ? n : null;
}

/** "Sleep 8 hours" -> 480. */
export function namedSleepMinutes(name: string): number | null {
  const found = name.toLowerCase().match(/\bsleep\b.*?(\d+(?:\.\d+)?)\s*\+?\s*(?:h|hrs?|hours?)\b/);
  return found ? Math.round(Number(found[1]) * 60) : null;
}

/** "Sleep before 11 pm" -> minutes after midnight of that evening; past midnight is over 1440. */
export function namedBedtime(name: string): number | null {
  const found = name
    .toLowerCase()
    .match(/\b(?:sleep|bed)\b.*?\b(?:before|by)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/);
  if (!found) return null;
  const hour = Number(found[1]) % 12;
  const morning = found[3] ? found[3] === "am" : Number(found[1]) === 12 || Number(found[1]) < 6;
  return (hour + (morning ? 24 : 12)) * 60 + Number(found[2] ?? 0);
}

export function habitSource(name: string): HabitSource | null {
  const lower = name.toLowerCase();
  if (namedBedtime(name) !== null) return "bedtime";
  // "Read after Isha", "No gym today": the word isn't what the habit is about
  if (/\b(no|not|avoid|after|before)\b/.test(lower)) return null;
  if (/\b(quran|qur'an|tilawat)\b/.test(lower)) {
    return /\b(memori[sz]e|memori[sz]ing|hifz|listen|class)\b/.test(lower) ? null : "quran";
  }
  const five =
    /\b(namaz|salah|salat|prayers?)\b/.test(lower) ||
    /\bpray\b.*\b(5|five|on time)\b/.test(lower) ||
    namedPrayers(lower).length > 0;
  if (five) return OTHER_PRAYERS.test(lower) ? null : "prayer";
  if (/\b(gym|workout|exercise)\b/.test(lower)) return "workout";
  if (/\b(study|deep work|focus|focused)\b/.test(lower)) return "focus";
  if (/\bsteps\b/.test(lower)) return "steps";
  if (/\bwalk(ing)?\b/.test(lower)) return "walk";
  if (namedSleepMinutes(name) !== null) return "sleep";
  if (/\bwater\b/.test(lower) && !/\bplants?\b/.test(lower)) return "water";
  return null;
}
