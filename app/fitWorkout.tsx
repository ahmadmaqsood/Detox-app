import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Path } from "react-native-svg";

import {
  FitAthleteFigure,
  type FitAthleteMove,
} from "@/components/health/figures/FitAthleteFigure";
import { DarkStageBg } from "@/components/health/HealthPrimitives";
import { calculateWorkoutKcal } from "@/lib/health/calculations";
import {
  getActiveWorkout,
  MAX_WORKOUT_MIN,
  logWorkout,
  pauseOrResume,
  setActiveWorkout,
  startWorkout,
  workoutMs,
  type ActiveWorkout,
} from "@/lib/health/activeWorkout";
import { getGoalsOrDefaults } from "@/lib/health/healthStorage";
import type { WorkoutType } from "@/lib/health/types";

const MODE_CONFIG: Record<
  WorkoutType,
  {
    label: string;
    move: FitAthleteMove;
    tip: string;
    w: number;
    h: number;
  }
> = {
  gym: {
    label: "Gym",
    move: "curl",
    tip: "Slow on the way down. Rest 60 to 90 seconds between sets.",
    w: 184,
    h: 208,
  },
  run: {
    label: "Run",
    move: "run",
    tip: "Keep a pace where you can still talk.",
    w: 186,
    h: 204,
  },
  home: {
    label: "Home",
    move: "pushups",
    tip: "Pushups, squats, plank. Three rounds.",
    w: 214,
    h: 112,
  },
  walk: {
    label: "Walk",
    move: "walk",
    tip: "Look ahead, swing your arms.",
    w: 184,
    h: 206,
  },
};

const TYPES: WorkoutType[] = ["gym", "run", "home", "walk"];
const GOAL_MIN = 45;

function ringArcPath(r: number, q: number): string {
  const u = Math.max(0, Math.min(0.9999, q));
  if (u <= 0.002) return "";
  const endAng = -Math.PI / 2 + u * Math.PI * 2;
  const ex = Math.cos(endAng) * r;
  const ey = Math.sin(endAng) * r;
  const large = u > 0.5 ? 1 : 0;
  return `M 0 ${-r} A ${r} ${r} 0 ${large} 1 ${ex.toFixed(2)} ${ey.toFixed(2)}`;
}

/**
 * 1:1 port of prototype `Workout.dc.html`:
 * - Exact 2-layer dark backdrop (#4a42a0 radial + 5-stop #26255a -> #0b0e1d)
 * - 4 mode pills (Gym/Run/Home/Walk -> curl/run/pushups/walk)
 * - 304px progress ring (inner #1d1d42 disc, #7af1c7 arc for min/45) around Athlete
 * - Live timer + "About X kcal" & "Y min to goal" stat pills + mode tip
 * - Footer: Start or "Already done", then Pause/Resume and Finish
 */
export default function FitWorkoutScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { start } = useLocalSearchParams<{ start?: string }>();
  const [type, setType] = useState<WorkoutType>("gym");
  const [workout, setWorkout] = useState<ActiveWorkout | null>(null);
  const [ready, setReady] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [weightKg, setWeightKg] = useState(70);
  /** Minutes of a workout that is already over; null while the timer is shown. */
  const [pastMin, setPastMin] = useState<number | null>(null);

  const running = workout !== null && workout.runningSince !== null;

  const update = (next: ActiveWorkout | null) => {
    setWorkout(next);
    setNow(Date.now());
    void setActiveWorkout(next);
  };

  useEffect(() => {
    let left = false;
    void Promise.all([getGoalsOrDefaults(), getActiveWorkout()]).then(([g, open]) => {
      if (left) return;
      setWeightKg(g.weightKg);
      const current = open ?? (start ? startWorkout("gym") : null);
      if (current) {
        setType(current.type);
        setWorkout(current);
        if (!open) void setActiveWorkout(current);
      }
      setNow(Date.now());
      setReady(true);
    });
    return () => {
      left = true;
    };
  }, [start]);

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [running]);

  const cfg = MODE_CONFIG[type];
  const elapsedSec = workout ? Math.floor(workoutMs(workout, now) / 1000) : 0;
  const mins = pastMin ?? elapsedSec / 60;
  const kcal = calculateWorkoutKcal(type, weightKg, mins);
  const mm = String(Math.floor(elapsedSec / 60));
  const ss = String(elapsedSec % 60).padStart(2, "0");
  const arcD = ringArcPath(139, mins / GOAL_MIN);

  const chooseType = (next: WorkoutType) => {
    Haptics.selectionAsync().catch(() => {});
    setType(next);
    if (workout) update({ ...workout, type: next });
  };

  const stepPast = (by: number) => {
    Haptics.selectionAsync().catch(() => {});
    setPastMin((m) => Math.max(5, Math.min(MAX_WORKOUT_MIN, (m ?? 30) + by)));
  };

  const save = async (minutes: number, startedAt: string) => {
    await logWorkout(type, minutes, startedAt);
    await setActiveWorkout(null);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    router.back();
  };

  const discard = () => {
    void setActiveWorkout(null);
    router.back();
  };

  const handleFinish = () => {
    if (!workout) return;
    const ms = workoutMs(workout);
    if (ms >= 60_000) return void save(Math.round(ms / 60_000), workout.startedAt);
    Alert.alert("Less than a minute", "Nothing is saved for such a short workout.", [
      { text: "Keep going", style: "cancel" },
      { text: "Stop", style: "destructive", onPress: discard },
    ]);
  };

  const handleClose = () => {
    if (!workout) return router.back();
    Alert.alert("Leave this screen?", "The timer goes on. Open Fitness to come back to it.", [
      { text: "Stay", style: "cancel" },
      { text: "Delete workout", style: "destructive", onPress: discard },
      { text: "Leave it running", onPress: () => router.back() },
    ]);
  };

  return (
    <View
      style={[
        styles.root,
        {
          paddingTop: insets.top + 10,
          paddingBottom: Math.max(insets.bottom, 18) + 8,
        },
      ]}
    >
      <DarkStageBg idPrefix="workoutDark" />

      {/* Header */}
      <View style={styles.header}>
        <Pressable
          onPress={handleClose}
          hitSlop={10}
          style={styles.closeBtn}
          accessibilityLabel="Close workout"
        >
          <Ionicons name="close" size={21} color="#f5f5ff" />
        </Pressable>
        <Text style={styles.headerTitle}>Workout</Text>
        <View style={{ width: 46 }} />
      </View>

      {/* 4 Mode Pills */}
      <View style={styles.modeRow}>
        {TYPES.map((t) => {
          const active = type === t;
          return (
            <Pressable
              key={t}
              onPress={() => chooseType(t)}
              accessibilityState={{ selected: active }}
              style={[styles.modePill, active && styles.modePillActive]}
            >
              <Text style={[styles.modeText, active && styles.modeTextActive]}>
                {MODE_CONFIG[t].label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Center Stage: Ring + Athlete + Timer + Pills + Tip */}
      <View style={styles.body}>
        <View style={styles.ringStage}>
          <Svg
            width={300}
            height={300}
            viewBox="-150 -150 300 300"
            style={StyleSheet.absoluteFill}
          >
            <Circle cx={0} cy={0} r={126} fill="#1d1d42" />
            <Circle
              cx={0}
              cy={0}
              r={139}
              fill="none"
              stroke="rgba(255,255,255,0.15)"
              strokeWidth={13}
            />
            {arcD !== "" && (
              <Path
                d={arcD}
                fill="none"
                stroke="#7af1c7"
                strokeWidth={13}
                strokeLinecap="round"
              />
            )}
          </Svg>

          <View style={{ marginTop: 8 }}>
            <FitAthleteFigure
              move={cfg.move}
              width={cfg.w}
              height={cfg.h}
              bare={false}
              paused={!running}
            />
          </View>
        </View>

        {pastMin === null ? (
          <Text style={styles.timer}>
            {mm}:{ss}
          </Text>
        ) : (
          <View style={styles.pastRow}>
            <Pressable
              onPress={() => stepPast(-5)}
              style={styles.pastBtn}
              accessibilityLabel="5 minutes less"
            >
              <Ionicons name="remove" size={22} color="#ffffff" />
            </Pressable>
            <Text style={styles.timer}>{pastMin} min</Text>
            <Pressable
              onPress={() => stepPast(5)}
              style={styles.pastBtn}
              accessibilityLabel="5 minutes more"
            >
              <Ionicons name="add" size={22} color="#ffffff" />
            </Pressable>
          </View>
        )}

        <View style={styles.pillsRow}>
          <View style={styles.statPill}>
            <Text style={styles.statPillText}>About {kcal} kcal</Text>
          </View>
          <View style={styles.statPill}>
            <Text style={styles.statPillText}>
              {mins >= GOAL_MIN
                ? "Goal reached"
                : `${Math.max(1, Math.ceil(GOAL_MIN - mins))} min to goal`}
            </Text>
          </View>
        </View>

        <Text style={styles.tip}>
          {pastMin === null ? cfg.tip : "How long was it? It is saved as finished just now."}
        </Text>
      </View>

      {/* Split Footer CTAs */}
      <View style={styles.footerRow}>
        {!ready ? null : pastMin !== null ? (
          <>
            <FooterButton label="Back" onPress={() => setPastMin(null)} />
            <FooterButton
              label="Save"
              main
              onPress={() =>
                void save(pastMin, new Date(Date.now() - pastMin * 60_000).toISOString())
              }
            />
          </>
        ) : workout ? (
          <>
            <FooterButton
              label={running ? "Pause" : "Resume"}
              onPress={() => update(pauseOrResume(workout))}
            />
            <FooterButton label="Finish" main onPress={handleFinish} />
          </>
        ) : (
          <>
            <FooterButton label="Already done" onPress={() => setPastMin(30)} />
            <FooterButton label="Start" main onPress={() => update(startWorkout(type))} />
          </>
        )}
      </View>
    </View>
  );
}

function FooterButton({
  label,
  main,
  onPress,
}: {
  label: string;
  main?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onPress();
      }}
      accessibilityRole="button"
      style={({ pressed }) => [
        main ? styles.finishBtn : styles.pauseBtn,
        pressed && { opacity: 0.86 },
      ]}
    >
      <Text style={main ? styles.finishText : styles.pauseText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pastRow: { flexDirection: "row", alignItems: "center", gap: 18 },
  pastBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "rgba(255,255,255,0.14)",
    alignItems: "center",
    justifyContent: "center",
  },
  root: { flex: 1, backgroundColor: "#0b0e1d" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 10,
  },
  closeBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { fontSize: 17, fontWeight: "700", color: "#f5f5ff" },
  modeRow: {
    flexDirection: "row",
    gap: 7,
    paddingHorizontal: 20,
    paddingTop: 4,
  },
  modePill: {
    flex: 1,
    height: 46,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
    justifyContent: "center",
  },
  modePillActive: { backgroundColor: "#7af1c7" },
  modeText: { fontSize: 14.5, fontWeight: "700", color: "#f0f0fc" },
  modeTextActive: { color: "#0c1f1a" },

  body: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
    gap: 14,
  },
  ringStage: {
    width: 300,
    height: 300,
    alignItems: "center",
    justifyContent: "center",
  },
  timer: {
    fontSize: 64,
    lineHeight: 68,
    fontWeight: "800",
    letterSpacing: -2.4,
    color: "#f5f5ff",
    fontVariant: ["tabular-nums"],
  },
  pillsRow: {
    flexDirection: "row",
    gap: 8,
  },
  statPill: {
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.1)",
  },
  statPillText: {
    fontSize: 14.5,
    fontWeight: "700",
    color: "#f5f5ff",
  },
  tip: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: "600",
    color: "#d9d9ee",
    textAlign: "center",
    maxWidth: 320,
  },

  footerRow: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  pauseBtn: {
    flex: 1,
    height: 60,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.13)",
    alignItems: "center",
    justifyContent: "center",
  },
  pauseText: { fontSize: 15.5, fontWeight: "700", color: "#f5f5ff" },
  finishBtn: {
    flex: 1,
    height: 60,
    borderRadius: 999,
    backgroundColor: "#7af1c7",
    alignItems: "center",
    justifyContent: "center",
  },
  finishText: { fontSize: 17, fontWeight: "700", color: "#0c1f1a" },
});
