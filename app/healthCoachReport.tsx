import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LightStatusBar } from "@/components/spiritual/LightStatusBar";
import { CoachFigure } from "@/components/health/figures/CoachFigure";
import { todayISO } from "@/lib/dateUtils";
import { isCaloriesOnTarget } from "@/lib/health/calculations";
import { rebuildHealthNotifications } from "@/lib/health/healthNotifications";
import { buildHealthReportReference } from "@/lib/health/healthReportContext";
import {
  getAllMeals,
  getAllWeightLogs,
  getAllWorkouts,
  getCoachAppliedActions,
  getCurrentDailyTargets,
  getDailySnapshotsRange,
  getHealthReminders,
  getMealSlots,
  makeId,
  saveHealthReminders,
  saveMealSlot,
  saveWeeklyCoachReport,
  setCoachAppliedAction,
} from "@/lib/health/healthStorage";
import { computeWeeklyInsights } from "@/lib/health/insightRules";
import type { CoachInsight, InsightId } from "@/lib/health/types";

function iconForInsight(id: InsightId): {
  icon: keyof typeof Ionicons.glyphMap;
  bg: string;
  ink: string;
} {
  if (id === "sleep_calories" || id === "sleep_steps") {
    return { icon: "moon-outline", bg: "#e5e1fa", ink: "#3a2f8f" };
  }
  if (id === "rest_day_water") {
    return { icon: "water-outline", bg: "#dcebfd", ink: "#1d5fae" };
  }
  if (id === "weight_pace") {
    return { icon: "trending-down-outline", bg: "#dff5ec", ink: "#066b4c" };
  }
  return { icon: "restaurant-outline", bg: "#eae6fd", ink: "#3a2fd0" };
}

function formatShortDate(iso: string): string {
  const d = new Date(iso + "T12:00:00");
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

/**
 * 1:1 port of prototype `CoachReport.dc.html`:
 * - Dark #1d1d42 rounded-bottom hero w/ mint date eyebrow + Coach bust on indigo disc
 * - 3 soft-mint #dff5ec stat tiles (days on calories, gym sessions, overall change)
 * - Deterministic insight cards w/ 44x44 icon square, 12px visual comparison bars
 *   (amber #f0a020 vs indigo/blue), and persisted lavender -> soft-mint action toggles
 * - Indigo #4f3eef weekly focus card + disclaimer
 * - Split footer: "Ask a question" -> opens AI Coach strictly scoped to this 14-day report,
 *   "See my days" -> opens History on Calories (Diet) or Steps (Fitness)
 */
export default function HealthCoachReportScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ source?: string }>();
  const sourceModule = params.source === "fitness" ? "fitness" : "diet";

  const [insights, setInsights] = useState<CoachInsight[]>([]);
  const [appliedActions, setAppliedActions] = useState<string[]>([]);
  const [proteinTargetG, setProteinTargetG] = useState(127);
  const [rangeLabel, setRangeLabel] = useState("Last 13 days");
  const [stats, setStats] = useState({
    calDays: 0,
    totalDays: 13,
    workouts: 0,
    deltaKg: 0,
    sinceShort: "start",
  });

  const load = useCallback(async () => {
    const [snapshots, meals, mealSlots, targets, weights, workouts, savedActions] =
      await Promise.all([
        getDailySnapshotsRange(13),
        getAllMeals(),
        getMealSlots(),
        getCurrentDailyTargets(),
        getAllWeightLogs(),
        getAllWorkouts(),
        getCoachAppliedActions(),
      ]);

    const list = computeWeeklyInsights({
      snapshots,
      meals,
      mealSlots,
      targets,
      weights,
    });
    setInsights(list);
    setAppliedActions(savedActions);
    setProteinTargetG(targets.proteinG);

    if (snapshots.length >= 2) {
      const firstD = new Date(snapshots[0].date + "T12:00:00");
      const lastD = new Date(snapshots[snapshots.length - 1].date + "T12:00:00");
      setRangeLabel(
        `${firstD.getMonth() === lastD.getMonth() ? firstD.getDate() : firstD.toLocaleDateString("en-GB", { day: "numeric", month: "long" })} to ${lastD.toLocaleDateString("en-GB", { day: "numeric", month: "long" })}`,
      );
    }

    const activeCalDays = snapshots.filter((d) => d.kcal > 0);
    const calOk = activeCalDays.filter((d) =>
      isCaloriesOnTarget(d.kcal, targets.kcal),
    ).length;
    const windowDates = new Set(snapshots.map((d) => d.date));
    const windowWorkouts = workouts.filter((w) => windowDates.has(w.localDate)).length;
    const delta =
      weights.length >= 2
        ? Math.round((weights[weights.length - 1].kg - weights[0].kg) * 10) / 10
        : 0;
    const sinceShort =
      weights.length >= 2 ? formatShortDate(weights[0].localDate) : "start";

    setStats({
      calDays: calOk,
      totalDays: activeCalDays.length,
      workouts: windowWorkouts,
      deltaKg: delta,
      sinceShort,
    });

    await saveWeeklyCoachReport({
      id: makeId("rep"),
      weekStart: todayISO(),
      insights: list,
      focus: list[0]?.title ?? "Keep logging consistently for 2 weeks",
      actionsTaken: savedActions,
      generatedAt: new Date().toISOString(),
    });
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const heroHeadline = useMemo(() => {
    const first = insights[0];
    if (!first) return "Getting to know your week.";
    if (first.id === "sleep_calories" || first.id === "sleep_steps") {
      return "Food is under control. Now fix your sleep.";
    }
    return first.title;
  }, [insights]);

  const weeklyGoalText = useMemo(() => {
    const first = insights[0];
    if (!first) {
      return "Log your meals, water, steps and sleep for 3 days";
    }
    if (first.id === "sleep_calories" || first.id === "sleep_steps") {
      return "In bed by 11:15 PM, five nights out of seven";
    }
    if (first.id === "rest_day_protein" || first.id === "plan_protein_gap") {
      return `Hit ${proteinTargetG} g protein on rest days too, five days this week`;
    }
    if (first.id === "rest_day_water") {
      return "Hit your water goal on rest days with 2 PM & 6 PM alerts";
    }
    if (first.id === "late_dinner") {
      return "Finish dinner by 8:30 PM on at least five nights";
    }
    return "Stay steady on your daily calories, water, steps, and 7 h sleep";
  }, [insights, proteinTargetG]);

  const handleToggleAction = async (ins: CoachInsight) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => { });
    const alreadyOn = appliedActions.includes(ins.id);

    if (ins.actionType === "fix_plan_protein") {
      const next = await setCoachAppliedAction(ins.id, true);
      setAppliedActions(next);
      router.push("/dietPlan" as any);
      return;
    }
    if (ins.actionType === "explain_pace") {
      const next = await setCoachAppliedAction(ins.id, true);
      setAppliedActions(next);
      router.push("/(drawer)/diet" as any);
      return;
    }

    const enable = !alreadyOn;
    if (ins.actionType === "bedtime_reminder") {
      const rem = await getHealthReminders();
      await saveHealthReminders({
        ...rem,
        bedtimeEnabled: enable,
        bedtimeHour: 22,
        bedtimeMinute: 45,
      });
      void rebuildHealthNotifications();
    } else if (ins.actionType === "add_water_alerts") {
      const rem = await getHealthReminders();
      await saveHealthReminders({
        ...rem,
        waterEnabled: true,
        extraWaterAlertHours: enable ? [14, 18] : [],
      });
      void rebuildHealthNotifications();
    } else if (ins.actionType === "add_rest_protein") {
      const slots = await getMealSlots();
      const lunch = slots.find((s) => s.name.toLowerCase().includes("lunch")) ?? slots.find((s) => !s.isGymMarker);
      if (lunch) {
        const eggId = "rest_day_eggs_boost";
        const withoutBoost = lunch.items.filter((i) => i.foodId !== eggId);
        const nextItems = enable
          ? [
            ...withoutBoost,
            {
              id: eggId,
              foodId: eggId,
              name: "Boiled eggs (rest-day boost)",
              grams: 100,
              kcalPer100g: 155,
              proteinPer100g: 13,
              carbsPer100g: 1.1,
              fatPer100g: 11,
            },
          ]
          : withoutBoost;
        await saveMealSlot({ ...lunch, items: nextItems });
        void rebuildHealthNotifications();
      }
    } else if (ins.actionType === "move_dinner") {
      const slots = await getMealSlots();
      const dinner = slots.find((s) => s.name.toLowerCase().includes("dinner"));
      if (dinner) {
        await saveMealSlot({ ...dinner, localTime: enable ? "20:30" : "21:00" });
        void rebuildHealthNotifications();
      }
    }

    const next = await setCoachAppliedAction(ins.id, enable);
    setAppliedActions(next);
  };

  const handleAskQuestion = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const bundle = await buildHealthReportReference();
    router.push({
      pathname: "/(drawer)/(tabs)/coach",
      params: {
        focus: "health_report",
        prompt: bundle.topQuestion,
        reportTs: String(Date.now()),
      },
    } as any);
  };

  const handleSeeMyDays = () => {
    Haptics.selectionAsync().catch(() => { });
    router.push({
      pathname: "/healthTrends",
      params: {
        metric: sourceModule === "fitness" ? "steps" : "calories",
        source: sourceModule,
      },
    } as any);
  };

  return (
    <View style={styles.root}>
      <LightStatusBar />
      {/* Dark #1d1d42 Rounded-Bottom Hero */}
      <View style={[styles.darkHero, { paddingTop: insets.top + 8 }]}>
        <View style={styles.heroNav}>
          <Pressable
            onPress={() => router.back()}
            hitSlop={10}
            style={styles.backBtn}
          >
            <Ionicons name="chevron-back" size={20} color="#ffffff" />
          </Pressable>
          <Text style={styles.navTitle}>Coach report</Text>
          <View style={{ width: 46 }} />
        </View>

        <View style={styles.heroRow}>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={styles.heroRange}>{rangeLabel}</Text>
            <Text style={styles.heroTitle}>{heroHeadline}</Text>
          </View>
          <CoachFigure size={82} />
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: Math.max(insets.bottom, 18) + 92 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* 3 Separate Soft-Mint #dff5ec Summary Stat Tiles */}
        <View style={styles.statsRow}>
          <View style={styles.mintStat}>
            <Text style={styles.statVal}>
              {stats.totalDays > 0 ? `${stats.calDays} of ${stats.totalDays}` : "0 days"}
            </Text>
            <Text style={styles.statLbl}>
              {stats.totalDays > 0 ? "days on calories" : "logged so far"}
            </Text>
          </View>
          <View style={styles.mintStat}>
            <Text style={styles.statVal}>{stats.workouts}</Text>
            <Text style={styles.statLbl}>gym sessions</Text>
          </View>
          <View style={styles.mintStat}>
            <Text style={styles.statVal}>
              {stats.deltaKg < 0
                ? `−${Math.abs(stats.deltaKg).toFixed(1)}`
                : stats.deltaKg > 0
                  ? `+${stats.deltaKg.toFixed(1)}`
                  : "0.0"}{" "}
              kg
            </Text>
            <Text style={styles.statLbl}>since {stats.sinceShort}</Text>
          </View>
        </View>

        {/* Insight Cards w/ Visual Comparison Bars + Toggleable Action Pills */}
        {insights.length === 0 ? (
          <View style={[styles.card, { alignItems: "center", paddingVertical: 26, gap: 6 }]}>
            <Text style={styles.cardTitle}>Not enough days yet</Text>
            <Text style={[styles.finding, { textAlign: "center" }]}>
              Keep logging your meals, water, steps and sleep. After a few more days you see here what helps you.
            </Text>
          </View>
        ) : (
          insights.map((ins) => {
            const ic = iconForInsight(ins.id);
            const isApplied = appliedActions.includes(ins.id);
            const comp = ins.comparison;
            const maxBar = comp
              ? Math.max(comp.badValue, comp.goodValue, 1)
              : 1;

            return (
              <View key={ins.id} style={styles.card}>
                <View style={styles.cardHead}>
                  <View style={[styles.iconSquare, { backgroundColor: ic.bg }]}>
                    <Ionicons name={ic.icon} size={21} color={ic.ink} />
                  </View>
                  <Text style={styles.cardTitle}>{ins.title}</Text>
                </View>

                {/* Visual Comparison Bars (12px tall, amber vs indigo/blue/green) */}
                {comp && (
                  <View style={styles.compGroup}>
                    <View style={styles.compItem}>
                      <View style={styles.compTop}>
                        <Text style={styles.compLbl}>{comp.badLabel}</Text>
                        <Text style={styles.compVal}>{comp.badDisplay}</Text>
                      </View>
                      <View style={styles.compTrack}>
                        <View
                          style={[
                            styles.compFill,
                            {
                              width: `${Math.max(12, Math.round((comp.badValue / maxBar) * 100))}%`,
                              backgroundColor: "#f0a020",
                            },
                          ]}
                        />
                      </View>
                    </View>

                    <View style={styles.compItem}>
                      <View style={styles.compTop}>
                        <Text style={styles.compLbl}>{comp.goodLabel}</Text>
                        <Text style={styles.compVal}>{comp.goodDisplay}</Text>
                      </View>
                      <View style={styles.compTrack}>
                        <View
                          style={[
                            styles.compFill,
                            {
                              width: `${Math.max(12, Math.round((comp.goodValue / maxBar) * 100))}%`,
                              backgroundColor: comp.goodColor,
                            },
                          ]}
                        />
                      </View>
                    </View>
                  </View>
                )}

                <Text style={styles.finding}>{ins.finding}</Text>

                <Pressable
                  onPress={() => void handleToggleAction(ins)}
                  style={({ pressed }) => [
                    styles.actionPill,
                    isApplied && styles.actionPillDone,
                    pressed && { opacity: 0.85 },
                  ]}
                >
                  {isApplied && (
                    <Ionicons name="checkmark-circle" size={18} color="#066b4c" />
                  )}
                  <Text
                    style={[
                      styles.actionText,
                      isApplied && styles.actionTextDone,
                    ]}
                  >
                    {isApplied
                      ? ins.doneActionLabel ?? "Applied"
                      : ins.actionLabel}
                  </Text>
                </Pressable>
              </View>
            );
          })
        )}

        {/* Indigo #4f3eef Weekly Focus Card */}
        <View style={styles.focusCard}>
          <Text style={styles.focusEyebrow}>One goal for this week</Text>
          <Text style={styles.focusTitle}>{weeklyGoalText}</Text>
        </View>

        <Text style={styles.disclaimer}>
          These are patterns in your own log, not medical advice.
        </Text>
      </ScrollView>

      {/* Fixed Split Footer CTAs */}
      <View
        style={[
          styles.footer,
          { paddingBottom: Math.max(insets.bottom, 14) + 8 },
        ]}
      >
        <Pressable
          onPress={() => void handleAskQuestion()}
          style={({ pressed }) => [styles.askBtn, pressed && { opacity: 0.86 }]}
        >
          <Text style={styles.askBtnText}>Ask a question</Text>
        </Pressable>

        <Pressable
          onPress={handleSeeMyDays}
          style={({ pressed }) => [styles.daysBtn, pressed && { opacity: 0.88 }]}
        >
          <Text style={styles.daysBtnText}>See my days</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#f1f2f7" },
  darkHero: {
    backgroundColor: "#1d1d42",
    borderBottomLeftRadius: 36,
    borderBottomRightRadius: 36,
    paddingBottom: 22,
  },
  heroNav: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 14,
  },
  backBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  navTitle: { fontSize: 17, fontWeight: "700", color: "#ffffff" },
  heroRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    gap: 14,
  },
  heroRange: { fontSize: 13.5, fontWeight: "700", color: "#7af1c7" },
  heroTitle: {
    fontSize: 23,
    lineHeight: 29,
    fontWeight: "800",
    letterSpacing: -0.6,
    color: "#ffffff",
  },

  scroll: { paddingHorizontal: 18, paddingTop: 14, gap: 14 },

  statsRow: { flexDirection: "row", gap: 10 },
  mintStat: {
    flex: 1,
    backgroundColor: "#dff5ec",
    borderRadius: 20,
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: "center",
    gap: 3,
  },
  statVal: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0c1f1a",
    fontVariant: ["tabular-nums"],
  },
  statLbl: {
    fontSize: 12,
    fontWeight: "600",
    color: "#066b4c",
    textAlign: "center",
  },

  card: {
    backgroundColor: "#ffffff",
    borderRadius: 24,
    padding: 18,
    gap: 13,
  },
  cardHead: { flexDirection: "row", alignItems: "center", gap: 12 },
  iconSquare: {
    width: 44,
    height: 44,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  cardTitle: {
    flex: 1,
    fontSize: 17,
    lineHeight: 22,
    fontWeight: "800",
    color: "#111827",
  },

  compGroup: { gap: 10 },
  compItem: { gap: 5 },
  compTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
  },
  compLbl: { fontSize: 13.5, fontWeight: "600", color: "#5c6475" },
  compVal: {
    fontSize: 14,
    fontWeight: "800",
    color: "#111827",
    fontVariant: ["tabular-nums"],
  },
  compTrack: {
    height: 12,
    borderRadius: 999,
    backgroundColor: "#e9eaf2",
    overflow: "hidden",
  },
  compFill: {
    height: 12,
    borderRadius: 999,
  },

  finding: {
    fontSize: 14.5,
    lineHeight: 21,
    fontWeight: "600",
    color: "#3c4257",
  },
  actionPill: {
    height: 50,
    borderRadius: 999,
    backgroundColor: "#eae6fd",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  actionPillDone: { backgroundColor: "#dff5ec" },
  actionText: { fontSize: 15, fontWeight: "700", color: "#3a2fd0" },
  actionTextDone: { color: "#066b4c" },

  focusCard: {
    backgroundColor: "#4f3eef",
    borderRadius: 26,
    paddingHorizontal: 20,
    paddingVertical: 18,
    gap: 6,
  },
  focusEyebrow: { fontSize: 14, fontWeight: "600", color: "#e6e3ff" },
  focusTitle: {
    fontSize: 21,
    lineHeight: 27,
    fontWeight: "800",
    letterSpacing: -0.6,
    color: "#ffffff",
  },
  disclaimer: {
    fontSize: 13,
    fontWeight: "500",
    color: "#5c6475",
    textAlign: "center",
  },

  footer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "#f1f2f7",
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  askBtn: {
    flex: 1,
    height: 56,
    borderRadius: 999,
    backgroundColor: "#eae6fd",
    alignItems: "center",
    justifyContent: "center",
  },
  askBtnText: { fontSize: 15, fontWeight: "700", color: "#3a2fd0" },
  daysBtn: {
    flex: 1,
    height: 56,
    borderRadius: 999,
    backgroundColor: "#7af1c7",
    alignItems: "center",
    justifyContent: "center",
  },
  daysBtnText: { fontSize: 17, fontWeight: "700", color: "#0c1f1a" },
});
