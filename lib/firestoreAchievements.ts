import { Platform } from "react-native";

import {
  computeAllAchievementProgress,
  type AchievementProgressMap,
} from "@/lib/achievementProgress";
import {
  getAchievementDefinitions,
  getUnlockedAchievementIds,
  unlockAchievement,
} from "@/lib/firestoreDatabase";
import { shouldNotifyBadges } from "@/lib/notificationRules";
import type { AchievementDefinition, AchievementUnlockType } from "@/lib/types";

export type AchievementType = AchievementUnlockType;
export type AchievementDefV2 = AchievementDefinition;

async function notify(def: AchievementDefV2) {
  if (Platform.OS === "web") return;
  try {
    if (!(await shouldNotifyBadges())) return;
    const Notifications = await import("expo-notifications");
    await Notifications.scheduleNotificationAsync({
      content: {
        title: "Achievement unlocked",
        body: `${def.title} — ${def.description}`,
        sound: true,
        data: { route: "/(drawer)/achievements" },
      },
      trigger: null,
    });
  } catch {
    // ignore
  }
}

/**
 * Unlock any newly earned achievements using the real per-achievement progress engine.
 * Pass `precomputedMap` when the caller already computed progress to avoid duplicate reads.
 * Returns IDs just unlocked.
 */
let lastSync: Promise<unknown> = Promise.resolve();

/** One at a time, so two syncs can't both unlock and announce the same achievement. */
export async function syncFirestoreAchievements(
  precomputedMap?: AchievementProgressMap,
): Promise<string[]> {
  const run = lastSync.then(() => unlockEarnedAchievements(precomputedMap));
  lastSync = run.catch(() => {});
  return run;
}

async function unlockEarnedAchievements(
  precomputedMap?: AchievementProgressMap,
): Promise<string[]> {
  const defs = await getAchievementDefinitions();
  if (defs.length === 0) return [];

  const progressMap =
    precomputedMap ?? (await computeAllAchievementProgress()).progressMap;

  const unlocked = new Set(
    (await getUnlockedAchievementIds()).map((r) => r.achievementId),
  );
  const newly: string[] = [];

  for (const def of defs) {
    if (unlocked.has(def.id)) continue;
    const item = progressMap[def.id];
    if (item?.eligible) {
      await unlockAchievement(def.id, {
        title: def.title,
        description: def.description,
        icon: def.icon,
        type: def.type,
      });
      newly.push(def.id);
      notify(def).catch(() => {});
    }
  }
  return newly;
}
