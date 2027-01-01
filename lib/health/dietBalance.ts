import type { DietDay } from "./types";

export interface BalanceRow {
  key: "kcal" | "protein" | "carbs" | "fat";
  label: string;
  unit: "kcal" | "g";
  eaten: number;
  target: number;
  /** Above 0: more than the target. Below 0: less. */
  diff: number;
  state: "over" | "under" | "ok";
}

/** Within 5% of the target counts as on target; nobody eats to the gram. */
const CLOSE = 0.05;

/** What was eaten that day against its targets: calories first, then the three nutrients. */
export function dietBalance(day: DietDay): BalanceRow[] {
  const row = (
    key: BalanceRow["key"],
    label: string,
    unit: BalanceRow["unit"],
    eaten: number,
    target: number,
  ): BalanceRow => {
    const diff = eaten - target;
    const ok = target > 0 && Math.abs(diff) <= target * CLOSE;
    return { key, label, unit, eaten, target, diff, state: ok ? "ok" : diff > 0 ? "over" : "under" };
  };
  return [
    row("kcal", "Calories", "kcal", day.kcal, day.targetKcal),
    row("protein", "Protein", "g", day.proteinG, day.targetProteinG),
    row("carbs", "Carbs", "g", day.carbsG, day.targetCarbsG),
    row("fat", "Fat", "g", day.fatG, day.targetFatG),
  ];
}

/** "230 kcal over", "28 g short"; today something may still be eaten, so it is "left". */
export function balanceText(row: BalanceRow, isToday: boolean): string {
  if (row.state === "ok") return "On target";
  const amount = `${Math.abs(row.diff).toLocaleString()} ${row.unit}`;
  return row.state === "over" ? `${amount} over` : `${amount} ${isToday ? "left" : "short"}`;
}
