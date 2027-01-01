import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AccessibilityInfo,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Path } from "react-native-svg";

import { DietDayCard } from "@/components/health/diet/DietDayCard";
import { todayISO } from "@/lib/dateUtils";
import {
  isCaloriesOnTarget,
  isSleepOnTarget,
  isStepsOnTarget,
  isWaterOnTarget,
} from "@/lib/health/calculations";
import { rebuildHealthNotifications } from "@/lib/health/healthNotifications";
import {
  deleteMealRecord,
  deleteSleepLog,
  deleteWaterLog,
  deleteWeightLog,
  deleteWorkout,
  getDaySnapshot,
  getDayTimeline,
  getDietDays,
} from "@/lib/health/healthStorage";
import { useLiveSync } from "@/lib/liveSync";
import type {
  DailyHealthSnapshot,
  DailyTargets,
  DayTimelineItem,
  DietDay,
} from "@/lib/health/types";

type FilterKey = "food" | "water" | "move" | "sleep";

const FILTER_CHIPS: Array<{ key: FilterKey; label: string }> = [
  { key: "food", label: "Food" },
  { key: "water", label: "Water" },
  { key: "move", label: "Fitness" },
  { key: "sleep", label: "Sleep" },
];

const TONES: Record<
  FilterKey,
  { bg: string; ink: string; icon: keyof typeof Ionicons.glyphMap }
> = {
  food: { bg: "#eae6fd", ink: "#3a2fd0", icon: "restaurant-outline" },
  water: { bg: "#dcebfd", ink: "#1d5fae", icon: "water-outline" },
  move: { bg: "#dff5ec", ink: "#066b4c", icon: "barbell-outline" },
  sleep: { bg: "#e5e1fa", ink: "#3a2f8f", icon: "moon-outline" },
};

const REMOVE: Partial<Record<DayTimelineItem["type"], (id: string) => Promise<unknown>>> = {
  meal: deleteMealRecord,
  water: deleteWaterLog,
  workout: deleteWorkout,
  sleep: deleteSleepLog,
  weight: deleteWeightLog,
};

function itemCategory(tp: DayTimelineItem["type"]): FilterKey {
  if (tp === "meal") return "food";
  if (tp === "water") return "water";
  if (tp === "sleep") return "sleep";
  return "move";
}

function formatTime12(hour: number, minute: number): string {
  const suffix = hour >= 12 ? "PM" : "AM";
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12}:${String(minute).padStart(2, "0")} ${suffix}`;
}

function formatHeaderDate(iso: string): string {
  const d = new Date(iso + "T12:00:00");
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "long",
  });
}

function formatCompactSleep(min: number): string {
  const m = Math.max(0, Math.round(min));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return `${h} h ${String(rem).padStart(2, "0")}`;
}

function miniArcPath(r: number, q: number): string {
  const u = Math.max(0, Math.min(0.9999, q));
  if (u <= 0.005) return "";
  const endAng = -Math.PI / 2 + u * Math.PI * 2;
  const ex = Math.cos(endAng) * r;
  const ey = Math.sin(endAng) * r;
  const large = u > 0.5 ? 1 : 0;
  return `M 0 ${-r} A ${r} ${r} 0 ${large} 1 ${ex.toFixed(2)} ${ey.toFixed(2)}`;
}

/**
 * 1:1 port of prototype `DayDetail.dc.html` (`One day, hour by hour`):
 * - Indigo #4f3eef summary hero card ("All 4 goals hit" / "Gym day") w/ 4 animated #7af1c7
 *   mini rings (1200ms cubic ease-out mount animation)
 * - 4 dark-pill filter toggles (Food, Water, Gym, Sleep: #111725/#fff ON, #fff/#5c6475 OFF)
 * - Continuous vertical rail (#dcdfeb 3px) + 4 color-coded icon circles + 12h timestamps
 */
export default function HealthDayDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ date?: string }>();
  const date = params.date ?? todayISO();

  const [items, setItems] = useState<DayTimelineItem[]>([]);
  const [snap, setSnap] = useState<DailyHealthSnapshot | null>(null);
  const [targets, setTargets] = useState<DailyTargets | null>(null);
  const [goals, setGoals] = useState({
    waterGoalMl: 2500,
    stepsGoal: 10000,
    sleepGoalMin: 420,
  });
  const [enabled, setEnabled] = useState<Record<FilterKey, boolean>>({
    food: true,
    water: true,
    move: true,
    sleep: true,
  });
  const [diet, setDiet] = useState<DietDay | null>(null);
  const [k, setK] = useState(1);

  const load = useCallback(async () => {
    const [timeline, info, dietDays] = await Promise.all([
      getDayTimeline(date),
      getDaySnapshot(date),
      getDietDays(),
    ]);
    setItems(timeline);
    setSnap(info.snapshot);
    setTargets(info.targets);
    setDiet(dietDays.find((d) => d.localDate === date) ?? null);
    setGoals(info.goals);
  }, [date]);

  useLiveSync("health", load);

  const askRemove = (item: DayTimelineItem) => {
    const remove = REMOVE[item.type];
    if (!remove || !item.recordId) return;
    const id = item.recordId;
    Alert.alert(
      item.title,
      item.type === "sleep" ? "Remove this night from your records?" : "Remove this from your records?",
      [
        { text: "Keep it", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: () =>
            void remove(id).then(() => {
              void rebuildHealthNotifications();
              return load();
            }),
        },
      ],
    );
  };

  useEffect(() => {
    let cancelled = false;
    void load();

    let raf = 0;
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
      cancelAnimationFrame(raf);
    };
  }, [load]);

  const filtered = useMemo(
    () => items.filter((it) => enabled[itemCategory(it.type)]),
    [items, enabled],
  );

  const kcal = snap?.kcal ?? 0;
  const waterMl = snap?.waterMl ?? 0;
  const steps = snap?.steps ?? 0;
  const sleepMin = snap?.sleepMin ?? 0;
  const isGymDay = (snap?.workoutMin ?? 0) > 0;
  const targetKcal = targets?.kcal ?? 2000;

  const goalsHit = [
    isCaloriesOnTarget(kcal, targetKcal),
    isWaterOnTarget(waterMl, goals.waterGoalMl),
    isStepsOnTarget(steps, goals.stepsGoal),
    isSleepOnTarget(sleepMin, goals.sleepGoalMin),
  ].filter(Boolean).length;

  const rings: Array<{
    key: string;
    icon: keyof typeof Ionicons.glyphMap;
    ratio: number;
    val: string;
    lbl: string;
  }> = [
    {
      key: "food",
      icon: "restaurant-outline",
      ratio: targetKcal > 0 ? Math.min(1, kcal / targetKcal) : 0,
      val: kcal.toLocaleString(),
      lbl: "kcal",
    },
    {
      key: "water",
      icon: "water-outline",
      ratio: goals.waterGoalMl > 0 ? Math.min(1, waterMl / goals.waterGoalMl) : 0,
      val: waterMl.toLocaleString(),
      lbl: "ml",
    },
    {
      key: "steps",
      icon: "footsteps-outline",
      ratio: goals.stepsGoal > 0 ? Math.min(1, steps / goals.stepsGoal) : 0,
      val: steps.toLocaleString(),
      lbl: "steps",
    },
    {
      key: "sleep",
      icon: "moon-outline",
      ratio: goals.sleepGoalMin > 0 ? Math.min(1, sleepMin / goals.sleepGoalMin) : 0,
      val: sleepMin > 0 ? formatCompactSleep(sleepMin) : "0 h",
      lbl: "sleep",
    },
  ];

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8 }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          style={styles.backBtn}
        >
          <Ionicons name="chevron-back" size={20} color="#111827" />
        </Pressable>
        <Text style={styles.headerTitle}>{formatHeaderDate(date)}</Text>
        <View style={{ width: 46 }} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: Math.max(insets.bottom, 22) + 18 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Indigo #4f3eef Summary Hero Card w/ 4 Animated #7af1c7 Mini Rings */}
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <Text style={styles.heroGoals}>
              {goalsHit === 4 ? "All 4 goals hit" : `${goalsHit} of 4 goals hit`}
            </Text>
            <Text style={styles.heroBadge}>
              {isGymDay ? "Gym day" : "Rest day"}
            </Text>
          </View>

          <View style={styles.ringsRow}>
            {rings.map((rg) => {
              const arcD = miniArcPath(24, rg.ratio * k);
              return (
                <View key={rg.key} style={styles.ringCol}>
                  <View style={styles.ringBox}>
                    <Svg
                      width={56}
                      height={56}
                      viewBox="-28 -28 56 56"
                      style={StyleSheet.absoluteFill}
                    >
                      <Circle
                        cx={0}
                        cy={0}
                        r={24}
                        fill="none"
                        stroke="rgba(255,255,255,0.2)"
                        strokeWidth={4.5}
                      />
                      {arcD !== "" && (
                        <Path
                          d={arcD}
                          fill="none"
                          stroke="#7af1c7"
                          strokeWidth={4.5}
                          strokeLinecap="round"
                        />
                      )}
                    </Svg>
                    <Ionicons name={rg.icon} size={18} color="#ffffff" />
                  </View>
                  <Text style={styles.ringVal} numberOfLines={1}>
                    {rg.val}
                  </Text>
                  <Text style={styles.ringLbl}>{rg.lbl}</Text>
                </View>
              );
            })}
          </View>
        </View>

        {diet && <DietDayCard day={diet} title="Food against your target" />}

        {/* 4 Dark-Pill Filter Chips */}
        <View style={styles.filterRow}>
          {FILTER_CHIPS.map((chip) => {
            const on = enabled[chip.key];
            return (
              <Pressable
                key={chip.key}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setEnabled((prev) => ({ ...prev, [chip.key]: !prev[chip.key] }));
                }}
                style={[styles.chip, on && styles.chipOn]}
              >
                <Text style={[styles.chipText, on && { color: "#ffffff" }]}>
                  {chip.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Continuous Vertical Timeline Card */}
        <View style={styles.timelineCard}>
          {filtered.length === 0 ? (
            <Text style={styles.empty}>
              {items.length === 0
                ? "No events recorded for this day."
                : "No events match the selected filters."}
            </Text>
          ) : (
            <View style={{ position: "relative" }}>
              {/* Continuous Vertical Rail */}
              {filtered.length > 1 && <View style={styles.rail} />}

              {filtered.map((it) => {
                const cat = itemCategory(it.type);
                const tone = TONES[cat];
                const iconName =
                  it.type === "steps"
                    ? "walk-outline"
                    : it.type === "weight"
                      ? "scale-outline"
                      : tone.icon;
                return (
                  <Pressable
                    key={it.id}
                    style={styles.eventRow}
                    disabled={!it.recordId}
                    onPress={() => askRemove(it)}
                    accessibilityHint={it.recordId ? "Lets you remove it" : undefined}
                  >
                    <Text style={styles.timeText}>
                      {formatTime12(it.hour, it.minute)}
                    </Text>

                    <View
                      style={[
                        styles.iconCircle,
                        { backgroundColor: tone.bg },
                      ]}
                    >
                      <Ionicons name={iconName} size={16} color={tone.ink} />
                    </View>

                    <Text style={styles.eventTitle} numberOfLines={2}>
                      {it.title}
                    </Text>

                    {!!it.metricLabel && (
                      <Text style={styles.eventVal}>{it.metricLabel}</Text>
                    )}
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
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
    backgroundColor: "#4f3eef",
    borderRadius: 26,
    paddingHorizontal: 18,
    paddingVertical: 18,
    gap: 16,
  },
  heroTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  heroGoals: {
    fontSize: 18,
    fontWeight: "800",
    color: "#ffffff",
    letterSpacing: -0.4,
  },
  heroBadge: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#7af1c7",
  },
  ringsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 6,
  },
  ringCol: {
    flex: 1,
    alignItems: "center",
    gap: 4,
  },
  ringBox: {
    width: 56,
    height: 56,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  ringVal: {
    fontSize: 14,
    fontWeight: "800",
    color: "#ffffff",
    fontVariant: ["tabular-nums"],
  },
  ringLbl: {
    fontSize: 12,
    fontWeight: "600",
    color: "#e6e3ff",
  },

  filterRow: {
    flexDirection: "row",
    gap: 8,
  },
  chip: {
    flex: 1,
    height: 44,
    borderRadius: 999,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
  },
  chipOn: { backgroundColor: "#111725" },
  chipText: { fontSize: 14, fontWeight: "700", color: "#5c6475" },

  timelineCard: {
    backgroundColor: "#ffffff",
    borderRadius: 24,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  rail: {
    position: "absolute",
    left: 88,
    top: 24,
    bottom: 24,
    width: 3,
    borderRadius: 2,
    backgroundColor: "#dcdfeb",
  },
  eventRow: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    paddingVertical: 6,
  },
  timeText: {
    width: 64,
    fontSize: 12.5,
    fontWeight: "700",
    color: "#5c6475",
    fontVariant: ["tabular-nums"],
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  eventTitle: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: "700",
    color: "#111827",
  },
  eventVal: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#5c6475",
    fontVariant: ["tabular-nums"],
  },
  empty: {
    fontSize: 14,
    color: "#5c6475",
    textAlign: "center",
    paddingVertical: 24,
  },
});
