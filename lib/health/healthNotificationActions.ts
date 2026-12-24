import * as Notifications from "expo-notifications";
import type { Router } from "expo-router";
import { Platform } from "react-native";

import { todayISO } from "@/lib/dateUtils";
import { computeItemMacros, sumMealTotals } from "./calculations";
import { HEALTH_CHANNELS, rebuildHealthNotifications } from "./healthNotifications";
import {
  addWaterLog,
  getMealSlots,
  makeId,
  saveMealRecord,
} from "./healthStorage";

/**
 * Handles interactive notification action buttons (max 3 per notification on Android)
 * and deep-links taps straight into the matching Diet / Fitness screen.
 */
export function registerHealthNotificationListener(router: Router): () => void {
  if (Platform.OS === "web") return () => {};

  const sub = Notifications.addNotificationResponseReceivedListener((response) => {
    void (async () => {
      const actionId = response.actionIdentifier;
      const data = (response.notification.request.content.data ?? {}) as Record<string, any>;
      const screen = String(data.screen ?? "");
      const slotId = typeof data.slotId === "string" ? data.slotId : undefined;

      // Water quick actions (log directly without needing to open the screen!)
      if (actionId === "water_250" || actionId === "water_500") {
        const ml = actionId === "water_500" ? 500 : 250;
        await addWaterLog(ml, todayISO());
        await rebuildHealthNotifications();
        return;
      }
      if (actionId === "water_more") {
        router.push("/dietWater" as any);
        return;
      }

      // Meal alarm quick actions
      if (actionId === "meal_ate" && slotId) {
        const slots = await getMealSlots();
        const slot = slots.find((s) => s.id === slotId);
        if (slot) {
          const nowIso = new Date().toISOString();
          const items = slot.items.map((it) => {
            const m = computeItemMacros(
              {
                kcal: it.kcalPer100g,
                protein: it.proteinPer100g,
                carbs: it.carbsPer100g,
                fat: it.fatPer100g,
              },
              it.grams,
            );
            return {
              id: makeId("mi"),
              foodId: it.foodId,
              name: it.name,
              grams: it.grams,
              ...m,
              kcalPer100g: it.kcalPer100g,
              proteinPer100g: it.proteinPer100g,
              carbsPer100g: it.carbsPer100g,
              fatPer100g: it.fatPer100g,
              isEstimate: false,
            };
          });
          const tot = sumMealTotals(items);
          await saveMealRecord({
            id: makeId("meal"),
            slotId: slot.id,
            slotName: slot.name,
            title: slot.items.map((i) => i.name).slice(0, 2).join(" & ") || slot.name,
            eatenAt: nowIso,
            localDate: todayISO(),
            source: "plan",
            status: "eaten",
            kcal: tot.kcal,
            proteinG: tot.proteinG,
            carbsG: tot.carbsG,
            fatG: tot.fatG,
            items,
            createdAt: nowIso,
            updatedAt: nowIso,
          });
          await rebuildHealthNotifications();
        }
        return;
      }
      if (actionId === "meal_snooze" && slotId) {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: "Meal reminder",
            body: "Snoozed 15 minutes — tap to log or skip.",
            sound: true,
            categoryIdentifier: "meal_alarm",
            data: { screen: "mealAlarm", slotId },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: new Date(Date.now() + 15 * 60_000),
            channelId: Platform.OS === "android" ? HEALTH_CHANNELS.meals : undefined,
          },
        }).catch(() => {});
        return;
      }
      if (actionId === "meal_other") {
        router.push("/(drawer)/diet" as any);
        return;
      }

      // Sleep actions
      if (actionId === "sleep_start" || actionId === "sleep_awake") {
        router.push("/fitSleep" as any);
        return;
      }
      if (actionId === "sleep_later" || actionId === "sleep_snooze") {
        return;
      }

      // Default notification body tap routing
      if (screen === "mealAlarm") {
        router.push({ pathname: "/mealAlarm", params: slotId ? { slotId } : {} } as any);
      } else if (screen === "water") {
        router.push("/dietWater" as any);
      } else if (screen === "sleepNight" || screen === "sleepMorning") {
        router.push("/fitSleep" as any);
      } else if (screen === "weight") {
        router.push("/fitWeight" as any);
      } else if (screen === "coachReport") {
        router.push("/healthCoachReport" as any);
      } else if (screen === "diet") {
        router.push("/(drawer)/diet" as any);
      }
    })();
  });

  return () => sub.remove();
}

