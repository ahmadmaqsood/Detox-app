import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";

import { LightStatusBar } from "@/components/spiritual/LightStatusBar";
import { todayISO } from "@/lib/dateUtils";
import { sumSlotItems } from "@/lib/health/calculations";
import {
  getGoalsOrDefaults,
  getMealSlots,
  getWaterLogsForDate,
} from "@/lib/health/healthStorage";
import { HEALTH_COLORS } from "@/lib/health/healthTheme";
import type { MealSlot } from "@/lib/health/types";

export default function DietNudgesPreviewScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [nextMeal, setNextMeal] = useState<MealSlot | null>(null);
  const [waterMl, setWaterMl] = useState(0);
  const [waterGoalMl, setWaterGoalMl] = useState(2500);

  const load = useCallback(async () => {
    const [slots, water, goals] = await Promise.all([
      getMealSlots(),
      getWaterLogsForDate(todayISO()),
      getGoalsOrDefaults(),
    ]);
    setNextMeal(slots.find((s) => !s.isGymMarker) ?? null);
    setWaterMl(water.reduce((s, w) => s + w.ml, 0));
    setWaterGoalMl(goals.waterGoalMl);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const mealTotals = nextMeal ? sumSlotItems(nextMeal.items) : null;
  const mealTitle = nextMeal
    ? `Time for ${nextMeal.name.toLowerCase()}`
    : "Meal reminder preview";
  const mealBody = nextMeal
    ? `${nextMeal.items.map((i) => i.name).slice(0, 2).join(" and ") || nextMeal.name}. ${mealTotals?.kcal ?? 0} kcal, ${mealTotals?.proteinG ?? 0} g protein.`
    : "Add a meal time in Meal plan to preview your personalized meal alert here.";

  const nowStr = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const dateStr = new Date().toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8 }]}>
      <LightStatusBar />
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="nudgeGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor="#26255a" stopOpacity="1" />
            <Stop offset="24%" stopColor="#1f1f45" stopOpacity="1" />
            <Stop offset="36%" stopColor="#181937" stopOpacity="1" />
            <Stop offset="54%" stopColor="#0e1021" stopOpacity="1" />
            <Stop offset="100%" stopColor="#0b0e1d" stopOpacity="1" />
          </LinearGradient>
          <RadialGradient id="nudgeTopGlow" cx="50%" cy="0%" r="55%">
            <Stop offset="0%" stopColor="#4a42a0" stopOpacity="0.45" />
            <Stop offset="100%" stopColor="#4a42a0" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#nudgeGrad)" />
        <Rect width="100%" height="100%" fill="url(#nudgeTopGlow)" />
      </Svg>

      <View style={styles.topRow}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={20} color="#FFFFFF" />
        </Pressable>
        <Text style={styles.headerTitle}>Lock screen preview</Text>
        <View style={{ width: 42 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={{ alignItems: "center", gap: 4, marginVertical: 14 }}>
          <Text style={styles.dateLabel}>{dateStr}</Text>
          <Text style={styles.clock}>{nowStr}</Text>
        </View>

        {/* Card 1: Meal Alarm Notification */}
        <Animated.View entering={FadeInDown.delay(80).duration(380)} style={styles.notifCard}>
          <View style={styles.notifTop}>
            <View style={[styles.notifIcon, { backgroundColor: HEALTH_COLORS.action }]}>
              <Ionicons name="restaurant-outline" size={20} color={HEALTH_COLORS.actionInk} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.notifTitle}>{mealTitle}</Text>
              <Text style={styles.notifBody}>{mealBody}</Text>
            </View>
            <Text style={styles.notifTime}>now</Text>
          </View>
          <View style={styles.actionsRow}>
            <View style={[styles.btn, styles.btnWhite]}>
              <Text style={styles.btnWhiteText}>I ate this</Text>
            </View>
            <View style={[styles.btn, styles.btnDark]}>
              <Text style={styles.btnDarkText}>Something else</Text>
            </View>
            <View style={[styles.btn, styles.btnDark]}>
              <Text style={styles.btnDarkText}>In 15 min</Text>
            </View>
          </View>
        </Animated.View>

        {/* Card 2: Water Check Notification */}
        <Animated.View entering={FadeInDown.delay(190).duration(380)} style={styles.notifCard}>
          <View style={styles.notifTop}>
            <View style={[styles.notifIcon, { backgroundColor: "#9AC2FA" }]}>
              <Ionicons name="water-outline" size={20} color={HEALTH_COLORS.ink} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.notifTitle}>Water check</Text>
              <Text style={styles.notifBody}>
                You&apos;re at {waterMl.toLocaleString()} of {waterGoalMl.toLocaleString()} ml.
              </Text>
            </View>
            <Text style={styles.notifTime}>now</Text>
          </View>
          <View style={styles.actionsRow}>
            <View style={[styles.btn, styles.btnWhite]}>
              <Text style={styles.btnWhiteText}>250 ml</Text>
            </View>
            <View style={[styles.btn, styles.btnDark]}>
              <Text style={styles.btnDarkText}>500 ml</Text>
            </View>
            <View style={[styles.btn, styles.btnDark]}>
              <Text style={styles.btnDarkText}>More sizes</Text>
            </View>
          </View>
        </Animated.View>

        {/* Card 3: Bedtime Notification */}
        <Animated.View entering={FadeInDown.delay(300).duration(380)} style={styles.notifCard}>
          <View style={styles.notifTop}>
            <View style={[styles.notifIcon, { backgroundColor: "#B7AEFF" }]}>
              <Ionicons name="moon-outline" size={20} color={HEALTH_COLORS.ink} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.notifTitle}>Wind down for sleep</Text>
              <Text style={styles.notifBody}>Aim for 7+ hours tonight. Tap before you sleep.</Text>
            </View>
            <Text style={styles.notifTime}>tonight</Text>
          </View>
          <View style={styles.actionsRow}>
            <View style={[styles.btn, styles.btnWhite, { flex: 1 }]}>
              <Text style={styles.btnWhiteText}>Going to sleep</Text>
            </View>
            <View style={[styles.btn, styles.btnDark, { flex: 1 }]}>
              <Text style={styles.btnDarkText}>Later</Text>
            </View>
          </View>
        </Animated.View>

        <Text style={styles.note}>
          This is how your alerts look. The buttons work on the real ones. Water alerts stop at your goal, meal alerts once you log or skip the meal.
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#0b0e1d" },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { fontSize: 16, fontWeight: "700", color: "#FFFFFF" },
  scroll: { paddingHorizontal: 18, paddingBottom: 40, gap: 14 },
  dateLabel: { fontSize: 14.5, fontWeight: "600", color: HEALTH_COLORS.darkMuted },
  clock: { fontSize: 64, fontWeight: "800", color: "#FFFFFF", letterSpacing: -2 },
  notifCard: {
    backgroundColor: "rgba(255,255,255,0.09)",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    padding: 15,
    gap: 12,
  },
  notifTop: { flexDirection: "row", alignItems: "flex-start", gap: 11 },
  notifIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  notifTitle: { fontSize: 15.5, fontWeight: "800", color: "#FFFFFF" },
  notifBody: { fontSize: 13, color: HEALTH_COLORS.darkMuted, lineHeight: 18 },
  notifTime: { fontSize: 11.5, color: HEALTH_COLORS.darkMuted, fontWeight: "600" },
  actionsRow: { flexDirection: "row", gap: 7 },
  btn: {
    height: 38,
    paddingHorizontal: 12,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  btnWhite: { backgroundColor: "#FFFFFF" },
  btnWhiteText: { fontSize: 12.5, fontWeight: "800", color: HEALTH_COLORS.ink },
  btnDark: { backgroundColor: "rgba(255,255,255,0.14)" },
  btnDarkText: { fontSize: 12.5, fontWeight: "700", color: "#FFFFFF" },
  note: { fontSize: 12, color: HEALTH_COLORS.darkMuted, textAlign: "center", lineHeight: 18, marginTop: 4 },
});

