import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  AccessibilityInfo,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Path } from "react-native-svg";

import { WalkSceneFigure } from "@/components/health/figures/WalkSceneFigure";
import { GoalStepper } from "@/components/health/GoalStepper";
import { ActionButton } from "@/components/health/HealthPrimitives";
import { todayISO } from "@/lib/dateUtils";
import {
  calculateStepDistanceKm,
  calculateWalkMinutesLeft,
} from "@/lib/health/calculations";
import {
  getGoalsOrDefaults,
  addManualSteps,
  getStepDay,
  setStepsGoal,
} from "@/lib/health/healthStorage";
import { HEALTH_COLORS } from "@/lib/health/healthTheme";
import type { StepDay } from "@/lib/health/types";
import {
  getStepCounting,
  syncPedometerSensorSteps,
  turnOnStepCounting,
  type StepCounting,
} from "@/lib/pedometerService";

function roadPoint(u: number): [number, number] {
  return [14 + u * 276, 48 + 22 * Math.sin(u * Math.PI * 3)];
}

function buildRoadPath(maxU: number): string {
  const segs = Math.max(2, Math.round(60 * maxU));
  let d = "";
  for (let i = 0; i <= segs; i++) {
    const u = (i / segs) * maxU;
    const [x, y] = roadPoint(u);
    d += i === 0 ? `M${x.toFixed(1)} ${y.toFixed(1)}` : ` L${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d;
}

function formatHourLabel(hr: number): string {
  if (hr === 0 || hr === 24) return "12 AM";
  if (hr === 12) return "12 PM";
  return hr > 12 ? `${hr - 12} PM` : `${hr} AM`;
}

/**
 * 1:1 port of prototype `Steps.dc.html`:
 * - WalkScene (2 clouds), 1200ms cubic ease-out mount animation
 * - Winding S-curve road SVG w/ orange finish flag (#f0553a), white dashed centerline & animated halo marker
 * - 3 stat tiles (Distance, Calories, Walking)
 * - "When you moved" 16-bar hourly strip (6 AM–9 PM, #069166 selected / #8fd9bf active / #e3e7f0 empty)
 * - Phone step counter + steps added by hand + daily goal
 */
export default function FitStepsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const day = todayISO();

  const [stepDay, setStepDay] = useState<StepDay>({
    localDate: day,
    steps: 0,
    hourly: Array.from({ length: 24 }, () => 0),
    source: "manual",
    updatedAt: "",
  });
  const [goals, setGoals] = useState({
    stepsGoal: 10000,
    heightCm: 175,
    weightKg: 70,
  });
  const [selectedHour, setSelectedHour] = useState(() => new Date().getHours());
  const [manualInput, setManualInput] = useState("");
  const [counting, setCounting] = useState<StepCounting>("off");
  const [k, setK] = useState(1);

  const load = useCallback(async () => {
    setCounting(await getStepCounting());
    const [sd, g] = await Promise.all([getStepDay(day), getGoalsOrDefaults()]);
    setStepDay(sd);
    setGoals({
      stepsGoal: g.stepsGoal,
      heightCm: g.heightCm,
      weightKg: g.weightKg,
    });
  }, [day]);

  useFocusEffect(
    useCallback(() => {
      void load();
      // Counts on while this screen is open
      const refresh = () => void syncPedometerSensorSteps().then(load).catch(() => {});
      refresh();
      const timer = setInterval(refresh, 15_000);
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
            const u = Math.min(1, (Date.now() - start) / 1200);
            setK(1 - Math.pow(1 - u, 3));
            if (u < 1) raf = requestAnimationFrame(tick);
          };
          raf = requestAnimationFrame(tick);
        })
        .catch(() => setK(1));
      return () => {
        cancelled = true;
        clearInterval(timer);
        cancelAnimationFrame(raf);
      };
    }, [load]),
  );

  const handleTurnOn = async () => {
    if (counting === "blocked") return void Linking.openSettings();
    setCounting(await turnOnStepCounting());
    await load();
  };

  const handleAddManual = async (sign: 1 | -1) => {
    const n = parseInt(manualInput, 10);
    if (!n || n <= 0) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const before = stepDay.steps;
    const updated = await addManualSteps(sign * n, selectedHour, day);
    setManualInput("");
    setStepDay(updated);
    if (sign < 0 && updated.steps === before) {
      Alert.alert(
        "Nothing to take back",
        `You didn't add steps yourself at ${formatHourLabel(selectedHour)}. Tap another bar to pick its hour.`,
      );
    }
  };

  const changeGoal = async (direction: -1 | 1) => {
    await setStepsGoal(goals.stepsGoal + direction * 500);
    await load();
  };

  const pct =
    goals.stepsGoal > 0 ? Math.min(1, stepDay.steps / goals.stepsGoal) : 0;
  const uProg = Math.max(0.01, pct * k);
  const fullRoadD = useMemo(() => buildRoadPath(1), []);
  const progRoadD = buildRoadPath(uProg);
  const [mx, my] = roadPoint(uProg);

  const distKm = calculateStepDistanceKm(stepDay.steps, goals.heightCm);
  const stepKcal = Math.round(stepDay.steps * 0.042 * (goals.weightKg / 70));
  const walkMinDone = Math.round(stepDay.steps / 100);
  const minLeft = calculateWalkMinutesLeft(stepDay.steps, goals.stepsGoal);
  const stepsLeft = Math.max(0, goals.stepsGoal - stepDay.steps);

  // 16 hourly slots: 6 AM (6) through 9 PM (21)
  // 6 AM to 9 PM, and longer when something was walked before or after
  const walked = stepDay.hourly.flatMap((n, h) => (n > 0 ? [h] : []));
  const firstHour = Math.min(6, selectedHour, ...walked);
  const lastHour = Math.max(21, selectedHour, ...walked);
  const bars = stepDay.hourly.slice(firstHour, lastHour + 1);
  const maxHourVal = Math.max(400, ...bars);
  const axisHours = [0, 1, 2, 3].map((i) =>
    Math.round(firstHour + ((lastHour - firstHour) * i) / 3),
  );

  const updatedLabel = stepDay.updatedAt
    ? new Date(stepDay.updatedAt).toLocaleTimeString([], {
        hour: "numeric",
        minute: "2-digit",
      })
    : "just now";

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.root, { paddingTop: insets.top + 8 }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          style={styles.backBtn}
        >
          <Ionicons name="chevron-back" size={20} color="#111827" />
        </Pressable>
        <Text style={styles.headerTitle}>Steps</Text>
        <View style={{ width: 46 }} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: Math.max(insets.bottom, 20) + 20 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Hero Card: WalkScene (2 clouds) + Count + Winding S-Curve Road */}
        <View style={styles.heroCard}>
          <WalkSceneFigure height={250} clear={false} size={0.9} animated foot={4} />

          <View style={styles.heroBody}>
            <View style={styles.countRow}>
              <Text style={styles.bigCount}>
                {Math.round(stepDay.steps * k).toLocaleString()}
              </Text>
              <Text style={styles.ofGoal}>
                of {goals.stepsGoal.toLocaleString()}
              </Text>
            </View>

            {/* Winding S-Curve Road SVG */}
            <Svg width="100%" height={84} viewBox="0 0 310 84">
              {/* Track */}
              <Path
                d={fullRoadD}
                fill="none"
                stroke="#e3e7f0"
                strokeWidth={15}
                strokeLinecap="round"
              />
              {/* Progress */}
              <Path
                d={progRoadD}
                fill="none"
                stroke="#069166"
                strokeWidth={15}
                strokeLinecap="round"
              />
              {/* Dashed center line */}
              <Path
                d={fullRoadD}
                fill="none"
                stroke="#ffffff"
                strokeWidth={2}
                strokeDasharray="6 8"
                opacity={0.85}
              />
              {/* Finish flag */}
              <Path
                d="M298 40V6l-22 8 22 9"
                fill="#f0553a"
                stroke="#f0553a"
                strokeWidth={3}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {/* Position halo & dot */}
              <Circle
                cx={mx}
                cy={my}
                r={12 + 8 * k}
                fill="#069166"
                opacity={0.2}
              />
              <Circle
                cx={mx}
                cy={my}
                r={10}
                fill="#ffffff"
                stroke="#069166"
                strokeWidth={5}
              />
            </Svg>

            <Text style={styles.heroCopy}>
              {stepsLeft === 0
                ? "Daily goal closed! Nice work staying active."
                : `${stepsLeft.toLocaleString()} to go. A ${minLeft} minute walk after dinner closes it.`}
            </Text>
          </View>
        </View>

        {/* 3 Stat Tiles: Distance, Calories, Walking */}
        <View style={styles.tilesRow}>
          <View style={styles.tile}>
            <Text style={styles.tileVal}>{distKm} km</Text>
            <Text style={styles.tileLbl}>Distance</Text>
          </View>
          <View style={styles.tile}>
            <Text style={styles.tileVal}>{stepKcal}</Text>
            <Text style={styles.tileLbl}>Calories</Text>
          </View>
          <View style={styles.tile}>
            <Text style={styles.tileVal}>{walkMinDone} min</Text>
            <Text style={styles.tileLbl}>Walking</Text>
          </View>
        </View>

        {/* "When you moved" hour by hour */}
        <View style={styles.card}>
          <View style={styles.cardHead}>
            <Text style={styles.cardTitle}>When you moved</Text>
            <Text style={styles.selReadout}>
              {formatHourLabel(selectedHour)}:{" "}
              {(stepDay.hourly[selectedHour] ?? 0).toLocaleString()} steps
            </Text>
          </View>

          <View style={styles.barsWrap}>
            {bars.map((val, idx) => {
              const hr = firstHour + idx;
              const isSel = hr === selectedHour;
              const h =
                val > 0 ? Math.max(8, (val / maxHourVal) * 110 * k) : 4;
              const bg = isSel
                ? "#069166"
                : val > 0
                  ? "#8fd9bf"
                  : "#e3e7f0";
              return (
                <Pressable
                  key={hr}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setSelectedHour(hr);
                  }}
                  style={styles.barPress}
                >
                  <View style={[styles.bar, { height: h, backgroundColor: bg }]} />
                </Pressable>
              );
            })}
          </View>

          <View style={styles.axisRow}>
            {axisHours.map((h) => (
              <Text key={h} style={styles.axisLbl}>
                {formatHourLabel(h)}
              </Text>
            ))}
          </View>
        </View>

        {/* Sensor Sync + Manual Entry */}
        <View style={styles.card}>
          <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
            <TextInput
              value={manualInput}
              onChangeText={setManualInput}
              keyboardType="numeric"
              placeholder={`Add steps for ${formatHourLabel(selectedHour)}`}
              placeholderTextColor="#9ca3af"
              style={styles.input}
            />
            <Pressable
              onPress={() => void handleAddManual(-1)}
              style={({ pressed }) => [styles.takePill, pressed && { opacity: 0.85 }]}
              accessibilityLabel="Take steps back"
            >
              <Text style={styles.takePillText}>Remove</Text>
            </Pressable>
            <Pressable
              onPress={() => void handleAddManual(1)}
              style={({ pressed }) => [styles.addPill, pressed && { opacity: 0.85 }]}
            >
              <Text style={styles.addPillText}>Add</Text>
            </Pressable>
          </View>

          {(counting === "off" || counting === "blocked") && (
            <ActionButton
              label="Count my steps"
              icon="walk-outline"
              variant="indigo"
              onPress={() => void handleTurnOn()}
              style={{ height: 48, borderRadius: 24 }}
            />
          )}
        </View>

        <View style={[styles.card, { paddingVertical: 6 }]}>
          <GoalStepper
            label="Daily goal"
            value={goals.stepsGoal.toLocaleString()}
            onStep={(d) => void changeGoal(d)}
          />
        </View>

        <Text style={styles.footnote}>
          {counting === "on"
            ? `Counted by your phone, also while the app is closed. Last update ${updatedLabel}.`
            : counting === "unavailable"
              ? "This phone can't count steps for the app. Add them yourself above."
              : counting === "blocked"
                ? "Step counting is off. Allow physical activity in your phone settings."
                : "Turn on step counting, or add steps yourself."}
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#f1f2f7" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingBottom: 12,
  },
  backBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { fontSize: 17, fontWeight: "700", color: "#111827" },
  scroll: { paddingHorizontal: 18, gap: 14 },

  heroCard: {
    backgroundColor: "#ffffff",
    borderRadius: 28,
    overflow: "hidden",
  },
  heroBody: {
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 18,
    gap: 8,
  },
  countRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
  },
  bigCount: {
    fontSize: 52,
    lineHeight: 56,
    fontWeight: "800",
    letterSpacing: -2.2,
    color: "#111827",
    fontVariant: ["tabular-nums"],
  },
  ofGoal: {
    fontSize: 15,
    fontWeight: "600",
    color: "#5c6475",
  },
  heroCopy: {
    fontSize: 14.5,
    lineHeight: 21,
    fontWeight: "600",
    color: "#111827",
  },

  tilesRow: { flexDirection: "row", gap: 10 },
  tile: {
    flex: 1,
    backgroundColor: "#ffffff",
    borderRadius: 22,
    paddingVertical: 13,
    paddingHorizontal: 14,
    gap: 2,
  },
  tileVal: {
    fontSize: 20,
    fontWeight: "800",
    letterSpacing: -0.6,
    color: "#111827",
    fontVariant: ["tabular-nums"],
  },
  tileLbl: {
    fontSize: 13,
    fontWeight: "600",
    color: "#5c6475",
  },

  card: {
    backgroundColor: "#ffffff",
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingVertical: 16,
    gap: 12,
  },
  cardHead: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: 8,
  },
  cardTitle: {
    fontSize: 16.5,
    fontWeight: "800",
    letterSpacing: -0.3,
    color: "#111827",
  },
  selReadout: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#0a6b50",
  },
  barsWrap: {
    height: 116,
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 5,
  },
  barPress: {
    flex: 1,
    height: "100%",
    justifyContent: "flex-end",
  },
  bar: {
    width: "100%",
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
  },
  axisRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  axisLbl: {
    fontSize: 12.5,
    fontWeight: "600",
    color: "#5c6475",
  },

  input: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    backgroundColor: "#f1f2f7",
    paddingHorizontal: 14,
    fontSize: 14.5,
    fontWeight: "700",
    color: "#111827",
  },
  addPill: {
    height: 46,
    paddingHorizontal: 20,
    borderRadius: 999,
    backgroundColor: HEALTH_COLORS.action,
    alignItems: "center",
    justifyContent: "center",
  },
  takePill: {
    height: 48,
    paddingHorizontal: 14,
    borderRadius: 24,
    backgroundColor: "#f1f2f7",
    alignItems: "center",
    justifyContent: "center",
  },
  takePillText: { fontSize: 14.5, fontWeight: "700", color: "#3c4257" },
  addPillText: {
    fontSize: 15,
    fontWeight: "800",
    color: HEALTH_COLORS.actionInk,
  },
  footnote: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "500",
    color: "#5c6475",
    textAlign: "center",
    paddingHorizontal: 8,
  },
});
