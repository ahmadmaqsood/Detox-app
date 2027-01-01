/**
 * Keeps two phones on one account together: what is logged in Deen, Diet or Fitness on one
 * shows on the other while both are open.
 */

import { useEffect } from "react";

import { followHealthCloud } from "@/lib/health/healthStorage";
import { followSpiritualCloud } from "@/lib/spiritual/spiritualStorage";

type Area = "deen" | "health";

const listeners = new Set<(area: Area) => void>();
const timers: Partial<Record<Area, ReturnType<typeof setTimeout>>> = {};

/** Several records usually arrive together; screens and reminders refresh once. */
function announce(area: Area): void {
  clearTimeout(timers[area]);
  timers[area] = setTimeout(() => {
    listeners.forEach((listener) => listener(area));
    const rebuild =
      area === "deen"
        ? import("@/lib/spiritual/spiritualNotifications").then((m) => m.rebuildSpiritualNotifications())
        : import("@/lib/health/healthNotifications").then((m) => m.rebuildHealthNotifications());
    rebuild.catch(() => {});
  }, 400);
}

/** Call once per signed-in user. Returns the function that stops it. */
export function startLiveSync(uid: string): () => void {
  const stops = [
    followSpiritualCloud(uid, () => announce("deen")),
    followHealthCloud(uid, () => announce("health")),
  ];
  return () => stops.forEach((stop) => stop());
}

/** Runs `reload` when another phone changed something in this area. */
export function useLiveSync(area: Area, reload: () => void): void {
  useEffect(() => {
    const listener = (changed: Area) => {
      if (changed === area) reload();
    };
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, [area, reload]);
}
