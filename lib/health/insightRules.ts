import { SHORT_SLEEP_THRESHOLD_MIN, sumSlotItems } from "./calculations";
import type {
  CoachInsight,
  DailyHealthSnapshot,
  DailyTargets,
  MealRecord,
  MealSlot,
  WeightLog,
} from "./types";

function avg(nums: number[]): number {
  if (nums.length === 0) return 0;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

/**
 * Pure deterministic Insight Rules Engine (Section 6 — ZERO AI).
 * Each group requires >= 3 days and must exceed the defined threshold.
 * Returns at most 3 insights, largest normalized effect first.
 * Includes structured comparison bars & confirmation labels for CoachReport.
 * Wording uses correlation phrasing ("on days after...") — never causation.
 */
export function computeWeeklyInsights(params: {
  snapshots: DailyHealthSnapshot[]; // last 14–28 days
  meals: MealRecord[];
  mealSlots: MealSlot[];
  targets: DailyTargets;
  weights: WeightLog[];
}): CoachInsight[] {
  const { snapshots, meals, mealSlots, targets, weights } = params;
  const insights: CoachInsight[] = [];

  // 1. Sleep < 6.5h vs >= 6.5h -> Calories
  const shortSleepDays = snapshots.filter(
    (d) => d.sleepMin > 0 && d.sleepMin < SHORT_SLEEP_THRESHOLD_MIN && d.kcal > 0,
  );
  const fullSleepDays = snapshots.filter(
    (d) => d.sleepMin >= SHORT_SLEEP_THRESHOLD_MIN && d.kcal > 0,
  );
  if (shortSleepDays.length >= 3 && fullSleepDays.length >= 3) {
    const shortAvg = Math.round(avg(shortSleepDays.map((d) => d.kcal)));
    const fullAvg = Math.round(avg(fullSleepDays.map((d) => d.kcal)));
    const diff = shortAvg - fullAvg;
    if (diff >= 150) {
      insights.push({
        id: "sleep_calories",
        title: "Short nights make you eat more",
        finding: `On days after less than 6.5 hours of sleep, you ate about ${diff} more calories on average.`,
        evidence: `${shortAvg.toLocaleString()} kcal (${shortSleepDays.length} short nights) vs ${fullAvg.toLocaleString()} kcal (${fullSleepDays.length} good nights)`,
        effectSize: diff / 150,
        numbers: { diff, shortAvg, fullAvg },
        comparison: {
          badLabel: "After a short night",
          badValue: shortAvg,
          badDisplay: `${shortAvg.toLocaleString()} kcal`,
          goodLabel: "After a good night",
          goodValue: fullAvg,
          goodDisplay: `${fullAvg.toLocaleString()} kcal`,
          goodColor: "#4f3eef",
        },
        actionLabel: "Remind me at 10:45 PM",
        doneActionLabel: "Bedtime reminder is on",
        actionType: "bedtime_reminder",
      });
    }
  }

  // 2. Sleep < 6.5h vs >= 6.5h -> Steps
  const shortStepDays = snapshots.filter(
    (d) => d.sleepMin > 0 && d.sleepMin < SHORT_SLEEP_THRESHOLD_MIN && d.steps > 0,
  );
  const fullStepDays = snapshots.filter(
    (d) => d.sleepMin >= SHORT_SLEEP_THRESHOLD_MIN && d.steps > 0,
  );
  if (shortStepDays.length >= 3 && fullStepDays.length >= 3) {
    const shortAvg = Math.round(avg(shortStepDays.map((d) => d.steps)));
    const fullAvg = Math.round(avg(fullStepDays.map((d) => d.steps)));
    const diff = fullAvg - shortAvg;
    if (diff >= 1500) {
      insights.push({
        id: "sleep_steps",
        title: "Short sleep lowers your steps",
        finding: `On days after under 6.5 hours of sleep, you walked about ${diff.toLocaleString()} fewer steps.`,
        evidence: `${shortAvg.toLocaleString()} steps (${shortStepDays.length}d) vs ${fullAvg.toLocaleString()} steps (${fullStepDays.length}d)`,
        effectSize: diff / 1500,
        numbers: { diff, shortAvg, fullAvg },
        comparison: {
          badLabel: "After a short night",
          badValue: shortAvg,
          badDisplay: `${shortAvg.toLocaleString()} steps`,
          goodLabel: "After a good night",
          goodValue: fullAvg,
          goodDisplay: `${fullAvg.toLocaleString()} steps`,
          goodColor: "#069166",
        },
        actionLabel: "Remind me at 10:45 PM",
        doneActionLabel: "Bedtime reminder is on",
        actionType: "bedtime_reminder",
      });
    }
  }

  // 3. Rest days vs Gym days -> Protein
  const restProtein = snapshots.filter((d) => d.workoutMin === 0 && d.proteinG > 0);
  const gymProtein = snapshots.filter((d) => d.workoutMin > 0 && d.proteinG > 0);
  if (restProtein.length >= 3 && gymProtein.length >= 3) {
    const restAvg = Math.round(avg(restProtein.map((d) => d.proteinG)));
    const gymAvg = Math.round(avg(gymProtein.map((d) => d.proteinG)));
    const diff = gymAvg - restAvg;
    if (diff >= 15) {
      insights.push({
        id: "rest_day_protein",
        title: "Rest days are low on protein",
        finding: `Your goal is ${targets.proteinG} g every day, not only on gym days. Two boiled eggs add 13 g.`,
        evidence: `${restAvg} g (${restProtein.length} rest days) vs ${gymAvg} g (${gymProtein.length} gym days)`,
        effectSize: diff / 15,
        numbers: { diff, restAvg, gymAvg, target: targets.proteinG },
        comparison: {
          badLabel: "Rest days",
          badValue: restAvg,
          badDisplay: `${restAvg} g`,
          goodLabel: "Gym days",
          goodValue: gymAvg,
          goodDisplay: `${gymAvg} g`,
          goodColor: "#4f3eef",
        },
        actionLabel: "Add 2 eggs on rest days",
        doneActionLabel: "Added to rest days",
        actionType: "add_rest_protein",
      });
    }
  }

  // 4. Rest days vs Gym days -> Water
  const restWater = snapshots.filter((d) => d.workoutMin === 0 && d.waterMl > 0);
  const gymWater = snapshots.filter((d) => d.workoutMin > 0 && d.waterMl > 0);
  if (restWater.length >= 3 && gymWater.length >= 3) {
    const restAvg = Math.round(avg(restWater.map((d) => d.waterMl)));
    const gymAvg = Math.round(avg(gymWater.map((d) => d.waterMl)));
    const diff = gymAvg - restAvg;
    if (diff >= 400) {
      insights.push({
        id: "rest_day_water",
        title: "You forget water on rest days",
        finding:
          "No gym bag, no bottle. Two extra alerts at 2 PM and 6 PM cover most of the gap.",
        evidence: `${restAvg.toLocaleString()} ml (${restWater.length}d) vs ${gymAvg.toLocaleString()} ml (${gymWater.length}d)`,
        effectSize: diff / 400,
        numbers: { diff, restAvg, gymAvg },
        comparison: {
          badLabel: "Rest days",
          badValue: restAvg,
          badDisplay: `${restAvg.toLocaleString()} ml`,
          goodLabel: "Gym days",
          goodValue: gymAvg,
          goodDisplay: `${gymAvg.toLocaleString()} ml`,
          goodColor: "#2f6fe6",
        },
        actionLabel: "Add the 2 alerts",
        doneActionLabel: "2 PM and 6 PM alerts are on",
        actionType: "add_water_alerts",
      });
    }
  }

  // 5. Meal plan protein vs Daily target
  const foodSlots = mealSlots.filter((s) => !s.isGymMarker);
  const planProtein = foodSlots.reduce((acc, s) => acc + sumSlotItems(s.items).proteinG, 0);
  const proteinGap = Math.round(targets.proteinG - planProtein);
  if (foodSlots.length >= 2 && proteinGap >= 10) {
    insights.push({
      id: "plan_protein_gap",
      title: "Your plan is light on protein",
      finding: `Your current meal plan gives ${Math.round(planProtein)} g protein, which is ${proteinGap} g under your ${targets.proteinG} g target.`,
      evidence: `Plan: ${Math.round(planProtein)} g vs Target: ${targets.proteinG} g (1.7 g/kg)`,
      effectSize: proteinGap / 10,
      numbers: { planProtein: Math.round(planProtein), target: targets.proteinG, proteinGap },
      comparison: {
        badLabel: "Current plan",
        badValue: Math.round(planProtein),
        badDisplay: `${Math.round(planProtein)} g`,
        goodLabel: "Daily target",
        goodValue: targets.proteinG,
        goodDisplay: `${targets.proteinG} g`,
        goodColor: "#4f3eef",
      },
      actionLabel: "Boost dinner protein",
      doneActionLabel: "Plan updated",
      actionType: "fix_plan_protein",
    });
  }

  // 6. Late dinners after 9:30 PM (>= 40% share)
  const dinners = meals.filter(
    (m) => m.status === "eaten" && m.slotName.toLowerCase().includes("dinner"),
  );
  if (dinners.length >= 3) {
    const lateCount = dinners.filter((m) => {
      const d = new Date(m.eatenAt);
      if (Number.isNaN(d.getTime())) return false;
      return d.getHours() * 60 + d.getMinutes() > 21 * 60 + 30;
    }).length;
    const share = Math.round((lateCount / dinners.length) * 100);
    if (share >= 40) {
      insights.push({
        id: "late_dinner",
        title: "Dinners often run late",
        finding: `${share}% of your dinners were logged after 9:30 PM. Moving dinner earlier helps sleep quality.`,
        evidence: `${lateCount} of ${dinners.length} recent dinners after 9:30 PM`,
        effectSize: share / 40,
        numbers: { share, lateCount, total: dinners.length },
        comparison: {
          badLabel: "After 9:30 PM",
          badValue: lateCount,
          badDisplay: `${lateCount} dinners`,
          goodLabel: "Earlier dinners",
          goodValue: dinners.length - lateCount,
          goodDisplay: `${dinners.length - lateCount} dinners`,
          goodColor: "#4f3eef",
        },
        actionLabel: "Move dinner to 8:30 PM",
        doneActionLabel: "Dinner moved to 8:30 PM",
        actionType: "move_dinner",
      });
    }
  }

  // 7. Weight pace vs planned pace
  if (weights.length >= 3) {
    const sorted = [...weights].sort((a, b) => a.localDate.localeCompare(b.localDate));
    const first = sorted[0];
    const latest = sorted[sorted.length - 1];
    const days = Math.round(
      (new Date(latest.localDate + "T12:00:00").getTime() -
        new Date(first.localDate + "T12:00:00").getTime()) /
        86_400_000,
    );
    if (days >= 14) {
      const realPace = Math.round(((first.kg - latest.kg) / days) * 7 * 100) / 100;
      const diff = Math.round((realPace - targets.kgPerWeek) * 100) / 100;
      if (Math.abs(diff) >= 0.2) {
        insights.push({
          id: "weight_pace",
          title: "Weight pace differs from plan",
          finding: `Your recent pace is ${Math.abs(realPace).toFixed(1)} kg/week compared to your planned ${targets.kgPerWeek.toFixed(1)} kg/week. Steady progress lasts.`,
          evidence: `${first.kg} kg → ${latest.kg} kg over ${days} days`,
          effectSize: Math.abs(diff) / 0.2,
          numbers: { realPace, planned: targets.kgPerWeek, diff },
          comparison: {
            badLabel: "Real pace",
            badValue: Math.abs(realPace),
            badDisplay: `${Math.abs(realPace).toFixed(1)} kg/wk`,
            goodLabel: "Planned pace",
            goodValue: targets.kgPerWeek,
            goodDisplay: `${targets.kgPerWeek.toFixed(1)} kg/wk`,
            goodColor: "#069166",
          },
          actionLabel: "Review daily targets",
          doneActionLabel: "Targets reviewed",
          actionType: "explain_pace",
        });
      }
    }
  }

  insights.sort((a, b) => b.effectSize - a.effectSize);
  return insights.slice(0, 3);
}
