import { Ionicons } from "@expo/vector-icons";
import { type DrawerNavigationProp } from "@react-navigation/drawer";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useNavigation, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { AccessibilityInfo, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Line, Path, Polyline, Rect } from "react-native-svg";

import { HabitLoader } from "@/components/HabitLoader";
import { CoachFigure } from "@/components/health/figures/CoachFigure";
import { FitAthleteFigure } from "@/components/health/figures/FitAthleteFigure";
import { WalkSceneFigure } from "@/components/health/figures/WalkSceneFigure";
import { HealthBottomNav } from "@/components/health/HealthBottomNav";
import { useLiveSync } from "@/lib/liveSync";
import { todayISO } from "@/lib/dateUtils";
import {
  calculateWalkMinutesLeft,
  SHORT_SLEEP_THRESHOLD_MIN,
  sleepByNight,
} from "@/lib/health/calculations";
import {
  getActiveSleepLog,
  getAllSleepLogs,
  getAllWeightLogs,
  getAllWorkouts,
  getGoalsOrDefaults,
  getHealthProfile,
  getStepDay,
  getTodayEnergyCheck,
  saveEnergyCheck,
} from "@/lib/health/healthStorage";
import { getActiveWorkout, workoutMs, type ActiveWorkout } from "@/lib/health/activeWorkout";
import { syncPedometerSensorSteps } from "@/lib/pedometerService";
import { HEALTH_COLORS } from "@/lib/health/healthTheme";
import type {
  EnergyCheckLevel,
  SleepLog,
  StepDay,
  WeightLog,
  WorkoutRecord,
} from "@/lib/health/types";

function formatSpacedSleep(totalMin: number): string {
  const m = Math.max(0, Math.round(totalMin));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h === 0) return `${rem} min`;
  if (rem === 0) return `${h} h`;
  return `${h} h ${rem} min`;
}

function BatteryTileIcon({
  fillWidth,
  selected,
}: {
  fillWidth: number;
  selected: boolean;
}) {
  const ink = selected ? "#ffffff" : "#3c4257";
  return (
    <Svg width={50} height={24} viewBox="0 0 50 24">
      <Rect
        x={1.5}
        y={1.5}
        width={42}
        height={21}
        rx={7}
        fill="none"
        stroke={ink}
        strokeWidth={2.5}
      />
      <Path
        d="M47.5 9v6"
        stroke={ink}
        strokeWidth={3}
        strokeLinecap="round"
      />
      <Rect
        x={5.5}
        y={5.5}
        width={fillWidth}
        height={13}
        rx={4}
        fill={ink}
      />
    </Svg>
  );
}

export default function FitnessHomeScreen() {
  const navigation = useNavigation<DrawerNavigationProp<any>>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const day = todayISO();

  const [loading, setLoading] = useState(true);
  const [stepDay, setStepDay] = useState<StepDay>({
    localDate: day,
    steps: 0,
    hourly: Array.from({ length: 24 }, () => 0),
    source: "manual",
    updatedAt: "",
  });
  const [goals, setGoals] = useState({
    waterGoalMl: 2500,
    stepsGoal: 10000,
    sleepGoalMin: 420,
    heightCm: 175,
    weightKg: 74.7,
    goalKg: 70,
  });
  const [workouts, setWorkouts] = useState<WorkoutRecord[]>([]);
  const [running, setRunning] = useState<ActiveWorkout | null>(null);
  const [activeSleep, setActiveSleep] = useState<SleepLog | null>(null);
  const [sleepLogs, setSleepLogs] = useState<SleepLog[]>([]);
  const [weights, setWeights] = useState<WeightLog[]>([]);
  const [hasProfileSetup, setHasProfileSetup] = useState(false);
  const [energy, setEnergy] = useState<EnergyCheckLevel | null>(null);
  const [k, setK] = useState(1);

  const load = useCallback(async () => {
    try {
      const [sd, g, prof, wo, actS, allS, wl, en, run] = await Promise.all([
        getStepDay(day),
        getGoalsOrDefaults(),
        getHealthProfile(),
        getAllWorkouts(),
        getActiveSleepLog(),
        getAllSleepLogs(),
        getAllWeightLogs(),
        getTodayEnergyCheck(day),
        getActiveWorkout(),
      ]);
      setRunning(run);
      setStepDay(sd);
      setGoals(g);
      setHasProfileSetup(Boolean(prof?.setupCompleted));
      setWorkouts(wo.filter((w) => w.localDate === day));
      setActiveSleep(actS);
      setSleepLogs(allS.filter((s) => s.durationMin > 0));
      setWeights(wl);
      setEnergy(en);
    } finally {
      setLoading(false);
    }
  }, [day]);

  useLiveSync("health", load);

  useFocusEffect(
    useCallback(() => {
      void load();
      void syncPedometerSensorSteps().then(load).catch(() => {});
      let raf = 0;
      let cancelled = false;
      void AccessibilityInfo.isReduceMotionEnabled()
        .then((reduced) => {
          if (cancelled) return;
          if (reduced) {
            setK(1);
            return;
          }
          const start = Date.now();
          const tick = () => {
            if (cancelled) return;
            const u = Math.min(1, (Date.now() - start) / 1000);
            setK(1 - Math.pow(1 - u, 3));
            if (u < 1) raf = requestAnimationFrame(tick);
          };
          raf = requestAnimationFrame(tick);
        })
        .catch(() => setK(1));
      return () => {
        cancelled = true;
        cancelAnimationFrame(raf);
      };
    }, [load]),
  );

  const handleEnergy = async (level: EnergyCheckLevel) => {
    Haptics.selectionAsync().catch(() => { });
    setEnergy(level);
    await saveEnergyCheck(level, day);
  };

  const dateTitle = new Date().toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  const minLeft = calculateWalkMinutesLeft(stepDay.steps, goals.stepsGoal);
  const stepsLeft = Math.max(0, goals.stepsGoal - stepDay.steps);
  const stepsPct =
    goals.stepsGoal > 0 ? Math.min(1, stepDay.steps / goals.stepsGoal) : 0;

  const hasWorkoutToday = workouts.length > 0;
  const todayWorkoutMin = workouts.reduce((s, w) => s + w.minutes, 0);
  const todayWorkoutKcal = workouts.reduce((s, w) => s + w.kcal, 0);

  const nights = sleepByNight(sleepLogs);
  const lastNightMin = nights[nights.length - 1].min;
  const loggedNights = nights.filter((n) => n.min > 0);
  const shortNightCount = loggedNights.filter((n) => n.min < SHORT_SLEEP_THRESHOLD_MIN).length;

  const hasWeight = weights.length > 0 || hasProfileSetup;
  const latestWeight = weights[weights.length - 1]?.kg ?? goals.weightKg;
  const recentWeights = useMemo(() => weights.slice(-7), [weights]);
  const weightDeltaSummary = useMemo(() => {
    if (!hasWeight) return "Tap to weigh in";
    if (weights.length < 2) return `Goal ${goals.goalKg} kg`;
    const first = weights[0];
    const last = weights[weights.length - 1];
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
    const sign = diff > 0 ? "+" : diff < 0 ? "−" : "";
    return `${sign}${Math.abs(diff).toFixed(1)} kg in ${weeks} ${weeks === 1 ? "week" : "weeks"}`;
  }, [weights, goals.goalKg, hasWeight]);

  const weightSparkPoints = useMemo(() => {
    if (recentWeights.length < 2) {
      return { pts: "6,30 121,30", endX: 121, endY: 30 };
    }
    const vals = recentWeights.map((w) => w.kg);
    const minW = Math.min(...vals);
    const maxW = Math.max(...vals);
    const span = Math.max(0.5, maxW - minW);
    const coords = recentWeights.map((w, i) => {
      const x = 6 + (i / (recentWeights.length - 1)) * 115;
      const y = 40 - ((w.kg - minW) / span) * 28;
      return { x, y };
    });
    return {
      pts: coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" "),
      endX: coords[coords.length - 1].x,
      endY: coords[coords.length - 1].y,
    };
  }, [recentWeights]);

  // Exact prototype coach line reaction to energy & sleep
  const coachLine = useMemo(() => {
    if (energy === "low") {
      return "Low is fine. Keep the gym light today, 25 minutes is enough.";
    }
    if (lastNightMin > 0 && lastNightMin < SHORT_SLEEP_THRESHOLD_MIN) {
      return `You slept ${formatSpacedSleep(lastNightMin)}. Keep intensity steady and hydrate well.`;
    }
    if (lastNightMin > 0) {
      return `You slept ${formatSpacedSleep(lastNightMin)}. Good day for a heavier session.`;
    }
    return "Track your steps, workout, and sleep tonight to get tailored coaching.";
  }, [energy, lastNightMin]);

  if (loading) {
    return (
      <View style={styles.loaderRoot}>
        <HabitLoader size={120} />
      </View>
    );
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8 }]}>
      {/* Prototype Header: Date eyebrow + H1 Fitness + Right Bell */}
      <View style={styles.header}>
        <Pressable
          onPress={() => navigation.openDrawer()}
          hitSlop={10}
          style={styles.menuBtn}
          accessibilityLabel="Open navigation menu"
        >
          <Ionicons name="menu" size={20} color={HEALTH_COLORS.ink} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.dateEyebrow}>{dateTitle}</Text>
          <Text style={styles.pageTitle}>Fitness</Text>
        </View>
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.push("/healthReminders" as any);
          }}
          style={styles.bellBtn}
          accessibilityLabel="Reminders"
        >
          <Ionicons name="notifications-outline" size={21} color={HEALTH_COLORS.ink} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Steps Hero Card (Full WalkScene + Steps Overlay + Horizontal Green Bar) */}
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => { });
            router.push("/fitSteps" as any);
          }}
          style={({ pressed }) => [styles.stepsCard, pressed && { opacity: 0.96 }]}
        >
          <View style={{ position: "relative" }}>
            <WalkSceneFigure height={244} clear animated foot={8} size={0.9} />
            <View style={styles.stepsOverlay} pointerEvents="none">
              <Text style={styles.stepsBig}>
                {Math.round(stepDay.steps * k).toLocaleString()}
              </Text>
              <Text style={styles.stepsGoalSub}>
                of {goals.stepsGoal.toLocaleString()} steps
              </Text>
            </View>
          </View>

          <View style={styles.stepsFoot}>
            <View style={styles.stepsTrack}>
              <View
                style={[
                  styles.stepsFill,
                  { width: `${Math.max(2, stepsPct * k * 100)}%` },
                ]}
              />
            </View>
            <Text style={styles.stepsRemaining}>
              {stepsLeft === 0
                ? "Daily step goal reached!"
                : `${stepsLeft.toLocaleString()} to go, about ${minLeft} minutes of walking`}
            </Text>
          </View>
        </Pressable>

        {/* 2. Dark #1D1D42 Gym / Workout Card */}
        <View style={styles.gymCard}>
          <View style={{ flex: 1 }}>
            <Text style={styles.gymEyebrow}>
              {running ? "Running now" : hasWorkoutToday ? "Today" : "Workout"}
            </Text>
            <Text style={styles.gymTitle}>
              {running
                ? running.runningSince === null
                  ? "Workout paused"
                  : "Workout is on"
                : hasWorkoutToday
                  ? workouts.length === 1
                    ? "Session done"
                    : `${workouts.length} sessions done`
                  : "Start a session"}
            </Text>
            <Text style={styles.gymSub}>
              {running
                ? `${Math.floor(workoutMs(running) / 60_000)} min so far`
                : hasWorkoutToday
                ? `${todayWorkoutMin} min, about ${todayWorkoutKcal} kcal`
                : "Gym, run, home, or walk"}
            </Text>
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                router.push((running ? "/fitWorkout" : "/fitWorkout?start=1") as any);
              }}
              style={({ pressed }) => [
                styles.startPill,
                pressed && { opacity: 0.88 },
              ]}
            >
              <Text style={styles.startPillText}>
                {running ? "Open" : hasWorkoutToday ? "Start another" : "Start now"}
              </Text>
            </Pressable>
            {hasWorkoutToday && (
              <Pressable
                onPress={() =>
                  router.push({ pathname: "/healthDayDetail", params: { date: day } } as any)
                }
                accessibilityRole="button"
                style={styles.gymLink}
              >
                <Text style={styles.gymLinkText}>See or remove</Text>
              </Pressable>
            )}
          </View>

          <FitAthleteFigure move="curl" width={136} height={152} bare />
        </View>

        {/* 3. 2-Column Sleep & Weight Cards */}
        <View style={styles.gridRow}>
          {/* Sleep Card with Mini 7-Bar SVG Chart */}
          <Pressable
            onPress={() => router.push("/fitSleep" as any)}
            style={({ pressed }) => [styles.halfCard, pressed && { opacity: 0.94 }]}
          >
            <View style={styles.cardTopRow}>
              <Ionicons name="moon-outline" size={16} color="#3a2f8f" />
              <Text style={[styles.halfEyebrow, { color: "#3a2f8f" }]}>Sleep</Text>
            </View>
            <Text style={styles.halfVal} numberOfLines={1}>
              {activeSleep
                ? "Sleeping..."
                : lastNightMin > 0
                  ? formatSpacedSleep(lastNightMin)
                  : "Not logged"}
            </Text>

            <Svg width="100%" height={50} viewBox="0 0 126 50">
              <Line
                x1={0}
                y1={Math.max(8, 46 - (goals.sleepGoalMin / 60) * 4.7)}
                x2={126}
                y2={Math.max(8, 46 - (goals.sleepGoalMin / 60) * 4.7)}
                stroke="#b4bac9"
                strokeWidth={1.5}
                strokeDasharray="3 4"
              />
              {nights.map((night, idx) => {
                const x = 9 + idx * 18;
                if (night.min === 0) {
                  return (
                    <Line
                      key={idx}
                      x1={x}
                      y1={44}
                      x2={x}
                      y2={38}
                      stroke="#e3e7f0"
                      strokeWidth={11}
                      strokeLinecap="round"
                    />
                  );
                }
                const hrs = night.min / 60;
                const topY = Math.max(8, Math.min(40, 46 - hrs * 4.7));
                const col =
                  night.min < SHORT_SLEEP_THRESHOLD_MIN
                    ? "#f0a020"
                    : "#5b4fd6";
                return (
                  <Line
                    key={idx}
                    x1={x}
                    y1={44}
                    x2={x}
                    y2={topY}
                    stroke={col}
                    strokeWidth={11}
                    strokeLinecap="round"
                  />
                );
              })}
            </Svg>

            <Text style={styles.halfFoot} numberOfLines={1}>
              {activeSleep
                ? "Tap when awake"
                : lastNightMin === 0
                  ? "Tap to log last night"
                  : loggedNights.length > 0
                  ? `${shortNightCount} short ${shortNightCount === 1 ? "night" : "nights"} in 7`
                  : "Tap to log sleep"}
            </Text>
          </Pressable>

          {/* Weight Card with Mini Green Sparkline + End Dot */}
          <Pressable
            onPress={() => router.push("/fitWeight" as any)}
            style={({ pressed }) => [styles.halfCard, pressed && { opacity: 0.94 }]}
          >
            <View style={styles.cardTopRow}>
              <Ionicons name="scale-outline" size={16} color="#0a6b50" />
              <Text style={[styles.halfEyebrow, { color: "#0a6b50" }]}>Weight</Text>
            </View>
            <Text style={styles.halfVal} numberOfLines={1}>
              {hasWeight ? `${latestWeight.toFixed(1)} kg` : "—"}
            </Text>

            <Svg width="100%" height={50} viewBox="0 0 126 50">
              <Polyline
                points={weightSparkPoints.pts}
                fill="none"
                stroke="#069166"
                strokeWidth={3.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <Circle
                cx={weightSparkPoints.endX}
                cy={weightSparkPoints.endY}
                r={6}
                fill="#069166"
                stroke="#ffffff"
                strokeWidth={2.5}
              />
            </Svg>

            <Text style={styles.halfFoot} numberOfLines={1}>
              {weightDeltaSummary}
            </Text>
          </Pressable>
        </View>

        {/* 4. Energy Card (3 SVG Battery Tiles, Indigo #4f3eef active) */}
        <View style={styles.energyCard}>
          <Text style={styles.energyTitle}>How&apos;s your energy?</Text>
          <View style={styles.energyGrid}>
            {(
              [
                { key: "low", label: "Low", fill: 11 },
                { key: "okay", label: "Okay", fill: 22 },
                { key: "full", label: "Full", fill: 34 },
              ] as const
            ).map((opt) => {
              const selected = energy === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => handleEnergy(opt.key)}
                  style={[
                    styles.energyTile,
                    selected && styles.energyTileActive,
                  ]}
                >
                  <BatteryTileIcon fillWidth={opt.fill} selected={selected} />
                  <Text
                    style={[
                      styles.energyTileText,
                      selected && { color: "#ffffff" },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* 5. Coach Card (Live reaction to energy & sleep) */}
        <Pressable
          onPress={() => router.push("/healthCoachReport?source=fitness" as any)}
          style={({ pressed }) => [styles.coachCard, pressed && { opacity: 0.94 }]}
        >
          <CoachFigure size={58} />
          <Text style={styles.coachText}>{coachLine}</Text>
          <Ionicons name="chevron-forward" size={20} color="#5c6475" />
        </Pressable>
      </ScrollView>

      <HealthBottomNav
        module="fitness"
        active="today"
        onFabPress={() => router.push("/fitWorkout" as any)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#f1f2f7" },
  loaderRoot: {
    flex: 1,
    backgroundColor: "#f1f2f7",
    alignItems: "center",
    justifyContent: "center",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingBottom: 12,
    gap: 10,
  },
  menuBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
  },
  dateEyebrow: {
    fontSize: 13.5,
    fontWeight: "600",
    color: "#5c6475",
  },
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
  scroll: {
    paddingHorizontal: 18,
    paddingTop: 2,
    paddingBottom: 112,
    gap: 14,
  },

  // Steps Hero
  stepsCard: {
    backgroundColor: "#ffffff",
    borderRadius: 24,
    overflow: "hidden",
  },
  stepsOverlay: {
    position: "absolute",
    left: 20,
    top: 14,
  },
  stepsBig: {
    fontSize: 50,
    lineHeight: 54,
    fontWeight: "800",
    letterSpacing: -2.2,
    color: "#111827",
    fontVariant: ["tabular-nums"],
  },
  stepsGoalSub: {
    fontSize: 14.5,
    fontWeight: "700",
    color: "#3f4a66",
    marginTop: 2,
  },
  stepsFoot: {
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 16,
  },
  stepsTrack: {
    height: 12,
    borderRadius: 999,
    backgroundColor: "#e3e7f0",
    overflow: "hidden",
  },
  stepsFill: {
    height: 12,
    borderRadius: 999,
    backgroundColor: "#069166",
  },
  stepsRemaining: {
    fontSize: 14,
    fontWeight: "600",
    color: "#5c6475",
    marginTop: 9,
  },

  // Gym Dark Card
  gymCard: {
    backgroundColor: "#1d1d42",
    borderRadius: 28,
    paddingVertical: 16,
    paddingLeft: 20,
    paddingRight: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  gymEyebrow: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#7af1c7",
  },
  gymTitle: {
    fontSize: 21,
    fontWeight: "800",
    letterSpacing: -0.5,
    color: "#ffffff",
    marginTop: 2,
  },
  gymSub: {
    fontSize: 14,
    fontWeight: "600",
    color: "#cfcde8",
    marginTop: 3,
    marginBottom: 14,
  },
  startPill: {
    alignSelf: "flex-start",
    height: 48,
    paddingHorizontal: 18,
    borderRadius: 999,
    backgroundColor: "#7af1c7",
    alignItems: "center",
    justifyContent: "center",
  },
  gymLink: { minHeight: 40, justifyContent: "center" },
  gymLinkText: { fontSize: 13.5, fontWeight: "700", color: "#cfcde8" },
  startPillText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0c1f1a",
  },

  // Sleep & Weight 2-col
  gridRow: {
    flexDirection: "row",
    gap: 12,
  },
  halfCard: {
    flex: 1,
    backgroundColor: "#ffffff",
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 15,
    gap: 6,
  },
  cardTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  halfEyebrow: {
    fontSize: 14.5,
    fontWeight: "700",
  },
  halfVal: {
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.7,
    color: "#111827",
    fontVariant: ["tabular-nums"],
  },
  halfFoot: {
    fontSize: 13,
    fontWeight: "600",
    color: "#5c6475",
  },

  // Energy Card
  energyCard: {
    backgroundColor: "#ffffff",
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 15,
    paddingBottom: 18,
  },
  energyTitle: {
    fontSize: 16.5,
    fontWeight: "800",
    letterSpacing: -0.3,
    color: "#111827",
  },
  energyGrid: {
    flexDirection: "row",
    gap: 8,
    marginTop: 11,
  },
  energyTile: {
    flex: 1,
    borderRadius: 18,
    backgroundColor: "#f1f2f7",
    paddingVertical: 11,
    paddingHorizontal: 6,
    alignItems: "center",
    gap: 7,
  },
  energyTileActive: {
    backgroundColor: "#4f3eef",
  },
  energyTileText: {
    fontSize: 14.5,
    fontWeight: "700",
    color: "#3c4257",
  },

  // Coach Card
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
