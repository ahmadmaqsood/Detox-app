/**
 * Brings the phone's own step count into Fitness.
 *
 * iPhone answers "how many steps between these times". Android only has a counter that runs
 * since the phone was started, read through `modules/step-counter`; the difference with the
 * last reading is what was walked since, also while the app was closed.
 */

import { requireOptionalNativeModule } from "expo";
import { Pedometer } from "expo-sensors";
import { Platform } from "react-native";

import { addCalendarDays, toLocalISO, todayISO } from "@/lib/dateUtils";
import { saveSensorSteps } from "@/lib/health/healthStorage";
import Storage from "@/lib/userScopedStorage";

export type StepCounting = "on" | "off" | "blocked" | "unavailable";

const LAST_READ_KEY = "@detox_step_counter_v1";

const androidCounter = () =>
  requireOptionalNativeModule<{ readTotal(): Promise<number | null> }>("StepCounter");

export async function getStepCounting(): Promise<StepCounting> {
  if (Platform.OS === "web") return "unavailable";
  try {
    if (Platform.OS === "android" && !androidCounter()) return "unavailable";
    if (!(await Pedometer.isAvailableAsync())) return "unavailable";
    const { granted, canAskAgain } = await Pedometer.getPermissionsAsync();
    return granted ? "on" : canAskAgain ? "off" : "blocked";
  } catch {
    return "unavailable";
  }
}

export async function turnOnStepCounting(): Promise<StepCounting> {
  if ((await getStepCounting()) !== "off") return getStepCounting();
  await Pedometer.requestPermissionsAsync();
  await syncPedometerSensorSteps();
  return getStepCounting();
}

let running: Promise<unknown> = Promise.resolve();

/** Never asks for permission by itself. One at a time, so no step is counted twice. */
export function syncPedometerSensorSteps(): Promise<void> {
  const run = running.then(sync, sync);
  running = run.catch(() => {});
  return run;
}

async function sync(): Promise<void> {
  if ((await getStepCounting()) !== "on") return;
  if (Platform.OS === "ios") await readIphone();
  else await readAndroid();
}

/** iPhone keeps a week of steps. Yesterday too, for what was walked after the last visit. */
async function readIphone(): Promise<void> {
  const today = todayISO();
  for (const date of [addCalendarDays(today, -1), today]) {
    const hourly = await Promise.all(
      Array.from({ length: 24 }, async (_, hour) => {
        const from = new Date(`${date}T00:00:00`);
        from.setHours(hour);
        const to = new Date(from.getTime() + 3600_000);
        if (from.getTime() >= Date.now()) return 0;
        return (await Pedometer.getStepCountAsync(from, to)).steps;
      }),
    );
    await saveSensorSteps(date, () => hourly);
  }
}

async function readAndroid(): Promise<void> {
  const total = await androidCounter()?.readTotal();
  if (total == null) return;
  const now = Date.now();
  const raw = await Storage.getItem(LAST_READ_KEY);
  const last: { total: number; at: number } | null = raw ? JSON.parse(raw) : null;
  await Storage.setItem(LAST_READ_KEY, JSON.stringify({ total, at: now }));
  if (!last) return; // counting starts now
  // Restarting the phone sets its counter back to zero
  const walked = total >= last.total ? total - last.total : total;
  if (walked <= 0) return;
  for (const [date, hourly] of spreadSteps(walked, last.at, now)) {
    await saveSensorSteps(date, (before) => before.map((n, h) => n + hourly[h]));
  }
}

/** Divides steps over the hours they were walked in. Nights only count when nothing else fits. */
export function spreadSteps(steps: number, from: number, to: number): Map<string, number[]> {
  const parts: { date: string; hour: number; ms: number }[] = [];
  for (let at = from; at < to; ) {
    const d = new Date(at);
    const end = new Date(at);
    end.setHours(d.getHours() + 1, 0, 0, 0);
    const until = Math.min(to, end.getTime());
    parts.push({ date: toLocalISO(d), hour: d.getHours(), ms: until - at });
    at = until;
  }
  const awake = parts.filter((p) => p.hour >= 6 && p.hour < 23);
  const used = awake.length > 0 ? awake : parts;
  const all = used.reduce((n, p) => n + p.ms, 0);
  const days = new Map<string, number[]>();
  let left = steps;
  used.forEach((p, i) => {
    const share = i === used.length - 1 ? left : Math.min(left, Math.round((steps * p.ms) / all));
    left -= share;
    const hourly = days.get(p.date) ?? Array.from({ length: 24 }, () => 0);
    hourly[p.hour] += share;
    days.set(p.date, hourly);
  });
  return days;
}
