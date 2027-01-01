/** Logging a meal of the plan, the same way from Diet, the meal alarm and its notification. */

import { todayISO } from "@/lib/dateUtils";
import { computeItemMacros, sumMealTotals } from "./calculations";
import { resolveDishVisual } from "./dishVisualResolver";
import { deleteMealRecord, getMealsForDate, makeId, saveMealRecord } from "./healthStorage";
import type { MealItemRecord, MealRecord, MealSlot } from "./types";

export const isMealOfSlot = (meal: MealRecord, slot: MealSlot) =>
  meal.slotId === slot.id || meal.slotName === slot.name;

/** Is this meal time planned for that day? No day chosen means every day. */
export function isSlotOnDay(slot: MealSlot, day: string): boolean {
  const [y, m, d] = day.split("-").map(Number);
  const weekday = new Date(y, m - 1, d).getDay() || 7;
  return slot.weekdays.length === 0 || slot.weekdays.includes(weekday);
}

function mealFrom(slot: MealSlot, status: MealRecord["status"]): MealRecord {
  const now = new Date().toISOString();
  const items: MealItemRecord[] =
    status === "skipped"
      ? []
      : slot.items.map((it) => ({
          id: makeId("mi"),
          foodId: it.foodId,
          name: it.name,
          grams: it.grams,
          ...computeItemMacros(
            {
              kcal: it.kcalPer100g,
              protein: it.proteinPer100g,
              carbs: it.carbsPer100g,
              fat: it.fatPer100g,
            },
            it.grams,
          ),
          kcalPer100g: it.kcalPer100g,
          proteinPer100g: it.proteinPer100g,
          carbsPer100g: it.carbsPer100g,
          fatPer100g: it.fatPer100g,
          isEstimate: false,
        }));
  const { kcal, proteinG, carbsG, fatG } = sumMealTotals(items);
  const title = slot.items.map((i) => i.name).slice(0, 2).join(" & ") || slot.name;
  return {
    id: makeId("meal"),
    slotId: slot.id,
    slotName: slot.name,
    title,
    eatenAt: now,
    localDate: todayISO(),
    source: "plan",
    status,
    kcal,
    proteinG,
    carbsG,
    fatG,
    items,
    dishVisual: slot.dishVisual ?? resolveDishVisual(title, items),
    createdAt: now,
    updatedAt: now,
  };
}

let queue: Promise<unknown> = Promise.resolve();

/**
 * Logs today's meal of this slot as eaten or skipped. Returns null when it was logged before,
 * so a double tap or an old notification can't count it twice. `again` is a second helping.
 */
export function logPlannedMeal(
  slot: MealSlot,
  status: MealRecord["status"] = "eaten",
  again = false,
): Promise<MealRecord | null> {
  const run = queue.then(async () => {
    const before = (await getMealsForDate(todayISO())).filter((m) => isMealOfSlot(m, slot));
    if (!again && before.some((m) => m.status === "eaten" || status === "skipped")) return null;
    // Eaten after all: the skip goes
    for (const m of before) if (m.status === "skipped") await deleteMealRecord(m.id);
    return saveMealRecord(mealFrom(slot, status));
  });
  queue = run.catch(() => {});
  return run;
}
