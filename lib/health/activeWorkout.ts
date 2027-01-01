/**
 * The workout that is running. Kept as clock times, not as a counter, so it goes on while the
 * phone is locked and is still there when the app was closed.
 */

import { toLocalISO } from "@/lib/dateUtils";
import Storage from "@/lib/userScopedStorage";
import { calculateWorkoutKcal } from "./calculations";
import { getGoalsOrDefaults, makeId, saveWorkoutRecord } from "./healthStorage";
import type { WorkoutRecord, WorkoutType } from "./types";

const KEY = "@detox_hp_active_workout_v1";
/** Longer than this, "Finish" was most likely forgotten. */
export const MAX_WORKOUT_MIN = 240;

export interface ActiveWorkout {
  type: WorkoutType;
  startedAt: string; // ISO
  /** Time before the last pause. */
  doneMs: number;
  /** Null while paused. */
  runningSince: number | null;
}

export async function getActiveWorkout(): Promise<ActiveWorkout | null> {
  const raw = await Storage.getItem(KEY);
  return raw ? (JSON.parse(raw) as ActiveWorkout) : null;
}

export async function setActiveWorkout(workout: ActiveWorkout | null): Promise<void> {
  if (workout) await Storage.setItem(KEY, JSON.stringify(workout));
  else await Storage.removeItem(KEY);
}

export const startWorkout = (type: WorkoutType, now = Date.now()): ActiveWorkout => ({
  type,
  startedAt: new Date(now).toISOString(),
  doneMs: 0,
  runningSince: now,
});

export function workoutMs(w: ActiveWorkout, now = Date.now()): number {
  const ms = w.doneMs + (w.runningSince === null ? 0 : Math.max(0, now - w.runningSince));
  return Math.min(ms, MAX_WORKOUT_MIN * 60_000);
}

export const pauseOrResume = (w: ActiveWorkout, now = Date.now()): ActiveWorkout =>
  w.runningSince === null
    ? { ...w, runningSince: now }
    : { ...w, doneMs: workoutMs(w, now), runningSince: null };

/** Saves a finished workout on the day it started. */
export async function logWorkout(
  type: WorkoutType,
  minutes: number,
  startedAt: string,
): Promise<WorkoutRecord> {
  const { weightKg } = await getGoalsOrDefaults();
  const start = new Date(startedAt);
  return saveWorkoutRecord({
    id: makeId("wo"),
    type,
    startedAt,
    endedAt: new Date(start.getTime() + minutes * 60_000).toISOString(),
    localDate: toLocalISO(start),
    minutes,
    kcal: Math.max(1, calculateWorkoutKcal(type, weightKg, minutes)),
  });
}
