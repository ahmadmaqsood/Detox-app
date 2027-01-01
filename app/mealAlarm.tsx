import * as Haptics from "expo-haptics";
import * as Notifications from "expo-notifications";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";

import { LightStatusBar } from "@/components/spiritual/LightStatusBar";
import { DishFigure } from "@/components/health/figures/DishFigure";
import { useLoopPhase } from "@/components/urge/figures/useLoopPhase";
import { sumSlotItems } from "@/lib/health/calculations";
import { resolveDishVisual } from "@/lib/health/dishVisualResolver";
import { HEALTH_CHANNELS, rebuildHealthNotifications } from "@/lib/health/healthNotifications";
import { getMealSlots } from "@/lib/health/healthStorage";
import { HEALTH_COLORS } from "@/lib/health/healthTheme";
import { logPlannedMeal } from "@/lib/health/plannedMeal";
import type { MealSlot } from "@/lib/health/types";

/**
 * 1:1 port of prototype `MealAlarm.dc.html`:
 * - 3 staggered concentric #7af1c7 sonar rings (period 2.22s, stagger 0.74s, r: 112->174, op: 0.75->0)
 * - Plate ringing buzz shake (±3.5° at ~6.05Hz for 700ms every 2.2s)
 * - Snooze confirms "See you at HH:MM"
 */
export default function MealAlarmScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ slotId?: string; preview?: string }>();
  // Opened from Reminders to have a look: nothing is logged
  const preview = params.preview === "1";
  const [slot, setSlot] = useState<MealSlot | null>(null);
  const [snoozeText, setSnoozeText] = useState<string | null>(null);

  const phase = useLoopPhase(2220, false, 30);
  const t = phase * 2.22;

  // Plate buzz shake for 700ms every 2.2s
  const ringing = t < 0.7;
  const shakeDeg = ringing ? 3.5 * Math.sin(t * 38) : 0;

  useEffect(() => {
    void (async () => {
      const slots = await getMealSlots();
      const found =
        slots.find((s) => s.id === params.slotId) ??
        slots.find((s) => !s.isGymMarker) ??
        null;
      setSlot(found);
    })();
  }, [params.slotId]);

  const slotTotals = slot ? sumSlotItems(slot.items) : { kcal: 0, proteinG: 0 };
  const displayTime =
    slot?.localTime ??
    new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

  const handleAteThis = async () => {
    if (preview) return router.back();
    // Nothing planned to log: choose the food in Diet
    if (!slot?.items.length) return router.replace("/(drawer)/diet" as any);
    await logPlannedMeal(slot);
    void rebuildHealthNotifications();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => { });
    router.replace("/(drawer)/diet" as any);
  };

  const handleSnooze15 = async () => {
    const snoozeAt = new Date(Date.now() + 15 * 60_000);
    const label = snoozeAt.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    setSnoozeText(`See you at ${label}`);
    if (Platform.OS !== "web" && slot && !preview) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: `Reminder: ${slot.name}`,
          body: "Snoozed for 15 minutes. Tap to log or skip.",
          sound: true,
          categoryIdentifier: "meal_alarm",
          data: { screen: "mealAlarm", slotId: slot.id, keep: true },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: snoozeAt,
          channelId: Platform.OS === "android" ? HEALTH_CHANNELS.meals : undefined,
        },
      }).catch(() => { });
    }
    setTimeout(() => router.back(), 950);
  };

  const handleSkip = async () => {
    if (preview || !slot) return router.back();
    await logPlannedMeal(slot, "skipped");
    void rebuildHealthNotifications();
    router.back();
  };

  return (
    <View
      style={[
        styles.root,
        {
          paddingTop: insets.top + 38,
          paddingBottom: Math.max(insets.bottom, 22) + 14,
        },
      ]}
    >
      <LightStatusBar />
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg width="100%" height="100%" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="alarmGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset="0%" stopColor="#26255a" stopOpacity="1" />
              <Stop offset="32%" stopColor="#1f1f45" stopOpacity="1" />
              <Stop offset="52%" stopColor="#181937" stopOpacity="1" />
              <Stop offset="76%" stopColor="#0e1021" stopOpacity="1" />
              <Stop offset="100%" stopColor="#0b0e1d" stopOpacity="1" />
            </LinearGradient>
            <RadialGradient id="alarmGlow" cx="50%" cy="0%" r="55%">
              <Stop offset="0%" stopColor="#4a42a0" stopOpacity="0.45" />
              <Stop offset="100%" stopColor="#4a42a0" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#alarmGrad)" />
          <Rect width="100%" height="100%" fill="url(#alarmGlow)" />
        </Svg>
      </View>

      {/* Clock */}
      <View style={{ alignItems: "center", gap: 4 }}>
        <Text style={styles.clock}>{displayTime}</Text>
        <Text style={styles.timeTitle}>
          Time for {slot?.name.toLowerCase() ?? "lunch"}
        </Text>
      </View>

      {/* 3 Staggered Concentric Sonar Rings + Buzz-Shaking Dish */}
      <View style={styles.center}>
        <View style={styles.sonarStage}>
          <Svg width={300} height={300} viewBox="-180 -180 360 360" style={StyleSheet.absoluteFill}>
            <Circle cx={0} cy={0} r={112} fill="#1d1d42" />
            {[0, 1, 2].map((k) => {
              const u = (t * 0.45 + k / 3) % 1;
              const r = 112 + u * 62;
              const op = 0.75 * (1 - u);
              return (
                <Circle
                  key={k}
                  cx={0}
                  cy={0}
                  r={r}
                  fill="none"
                  stroke="#7af1c7"
                  strokeWidth={3}
                  opacity={op}
                />
              );
            })}
          </Svg>

          <View style={{ transform: [{ rotate: `${shakeDeg.toFixed(2)}deg` }] }}>
            <DishFigure
              kind={slot?.dishVisual ?? resolveDishVisual(slot?.name, slot?.items)}
              size={152}
              darkBg
              animated
            />
          </View>
        </View>

        <Text style={styles.title}>
          {slot?.items.map((i) => i.name).slice(0, 2).join(" and ") || slot?.name || "Meal"}
        </Text>
        <Text style={styles.sub}>
          {slot?.items.map((i) => `${i.grams} g ${i.name}`).join(", ")}
        </Text>

        <View style={styles.pillRow}>
          <View style={styles.metaPill}>
            <Text style={styles.metaPillText}>{slotTotals.kcal} kcal</Text>
          </View>
          <View style={styles.metaPill}>
            <Text style={styles.metaPillText}>{slotTotals.proteinG} g protein</Text>
          </View>
        </View>
      </View>

      {/* Actions */}
      <View style={styles.actions}>
        <Pressable onPress={handleAteThis} style={styles.mintBtn}>
          <Text style={styles.mintBtnText}>I ate this</Text>
        </Pressable>

        <View style={styles.dualRow}>
          <Pressable
            onPress={() => router.replace(`/(drawer)/diet?add=${slot?.id ?? 1}` as any)}
            style={styles.darkPill}
          >
            <Text style={styles.darkPillText}>Something else</Text>
          </Pressable>
          <Pressable onPress={handleSnooze15} style={styles.darkPill}>
            <Text style={styles.darkPillText}>{snoozeText ?? "In 15 minutes"}</Text>
          </Pressable>
        </View>

        <Pressable onPress={handleSkip} style={styles.skipLink} hitSlop={8}>
          <Text style={styles.skipText}>Skip this meal</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 22, justifyContent: "space-between" },
  clock: {
    fontSize: 68,
    lineHeight: 72,
    fontWeight: "800",
    color: "#FFFFFF",
    letterSpacing: -2,
    fontVariant: ["tabular-nums"],
  },
  timeTitle: { fontSize: 22, fontWeight: "800", color: "#FFFFFF" },
  center: { alignItems: "center", gap: 10 },
  sonarStage: { width: 300, height: 300, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 22, fontWeight: "800", color: "#FFFFFF", textAlign: "center" },
  sub: { fontSize: 13.5, color: HEALTH_COLORS.darkMuted, textAlign: "center" },
  pillRow: { flexDirection: "row", gap: 8, marginTop: 4 },
  metaPill: {
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.1)",
  },
  metaPillText: { fontSize: 13, fontWeight: "700", color: "#FFFFFF" },
  actions: { gap: 11 },
  mintBtn: {
    height: 60,
    borderRadius: 30,
    backgroundColor: "#7af1c7",
    alignItems: "center",
    justifyContent: "center",
  },
  mintBtnText: { fontSize: 17, fontWeight: "800", color: "#0c1f1a" },
  dualRow: { flexDirection: "row", gap: 10 },
  darkPill: {
    flex: 1,
    height: 56,
    borderRadius: 28,
    backgroundColor: "rgba(255,255,255,0.13)",
    alignItems: "center",
    justifyContent: "center",
  },
  darkPillText: { fontSize: 14.5, fontWeight: "700", color: "#f5f5ff" },
  skipLink: { alignItems: "center", paddingVertical: 8 },
  skipText: { fontSize: 14.5, fontWeight: "700", color: "#d0d0e6" },
});
