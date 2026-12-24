import {
  calculateWeightForecast,
  formatDurationHM,
  isCaloriesOnTarget,
  isSleepOnTarget,
  isStepsOnTarget,
  isWaterOnTarget,
  SHORT_SLEEP_THRESHOLD_MIN,
  sumSlotItems,
} from "./calculations";
import {
  getAllMeals,
  getAllWeightLogs,
  getAllWorkouts,
  getCoachAppliedActions,
  getCurrentDailyTargets,
  getDailySnapshotsRange,
  getGoalsOrDefaults,
  getHealthReminders,
  getMealSlots,
} from "./healthStorage";
import { computeWeeklyInsights } from "./insightRules";
import type { CoachInsight, DailyHealthSnapshot } from "./types";

function avg(arr: number[]): number {
  if (arr.length === 0) return 0;
  return Math.round(arr.reduce((a, b) => a + b, 0) / arr.length);
}

export interface HealthReportReferenceBundle {
  promptBlock: string;
  headline: string;
  suggestedQuestions: string[];
  topQuestion: string;
  insights: CoachInsight[];
}

/**
 * Builds a live, token-compact 14-day Weekly Health Report reference block
 * so the AI Coach answers strictly about the user's Diet, Sleep, Water,
 * Steps, Workouts, and Weight report with zero fabricated numbers.
 */
export async function buildHealthReportReference(): Promise<HealthReportReferenceBundle> {
  const [snapshots, meals, mealSlots, targets, goals, weights, workouts, appliedActions, reminders] =
    await Promise.all([
      getDailySnapshotsRange(14),
      getAllMeals(),
      getMealSlots(),
      getCurrentDailyTargets(),
      getGoalsOrDefaults(),
      getAllWeightLogs(),
      getAllWorkouts(),
      getCoachAppliedActions(),
      getHealthReminders(),
    ]);

  const insights = computeWeeklyInsights({
    snapshots,
    meals,
    mealSlots,
    targets,
    weights,
  });

  const last13 = snapshots.slice(-13);
  const last7 = snapshots.slice(-7);
  const loggedCalDays = last13.filter((d) => d.kcal > 0);
  const calOnTarget = loggedCalDays.filter((d) =>
    isCaloriesOnTarget(d.kcal, targets.kcal),
  ).length;
  const waterOnTarget = last13.filter((d) =>
    isWaterOnTarget(d.waterMl, goals.waterGoalMl),
  ).length;
  const stepsOnTarget = last13.filter((d) =>
    isStepsOnTarget(d.steps, goals.stepsGoal),
  ).length;
  const sleepOnTarget = last13.filter((d) =>
    isSleepOnTarget(d.sleepMin, goals.sleepGoalMin),
  ).length;

  const avg7Kcal = avg(last7.filter((d) => d.kcal > 0).map((d) => d.kcal));
  const avg7Protein = avg(last7.filter((d) => d.proteinG > 0).map((d) => d.proteinG));
  const avg7Water = avg(last7.filter((d) => d.waterMl > 0).map((d) => d.waterMl));
  const avg7Steps = avg(last7.filter((d) => d.steps > 0).map((d) => d.steps));
  const avg7Sleep = avg(last7.filter((d) => d.sleepMin > 0).map((d) => d.sleepMin));

  const shortNights = last13.filter(
    (d) => d.sleepMin > 0 && d.sleepMin < SHORT_SLEEP_THRESHOLD_MIN,
  );
  const goodNights = last13.filter((d) => d.sleepMin >= SHORT_SLEEP_THRESHOLD_MIN);
  const gymDays = last13.filter((d) => d.workoutMin > 0);
  const restDays = last13.filter((d) => d.workoutMin === 0);

  const forecast = calculateWeightForecast(weights, goals.goalKg);
  const latestWeight = weights[weights.length - 1]?.kg ?? goals.weightKg;
  const firstWeight = weights[0]?.kg ?? latestWeight;
  const weightDelta = Math.round((latestWeight - firstWeight) * 10) / 10;

  const foodSlots = mealSlots.filter((s) => !s.isGymMarker);
  const planKcal = foodSlots.reduce((s, sl) => s + sumSlotItems(sl.items).kcal, 0);
  const planProtein = foodSlots.reduce((s, sl) => s + sumSlotItems(sl.items).proteinG, 0);

  const lines: string[] = [];
  lines.push(
    `DAILY TARGETS: calories=${targets.kcal} kcal, protein=${targets.proteinG} g (1.7 g/kg), carbs=${targets.carbsG} g, fat=${targets.fatG} g, water=${goals.waterGoalMl} ml, steps=${goals.stepsGoal}, sleep=${Math.round(goals.sleepGoalMin / 60)}h, goalWeight=${goals.goalKg} kg (current=${latestWeight} kg).`,
  );
  lines.push(
    `13-DAY SUMMARY: daysOnCalories=${calOnTarget}/${loggedCalDays.length}, waterOnTarget=${waterOnTarget}/13, stepsOnTarget=${stepsOnTarget}/13, sleepOnTarget=${sleepOnTarget}/13, gymSessions=${workouts.filter((w) => last13.some((d) => d.date === w.localDate)).length}, weightChange=${weightDelta > 0 ? `+${weightDelta}` : weightDelta} kg${forecast.forecastDateIso ? `, forecast=${forecast.forecastDateIso} (${Math.abs(forecast.weeklyPaceKg ?? 0).toFixed(2)} kg/wk)` : ""}.`,
  );
  lines.push(
    `7-DAY AVERAGES: kcal=${avg7Kcal}, protein=${avg7Protein}g, water=${avg7Water}ml, steps=${avg7Steps}, sleep=${avg7Sleep > 0 ? formatDurationHM(avg7Sleep) : "no logs"}.`,
  );
  lines.push(
    `MEAL PLAN TEMPLATE: ${foodSlots.length} meals totaling ${planKcal} kcal & ${planProtein} g protein (${foodSlots.map((s) => `${s.name}@${s.localTime}`).join(", ")}).`,
  );
  lines.push(
    `SPLITS (13d): shortSleepDays(<6.5h)=${shortNights.length} (avgKcal=${avg(shortNights.filter((d) => d.kcal > 0).map((d) => d.kcal))}, avgSteps=${avg(shortNights.filter((d) => d.steps > 0).map((d) => d.steps))}), goodSleepDays(>=6.5h)=${goodNights.length} (avgKcal=${avg(goodNights.filter((d) => d.kcal > 0).map((d) => d.kcal))}, avgSteps=${avg(goodNights.filter((d) => d.steps > 0).map((d) => d.steps))}); gymDays=${gymDays.length} (avgWater=${avg(gymDays.filter((d) => d.waterMl > 0).map((d) => d.waterMl))}ml, avgProtein=${avg(gymDays.filter((d) => d.proteinG > 0).map((d) => d.proteinG))}g) vs restDays=${restDays.length} (avgWater=${avg(restDays.filter((d) => d.waterMl > 0).map((d) => d.waterMl))}ml, avgProtein=${avg(restDays.filter((d) => d.proteinG > 0).map((d) => d.proteinG))}g).`,
  );

  if (insights.length > 0) {
    lines.push("ACTIVE WEEKLY REPORT FINDINGS (deterministic rules):");
    insights.forEach((ins, idx) => {
      lines.push(
        `  ${idx + 1}. ${ins.title}: ${ins.finding} [Evidence: ${ins.evidence}] [Action: ${ins.actionLabel}]`,
      );
    });
  } else {
    lines.push(
      "ACTIVE WEEKLY REPORT FINDINGS: Still gathering baseline (<3 days per comparison group). Encourage steady daily logging.",
    );
  }

  lines.push(
    `APPLIED REPORT ACTIONS: ${appliedActions.length > 0 ? appliedActions.join(", ") : "None yet"}. Reminders: bedtime=${reminders.bedtimeEnabled ? `${reminders.bedtimeHour}:${String(reminders.bedtimeMinute).padStart(2, "0")}` : "OFF"}, waterEvery=${reminders.waterIntervalMin}m, extraWaterHours=${(reminders.extraWaterAlertHours ?? []).join(",") || "none"}.`,
  );

  lines.push("RECENT 7 DAYS LOG:");
  for (const d of last7) {
    lines.push(
      `  ${d.date}: ${d.kcal}kcal, ${d.proteinG}gP, ${d.waterMl}ml, ${d.steps}steps, sleep=${d.sleepMin > 0 ? formatDurationHM(d.sleepMin) : "0"}, gym=${d.workoutMin}m${d.weightKg != null ? `, wt=${d.weightKg}kg` : ""}`,
    );
  }

  const headline = insights[0]?.title ?? "Your Weekly Health Report";
  const suggestedQuestions = buildSuggestedQuestions(insights, targets.proteinG, goals.goalKg);

  return {
    promptBlock: lines.join("\n"),
    headline,
    suggestedQuestions,
    topQuestion: suggestedQuestions[0],
    insights,
  };
}

function buildSuggestedQuestions(
  insights: CoachInsight[],
  proteinTargetG: number,
  goalKg: number,
): string[] {
  const qs: string[] = [];
  if (insights[0]) {
    qs.push(`Explain "${insights[0].title}" from my report and give me a simple fix for this week.`);
  } else {
    qs.push("Review my weekly diet, sleep, water & steps report and tell me what to fix first.");
  }
  if (insights[1]) {
    qs.push(`How do I fix "${insights[1].title}" without making my routine harder?`);
  } else {
    qs.push(`How can I hit my ${proteinTargetG} g protein target consistently on rest days?`);
  }
  qs.push(`Based on my report, am I on track to reach ${goalKg} kg safely?`);
  return qs;
}

export function buildOfflineReportFallbackReply(
  bundle: HealthReportReferenceBundle,
): string {
  if (bundle.insights.length === 0) {
    return `You're offline, so here is your live report summary:\n1. **Keep logging daily** — insights unlock once comparison groups reach 3+ days.\n2. **Stay consistent** — focus on your daily calorie, water, steps, and 7h sleep goals.\n> Reconnect to ask follow-up questions with Qwen AI.`;
  }
  const top = bundle.insights[0];
  const second = bundle.insights[1];
  const lines = [
    `Offline report summary — **${top.title}**:`,
    `1. **Top pattern** — ${top.finding} (${top.evidence}).`,
  ];
  if (second) {
    lines.push(`2. **Next priority** — ${second.title}: ${second.finding}`);
  }
  lines.push(`> Recommended step: ${top.actionLabel}.`);
  return lines.join("\n");
}

