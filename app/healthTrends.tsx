import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CoachFigure } from "@/components/health/figures/CoachFigure";
import {
  GoalsMatrixCard,
  MetricBarChartCard,
  WeightHistoryChartCard,
  type BarDatum,
  type HistoryMetricKey,
  type MatrixRowSpec,
} from "@/components/health/history/HistoryCharts";
import { useLiveSync } from "@/lib/liveSync";
import { balanceText, dietBalance } from "@/lib/health/dietBalance";
import { todayISO } from "@/lib/dateUtils";
import {
  calculateWeightForecast,
  isCaloriesOnTarget,
  isSleepOnTarget,
  isStepsOnTarget,
  isWaterOnTarget,
  SHORT_SLEEP_THRESHOLD_MIN,
} from "@/lib/health/calculations";
import {
  getAllWeightLogs,
  getCurrentDailyTargets,
  getDailySnapshotsRange,
  getDietDays,
  getGoalsOrDefaults,
} from "@/lib/health/healthStorage";
import type {
  DailyHealthSnapshot,
  DailyTargets,
  DietDay,
  WeightLog,
} from "@/lib/health/types";

const TABS: Array<{ key: HistoryMetricKey; label: string }> = [
  { key: "all", label: "Everything" },
  { key: "calories", label: "Calories" },
  { key: "water", label: "Water" },
  { key: "steps", label: "Steps" },
  { key: "sleep", label: "Sleep" },
  { key: "weight", label: "Weight" },
];

function formatShortDay(iso: string): string {
  const d = new Date(iso + "T12:00:00");
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

function formatDayMonth(iso: string): string {
  const d = new Date(iso + "T12:00:00");
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function formatSpacedSleep(min: number): string {
  const m = Math.max(0, Math.round(min));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h === 0) return `${rem} min`;
  if (rem === 0) return `${h} h`;
  return `${h} h ${rem} min`;
}

function weekdayLetter(iso: string): string {
  const d = new Date(iso + "T12:00:00");
  return ["S", "M", "T", "W", "T", "F", "S"][d.getDay()] ?? "T";
}

function normalizeMetricParam(raw?: string): HistoryMetricKey {
  if (
    raw === "all" ||
    raw === "calories" ||
    raw === "water" ||
    raw === "steps" ||
    raw === "sleep" ||
    raw === "weight"
  ) {
    return raw;
  }
  if (raw === "kcal") return "calories";
  return "all";
}

function avg(arr: number[]): number {
  if (arr.length === 0) return 0;
  return Math.round(arr.reduce((a, b) => a + b, 0) / arr.length);
}

/**
 * 1:1 port of prototype `Trends.dc.html` (all 6 metric tabs: Everything, Calories,
 * Water, Steps, Sleep, Weight) shared cleanly by Diet (?metric=calories) and
 * Fitness (?metric=steps). No floating bottom nav inside History.
 */
export default function HealthTrendsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ metric?: string; source?: string }>();
  const sourceModule = params.source === "fitness" ? "fitness" : "diet";

  const [tab, setTab] = useState<HistoryMetricKey>(() =>
    normalizeMetricParam(params.metric),
  );
  const [selectedBarIdx, setSelectedBarIdx] = useState(12);
  const [snaps, setSnaps] = useState<DailyHealthSnapshot[]>([]);
  const [weights, setWeights] = useState<WeightLog[]>([]);
  const [dietDays, setDietDays] = useState<DietDay[]>([]);
  const [shown, setShown] = useState(7);
  const [targets, setTargets] = useState<DailyTargets | null>(null);
  const [goals, setGoals] = useState({
    waterGoalMl: 2500,
    stepsGoal: 10000,
    sleepGoalMin: 420,
    weightKg: 74.7,
    goalKg: 70,
  });

  const load = useCallback(async () => {
    const [data, wl, tgt, g, diet] = await Promise.all([
      getDailySnapshotsRange(13),
      getAllWeightLogs(),
      getCurrentDailyTargets(),
      getGoalsOrDefaults(),
      getDietDays(),
    ]);
    setSnaps(data);
    setDietDays(diet);
    setWeights(wl);
    setTargets(tgt);
    setGoals(g);
    setSelectedBarIdx(Math.max(0, data.length - 1));
  }, []);

  useLiveSync("health", load);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const last7 = useMemo(() => snaps.slice(-7), [snaps]);
  const newestDays = useMemo(() => [...snaps].reverse().slice(0, shown), [snaps, shown]);
  const targetKcal = targets?.kcal ?? 1870;
  // A day is judged by the target it had then, not by today's
  const targetOn = useCallback(
    (date: string) => dietDays.find((d) => d.localDate === date)?.targetKcal ?? targetKcal,
    [dietDays, targetKcal],
  );

  // 7-day averages for `Everything` tab (matching prototype!)
  const avg7Kcal = avg(last7.filter((d) => d.kcal > 0).map((d) => d.kcal));
  const avg7Water = avg(last7.filter((d) => d.waterMl > 0).map((d) => d.waterMl));
  const avg7Steps = avg(last7.filter((d) => d.steps > 0).map((d) => d.steps));
  const avg7Sleep = avg(last7.filter((d) => d.sleepMin > 0).map((d) => d.sleepMin));

  // 13-day averages for individual tabs
  const avg13Kcal = avg(snaps.filter((d) => d.kcal > 0).map((d) => d.kcal));
  const avg13Water = avg(snaps.filter((d) => d.waterMl > 0).map((d) => d.waterMl));
  const avg13Steps = avg(snaps.filter((d) => d.steps > 0).map((d) => d.steps));
  const avg13Sleep = avg(snaps.filter((d) => d.sleepMin > 0).map((d) => d.sleepMin));

  // Live 13-day splits for metric-specific Coach card
  const gymDays = useMemo(() => snaps.filter((d) => d.workoutMin > 0), [snaps]);
  const restDays = useMemo(() => snaps.filter((d) => d.workoutMin === 0), [snaps]);
  const shortSleepDays = useMemo(
    () => snaps.filter((d) => d.sleepMin > 0 && d.sleepMin < SHORT_SLEEP_THRESHOLD_MIN),
    [snaps],
  );
  const restedDays = useMemo(
    () => snaps.filter((d) => d.sleepMin >= SHORT_SLEEP_THRESHOLD_MIN),
    [snaps],
  );

  const rangeLabel = useMemo(() => {
    if (last7.length < 2) return "last 7 days";
    const first = new Date(last7[0].date + "T12:00:00");
    const last = new Date(last7[last7.length - 1].date + "T12:00:00");
    return `${first.getMonth() === last.getMonth() ? first.getDate() : first.toLocaleDateString("en-GB", { day: "numeric", month: "long" })} to ${last.toLocaleDateString("en-GB", { day: "numeric", month: "long" })}`;
  }, [last7]);

  const matrixRows: MatrixRowSpec[] = useMemo(
    () => [
      {
        key: "calories",
        label: "Calories",
        color: "#4f3eef",
        cells: last7.map((d) => ({
          ok: isCaloriesOnTarget(d.kcal, targetOn(d.date)),
          over: d.kcal > targetOn(d.date) * 1.05,
          ratio: targetOn(d.date) > 0 ? Math.min(1, d.kcal / targetOn(d.date)) : 0,
        })),
      },
      {
        key: "water",
        label: "Water",
        color: "#2f6fe6",
        cells: last7.map((d) => ({
          ok: isWaterOnTarget(d.waterMl, goals.waterGoalMl),
          ratio: goals.waterGoalMl > 0 ? Math.min(1, d.waterMl / goals.waterGoalMl) : 0,
        })),
      },
      {
        key: "steps",
        label: "Steps",
        color: "#069166",
        cells: last7.map((d) => ({
          ok: isStepsOnTarget(d.steps, goals.stepsGoal),
          ratio: goals.stepsGoal > 0 ? Math.min(1, d.steps / goals.stepsGoal) : 0,
        })),
      },
      {
        key: "sleep",
        label: "Sleep",
        color: "#5b4fd6",
        cells: last7.map((d) => ({
          ok: isSleepOnTarget(d.sleepMin, goals.sleepGoalMin),
          ratio: goals.sleepGoalMin > 0 ? Math.min(1, d.sleepMin / goals.sleepGoalMin) : 0,
        })),
      },
    ],
    [last7, targetOn, goals],
  );

  // Build 13-bar series for active bar metric
  const barChartProps = useMemo(() => {
    if (tab === "calories") {
      const bars: BarDatum[] = snaps.map((d) => ({
        date: d.date,
        weekdayLetter: weekdayLetter(d.date),
        shortDate: formatShortDay(d.date),
        value: d.kcal,
        displayValue: d.kcal > 0 ? `${d.kcal.toLocaleString()} kcal` : "No log",
        onTarget: isCaloriesOnTarget(d.kcal, targetOn(d.date)),
      }));
      return {
        avgDisplay: avg13Kcal.toLocaleString(),
        avgLabel: "calories a day",
        hitCount: bars.filter((b) => b.onTarget).length,
        goalValue: targetKcal,
        goalLegend: `Goal ${targetKcal.toLocaleString()} kcal`,
        accentColor: "#4f3eef",
        softColor: "#b7affa",
        bars,
      };
    }
    if (tab === "water") {
      const bars: BarDatum[] = snaps.map((d) => ({
        date: d.date,
        weekdayLetter: weekdayLetter(d.date),
        shortDate: formatShortDay(d.date),
        value: d.waterMl,
        displayValue: d.waterMl > 0 ? `${d.waterMl.toLocaleString()} ml` : "No log",
        onTarget: isWaterOnTarget(d.waterMl, goals.waterGoalMl),
      }));
      return {
        avgDisplay: `${avg13Water.toLocaleString()} ml`,
        avgLabel: "water a day",
        hitCount: bars.filter((b) => b.onTarget).length,
        goalValue: goals.waterGoalMl,
        goalLegend: `Goal ${goals.waterGoalMl.toLocaleString()} ml`,
        accentColor: "#2f6fe6",
        softColor: "#8cc2fa",
        bars,
      };
    }
    if (tab === "steps") {
      const bars: BarDatum[] = snaps.map((d) => ({
        date: d.date,
        weekdayLetter: weekdayLetter(d.date),
        shortDate: formatShortDay(d.date),
        value: d.steps,
        displayValue: d.steps > 0 ? d.steps.toLocaleString() : "No log",
        onTarget: isStepsOnTarget(d.steps, goals.stepsGoal),
      }));
      return {
        avgDisplay: avg13Steps.toLocaleString(),
        avgLabel: "steps a day",
        hitCount: bars.filter((b) => b.onTarget).length,
        goalValue: goals.stepsGoal,
        goalLegend: `Goal ${goals.stepsGoal.toLocaleString()}`,
        accentColor: "#069166",
        softColor: "#8fd9bf",
        bars,
      };
    }
    if (tab === "sleep") {
      const bars: BarDatum[] = snaps.map((d) => ({
        date: d.date,
        weekdayLetter: weekdayLetter(d.date),
        shortDate: formatShortDay(d.date),
        value: d.sleepMin,
        displayValue: d.sleepMin > 0 ? formatSpacedSleep(d.sleepMin) : "No log",
        onTarget: isSleepOnTarget(d.sleepMin, goals.sleepGoalMin),
      }));
      return {
        avgDisplay: avg13Sleep > 0 ? formatSpacedSleep(avg13Sleep) : "0 h",
        avgLabel: "a night",
        hitCount: bars.filter((b) => b.onTarget).length,
        goalValue: goals.sleepGoalMin,
        goalLegend: `Goal ${formatSpacedSleep(goals.sleepGoalMin)}`,
        accentColor: "#5b4fd6",
        softColor: "#b7affa",
        bars,
      };
    }
    return null;
  }, [tab, snaps, targetKcal, targetOn, goals, avg13Kcal, avg13Water, avg13Steps, avg13Sleep]);

  // Metric-specific live Coach text (matching prototype copy style!)
  const coachText = useMemo(() => {
    if (tab === "all") {
      const gw = avg(gymDays.filter((d) => d.waterMl > 0).map((d) => d.waterMl));
      const rw = avg(restDays.filter((d) => d.waterMl > 0).map((d) => d.waterMl));
      if (gw > 0 && rw > 0 && gw > rw + 200) {
        return `Gym days pull everything up. On them you average ${gw.toLocaleString()} ml of water, on rest days only ${rw.toLocaleString()}.`;
      }
      return "Tap to open your weekly coach report with patterns across sleep, calories, water, and steps.";
    }
    if (tab === "calories") {
      const sc = avg(shortSleepDays.filter((d) => d.kcal > 0).map((d) => d.kcal));
      const rc = avg(restedDays.filter((d) => d.kcal > 0).map((d) => d.kcal));
      if (shortSleepDays.length >= 2 && rc > 0 && sc > rc + 100) {
        const diff = Math.round((sc - rc) / 10) * 10;
        return `After nights under 6.5 hours you ate about ${diff} calories more. Sleep first, then diet.`;
      }
      return `Your daily calorie target is ${targetKcal.toLocaleString()} kcal with ${targets?.proteinG ?? 127} g protein (1.7 g/kg).`;
    }
    if (tab === "water") {
      const hits = snaps.filter((d) => isWaterOnTarget(d.waterMl, goals.waterGoalMl)).length;
      const gw = avg(gymDays.filter((d) => d.waterMl > 0).map((d) => d.waterMl));
      const rw = avg(restDays.filter((d) => d.waterMl > 0).map((d) => d.waterMl));
      const tip =
        gw > rw + 200 && rw > 0
          ? "Rest days need the hourly alert most."
          : "A glass every hour from 9 AM gets you there.";
      return `You hit ${goals.waterGoalMl.toLocaleString()} ml on ${hits} of ${snaps.length} days. ${tip}`;
    }
    if (tab === "steps") {
      const gs = avg(gymDays.filter((d) => d.steps > 0).map((d) => d.steps));
      const rs = avg(restDays.filter((d) => d.steps > 0).map((d) => d.steps));
      if (gs > 0 && rs > 0 && gs > rs + 500) {
        return `Gym days average ${gs.toLocaleString()} steps, rest days ${rs.toLocaleString()}. A 20 minute walk on rest days adds about 2,000.`;
      }
      return "A 20 minute walk after dinner adds roughly 2,000 steps without feeling like a workout.";
    }
    if (tab === "sleep") {
      const ss = avg(shortSleepDays.filter((d) => d.steps > 0).map((d) => d.steps));
      const rs = avg(restedDays.filter((d) => d.steps > 0).map((d) => d.steps));
      if (shortSleepDays.length > 0 && ss > 0 && rs > ss + 400) {
        return `${shortSleepDays.length} nights were under 6.5 hours, and the next day you walked ${ss.toLocaleString()} steps instead of ${rs.toLocaleString()}.`;
      }
      return "Protecting 7+ hours of sleep makes both calories and steps noticeably easier the next day.";
    }
    const fc = calculateWeightForecast(weights, goals.goalKg);
    if (fc.weeklyPaceKg != null) {
      const pace = Math.abs(fc.weeklyPaceKg).toFixed(1);
      if (fc.forecastDateIso) return `About ${pace} kg a week towards your goal of ${goals.goalKg} kg.`;
      return pace === "0.0"
        ? "Your weight is steady."
        : `Your weight is moving ${pace} kg a week away from your goal of ${goals.goalKg} kg.`;
    }
    return "Weigh in once a week after waking up and before eating for the clearest trend.";
  }, [tab, gymDays, restDays, shortSleepDays, restedDays, snaps, targetKcal, targets, goals, weights]);

  const latestKg = weights[weights.length - 1]?.kg ?? goals.weightKg;
  const weightSub = useMemo(() => {
    if (weights.length < 2) return `Goal ${goals.goalKg} kg`;
    const diff = Math.round((latestKg - weights[0].kg) * 10) / 10;
    const since = new Date(weights[0].localDate + "T12:00:00").toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
    });
    if (diff < 0) return `${Math.abs(diff).toFixed(1)} kg down since ${since}`;
    if (diff > 0) return `${diff.toFixed(1)} kg up since ${since}`;
    return `Steady since ${since}`;
  }, [weights, latestKg, goals.goalKg]);

  const openCoachReport = () => {
    Haptics.selectionAsync().catch(() => { });
    router.push({ pathname: "/healthCoachReport", params: { source: sourceModule } } as any);
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8 }]}>
      {/* Header: "Last 13 days" + H1 "History" + Right Close X */}
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>Last 13 days</Text>
          <Text style={styles.pageTitle}>History</Text>
        </View>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          style={styles.closeBtn}
          accessibilityLabel="Close history"
        >
          <Ionicons name="close" size={21} color="#111827" />
        </Pressable>
      </View>

      {/* 6 Horizontal Metric Pills */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ maxHeight: 52 }}
        contentContainerStyle={styles.tabRow}
      >
        {TABS.map((t) => {
          const active = tab === t.key;
          return (
            <Pressable
              key={t.key}
              onPress={() => {
                Haptics.selectionAsync().catch(() => { });
                setTab(t.key);
                setSelectedBarIdx(Math.max(0, snaps.length - 1));
                setShown(7);
              }}
              style={[styles.tabPill, active && styles.tabPillActive]}
            >
              <Text style={[styles.tabText, active && { color: "#ffffff" }]}>
                {t.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: Math.max(insets.bottom, 22) + 18 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Tab 1: Everything (7-day Goals Matrix + Clickable 2x2 7-day Averages) */}
        {tab === "all" && (
          <>
            <GoalsMatrixCard
              rangeLabel={rangeLabel}
              dayLetters={last7.map((d) => weekdayLetter(d.date))}
              rows={matrixRows}
              onSelectRow={(k) => setTab(k)}
            />

            <View style={styles.avgGrid}>
              <AvgTile
                dot="#4f3eef"
                label="Calories"
                value={`${avg7Kcal.toLocaleString()} kcal`}
                onPress={() => setTab("calories")}
              />
              <AvgTile
                dot="#2f6fe6"
                label="Water"
                value={`${avg7Water.toLocaleString()} ml`}
                onPress={() => setTab("water")}
              />
              <AvgTile
                dot="#069166"
                label="Steps"
                value={avg7Steps.toLocaleString()}
                onPress={() => setTab("steps")}
              />
              <AvgTile
                dot="#5b4fd6"
                label="Sleep"
                value={avg7Sleep > 0 ? formatSpacedSleep(avg7Sleep) : "—"}
                onPress={() => setTab("sleep")}
              />
            </View>
          </>
        )}

        {/* Tabs 2–5: Interactive 13-Day Bar Charts (Calories / Water / Steps / Sleep) */}
        {barChartProps && (
          <MetricBarChartCard
            avgDisplay={barChartProps.avgDisplay}
            avgLabel={barChartProps.avgLabel}
            hitCount={barChartProps.hitCount}
            totalCount={snaps.length}
            goalValue={barChartProps.goalValue}
            goalLegend={barChartProps.goalLegend}
            accentColor={barChartProps.accentColor}
            softColor={barChartProps.softColor}
            bars={barChartProps.bars}
            selectedIdx={selectedBarIdx}
            onSelectBar={setSelectedBarIdx}
          />
        )}

        {/* Tab 6: Weight 7-Point Line Chart (only shows real logged weigh-ins) */}
        {tab === "weight" && (
          weights.length === 0 ? (
            <View style={styles.listCard}>
              <Text style={styles.listHeading}>No weigh-ins yet</Text>
              <Text style={styles.emptyTxt}>
                Log your starting weight in Fitness → Weight to see your weekly trend line here.
              </Text>
            </View>
          ) : (
            <WeightHistoryChartCard
              latestKg={latestKg}
              subtitle={weightSub}
              logs={weights}
            />
          )
        )}

        {/* Metric-Specific Dark #1D1D42 Coach Card (present on EVERY tab!) */}
        <Pressable
          onPress={openCoachReport}
          style={({ pressed }) => [styles.darkCoach, pressed && { opacity: 0.92 }]}
        >
          <CoachFigure size={56} />
          <Text style={styles.darkCoachText}>{coachText}</Text>
          <Ionicons name="chevron-forward" size={19} color="#cfcde8" />
        </Pressable>

        {/* Bottom Card: "Weigh-ins" (Weight tab) OR "Open a day" (other 5 tabs) */}
        <View style={styles.listCard}>
          <Text style={styles.listHeading}>
            {tab === "weight" ? "Weigh-ins" : tab === "calories" ? "Your diet, day by day" : "Open a day"}
          </Text>

          {tab === "weight" ? (
            weights.length === 0 ? (
              <Text style={styles.emptyTxt}>No weigh-ins logged yet.</Text>
            ) : (
              [...weights]
                .reverse()
                .slice(0, shown)
                .map((w, idx, arr) => (
                  <Pressable
                    key={w.id}
                    onPress={() =>
                      router.push({
                        pathname: "/healthDayDetail",
                        params: { date: w.localDate },
                      } as any)
                    }
                    style={[
                      styles.dayRow,
                      idx < arr.length - 1 && styles.rowBorder,
                    ]}
                  >
                    <View style={[styles.dot, { backgroundColor: "#069166" }]} />
                    <Text style={styles.dayDate}>{formatDayMonth(w.localDate)}</Text>
                    <Text style={styles.dayVal}>{w.kg.toFixed(1)} kg</Text>
                    <Ionicons name="chevron-forward" size={17} color="#8a92a6" />
                  </Pressable>
                ))
            )
          ) : tab === "calories" ? (
            dietDays.length === 0 ? (
              <Text style={styles.emptyTxt}>
                Log a meal, and every day is kept here with what was over or short.
              </Text>
            ) : (
              dietDays.slice(0, shown).map((day, idx, arr) => {
                const isToday = day.localDate === todayISO();
                const [kcal, ...rest] = dietBalance(day);
                return (
                  <Pressable
                    key={day.localDate}
                    onPress={() =>
                      router.push({
                        pathname: "/healthDayDetail",
                        params: { date: day.localDate },
                      } as any)
                    }
                    style={[styles.dietRow, idx < arr.length - 1 && styles.rowBorder]}
                  >
                    <View style={{ flex: 1, gap: 3 }}>
                      <View style={styles.dietTop}>
                        <Text style={styles.dayDate}>
                          {isToday ? "Today" : formatShortDay(day.localDate)}
                        </Text>
                        <Text
                          style={[
                            styles.dayVal,
                            { color: kcal.state === "over" ? "#8a5200" : kcal.state === "ok" ? "#066b4c" : "#3a2fd0" },
                          ]}
                        >
                          {balanceText(kcal, isToday)}
                        </Text>
                      </View>
                      <Text style={styles.dietSub}>
                        {day.kcal.toLocaleString()} of {day.targetKcal.toLocaleString()} kcal
                      </Text>
                      <Text style={styles.dietSub}>
                        {rest
                          .map((r) => `${r.label} ${balanceText(r, isToday).toLowerCase()}`)
                          .join(" · ")}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={17} color="#8a92a6" />
                  </Pressable>
                );
              })
            )
          ) : (
            newestDays.map((day, idx) => {
              const calOk = isCaloriesOnTarget(day.kcal, targetOn(day.date));
              const waterOk = isWaterOnTarget(day.waterMl, goals.waterGoalMl);
              const stepsOk = isStepsOnTarget(day.steps, goals.stepsGoal);
              const sleepOk = isSleepOnTarget(day.sleepMin, goals.sleepGoalMin);
              const goalsHit = [calOk, waterOk, stepsOk, sleepOk].filter(Boolean).length;

              let dotColor = "#f0a020";
              let rightVal = `${goalsHit} of 4 goals`;
              if (tab === "all") {
                dotColor = goalsHit >= 3 ? "#069166" : "#f0a020";
                rightVal = `${goalsHit} of 4 goals`;
              } else if (tab === "water") {
                dotColor = waterOk ? "#2f6fe6" : "#f0a020";
                rightVal = day.waterMl > 0 ? `${day.waterMl.toLocaleString()} ml` : "No log";
              } else if (tab === "steps") {
                dotColor = stepsOk ? "#069166" : "#f0a020";
                rightVal = day.steps.toLocaleString();
              } else if (tab === "sleep") {
                dotColor = sleepOk ? "#5b4fd6" : "#f0a020";
                rightVal = day.sleepMin > 0 ? formatSpacedSleep(day.sleepMin) : "—";
              }

              return (
                <Pressable
                  key={day.date}
                  onPress={() =>
                    router.push({
                      pathname: "/healthDayDetail",
                      params: { date: day.date },
                    } as any)
                  }
                  style={[
                    styles.dayRow,
                    idx < newestDays.length - 1 && styles.rowBorder,
                  ]}
                >
                  <View style={[styles.dot, { backgroundColor: dotColor }]} />
                  <Text style={styles.dayDate}>{formatShortDay(day.date)}</Text>
                  <Text style={styles.dayVal}>{rightVal}</Text>
                  <Ionicons name="chevron-forward" size={17} color="#8a92a6" />
                </Pressable>
              );
            })
          )}
          {shown <
            (tab === "weight" ? weights : tab === "calories" ? dietDays : snaps).length && (
            <Pressable
              onPress={() => setShown((n) => n + 14)}
              accessibilityRole="button"
              style={styles.moreBtn}
            >
              <Text style={styles.moreText}>Show more</Text>
            </Pressable>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

function AvgTile({
  dot,
  label,
  value,
  onPress,
}: {
  dot: string;
  label: string;
  value: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync().catch(() => { });
        onPress();
      }}
      style={({ pressed }) => [styles.avgCard, pressed && { opacity: 0.9 }]}
    >
      <View style={styles.avgTop}>
        <View style={[styles.avgDot, { backgroundColor: dot }]} />
        <Text style={styles.avgLbl}>{label}</Text>
      </View>
      <Text style={styles.avgVal}>{value}</Text>
      <Text style={styles.avgSub}>daily average</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#f1f2f7" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  eyebrow: { fontSize: 14, fontWeight: "600", color: "#5c6475" },
  pageTitle: {
    fontSize: 30,
    lineHeight: 34,
    fontWeight: "800",
    letterSpacing: -1.1,
    color: "#111827",
  },
  closeBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
  },
  tabRow: {
    paddingHorizontal: 20,
    gap: 8,
    alignItems: "center",
    paddingBottom: 10,
  },
  tabPill: {
    height: 42,
    paddingHorizontal: 17,
    borderRadius: 999,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
  },
  tabPillActive: { backgroundColor: "#111725" },
  tabText: { fontSize: 14, fontWeight: "700", color: "#111827" },

  scroll: { paddingHorizontal: 18, paddingTop: 4, gap: 14 },

  avgGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  avgCard: {
    width: "48.1%",
    backgroundColor: "#ffffff",
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 3,
  },
  avgTop: { flexDirection: "row", alignItems: "center", gap: 7 },
  avgDot: { width: 9, height: 9, borderRadius: 4.5 },
  avgLbl: { fontSize: 13.5, fontWeight: "700", color: "#5c6475" },
  avgVal: {
    fontSize: 21,
    fontWeight: "800",
    letterSpacing: -0.6,
    color: "#111827",
    fontVariant: ["tabular-nums"],
  },
  avgSub: { fontSize: 12.5, fontWeight: "600", color: "#5c6475" },

  darkCoach: {
    backgroundColor: "#1d1d42",
    borderRadius: 24,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  darkCoachText: {
    flex: 1,
    fontSize: 14.5,
    lineHeight: 21,
    fontWeight: "600",
    color: "#ffffff",
  },

  listCard: {
    backgroundColor: "#ffffff",
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 4,
  },
  listHeading: {
    fontSize: 16.5,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 4,
  },
  emptyTxt: {
    fontSize: 13.5,
    color: "#5c6475",
    paddingVertical: 16,
  },
  dayRow: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  dietRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12 },
  dietTop: { flexDirection: "row", alignItems: "baseline", gap: 10 },
  dietSub: { fontSize: 13, lineHeight: 18, fontWeight: "600", color: "#5c6475" },
  moreBtn: { minHeight: 48, alignItems: "center", justifyContent: "center" },
  moreText: { fontSize: 14.5, fontWeight: "700", color: "#3a2fd0" },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: "#e9eaf2" },
  dot: { width: 10, height: 10, borderRadius: 5 },
  dayDate: { flex: 1, fontSize: 15, fontWeight: "700", color: "#111827" },
  dayVal: {
    fontSize: 14.5,
    fontWeight: "700",
    color: "#5c6475",
    fontVariant: ["tabular-nums"],
  },
});
