/**
 * Moves linked habits (see `habitLink`) forward to match what was logged today.
 * It only reacts to new activity, so a habit the user unticks by hand stays unticked.
 */

import { addCalendarDays, todayISO } from "@/lib/dateUtils";
import { getCurrentFirebaseUser } from "@/lib/firebase";
import {
  getDeepWorkSessions,
  getDetoxEnabled,
  getMode,
  getTodayHabits,
  SavePendingError,
  setHabitSteps,
} from "@/lib/firestoreDatabase";
import {
  habitSource,
  namedBedtime,
  namedPrayers,
  namedSleepMinutes,
  namedSteps,
  quranPagesPerStep,
  type HabitSource,
} from "@/lib/habitLink";
import {
  getAllSleepLogs,
  getAllWorkouts,
  getGoalsOrDefaults,
  getStepDay,
  getWaterLogsForDate,
  nightOf,
} from "@/lib/health/healthStorage";
import {
  getDailyPrayerRecord,
  getQuranState,
  hydrateSpiritualFromCloudIfEmpty,
} from "@/lib/spiritual/spiritualStorage";
import type { PrayerName } from "@/lib/spiritual/types";
import Storage from "@/lib/userScopedStorage";

const ALL_PRAYERS = 5;
const GLASS_ML = 250;

/** How far today's log takes a habit, in its own steps. */
async function loggedSteps(
  source: HabitSource,
  name: string,
  target: number,
  day: string,
): Promise<number> {
  switch (source) {
    case "prayer": {
      const { prayers } = await getDailyPrayerRecord(day);
      const prayed = (Object.keys(prayers) as PrayerName[]).filter(
        (p) => prayers[p] && prayers[p]?.status !== "missed",
      );
      const named = namedPrayers(name);
      if (named.length > 0) {
        const done = named.filter((p) => prayed.includes(p)).length;
        return done === named.length ? target : Math.min(done, target - 1);
      }
      // A "Namaz" habit without a count means all five
      if (target < ALL_PRAYERS) return prayed.length >= ALL_PRAYERS ? target : 0;
      return prayed.length;
    }
    case "quran":
      return Math.floor(
        ((await getQuranState()).pagesByDate[day] ?? 0) / quranPagesPerStep(name),
      );
    case "workout":
      return (await getAllWorkouts()).filter((w) => w.localDate === day).length;
    case "steps": {
      const [{ steps }, { stepsGoal }] = await Promise.all([getStepDay(day), getGoalsOrDefaults()]);
      return steps >= (namedSteps(name) ?? stepsGoal) ? target : 0;
    }
    case "walk":
      return (await getAllWorkouts()).filter(
        (w) => w.localDate === day && (w.type === "walk" || w.type === "run"),
      ).length;
    case "sleep": {
      const slept = (await getAllSleepLogs()).filter((s) => s.wakeDate === day);
      const minutes = slept.reduce((sum, s) => sum + s.durationMin, 0);
      return minutes >= namedSleepMinutes(name)! ? target : 0;
    }
    case "bedtime": {
      const inTime = (await getAllSleepLogs()).some((s) => {
        if (nightOf(s.sleptAt) !== day) return false;
        const at = new Date(s.sleptAt);
        const minute = at.getHours() * 60 + at.getMinutes();
        const evening = minute < 6 * 60 ? minute + 1440 : minute;
        return evening >= 18 * 60 && evening <= namedBedtime(name)!;
      });
      return inTime ? target : 0;
    }
    case "focus":
      return (await getDeepWorkSessions(day)).filter((s) => s.status === "completed").length;
    case "water": {
      const ml = (await getWaterLogsForDate(day)).reduce((sum, w) => sum + w.ml, 0);
      const glasses = Math.floor(ml / GLASS_ML);
      return target === 1 ? (glasses >= 8 ? 1 : 0) : glasses;
    }
  }
}

/**
 * Returns true when a habit changed. `takeBack` is for when a log was removed; otherwise a
 * shorter log is left alone, because a new phone may not have the whole log yet.
 */
export function autoTickHabits(day: string = todayISO(), takeBack = false): Promise<boolean> {
  // One at a time: each run reads the log afresh, so an older count can't land last
  const run = running.then(() => tickOrKeep(day, takeBack));
  running = run.then(retryWaiting).catch(() => {});
  return run;
}

let running: Promise<unknown> = Promise.resolve();

/** Days whose habits could not be read (no internet), so a late-night log still ticks tomorrow. */
const WAITING_KEY = "habit_ticks_waiting_v1";
const WAIT_DAYS = 7;

async function readWaiting(): Promise<Record<string, boolean>> {
  try {
    return JSON.parse((await Storage.getItem(WAITING_KEY)) ?? "{}");
  } catch {
    return {};
  }
}

async function tickOrKeep(day: string, takeBack: boolean): Promise<boolean> {
  const wasRemoved = (await readWaiting())[day] ?? false;
  try {
    const changed = await tickFromLogs(day, takeBack || wasRemoved);
    const waiting = await readWaiting();
    if (day in waiting) {
      delete waiting[day];
      await Storage.setItem(WAITING_KEY, JSON.stringify(waiting));
    }
    return changed;
  } catch (e) {
    const waiting = await readWaiting();
    waiting[day] = takeBack || wasRemoved;
    await Storage.setItem(WAITING_KEY, JSON.stringify(waiting));
    throw e;
  }
}

async function retryWaiting(): Promise<void> {
  const oldest = addCalendarDays(todayISO(), -WAIT_DAYS);
  for (const [day, takeBack] of Object.entries(await readWaiting())) {
    if (day < oldest) {
      const waiting = await readWaiting();
      delete waiting[day];
      await Storage.setItem(WAITING_KEY, JSON.stringify(waiting));
    } else if (await tickOrKeep(day, takeBack)) {
      listeners.forEach((listener) => listener());
    }
  }
}

async function tickFromLogs(day: string, takeBack: boolean): Promise<boolean> {
  if (!getCurrentFirebaseUser()) return false;
  await hydrateSpiritualFromCloudIfEmpty();
  const [mode, detox] = await Promise.all([getMode(), getDetoxEnabled()]);
  const habits = await getTodayHabits(mode, detox, false, day);
  let changed = false;
  for (const habit of habits) {
    const source = habitSource(habit.name);
    if (!source) continue;
    const target = Math.max(1, habit.targetPerDay ?? 1);
    const logged = Math.min(target, await loggedSteps(source, habit.name, target, day));
    const before = habit.autoSteps ?? 0;
    if (logged === before || (logged < before && !takeBack)) continue;
    const saved = await setHabitSteps(habit.id, day, mode, ({ steps, autoSteps }) => {
      if (logged === autoSteps) return null;
      if (logged < autoSteps && !takeBack) return null;
      if (logged > autoSteps) return { steps: Math.max(steps, logged), autoSteps: logged };
      // Something was removed from the log: follow it, unless the user counted further by hand
      return { steps: steps === autoSteps ? logged : steps, autoSteps: logged };
    }).catch((e) => {
      // Offline: it is already counted on this phone and will be sent later
      if (e instanceof SavePendingError) return true;
      throw e;
    });
    changed = changed || saved;
  }
  return changed;
}

const listeners = new Set<() => void>();

/** Runs `listener` after a log ticked a habit, so an open screen can show it. */
export function onHabitsAutoTicked(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Call after something was logged. Never gets in the way of saving the log itself. */
export function autoTickSoon(day?: string, takeBack = false): void {
  autoTickHabits(day, takeBack)
    .then((changed) => {
      if (changed) listeners.forEach((listener) => listener());
    })
    .catch((e) => console.warn("Linked habits were not updated:", e));
}
