import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { HydrateFigure } from "@/components/health/figures/HydrateFigure";
import { HealthBottomNav } from "@/components/health/HealthBottomNav";
import { HealthCard, HealthHeader } from "@/components/health/HealthPrimitives";
import { todayISO } from "@/lib/dateUtils";
import { rebuildHealthNotifications } from "@/lib/health/healthNotifications";
import {
  addWaterLog,
  deleteWaterLog,
  getGoalsOrDefaults,
  getHealthReminders,
  getWaterLogsForDate,
  saveHealthReminders,
  setWaterGoal,
} from "@/lib/health/healthStorage";
import { HEALTH_COLORS, HEALTH_RADIUS } from "@/lib/health/healthTheme";
import type { WaterLog } from "@/lib/health/types";

const QUICK_SIZES = [250, 350, 500, 600];

export default function DietWaterScreen() {
  const router = useRouter();
  const day = todayISO();
  const [logs, setLogs] = useState<WaterLog[]>([]);
  const [goalMl, setGoalMl] = useState(2500);
  const [otherMl, setOtherMl] = useState(300);
  const [dropActive, setDropActive] = useState(false);
  const [hourlyOn, setHourlyOn] = useState(true);

  const load = useCallback(async () => {
    const [w, goals, rem] = await Promise.all([
      getWaterLogsForDate(day),
      getGoalsOrDefaults(),
      getHealthReminders(),
    ]);
    setLogs(w);
    setGoalMl(goals.waterGoalMl);
    setHourlyOn(rem.waterEnabled);
  }, [day]);

  const toggleHourly = async (val: boolean) => {
    Haptics.selectionAsync().catch(() => {});
    setHourlyOn(val);
    const rem = await getHealthReminders();
    await saveHealthReminders({ ...rem, waterEnabled: val });
    void rebuildHealthNotifications();
  };

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const totalMl = useMemo(() => logs.reduce((s, w) => s + w.ml, 0), [logs]);
  const pct = goalMl > 0 ? Math.min(1, totalMl / goalMl) : 0;

  const handleAdd = async (ml: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setDropActive(true);
    setTimeout(() => setDropActive(false), 900);
    await addWaterLog(ml, day);
    void rebuildHealthNotifications();
    await load();
  };

  const changeGoal = async (by: number) => {
    Haptics.selectionAsync().catch(() => {});
    const next = Math.min(6000, Math.max(1000, goalMl + by));
    setGoalMl(next); // at once, so quick taps add up
    await setWaterGoal(next);
    void rebuildHealthNotifications();
  };

  const handleUndo = async () => {
    if (logs.length === 0) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await deleteWaterLog(logs[0].id);
    void rebuildHealthNotifications();
    await load();
  };

  // Hourly strip (9 AM – 9 PM)
  const hourlyMap = useMemo(() => {
    const m = new Map<number, number>();
    for (const w of logs) {
      const d = new Date(w.drunkAt);
      if (!Number.isNaN(d.getTime())) {
        m.set(d.getHours(), (m.get(d.getHours()) ?? 0) + w.ml);
      }
    }
    return m;
  }, [logs]);

  return (
    <View style={styles.root}>
      <HealthHeader
        title="Water"
        subtitle={`Goal: ${goalMl.toLocaleString()} ml`}
        leftIcon="chevron-back"
        onLeftPress={() => router.back()}
        rightNode={
          logs.length > 0 ? (
            <Pressable onPress={handleUndo} hitSlop={8}>
              <Text style={styles.undoText}>Undo</Text>
            </Pressable>
          ) : undefined
        }
      />

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Sky Blue #DCEBFD Hero Card */}
        <View style={styles.waterHero}>
          <HydrateFigure progress={pct} size={136} animated dropActive={dropActive} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.bigVal}>{totalMl.toLocaleString()}</Text>
            <Text style={styles.bigUnit}>of {goalMl.toLocaleString()} ml</Text>
            <Text style={styles.sub}>
              {totalMl >= goalMl
                ? "Goal reached — alerts paused!"
                : `${(goalMl - totalMl).toLocaleString()} ml to go`}
            </Text>
            <Text style={styles.muted}>
              {totalMl >= goalMl
                ? "Great hydration today."
                : `${Math.ceil((goalMl - totalMl) / 350)} more glasses today.`}
            </Text>
          </View>
        </View>

        {/* Quick Sizes: proportional water glass SVGs */}
        <Text style={styles.sectionLbl}>I just drank</Text>
        <View style={styles.quickRow}>
          {QUICK_SIZES.map((ml, idx) => {
            const cupH = 26 + idx * 5;
            return (
              <Pressable
                key={ml}
                onPress={() => handleAdd(ml)}
                style={({ pressed }) => [styles.sizeBtn, pressed && { opacity: 0.85 }]}
              >
                <Svg width={36} height={46} viewBox="0 0 36 46">
                  <Path
                    d={`M${9 - idx * 0.5} ${42 - cupH} L${27 + idx * 0.5} ${42 - cupH} L25 42 L11 42 Z`}
                    fill="#DCEBFD"
                    stroke="#6B7280"
                    strokeWidth={1.3}
                  />
                  <Path
                    d={`M${10} ${42 - cupH * 0.65} L${26} ${42 - cupH * 0.65} L24.8 41.5 L11.2 41.5 Z`}
                    fill={HEALTH_COLORS.waterFill}
                  />
                </Svg>
                <Text style={styles.sizeBtnText}>{ml}</Text>
              </Pressable>
            );
          })}
        </View>

        {/* Other Stepper + #1D5FAE Add pill */}
        <HealthCard style={styles.customCard}>
          <Text style={styles.otherLbl}>Other</Text>
          <View style={styles.stepperGroup}>
            <Pressable
              onPress={() => setOtherMl((v) => Math.max(50, v - 50))}
              style={styles.stepCircle}
            >
              <Ionicons name="remove" size={18} color={HEALTH_COLORS.primarySoftInk} />
            </Pressable>
            <Text style={styles.otherVal}>{otherMl} ml</Text>
            <Pressable
              onPress={() => setOtherMl((v) => Math.min(2000, v + 50))}
              style={styles.stepCircle}
            >
              <Ionicons name="add" size={18} color={HEALTH_COLORS.primarySoftInk} />
            </Pressable>
          </View>
          <Pressable
            onPress={() => void handleAdd(otherMl)}
            style={styles.addBlueBtn}
          >
            <Text style={styles.addBlueText}>Add</Text>
          </Pressable>
        </HealthCard>

        <HealthCard style={styles.customCard}>
          <Text style={[styles.otherLbl, { flex: 1 }]}>Daily goal</Text>
          <View style={styles.stepperGroup}>
            <Pressable
              onPress={() => void changeGoal(-250)}
              accessibilityRole="button"
              accessibilityLabel="Lower water goal"
              style={styles.stepCircle}
            >
              <Ionicons name="remove" size={18} color={HEALTH_COLORS.primarySoftInk} />
            </Pressable>
            <Text style={styles.otherVal}>{goalMl.toLocaleString()} ml</Text>
            <Pressable
              onPress={() => void changeGoal(250)}
              accessibilityRole="button"
              accessibilityLabel="Raise water goal"
              style={styles.stepCircle}
            >
              <Ionicons name="add" size={18} color={HEALTH_COLORS.primarySoftInk} />
            </Pressable>
          </View>
        </HealthCard>

        {/* Hourly Strip (9 AM – 9 PM) + Switch */}
        <HealthCard style={{ gap: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>Remind me every hour</Text>
              <Text style={styles.muted}>9 AM to 9 PM. Stops at your goal.</Text>
            </View>
            <Switch
              value={hourlyOn}
              onValueChange={toggleHourly}
              trackColor={{ false: "#CBD5E1", true: HEALTH_COLORS.steps }}
            />
          </View>
          <View style={styles.hourlyRow}>
            {Array.from({ length: 13 }).map((_, idx) => {
              const hr = 9 + idx;
              const currentHour = new Date().getHours();
              const ml = hourlyMap.get(hr) ?? 0;
              const isPastEmpty = ml === 0 && hr < currentHour;
              const barH =
                ml > 0
                  ? Math.min(48, Math.max(24, Math.round((ml / 500) * 48)))
                  : 22;
              const barColor =
                ml > 0 ? "#3d8ff0" : isPastEmpty ? "#9ec4f5" : "#e9eaf2";
              return (
                <View key={hr} style={styles.hourCol}>
                  <View style={styles.hourBarTrack}>
                    <View
                      style={[
                        styles.hourBar,
                        {
                          height: barH,
                          backgroundColor: barColor,
                        },
                      ]}
                    />
                  </View>
                  <Text style={styles.hourLbl}>
                    {hr === 9 ? "9 AM" : hr === 15 ? "3 PM" : hr === 21 ? "9 PM" : ""}
                  </Text>
                </View>
              );
            })}
          </View>
        </HealthCard>

        {/* Log History */}
        <HealthCard style={{ gap: 10 }}>
          <Text style={styles.cardTitle}>Today&apos;s log</Text>
          {logs.length === 0 ? (
            <Text style={styles.muted}>No drinks logged yet today.</Text>
          ) : (
            logs.map((w) => {
              const time = new Date(w.drunkAt).toLocaleTimeString([], {
                hour: "numeric",
                minute: "2-digit",
              });
              return (
                <View key={w.id} style={styles.logRow}>
                  <Ionicons name="water-outline" size={18} color={HEALTH_COLORS.water} />
                  <Text style={styles.logTitle}>{w.ml} ml</Text>
                  <Text style={styles.muted}>{time}</Text>
                </View>
              );
            })
          )}
        </HealthCard>
      </ScrollView>

      <HealthBottomNav
        module="diet"
        active="water"
        onFabPress={() => router.replace("/(drawer)/diet?add=1" as any)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: HEALTH_COLORS.bg },
  undoText: { fontSize: 15, fontWeight: "700", color: HEALTH_COLORS.water },
  scroll: { paddingHorizontal: 18, paddingBottom: 112, gap: 14 },
  waterHero: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: HEALTH_COLORS.waterSoft,
    borderRadius: HEALTH_RADIUS.hero,
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  bigVal: {
    fontSize: 40,
    lineHeight: 44,
    fontWeight: "800",
    color: HEALTH_COLORS.ink,
    fontVariant: ["tabular-nums"],
  },
  bigUnit: { fontSize: 15, fontWeight: "700", color: HEALTH_COLORS.muted },
  sub: { fontSize: 14.5, fontWeight: "800", color: HEALTH_COLORS.ink, marginTop: 4 },
  sectionLbl: { fontSize: 14.5, fontWeight: "800", color: HEALTH_COLORS.ink },
  quickRow: { flexDirection: "row", gap: 8 },
  sizeBtn: {
    flex: 1,
    backgroundColor: HEALTH_COLORS.card,
    borderWidth: 1,
    borderColor: HEALTH_COLORS.border,
    borderRadius: 20,
    paddingVertical: 14,
    alignItems: "center",
    gap: 2,
  },
  sizeBtnText: { fontSize: 17, fontWeight: "800", color: HEALTH_COLORS.ink },
  sizeBtnSub: { fontSize: 11, fontWeight: "600", color: HEALTH_COLORS.muted },
  customCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    paddingVertical: 12,
  },
  otherLbl: { fontSize: 14.5, fontWeight: "800", color: HEALTH_COLORS.ink },
  stepperGroup: { flexDirection: "row", alignItems: "center", gap: 8 },
  stepCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: HEALTH_COLORS.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  otherVal: { fontSize: 14.5, fontWeight: "800", color: HEALTH_COLORS.ink, minWidth: 56, textAlign: "center" },
  addBlueBtn: {
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 999,
    backgroundColor: HEALTH_COLORS.water,
    alignItems: "center",
    justifyContent: "center",
  },
  addBlueText: { fontSize: 14.5, fontWeight: "800", color: "#FFFFFF" },
  cardTitle: { fontSize: 15.5, fontWeight: "800", color: HEALTH_COLORS.ink },
  hourlyRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    height: 68,
  },
  hourCol: { flex: 1, alignItems: "center", gap: 4 },
  hourBarTrack: { height: 50, justifyContent: "flex-end" },
  hourBar: { width: 15, borderRadius: 5 },
  hourLbl: { fontSize: 10, fontWeight: "600", color: HEALTH_COLORS.subtle, width: 32, textAlign: "center" },
  logRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: HEALTH_COLORS.border,
  },
  logTitle: { flex: 1, fontSize: 15, fontWeight: "700", color: HEALTH_COLORS.ink },
  muted: { fontSize: 13, color: HEALTH_COLORS.muted },
});

