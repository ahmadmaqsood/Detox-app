import { Ionicons } from "@expo/vector-icons";
import { type DrawerNavigationProp } from "@react-navigation/drawer";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useNavigation, useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { HabitLoader } from "@/components/HabitLoader";
import { AddMealModal } from "@/components/health/diet/AddMealModal";
import { DietDashboardView } from "@/components/health/diet/DietDashboardView";
import { DietSetupView } from "@/components/health/diet/DietSetupView";
import {
  MealLoggedOverlay,
  MealResultModal,
  MealScanOverlay,
} from "@/components/health/diet/MealFlowModals";
import { HealthBottomNav } from "@/components/health/HealthBottomNav";
import { HealthHeader } from "@/components/health/HealthPrimitives";
import { todayISO } from "@/lib/dateUtils";
import { parseMealWithAi } from "@/lib/health/aiMealParser";
import { computeItemMacros, sumMealTotals, sumSlotItems } from "@/lib/health/calculations";
import { resolveDishVisual } from "@/lib/health/dishVisualResolver";
import { rebuildHealthNotifications } from "@/lib/health/healthNotifications";
import {
  addWaterLog,
  deleteMealRecord,
  getCurrentDailyTargets,
  getCustomFoods,
  getDailySnapshotsRange,
  getHealthProfile,
  getLatestCoachReport,
  getMealSlots,
  getMealsForDate,
  getWaterLogsForDate,
  makeId,
  saveHealthProfile,
  saveMealRecord,
} from "@/lib/health/healthStorage";
import { HEALTH_COLORS } from "@/lib/health/healthTheme";
import type {
  DailyTargets,
  DishVisualKind,
  FoodItem,
  HealthProfile,
  MealParseDraft,
  MealRecord,
  MealSlot,
  WaterLog,
} from "@/lib/health/types";

export default function DietScreen() {
  const navigation = useNavigation<DrawerNavigationProp<any>>();
  const router = useRouter();
  const day = todayISO();

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<HealthProfile | null>(null);
  const [showSetup, setShowSetup] = useState(false);
  const [targets, setTargets] = useState<DailyTargets | null>(null);
  const [meals, setMeals] = useState<MealRecord[]>([]);
  const [slots, setSlots] = useState<MealSlot[]>([]);
  const [waterLogs, setWaterLogs] = useState<WaterLog[]>([]);
  const [customFoods, setCustomFoods] = useState<FoodItem[]>([]);
  const [coachTip, setCoachTip] = useState(
    "Log planned meals in one tap to keep calories steady and avoid AI waits.",
  );

  // Flow modals
  const [addOpen, setAddOpen] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanLabel, setScanLabel] = useState("Reading your meal...");
  const [scanKind, setScanKind] = useState<DishVisualKind>("plate");
  const [draft, setDraft] = useState<MealParseDraft | null>(null);
  const [loggedInfo, setLoggedInfo] = useState<{
    title: string;
    kcal: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    totalEaten: number;
    dishVisual: DishVisualKind;
  } | null>(null);

  const scanAbortRef = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    try {
      const [prof, tgt, dayMeals, mealSlots, dayWater, cFoods, report, snaps] =
        await Promise.all([
          getHealthProfile(),
          getCurrentDailyTargets(day),
          getMealsForDate(day),
          getMealSlots(),
          getWaterLogsForDate(day),
          getCustomFoods(),
          getLatestCoachReport(),
          getDailySnapshotsRange(3, day),
        ]);
      setProfile(prof);
      setTargets(tgt);
      setMeals(dayMeals);
      setSlots(mealSlots);
      setWaterLogs(dayWater);
      setCustomFoods(cFoods);
      if (!prof?.setupCompleted) {
        setShowSetup(true);
      }
      if (report?.insights?.[0]) {
        setCoachTip(report.insights[0].finding);
      } else if (snaps[snaps.length - 1]?.proteinG > 0 && tgt) {
        const pLeft = Math.max(0, tgt.proteinG - snaps[snaps.length - 1].proteinG);
        setCoachTip(
          pLeft === 0
            ? "Protein target reached today — solid consistency."
            : `${Math.round(pLeft)} g protein left today (target ${tgt.proteinG} g at 1.7 g/kg).`,
        );
      }
    } finally {
      setLoading(false);
    }
  }, [day]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const eatenKcal = meals
    .filter((m) => m.status === "eaten")
    .reduce((s, m) => s + m.kcal, 0);
  const leftBeforeKcal = (targets?.kcal ?? 1870) - eatenKcal;

  const handleSaveProfile = async (next: HealthProfile) => {
    const newTargets = await saveHealthProfile(next);
    setProfile(next);
    setTargets(newTargets);
    setShowSetup(false);
    void rebuildHealthNotifications();
    await load();
  };

  const handleLogPlannedSlot = async (slot: MealSlot) => {
    const nowIso = new Date().toISOString();
    const items = slot.items.map((it) => {
      const m = computeItemMacros(
        {
          kcal: it.kcalPer100g,
          protein: it.proteinPer100g,
          carbs: it.carbsPer100g,
          fat: it.fatPer100g,
        },
        it.grams,
      );
      return {
        id: makeId("mi"),
        foodId: it.foodId,
        name: it.name,
        grams: it.grams,
        ...m,
        kcalPer100g: it.kcalPer100g,
        proteinPer100g: it.proteinPer100g,
        carbsPer100g: it.carbsPer100g,
        fatPer100g: it.fatPer100g,
        isEstimate: false,
      };
    });
    const tot = sumMealTotals(items.length > 0 ? items : []);
    const fallbackSum = sumSlotItems(slot.items);
    const mealTitle = slot.items.map((i) => i.name).slice(0, 2).join(" & ") || slot.name;
    const visual = slot.dishVisual ?? resolveDishVisual(mealTitle, items);
    const meal: MealRecord = {
      id: makeId("meal"),
      slotId: slot.id,
      slotName: slot.name,
      title: mealTitle,
      eatenAt: nowIso,
      localDate: day,
      source: "plan",
      status: "eaten",
      kcal: tot.kcal || fallbackSum.kcal,
      proteinG: tot.proteinG || fallbackSum.proteinG,
      carbsG: tot.carbsG || fallbackSum.carbsG,
      fatG: tot.fatG || fallbackSum.fatG,
      items,
      dishVisual: visual,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    await saveMealRecord(meal);
    void rebuildHealthNotifications();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => { });
    setLoggedInfo({
      title: meal.title,
      kcal: meal.kcal,
      proteinG: meal.proteinG,
      carbsG: meal.carbsG,
      fatG: meal.fatG,
      totalEaten: eatenKcal + meal.kcal,
      dishVisual: visual,
    });
    await load();
  };

  const handleReadWithAi = async (text: string, source: "text" | "photo") => {
    setAddOpen(false);
    setScanLabel("Reading your meal with Qwen AI...");
    setScanKind(resolveDishVisual(text));
    setScanning(true);
    const ctrl = new AbortController();
    scanAbortRef.current = ctrl;

    try {
      const parsed = await parseMealWithAi({
        text,
        source,
        signal: ctrl.signal,
      });
      setScanning(false);
      if (!parsed.isFood || parsed.items.length === 0) {
        Alert.alert("Could not recognize food", parsed.question ?? "Try searching the food database directly.");
        setAddOpen(true);
        return;
      }
      setDraft(parsed);
    } catch (err: any) {
      setScanning(false);
      if (err?.message === "ABORTED" || ctrl.signal.aborted) return;
      const msg =
        err?.message === "DAILY_PARSE_LIMIT_REACHED"
          ? "You hit today's free AI meal parse limit. Use offline search or planned meals."
          : "AI reader is unavailable right now (offline or rate limit). You can still log via search.";
      Alert.alert("Fallback to manual search", msg);
      setAddOpen(true);
    }
  };

  const handlePickFood = (food: FoodItem) => {
    setAddOpen(false);
    const defaultGrams = food.unitGrams ?? 100;
    setDraft({
      isFood: true,
      dishName: food.nameEn.split(",")[0],
      question: null,
      source: "manual",
      modelUsed: "local_db",
      items: [
        {
          id: makeId("draft"),
          nameEn: food.nameEn.split(",")[0],
          nameLocal: food.nameLocal,
          state: food.state,
          grams: defaultGrams,
          gramsSource: "user",
          confidence: 1,
          foodId: food.id,
          isEstimate: false,
          kcalPer100g: food.kcal,
          proteinPer100g: food.protein,
          carbsPer100g: food.carbs,
          fatPer100g: food.fat,
        },
      ],
    });
  };

  const handleConfirmDraft = async (
    payload: Omit<MealRecord, "id" | "createdAt" | "updatedAt">,
  ) => {
    const nowIso = new Date().toISOString();
    const visual = payload.dishVisual ?? resolveDishVisual(payload.title, payload.items);
    const record: MealRecord = {
      ...payload,
      dishVisual: visual,
      id: makeId("meal"),
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    setDraft(null);
    await saveMealRecord(record);
    void rebuildHealthNotifications();
    setLoggedInfo({
      title: record.title,
      kcal: record.kcal,
      proteinG: record.proteinG,
      carbsG: record.carbsG,
      fatG: record.fatG,
      totalEaten: eatenKcal + record.kcal,
      dishVisual: visual,
    });
    await load();
  };

  const handleQuickWater = async (ml: number) => {
    await addWaterLog(ml, day);
    void rebuildHealthNotifications();
    await load();
  };

  const handleDeleteMeal = async (id: string) => {
    await deleteMealRecord(id);
    void rebuildHealthNotifications();
    await load();
  };

  if (loading || !targets) {
    return (
      <View style={styles.loaderRoot}>
        <HabitLoader size={120} />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <HealthHeader
        title={showSetup ? "Diet Setup" : "Diet"}
        subtitle={showSetup ? "Personal targets" : day}
        leftIcon="menu"
        onLeftPress={() => navigation.openDrawer()}
        rightNode={
          !showSetup ? (
            <Pressable
              onPress={() => router.push("/healthReminders" as any)}
              style={styles.bellCircle}
              accessibilityLabel="Reminders"
            >
              <Ionicons name="notifications-outline" size={20} color={HEALTH_COLORS.ink} />
            </Pressable>
          ) : profile?.setupCompleted ? (
            <Pressable onPress={() => setShowSetup(false)}>
              <Text style={styles.cancelText}>Done</Text>
            </Pressable>
          ) : undefined
        }
      />

      {showSetup ? (
        <DietSetupView initial={profile} onSave={handleSaveProfile} />
      ) : (
        <>
          <DietDashboardView
            targets={targets}
            meals={meals}
            mealSlots={slots}
            waterLogs={waterLogs}
            waterGoalMl={profile?.waterGoalMl ?? 2500}
            coachTip={coachTip}
            onLogSlot={handleLogPlannedSlot}
            onOpenAddMeal={() => setAddOpen(true)}
            onOpenPlan={() => router.push("/dietPlan" as any)}
            onOpenWater={() => router.push("/dietWater" as any)}
            onQuickWater={handleQuickWater}
            onOpenTrends={() => router.push("/healthTrends?metric=calories&source=diet" as any)}
            onOpenCoachReport={() => router.push("/healthCoachReport?source=diet" as any)}
            onOpenReminders={() => router.push("/healthReminders" as any)}
            onDeleteMeal={handleDeleteMeal}
            onOpenSetup={() => setShowSetup(true)}
          />
          <HealthBottomNav
            module="diet"
            active="today"
            onFabPress={() => setAddOpen(true)}
          />
        </>
      )}

      <AddMealModal
        visible={addOpen}
        slots={slots}
        customFoods={customFoods}
        onClose={() => setAddOpen(false)}
        onReadWithAi={handleReadWithAi}
        onPickFood={handlePickFood}
        onQuickSlot={(slot) => {
          setAddOpen(false);
          void handleLogPlannedSlot(slot);
        }}
      />

      <MealScanOverlay
        visible={scanning}
        label={scanLabel}
        dishKind={scanKind}
        onCancel={() => {
          scanAbortRef.current?.abort();
          setScanning(false);
        }}
      />

      <MealResultModal
        visible={!!draft}
        draft={draft}
        leftBeforeKcal={leftBeforeKcal}
        targetKcal={targets.kcal}
        slots={slots}
        onClose={() => setDraft(null)}
        onConfirmLog={handleConfirmDraft}
      />

      <MealLoggedOverlay
        visible={!!loggedInfo}
        kcal={loggedInfo?.kcal ?? 0}
        proteinG={loggedInfo?.proteinG ?? 0}
        carbsG={loggedInfo?.carbsG ?? 0}
        fatG={loggedInfo?.fatG ?? 0}
        targetKcal={targets.kcal}
        totalEaten={loggedInfo?.totalEaten ?? eatenKcal}
        title={loggedInfo?.title ?? "Meal"}
        dishVisual={loggedInfo?.dishVisual}
        onDone={() => setLoggedInfo(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: HEALTH_COLORS.bg,
  },
  loaderRoot: {
    flex: 1,
    backgroundColor: HEALTH_COLORS.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  bellCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: HEALTH_COLORS.card,
    borderWidth: 1,
    borderColor: HEALTH_COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelText: {
    fontSize: 15,
    fontWeight: "700",
    color: HEALTH_COLORS.primary,
  },
});
