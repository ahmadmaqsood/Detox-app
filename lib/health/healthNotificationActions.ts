import * as Notifications from "expo-notifications";
import type { Router } from "expo-router";
import { Platform } from "react-native";

import { todayISO } from "@/lib/dateUtils";
import { HEALTH_CHANNELS, rebuildHealthNotifications } from "./healthNotifications";
import {
  addWaterLog,
  getMealSlots,
} from "./healthStorage";
import { logPlannedMeal } from "./plannedMeal";

/** A cold-start tap can be reported twice (listener + last response); handle it once. */
let lastHandledResponse: string | null = null;

/** "Later" on an alert: the same alert again after some minutes. */
async function remindAgain(
  minutes: number,
  channelId: string,
  content: Notifications.NotificationContentInput,
) {
  await Notifications.scheduleNotificationAsync({
    content,
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: new Date(Date.now() + minutes * 60_000),
      channelId: Platform.OS === "android" ? channelId : undefined,
    },
  }).catch((e) => console.warn("Reminding again failed:", e));
}

/**
 * Handles interactive notification action buttons (max 3 per notification on Android)
 * and deep-links taps straight into the matching Diet / Fitness screen.
 */
export function registerHealthNotificationListener(router: Router): () => void {
  if (Platform.OS === "web") return () => {};

  const handle = (response: Notifications.NotificationResponse) => {
    void (async () => {
      const responseKey = `${response.notification.request.identifier}|${response.notification.date}|${response.actionIdentifier}`;
      if (responseKey === lastHandledResponse) return;
      lastHandledResponse = responseKey;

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
        // A meal time without foods has nothing to log yet
        if (slot && slot.items.length === 0) router.push("/(drawer)/diet" as any);
        else if (slot) {
          await logPlannedMeal(slot);
          await rebuildHealthNotifications();
        }
        return;
      }
      if (actionId === "meal_snooze" && slotId) {
        await remindAgain(15, HEALTH_CHANNELS.meals, {
          title: "Meal reminder",
          body: "Your 15 minutes are over. Tap to log or skip.",
          sound: true,
          categoryIdentifier: "meal_alarm",
          data: { screen: "mealAlarm", slotId, keep: true },
        });
        return;
      }
      if (actionId === "meal_other") {
        router.push(`/(drawer)/diet?add=${slotId ?? 1}` as any);
        return;
      }

      // Sleep actions
      if (actionId === "sleep_start" || actionId === "sleep_awake") {
        router.push((actionId === "sleep_awake" ? "/fitSleep?awake=1" : "/fitSleep") as any);
        return;
      }
      if (actionId === "sleep_later" || actionId === "sleep_snooze") {
        const { title, body, categoryIdentifier } = response.notification.request.content;
        await remindAgain(actionId === "sleep_snooze" ? 10 : 30, HEALTH_CHANNELS.sleep, {
          title,
          body,
          categoryIdentifier: categoryIdentifier ?? undefined,
          // Without its tag, so the next rebuild leaves it alone
          data: { screen, keep: true },
        });
        return;
      }

      // Default notification body tap routing
      if (screen === "mealAlarm") {
        router.push({ pathname: "/mealAlarm", params: slotId ? { slotId } : {} } as any);
      } else if (screen === "water") {
        router.push("/dietWater" as any);
      } else if (screen === "sleepNight" || screen === "sleepMorning") {
        router.push((screen === "sleepMorning" ? "/fitSleep?awake=1" : "/fitSleep") as any);
      } else if (screen === "weight") {
        router.push("/fitWeight" as any);
      } else if (screen === "coachReport") {
        router.push("/healthCoachReport" as any);
      } else if (screen === "diet") {
        router.push("/(drawer)/diet" as any);
      } else if (typeof data.route === "string" && data.route.startsWith("/")) {
        router.push(data.route as any);
      }
    })();
  };

  const sub = Notifications.addNotificationResponseReceivedListener(handle);

  // The fasting siren with the app open: its screen rings instead of the notification
  const received = Notifications.addNotificationReceivedListener((notification) => {
    const data = notification.request.content.data ?? {};
    if (data.siren === true && typeof data.route === "string") {
      router.push(`${data.route}&ring=1` as any);
    }
  });

  // The tap that opened a closed app can arrive before this listener exists.
  const launchResponse = Notifications.getLastNotificationResponse();
  if (launchResponse) {
    Notifications.clearLastNotificationResponse();
    handle(launchResponse);
  }

  return () => {
    sub.remove();
    received.remove();
  };
}

