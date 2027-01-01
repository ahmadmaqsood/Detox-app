import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, {
  Circle,
  Line,
  Polyline,
  Text as SvgText,
} from "react-native-svg";

import { CoachFigure } from "@/components/health/figures/CoachFigure";
import { HealthBottomNav } from "@/components/health/HealthBottomNav";
import { todayISO } from "@/lib/dateUtils";
import { useLiveSync } from "@/lib/liveSync";
import { calculateWeightForecast } from "@/lib/health/calculations";
import {
  getAllWeightLogs,
  getGoalsOrDefaults,
  getHealthProfile,
  getLatestCoachReport,
} from "@/lib/health/healthStorage";
import type { WeightLog } from "@/lib/health/types";

function formatShortDate(iso: string): string {
  const d = new Date(iso + "T12:00:00");
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function formatLongDate(iso: string): string {
  const d = new Date(iso + "T12:00:00");
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function MiniSparkline({ values }: { values: number[] }) {
  const pts = useMemo(() => {
    if (values.length < 2) return "4,14 70,14";
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = Math.max(0.3, max - min);
    return values
      .map((v, i) => {
        const x = 4 + (i / (values.length - 1)) * 66;
        const y = 23 - ((v - min) / span) * 18;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
  }, [values]);

  return (
    <Svg width={74} height={28} viewBox="0 0 74 28">
      <Polyline
        points={pts}
        fill="none"
        stroke="#069166"
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/**
 * 1:1 port of prototype `WeightTrend.dc.html` (`Weight progress`):
 * - Header: "Since <date>" + H1 "Weight" + Reminders bell
 * - Main card: 50px kg + delta + mint "Weigh in" pill -> /fitWeighIn,
 *   full SVG chart w/ 3 gridlines, dashed indigo Goal line, green actual line + dots, dotted #8fd9bf forecast
 * - Indigo #4f3eef forecast card (planned vs real weekly pace & ETA)
 * - 3-row changes card (Last 7 days, Last 4 weeks, Since the start + 74x28 mini sparklines)
 * - Coach card + Floating bottom nav (Weight active)
 */
export default function FitWeightProgressScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [logs, setLogs] = useState<WeightLog[]>([]);
  const [goalKg, setGoalKg] = useState(70);
  const [fallbackKg, setFallbackKg] = useState(74.7);
  const [hasProfileSetup, setHasProfileSetup] = useState(false);
  const [plannedPaceKg, setPlannedPaceKg] = useState(0.5);
  const [coachTip, setCoachTip] = useState(
    "Weigh in once a week after waking up and before eating for the clearest trend.",
  );

  const load = useCallback(async () => {
    const [all, g, prof, rep] = await Promise.all([
      getAllWeightLogs(),
      getGoalsOrDefaults(),
      getHealthProfile(),
      getLatestCoachReport(),
    ]);
    setLogs(all);
    setGoalKg(g.goalKg);
    setFallbackKg(g.weightKg);
    setHasProfileSetup(Boolean(prof?.setupCompleted));
    setPlannedPaceKg(prof?.pace === "gentle" ? 0.25 : 0.5);
    if (rep?.insights?.[0]) {
      setCoachTip(rep.insights[0].finding);
    }
  }, []);

  useLiveSync("health", load);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const hasWeight = logs.length > 0 || hasProfileSetup;
  const latestKg = logs[logs.length - 1]?.kg ?? fallbackKg;
  const firstLog = logs[0] ?? null;
  const forecast = calculateWeightForecast(logs, goalKg);

  const headerSub = firstLog
    ? `Since ${new Date(firstLog.localDate + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "long" })}`
    : "Weight progress";

  const deltaSummary = useMemo(() => {
    if (logs.length < 2) return `Goal ${goalKg} kg`;
    const first = logs[0];
    const last = logs[logs.length - 1];
    const diff = Math.round((last.kg - first.kg) * 10) / 10;
    const days = Math.max(
      1,
      Math.round(
        (new Date(last.localDate + "T12:00:00").getTime() -
          new Date(first.localDate + "T12:00:00").getTime()) /
        86_400_000,
      ),
    );
    const weeks = Math.max(1, Math.round(days / 7));
    if (diff < 0) {
      return `${Math.abs(diff).toFixed(1)} kg down in ${weeks} ${weeks === 1 ? "week" : "weeks"}`;
    }
    if (diff > 0) {
      return `${diff.toFixed(1)} kg up in ${weeks} ${weeks === 1 ? "week" : "weeks"}`;
    }
    return `Steady over ${weeks} ${weeks === 1 ? "week" : "weeks"}`;
  }, [logs, goalKg]);

  // Chart geometry (viewBox 0 0 314 210); the goal can be below or above the current weight
  const chart = useMemo(() => {
    const recent = logs.slice(-10);
    const kgs = recent.length > 0 ? recent.map((l) => l.kg) : [latestKg];
    const topW = Math.ceil(Math.max(...kgs, goalKg) + 0.5);
    const botW = Math.min(goalKg, Math.floor(Math.min(...kgs)));
    const span = Math.max(2, topW - botW);
    const yFor = (val: number) => 24 + ((topW - val) / span) * (178 - 24);

    // 3 horizontal gridlines above Goal line (y = 44.3, 88.9, 133.5)
    const gridVals = [
      Math.round((topW - ((44.3 - 24) / (178 - 24)) * span) * 10) / 10,
      Math.round((topW - ((88.9 - 24) / (178 - 24)) * span) * 10) / 10,
      Math.round((topW - ((133.5 - 24) / (178 - 24)) * span) * 10) / 10,
    ];

    const actualXStart = 42;
    const actualXEnd = 200;
    const dots =
      recent.length >= 2
        ? recent.map((l, i) => ({
          id: l.id,
          x: actualXStart + (i / (recent.length - 1)) * (actualXEnd - actualXStart),
          y: yFor(l.kg),
        }))
        : [{ id: "cur", x: actualXEnd, y: yFor(latestKg) }];

    const lastDot = dots[dots.length - 1];
    return {
      firstDate: recent[0]?.localDate ?? null,
      lastDate: recent.at(-1)?.localDate ?? null,
      gridVals,
      dots,
      actualPts: dots.map((d) => `${d.x.toFixed(1)},${d.y.toFixed(1)}`).join(" "),
      lastDot,
      goalY: yFor(goalKg),
    };
  }, [logs, latestKg, goalKg]);

  // 3-row period changes
  const changeRows = useMemo(() => {
    const nowTs = Date.now();
    const buildWindow = (days: number | null) => {
      if (logs.length === 0) return { delta: null as number | null, vals: [latestKg, latestKg] };
      const filtered =
        days == null
          ? logs
          : logs.filter(
            (l) => nowTs - new Date(l.localDate + "T12:00:00").getTime() <= days * 86_400_000,
          );
      const list = filtered;
      if (list.length < 2) return { delta: null as number | null, vals: [latestKg, latestKg] };
      const d = Math.round((list[list.length - 1].kg - list[0].kg) * 10) / 10;
      return { delta: d, vals: list.map((l) => l.kg) };
    };

    return [
      { label: "Last 7 days", ...buildWindow(7) },
      { label: "Last 4 weeks", ...buildWindow(28) },
      { label: "Since the start", ...buildWindow(null) },
    ];
  }, [logs, latestKg]);

  const pace = forecast.weeklyPaceKg;
  const paceText = pace === null ? "" : `${Math.abs(pace).toFixed(1)} kg a week`;
  // Losing more than about 1% of body weight a week is more than doctors advise
  const forecastNote =
    pace === null
      ? "After 3 weigh-ins over 14 days you see your pace and the date you get there."
      : Math.abs(latestKg - goalKg) < 0.3
        ? "You are at your goal. Keep weighing in once a week."
        : forecast.forecastDateIso
          ? pace > Math.max(1, latestKg * 0.01)
            ? `You are losing ${paceText}. That is fast. Eat your full calories and talk to a doctor if it goes on.`
            : `You planned ${plannedPaceKg} kg a week. Your real pace is ${paceText}.`
          : Math.abs(pace) < 0.05
            ? "Your weight is steady right now."
            : `Your weight is going ${pace > 0 ? "down" : "up"} by ${paceText}, away from your goal.`;

  const formatSignedKg = (d: number | null) => {
    if (d == null) return "—";
    if (d === 0) return "0.0 kg";
    return d < 0 ? `−${Math.abs(d).toFixed(1)} kg` : `+${d.toFixed(1)} kg`;
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8 }]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>{headerSub}</Text>
          <Text style={styles.pageTitle}>Weight</Text>
        </View>
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.push("/healthReminders" as any);
          }}
          style={styles.bellBtn}
          accessibilityLabel="Reminders"
        >
          <Ionicons name="notifications-outline" size={21} color="#111827" />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Main Chart Card */}
        <View style={styles.card}>
          <View style={styles.topRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.bigKg}>
                {hasWeight ? latestKg.toFixed(1) : "—"}
                {hasWeight && <Text style={styles.bigUnit}> kg</Text>}
              </Text>
              <Text style={styles.lostText}>
                {hasWeight ? deltaSummary : "Tap Weigh in to log your starting weight"}
              </Text>
            </View>

            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                router.push("/fitWeighIn" as any);
              }}
              style={({ pressed }) => [styles.weighInBtn, pressed && { opacity: 0.88 }]}
            >
              <Text style={styles.weighInText}>Weigh in</Text>
            </Pressable>
          </View>

          {/* SVG Trend + Dotted Forecast Chart (only rendered once user logs at least 1 weigh-in) */}
          {logs.length === 0 ? (
            <View style={{ paddingVertical: 26, alignItems: "center", gap: 4 }}>
              <Text style={{ fontSize: 14, fontWeight: "700", color: "#5c6475" }}>
                No weigh-ins logged yet
              </Text>
              <Text style={{ fontSize: 13, color: "#8a92a6", textAlign: "center" }}>
                Tap Weigh in above to record your first weight and unlock your trend line.
              </Text>
            </View>
          ) : (
            <Svg width="100%" height={210} viewBox="0 0 314 210" style={{ marginTop: 14 }}>
              {/* 3 Gridlines */}
              {[44.3, 88.9, 133.5].map((y) => (
                <Line
                  key={y}
                  x1={34}
                  y1={y}
                  x2={310}
                  y2={y}
                  stroke="#e9eaf2"
                  strokeWidth={1.5}
                />
              ))}
              {[44.3, 88.9, 133.5].map((y, idx) => Math.abs(y - chart.goalY) < 14 ? null : (
                <SvgText
                  key={`g_${y}`}
                  x={26}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="12"
                  fontWeight="600"
                  fill="#5c6475"
                >
                  {Math.round(chart.gridVals[idx])}
                </SvgText>
              ))}

              {/* Dashed Indigo Goal Line */}
              <Line
                x1={34}
                y1={chart.goalY}
                x2={310}
                y2={chart.goalY}
                stroke="#4f3eef"
                strokeWidth={2}
                strokeDasharray="4 5"
              />
              <SvgText
                x={28}
                y={chart.goalY + 4}
                textAnchor="end"
                fontSize="11.5"
                fontWeight="800"
                fill="#3a2fd0"
              >
                Goal
              </SvgText>

              {/* Forecast Dotted Line */}
              {forecast.forecastDateIso && (
                <Line
                  x1={chart.lastDot.x}
                  y1={chart.lastDot.y}
                  x2={294}
                  y2={chart.goalY}
                  stroke="#8fd9bf"
                  strokeWidth={4}
                  strokeLinecap="round"
                  strokeDasharray="1 9"
                />
              )}

              {/* Actual Green Line */}
              {chart.dots.length >= 2 && (
                <Polyline
                  points={chart.actualPts}
                  fill="none"
                  stroke="#069166"
                  strokeWidth={4}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {/* Data Dots */}
              {chart.dots.map((d) => (
                <Circle
                  key={d.id}
                  cx={d.x}
                  cy={d.y}
                  r={5}
                  fill="#ffffff"
                  stroke="#069166"
                  strokeWidth={3}
                />
              ))}

              {/* Goal Endpoint Dot */}
              <Circle
                cx={294}
                cy={chart.goalY}
                r={7}
                fill="#4f3eef"
                stroke="#ffffff"
                strokeWidth={3}
              />

              {/* X-Axis Labels */}
              <SvgText x={42} y={204} fontSize="12" fontWeight="600" fill="#5c6475">
                {chart.dots.length >= 2 && chart.firstDate ? formatShortDate(chart.firstDate) : ""}
              </SvgText>
              <SvgText x={200} y={204} textAnchor="middle" fontSize="12" fontWeight="600" fill="#5c6475">
                {chart.lastDate === todayISO() ? "Today" : chart.lastDate ? formatShortDate(chart.lastDate) : ""}
              </SvgText>
              <SvgText x={308} y={204} textAnchor="end" fontSize="12" fontWeight="600" fill="#5c6475">
                {forecast.forecastDateIso ? formatShortDate(forecast.forecastDateIso) : `${goalKg} kg`}
              </SvgText>
            </Svg>
          )}
        </View>

        {/* 2. Indigo #4f3eef Forecast Card */}
        <View style={styles.forecastCard}>
          <Text style={styles.forecastTitle}>
            {forecast.forecastDateIso
              ? `At this pace you reach ${goalKg} kg around ${formatLongDate(forecast.forecastDateIso)}.`
              : `Your goal is ${goalKg} kg.`}
          </Text>
          <Text style={styles.forecastSub}>
            {forecastNote}
          </Text>
          <Pressable
            onPress={() => router.push("/(drawer)/diet?setup=1" as any)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.goalBtn, pressed && { opacity: 0.85 }]}
          >
            <Text style={styles.goalBtnText}>Change goal</Text>
          </Pressable>
        </View>

        {/* 3. 3-Row Changes Card w/ Mini Sparklines */}
        <View style={[styles.card, { paddingVertical: 6 }]}>
          {changeRows.map((row, idx) => (
            <View
              key={row.label}
              style={[
                styles.changeRow,
                idx < changeRows.length - 1 && styles.rowBorder,
              ]}
            >
              <Text style={styles.changeLbl}>{row.label}</Text>
              <MiniSparkline values={row.vals} />
              <Text style={styles.changeVal}>{formatSignedKg(row.delta)}</Text>
            </View>
          ))}
        </View>

        {/* 4. Coach Card */}
        <Pressable
          onPress={() => router.push("/healthCoachReport?source=fitness" as any)}
          style={({ pressed }) => [styles.coachCard, pressed && { opacity: 0.94 }]}
        >
          <CoachFigure size={58} />
          <Text style={styles.coachText}>{coachTip}</Text>
          <Ionicons name="chevron-forward" size={20} color="#5c6475" />
        </Pressable>
      </ScrollView>

      <HealthBottomNav
        module="fitness"
        active="weight"
        onFabPress={() => router.push("/fitWorkout" as any)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#f1f2f7" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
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
  bellBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
  },
  scroll: { paddingHorizontal: 18, paddingBottom: 112, gap: 14 },

  card: {
    backgroundColor: "#ffffff",
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  bigKg: {
    fontSize: 48,
    lineHeight: 52,
    fontWeight: "800",
    letterSpacing: -2.2,
    color: "#111827",
    fontVariant: ["tabular-nums"],
  },
  bigUnit: { fontSize: 20, fontWeight: "600", color: "#5c6475" },
  lostText: { fontSize: 14.5, fontWeight: "700", color: "#0a6b50", marginTop: 2 },
  weighInBtn: {
    height: 46,
    paddingHorizontal: 18,
    borderRadius: 999,
    backgroundColor: "#7af1c7",
    alignItems: "center",
    justifyContent: "center",
  },
  weighInText: { fontSize: 15, fontWeight: "700", color: "#0c1f1a" },

  forecastCard: {
    backgroundColor: "#4f3eef",
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingVertical: 16,
    gap: 6,
  },
  forecastTitle: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "800",
    letterSpacing: -0.4,
    color: "#ffffff",
  },
  forecastSub: {
    fontSize: 14,
    lineHeight: 21,
    fontWeight: "600",
    color: "#e6e3ff",
  },

  goalBtn: {
    alignSelf: "flex-start",
    minHeight: 44,
    marginTop: 6,
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.18)",
    justifyContent: "center",
  },
  goalBtnText: { fontSize: 14, fontWeight: "700", color: "#ffffff" },
  changeRow: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: "#e9eaf2" },
  changeLbl: { flex: 1, fontSize: 15, fontWeight: "700", color: "#111827" },
  changeVal: {
    width: 68,
    textAlign: "right",
    fontSize: 15,
    fontWeight: "800",
    color: "#111827",
    fontVariant: ["tabular-nums"],
  },

  coachCard: {
    backgroundColor: "#ffffff",
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  coachText: {
    flex: 1,
    fontSize: 14.5,
    lineHeight: 21,
    fontWeight: "600",
    color: "#111827",
  },
});
