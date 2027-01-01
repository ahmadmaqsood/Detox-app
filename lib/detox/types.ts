/**
 * Detox Mode Domain Types & Firestore Schema Models.
 *
 * Firestore layout (compact, low-read):
 * - Active session: `users/{uid}/detox/current`
 * - Session history: `users/{uid}/detox_sessions/{sessionId}`
 */

export type DetoxDurationPreset = "1h" | "3h" | "until_10pm" | "all_day";

export type DetoxBlockedCategory = "videos" | "social" | "games";

export type DetoxTaskId = "no_phone" | "walk_10m" | "read_10p" | "talk_face";

export interface DetoxTaskItem {
  id: DetoxTaskId;
  title: string;
  subtitle: string;
  doneSubtitle: string;
  icon: "phone-portrait-outline" | "footsteps-outline" | "book-outline" | "chatbubble-outline";
  done: boolean;
}

export interface ActiveDetoxSession {
  id: string;
  startedAtMs: number;
  endsAtMs: number;
  durationPreset: DetoxDurationPreset;
  blockedCategories: {
    videos: boolean;
    social: boolean;
    games: boolean;
  };
  opensBlocked: number;
  tasks: DetoxTaskItem[];
  status: "active" | "completed" | "stopped_early";
  xpEarned: number;
  completedAtMs?: number;
  localDate: string; // YYYY-MM-DD local device date
}

export interface DetoxSessionHistoryDoc {
  id: string;
  startedAtMs: number;
  endsAtMs: number;
  completedAtMs: number;
  plannedMinutes: number;
  actualMinutes: number;
  durationPreset: DetoxDurationPreset;
  blockedCategories: {
    videos: boolean;
    social: boolean;
    games: boolean;
  };
  opensBlocked: number;
  tasksDone: number;
  totalTasks: number;
  xpEarned: number;
  status: "completed" | "stopped_early";
  localDate: string;
}
