/**
 * Water of a fasting night, from iftar to the next iftar. It is the same water log as in
 * Diet, so a glass tapped in either place shows in both, and the count goes on past midnight.
 */

import { addWaterLog, deleteWaterLog, getAllWaterLogs } from "@/lib/health/healthStorage";
import { addCalendarDays, todayISO } from "@/lib/dateUtils";
import { scheduleFor } from "./deenDayRules";
import type { DeenSettings } from "./types";

const GLASS_ML = 250;

async function nightLogs(settings: DeenSettings) {
  const today = todayISO();
  const maghrib = scheduleFor(settings, today).times.maghrib;
  const from =
    Date.now() >= maghrib.getTime()
      ? maghrib
      : scheduleFor(settings, addCalendarDays(today, -1)).times.maghrib;
  return (await getAllWaterLogs())
    .filter((w) => new Date(w.drunkAt).getTime() >= from.getTime())
    .sort((a, b) => b.drunkAt.localeCompare(a.drunkAt));
}

const glassesOf = (logs: { ml: number }[]) =>
  Math.round(logs.reduce((sum, w) => sum + w.ml, 0) / GLASS_ML);

export async function getNightGlasses(settings: DeenSettings): Promise<number> {
  return glassesOf(await nightLogs(settings));
}

let queue: Promise<unknown> = Promise.resolve();

/** Logs or takes back water until the night has `glasses`. Quick taps wait for each other. */
export function setNightGlasses(settings: DeenSettings, glasses: number): Promise<number> {
  const run = queue.then(async () => {
    let logs = await nightLogs(settings);
    while (logs.length && glassesOf(logs) > glasses) {
      await deleteWaterLog(logs[0].id);
      logs = logs.slice(1);
    }
    const missing = glasses - glassesOf(logs);
    if (missing > 0) await addWaterLog(missing * GLASS_ML);
    return glassesOf(await nightLogs(settings));
  });
  queue = run.catch(() => {});
  return run;
}
