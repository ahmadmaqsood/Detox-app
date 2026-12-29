/**
 * Screen 13 — Ramadan 4 · Sehri and iftar (`app/ramadanMeals.tsx`, Light `#F1F3F8`)
 * Exact match to RamadanMeals.dc.html:
 * - Violet Calorie Window Hero (#4F3FF0) synced dynamically to the user's real Diet target
 * - Tonight 4-meal schedule synced to live Maghrib & Sehri times (tappable to customize!)
 * - Interactive 8-glass Water Tracker (starts 0 of 8)
 * - Workout shift & Sehri Alarm toggle card
 * - Coral Medical Safety Warning card
 */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  IconTile,
  SpiritualButton,
  SpiritualCard,
  SpiritualLoadingView,
  SpiritualScreenHeader,
  SpiritualToggle,
} from "@/components/spiritual/SpiritualPrimitives";
import { todayISO } from "@/lib/dateUtils";
import { getCurrentDailyTargets } from "@/lib/health/healthStorage";
import {
  computePrayerSchedule,
  formatTime12h,
} from "@/lib/spiritual/prayerMath";
import { buildSuggestedRamadanMeals } from "@/lib/spiritual/spiritualCatalog";
import { rebuildSpiritualNotifications } from "@/lib/spiritual/spiritualNotifications";
import {
  getDeenSettings,
  getRamadanState,
  saveRamadanMeals,
  setRamadanWaterGlasses,
  updateRamadanState,
} from "@/lib/spiritual/spiritualStorage";
import {
  SPIRITUAL_COLORS,
  SPIRITUAL_RADII,
} from "@/lib/spiritual/spiritualTheme";
import type {
  DeenSettings,
  RamadanMealSlot,
  RamadanState,
} from "@/lib/spiritual/types";

const MEAL_ICON_STYLE: Record<
  RamadanMealSlot["iconKey"],
  { icon: keyof typeof Ionicons.glyphMap; bg: string; fg: string }
> = {
  sunset: {
    icon: "partly-sunny-outline",
    bg: SPIRITUAL_COLORS.coralTint,
    fg: SPIRITUAL_COLORS.coral,
  },
  soup: {
    icon: "cafe-outline",
    bg: SPIRITUAL_COLORS.goldTint,
    fg: SPIRITUAL_COLORS.goldIcon,
  },
  utensils: {
    icon: "restaurant-outline",
    bg: SPIRITUAL_COLORS.emeraldTint,
    fg: SPIRITUAL_COLORS.emeraldIcon,
  },
  moon: {
    icon: "moon-outline",
    bg: SPIRITUAL_COLORS.violetTint,
    fg: SPIRITUAL_COLORS.violet,
  },
};

export default function RamadanMealsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [settings, setSettings] = useState<DeenSettings | null>(null);
  const [ramadan, setRamadan] = useState<RamadanState | null>(null);
  const [dailyCalTarget, setDailyCalTarget] = useState<number>(1870);

  const [editingMeal, setEditingMeal] = useState<RamadanMealSlot | null>(null);
  const [editDesc, setEditDesc] = useState("");
  const [editTime, setEditTime] = useState("");
  const [editKcal, setEditKcal] = useState("");

  const today = todayISO();

  const load = useCallback(async () => {
    const [s, r, targets] = await Promise.all([
      getDeenSettings(),
      getRamadanState(today),
      getCurrentDailyTargets(today).catch(() => null),
    ]);
    setSettings(s);
    setRamadan(r);
    if (targets?.kcal && targets.kcal > 0) {
      setDailyCalTarget(Math.round(targets.kcal));
    }
  }, [today]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const schedule = useMemo(() => {
    if (!settings) return null;
    return computePrayerSchedule({
      isoDate: today,
      lat: settings.lat,
      lng: settings.lng,
      timezoneOffsetHours: settings.timezoneOffsetHours,
      methodId: settings.calculationMethod,
      asrJuristic: settings.asrJuristic,
    });
  }, [settings, today]);

  if (!settings || !ramadan || !schedule) {
    return <SpiritualLoadingView label="Loading sehri & iftar plan..." />;
  }

  const sehriTime = formatTime12h(
    new Date(schedule.times.fajr.getTime() - 40 * 60_000),
  );
  const meals =
    ramadan.customMeals.length > 0
      ? ramadan.customMeals
      : buildSuggestedRamadanMeals(
          dailyCalTarget,
          schedule.formatted.maghrib,
          sehriTime,
        );

  const plannedKcal = meals.reduce((sum, m) => sum + (m.kcal || 0), 0);
  const calPct = Math.min(100, Math.round((plannedKcal / Math.max(1, dailyCalTarget)) * 100));
  const waterCount = ramadan.waterByDate[today] ?? 0;

  const handleTapGlass = async (glassIndex: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const target = glassIndex + 1;
    const nextVal = waterCount === target ? glassIndex : target;
    const updated = await setRamadanWaterGlasses(nextVal, today);
    setRamadan(updated);
  };

  const openMealEditor = (meal: RamadanMealSlot) => {
    Haptics.selectionAsync().catch(() => {});
    setEditingMeal(meal);
    setEditDesc(meal.description);
    setEditTime(meal.timeLabel);
    setEditKcal(String(meal.kcal));
  };

  const handleSaveMealEdit = async () => {
    if (!editingMeal) return;
    const nextMeals = meals.map((m) =>
      m.id === editingMeal.id
        ? {
            ...m,
            description: editDesc.trim() || m.description,
            timeLabel: editTime.trim() || m.timeLabel,
            kcal: Math.max(0, parseInt(editKcal, 10) || 0),
          }
        : m,
    );
    const updated = await saveRamadanMeals(nextMeals);
    setRamadan(updated);
    setEditingMeal(null);
  };

  return (
    <View style={styles.root}>
      <SpiritualScreenHeader title="Sehri and iftar" onBack={() => router.back()} />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + 28 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Calorie Window Hero Card (#4F3FF0) */}
        <View style={styles.heroCard}>
          <Text style={styles.heroEyebrow}>Planned from iftar to sehri</Text>
          <View style={styles.heroNumRow}>
            <Text style={styles.heroBig}>
              {plannedKcal.toLocaleString("en-US")}
            </Text>
            <Text style={styles.heroOf}>
              {" "}
              of {dailyCalTarget.toLocaleString("en-US")} kcal
            </Text>
          </View>

          <View style={styles.heroTrack}>
            <View style={[styles.heroFill, { width: `${calPct}%` }]} />
          </View>
          <Text style={styles.heroSub}>
            Your usual daily target, moved into the night
          </Text>
        </View>

        {/* Tonight Meal Plan Card */}
        <SpiritualCard style={styles.mealsCard}>
          <View style={styles.cardHeadRow}>
            <Text style={styles.cardHeading}>Tonight</Text>
            <Text style={styles.tapHint}>Tap a meal to edit</Text>
          </View>

          {meals.map((meal, idx) => {
            const ic = MEAL_ICON_STYLE[meal.iconKey];
            return (
              <View key={meal.id}>
                {idx > 0 ? <View style={styles.divider} /> : null}
                <Pressable
                  onPress={() => openMealEditor(meal)}
                  style={styles.mealRow}
                >
                  <IconTile icon={ic.icon} bg={ic.bg} color={ic.fg} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>{meal.title}</Text>
                    <Text style={styles.rowSub}>{meal.description}</Text>
                  </View>
                  <View style={styles.mealRight}>
                    <Text style={styles.mealTime}>{meal.timeLabel}</Text>
                    <Text style={styles.mealKcal}>{meal.kcal} kcal</Text>
                  </View>
                </Pressable>
              </View>
            );
          })}
        </SpiritualCard>

        {/* Interactive 8-Glass Water Tracker */}
        <SpiritualCard style={styles.waterCard}>
          <View style={styles.cardHeadRow}>
            <Text style={styles.cardHeading}>Water before sehri ends</Text>
            <Text style={styles.waterCounter}>{waterCount} of 8</Text>
          </View>

          <View style={styles.glassesRow}>
            {Array.from({ length: 8 }, (_, idx) => {
              const filled = idx < waterCount;
              return (
                <Pressable
                  key={idx}
                  onPress={() => void handleTapGlass(idx)}
                  accessibilityRole="button"
                  accessibilityLabel={`Glass ${idx + 1} of 8${filled ? ", filled" : ""}`}
                  style={[
                    styles.glassBtn,
                    filled ? styles.glassFilled : styles.glassEmpty,
                  ]}
                />
              );
            })}
          </View>

          <Text style={styles.rowSub}>
            2 at iftar, 4 through the evening, 2 at sehri
          </Text>
        </SpiritualCard>

        {/* Workout & Sehri Alarm Card */}
        <SpiritualCard style={styles.mealsCard}>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              router.push("/(drawer)/body" as any);
            }}
            style={styles.mealRow}
          >
            <IconTile
              icon="barbell-outline"
              bg={SPIRITUAL_COLORS.blueTint}
              color={SPIRITUAL_COLORS.blueIcon}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Gym at {ramadan.workoutTimeLabel}</Text>
              <Text style={styles.rowSub}>
                After taraweeh. No heavy lifts while fasting
              </Text>
            </View>
          </Pressable>

          <View style={styles.divider} />

          <View style={styles.mealRow}>
            <IconTile
              icon="alarm-outline"
              bg={SPIRITUAL_COLORS.goldTint}
              color={SPIRITUAL_COLORS.goldIcon}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>
                Sehri alarm,{" "}
                {(() => {
                  const [hh, mm] = (ramadan.sehriAlarmTime || "05:00").split(":").map(Number);
                  const d = new Date(2026, 0, 1, Number.isFinite(hh) ? hh : 5, Number.isFinite(mm) ? mm : 0);
                  return formatTime12h(d);
                })()}
              </Text>
              <Text style={styles.rowSub}>
                And a nudge 10 minutes before it ends
              </Text>
            </View>
            <SpiritualToggle
              value={ramadan.sehriAlarmEnabled}
              onValueChange={async (val) => {
                const updated = await updateRamadanState({ sehriAlarmEnabled: val });
                setRamadan(updated);
                void rebuildSpiritualNotifications();
              }}
              accessibilityLabel="Sehri alarm"
            />
          </View>
        </SpiritualCard>

        {/* Medical Safety Warning (#FFE9E3) */}
        <View style={styles.safetyCard}>
          <Text style={styles.safetyText}>
            Diabetes, pregnancy or daily medicine? Ask your doctor before you fast. Feeling faint or confused? Break the fast and get help.
          </Text>
        </View>
      </ScrollView>

      {/* Edit Meal Modal */}
      <Modal
        visible={editingMeal !== null}
        animationType="slide"
        transparent
        onRequestClose={() => setEditingMeal(null)}
      >
        <View style={styles.backdrop}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>
              Edit {editingMeal?.title}
            </Text>
            <TextInput
              value={editDesc}
              onChangeText={setEditDesc}
              placeholder="What you plan to eat"
              placeholderTextColor={SPIRITUAL_COLORS.lightPlaceholder}
              style={styles.input}
            />
            <View style={styles.twoInputs}>
              <TextInput
                value={editTime}
                onChangeText={setEditTime}
                placeholder="Time (e.g. 6:50 PM)"
                placeholderTextColor={SPIRITUAL_COLORS.lightPlaceholder}
                style={[styles.input, { flex: 1 }]}
              />
              <TextInput
                value={editKcal}
                onChangeText={setEditKcal}
                keyboardType="number-pad"
                placeholder="kcal"
                placeholderTextColor={SPIRITUAL_COLORS.lightPlaceholder}
                style={[styles.input, { width: 108 }]}
              />
            </View>
            <View style={styles.twoInputs}>
              <SpiritualButton
                label="Cancel"
                variant="softViolet"
                onPress={() => setEditingMeal(null)}
                style={{ flex: 1 }}
              />
              <SpiritualButton
                label="Save"
                variant="violet"
                onPress={() => void handleSaveMealEdit()}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: SPIRITUAL_COLORS.lightBg,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 4,
    gap: 16,
  },
  heroCard: {
    backgroundColor: SPIRITUAL_COLORS.violet,
    borderRadius: SPIRITUAL_RADII.hero,
    paddingVertical: 20,
    paddingHorizontal: 22,
    gap: 10,
  },
  heroEyebrow: {
    fontSize: 13.5,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.darkHeroSub,
  },
  heroNumRow: {
    flexDirection: "row",
    alignItems: "baseline",
    flexWrap: "wrap",
  },
  heroBig: {
    fontSize: 40,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.white,
    letterSpacing: -1.4,
  },
  heroOf: {
    fontSize: 17,
    fontWeight: "700",
    color: SPIRITUAL_COLORS.darkHeroSub,
  },
  heroTrack: {
    height: 10,
    borderRadius: 5,
    backgroundColor: "rgba(255,255,255,0.22)",
    overflow: "hidden",
  },
  heroFill: {
    height: "100%",
    borderRadius: 5,
    backgroundColor: SPIRITUAL_COLORS.mint,
  },
  heroSub: {
    fontSize: 13,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.darkHeroSub,
  },
  mealsCard: {
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  cardHeadRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  cardHeading: {
    fontSize: 17,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  tapHint: {
    fontSize: 12.5,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.lightMuted,
  },
  divider: {
    height: 1,
    backgroundColor: SPIRITUAL_COLORS.lightDivider,
  },
  mealRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 13,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  rowSub: {
    fontSize: 13,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.lightMuted,
    marginTop: 2,
  },
  mealRight: {
    alignItems: "flex-end",
  },
  mealTime: {
    fontSize: 14,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  mealKcal: {
    fontSize: 12.5,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.lightMuted,
    marginTop: 2,
  },
  waterCard: {
    gap: 14,
  },
  waterCounter: {
    fontSize: 14,
    fontWeight: "700",
    color: SPIRITUAL_COLORS.lightMuted,
  },
  glassesRow: {
    flexDirection: "row",
    gap: 7,
  },
  glassBtn: {
    flex: 1,
    height: 48,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    borderBottomLeftRadius: 14,
    borderBottomRightRadius: 14,
    borderWidth: 2,
    borderColor: SPIRITUAL_COLORS.waterBorder,
  },
  glassFilled: {
    backgroundColor: SPIRITUAL_COLORS.waterFill,
  },
  glassEmpty: {
    backgroundColor: SPIRITUAL_COLORS.waterEmpty,
  },
  safetyCard: {
    backgroundColor: SPIRITUAL_COLORS.coralTint,
    borderRadius: SPIRITUAL_RADII.callout,
    padding: 16,
  },
  safetyText: {
    fontSize: 13.5,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.coralDeepText,
    lineHeight: 20,
  },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(18,24,38,0.52)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: SPIRITUAL_COLORS.white,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    paddingBottom: 34,
    gap: 12,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  input: {
    height: 46,
    borderRadius: SPIRITUAL_RADII.input,
    borderWidth: 2,
    borderColor: SPIRITUAL_COLORS.lightInputBorder,
    backgroundColor: SPIRITUAL_COLORS.lightInputBg,
    paddingHorizontal: 14,
    fontSize: 15,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.lightInk,
  },
  twoInputs: {
    flexDirection: "row",
    gap: 10,
  },
});
