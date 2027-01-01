/**
 * Pure Detox Mode Calculations & Formatting Engine (zero I/O).
 */

import type {
  ActiveDetoxSession,
  DetoxDurationPreset,
  DetoxTaskItem,
} from "./types";

export const DETOX_DURATION_OPTIONS: Array<{
  id: DetoxDurationPreset;
  label: string;
}> = [
  { id: "1h", label: "1 hour" },
  { id: "3h", label: "3 hours" },
  { id: "until_10pm", label: "Until 10 PM" },
  { id: "all_day", label: "All day" },
];

export function createDefaultDetoxTasks(): DetoxTaskItem[] {
  return [
    {
      id: "no_phone",
      title: "No phone in hand",
      subtitle: "Tick it at the end",
      doneSubtitle: "Done",
      icon: "phone-portrait-outline",
      done: false,
    },
    {
      id: "walk_10m",
      title: "10 minute walk",
      subtitle: "Step outside",
      doneSubtitle: "Done",
      icon: "footsteps-outline",
      done: false,
    },
    {
      id: "read_10p",
      title: "Read 10 pages",
      subtitle: "A paper book",
      doneSubtitle: "Done",
      icon: "book-outline",
      done: false,
    },
    {
      id: "talk_face",
      title: "Talk to someone",
      subtitle: "Face to face",
      doneSubtitle: "Done",
      icon: "chatbubble-outline",
      done: false,
    },
  ];
}

export function computeEndsAtMs(
  preset: DetoxDurationPreset,
  nowMs: number = Date.now(),
): number {
  const now = new Date(nowMs);
  if (preset === "1h") return nowMs + 60 * 60 * 1000;
  if (preset === "3h") return nowMs + 3 * 60 * 60 * 1000;

  if (preset === "until_10pm") {
    const target = new Date(now);
    target.setHours(22, 0, 0, 0);
    // If it's already 9:45 PM or later, schedule until 10 PM tomorrow
    if (target.getTime() - nowMs < 15 * 60 * 1000) {
      target.setDate(target.getDate() + 1);
    }
    return target.getTime();
  }

  // "all_day" -> 11:59 PM today (or tomorrow if already past 11:30 PM)
  const endOfDay = new Date(now);
  endOfDay.setHours(23, 59, 0, 0);
  if (endOfDay.getTime() - nowMs < 30 * 60 * 1000) {
    endOfDay.setDate(endOfDay.getDate() + 1);
  }
  return endOfDay.getTime();
}

export function formatCountdownHMS(remainingMs: number): string {
  const totalSec = Math.max(0, Math.floor(remainingMs / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function formatEndTimeLabel(endsAtMs: number): string {
  const d = new Date(endsAtMs);
  const formatted = d.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  return `Ends at ${formatted}`;
}

export function formatDurationHM(durationMs: number): string {
  const totalMins = Math.max(0, Math.round(durationMs / 60_000));
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hrs <= 0) return `${mins}m`;
  return `${hrs}h ${mins}m`;
}

export function computeDetoxProgress(
  startedAtMs: number,
  endsAtMs: number,
  nowMs: number = Date.now(),
): {
  elapsedMs: number;
  remainingMs: number;
  totalMs: number;
  ratio: number; // 0..1 elapsed
} {
  const totalMs = Math.max(1000, endsAtMs - startedAtMs);
  const elapsedMs = Math.max(0, Math.min(totalMs, nowMs - startedAtMs));
  const remainingMs = Math.max(0, endsAtMs - nowMs);
  return {
    elapsedMs,
    remainingMs,
    totalMs,
    ratio: Math.min(1, Math.max(0, elapsedMs / totalMs)),
  };
}

export function computeDetoxXp(
  session: ActiveDetoxSession,
  actualEndMs: number = Date.now(),
): number {
  const tasksDone = session.tasks.filter((t) => t.done).length;
  const elapsedMins = Math.max(
    0,
    Math.floor((actualEndMs - session.startedAtMs) / 60_000),
  );
  const baseXp = session.status === "completed" ? 15 : Math.min(10, Math.floor(elapsedMins / 15) * 3);
  const taskXp = tasksDone * 3;
  const cleanBonus = session.opensBlocked <= 5 && session.status === "completed" ? 3 : 0;
  return Math.max(5, Math.min(50, baseXp + taskXp + cleanBonus));
}
