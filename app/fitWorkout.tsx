import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Path } from "react-native-svg";

import {
  FitAthleteFigure,
  type FitAthleteMove,
} from "@/components/health/figures/FitAthleteFigure";
import { DarkStageBg } from "@/components/health/HealthPrimitives";
import { todayISO } from "@/lib/dateUtils";
import { calculateWorkoutKcal } from "@/lib/health/calculations";
import {
  getGoalsOrDefaults,
  makeId,
  saveWorkoutRecord,
} from "@/lib/health/healthStorage";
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
 * - Split footer row: Pause/Resume (left) + Finish (right mint pill)
 */
export default function FitWorkoutScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [type, setType] = useState<WorkoutType>("gym");
  const [running, setRunning] = useState(true);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [weightKg, setWeightKg] = useState(74.7);
  const startedAtRef = useRef<string>(new Date().toISOString());

  useEffect(() => {
    void getGoalsOrDefaults().then((g) => setWeightKg(g.weightKg));
  }, []);

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [running]);

  const cfg = MODE_CONFIG[type];
  const mins = elapsedSec / 60;
  const kcal = calculateWorkoutKcal(type, weightKg, mins);
  const mm = String(Math.floor(elapsedSec / 60)).padStart(1, "0");
  const ss = String(elapsedSec % 60).padStart(2, "0");
  const arcD = ringArcPath(139, mins / GOAL_MIN);

  const handleFinish = async () => {
    setRunning(false);
    const saveMin = Math.max(1, Math.round(mins));
    const saveKcal = Math.max(1, calculateWorkoutKcal(type, weightKg, saveMin));
    await saveWorkoutRecord({
      id: makeId("wo"),
      type,
      startedAt: startedAtRef.current,
      endedAt: new Date().toISOString(),
      localDate: todayISO(),
      minutes: saveMin,
      kcal: saveKcal,
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    router.back();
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
          onPress={() => router.back()}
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
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setType(t);
              }}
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

        <Text style={styles.timer}>
          {mm}:{ss}
        </Text>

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

        <Text style={styles.tip}>{cfg.tip}</Text>
      </View>

      {/* Split Footer CTAs */}
      <View style={styles.footerRow}>
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            setRunning((v) => !v);
          }}
          style={({ pressed }) => [styles.pauseBtn, pressed && { opacity: 0.85 }]}
        >
          <Text style={styles.pauseText}>{running ? "Pause" : "Resume"}</Text>
        </Pressable>

        <Pressable
          onPress={handleFinish}
          style={({ pressed }) => [styles.finishBtn, pressed && { opacity: 0.88 }]}
        >
          <Text style={styles.finishText}>Finish</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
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
