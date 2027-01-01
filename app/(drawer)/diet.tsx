import { Ionicons } from "@expo/vector-icons";
import { type DrawerNavigationProp } from "@react-navigation/drawer";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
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
import { useLiveSync } from "@/lib/liveSync";
import { todayISO } from "@/lib/dateUtils";
import { parseMealWithAi } from "@/lib/health/aiMealParser";
import { resolveDishVisual } from "@/lib/health/dishVisualResolver";
import { rebuildHealthNotifications } from "@/lib/health/healthNotifications";
import {
  addWaterLog,
  deleteMealRecord,
  getCurrentDailyTargets,
  getCustomFoods,
  saveCustomFood,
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
import { logPlannedMeal } from "@/lib/health/plannedMeal";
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
  const dayLabel = new Date().toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<HealthProfile | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [editingSetup, setShowSetup] = useState(false);
  const showSetup = needsSetup || editingSetup;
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
  const [replacing, setReplacing] = useState<string | null>(null);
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
      setNeedsSetup(!prof?.setupCompleted);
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

  useLiveSync("health", load);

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
    setNeedsSetup(false);
    setShowSetup(false);
    void rebuildHealthNotifications();
    await load();
  };

  const openAddMeal = (insteadOf?: MealSlot) => {
    setReplacing(insteadOf?.name ?? null);
    setAddOpen(true);
  };

  const handleLogPlannedSlot = async (slot: MealSlot, again = false) => {
    // A meal time without foods: ask what it was
    if (slot.items.length === 0) return openAddMeal(slot);
    const meal = await logPlannedMeal(slot, "eaten", again);
    if (!meal) return;
    void rebuildHealthNotifications();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => { });
    setLoggedInfo({
      title: meal.title,
      kcal: meal.kcal,
      proteinG: meal.proteinG,
      carbsG: meal.carbsG,
      fatG: meal.fatG,
      totalEaten: eatenKcal + meal.kcal,
      dishVisual: meal.dishVisual ?? "plate",
    });
    await load();
  };

  /** The add sheet comes back after the message: opened together, it would cover the message. */
  const explainThenReopen = (title: string, message: string) => {
    const reopen = () => setAddOpen(true);
    Alert.alert(title, message, [{ text: "OK", onPress: reopen }], {
      cancelable: true,
      onDismiss: reopen,
    });
  };

  const handleReadWithAi = async (
    text: string,
    source: "text" | "photo",
    imageBase64?: string,
  ): Promise<boolean> => {
    setAddOpen(false);
    setScanLabel("Reading your meal...");
    setScanKind(resolveDishVisual(text));
    setScanning(true);
    const ctrl = new AbortController();
    scanAbortRef.current = ctrl;

    try {
      const parsed = await parseMealWithAi({
        text,
        source,
        imageBase64,
        signal: ctrl.signal,
      });
      setScanning(false);
      if (!parsed.isFood || parsed.items.length === 0) {
        explainThenReopen(
          "No food found",
          source === "photo"
            ? "Try a clearer photo of the plate, or type your meal."
            : (parsed.question ?? "Try other words, or search the food list."),
        );
        return false;
      }
      setDraft(parsed);
      return true;
    } catch (err: any) {
      setScanning(false);
      if (err?.message === "ABORTED" || ctrl.signal.aborted) return false;
      const msg =
        err?.message === "DAILY_PARSE_LIMIT_REACHED"
          ? "You have used today's AI readings. Search the food list or log a planned meal."
          : String(err?.message).startsWith("GROQ_HTTP_429")
            ? "The AI reader is busy. Try again in a few minutes, or search the food list."
            : "The AI reader isn't available right now. Your text is still here, or search the food list.";
      explainThenReopen("Could not read your meal", msg);
      return false;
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

  const handleOpenMeal = (meal: MealRecord, slot?: MealSlot) => {
    const skipped = meal.status === "skipped";
    Alert.alert(
      skipped ? `${meal.slotName}, skipped` : meal.title,
      skipped
        ? "Did you eat it after all?"
        : `${meal.kcal} kcal, ${Math.round(meal.proteinG)} g protein`,
      [
        { text: "Close", style: "cancel" },
        ...(skipped && slot ? [{ text: "I ate it", onPress: () => void handleLogPlannedSlot(slot) }] : []),
        {
          text: skipped ? "Undo skip" : "Remove",
          style: "destructive" as const,
          onPress: () => void handleDeleteMeal(meal.id),
        },
      ],
    );
  };

  // Other screens open the add sheet here: ?add=1, or the id of the meal time it is for
  const { add, setup } = useLocalSearchParams<{ add?: string; setup?: string }>();
  useEffect(() => {
    if (!add || loading) return;
    router.setParams({ add: undefined });
    if (!needsSetup) setShowSetup(false);
    if (!needsSetup) openAddMeal(slots.find((s) => s.id === add));
  }, [add, loading, needsSetup, router, slots]);

  // "Change goal" on the Weight screen
  useEffect(() => {
    if (!setup || loading) return;
    router.setParams({ setup: undefined });
    setShowSetup(true);
  }, [setup, loading, router]);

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
        subtitle={showSetup ? "Personal targets" : dayLabel}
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
              <Text style={styles.cancelText}>Cancel</Text>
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
            onOpenAddMeal={openAddMeal}
            onOpenPlan={() => router.push("/dietPlan" as any)}
            onOpenWater={() => router.push("/dietWater" as any)}
            onQuickWater={handleQuickWater}
            onOpenTrends={() => router.push("/healthTrends?metric=calories&source=diet" as any)}
            onOpenCoachReport={() => router.push("/healthCoachReport?source=diet" as any)}
            onOpenReminders={() => router.push("/healthReminders" as any)}
            onOpenMeal={handleOpenMeal}
            onOpenSetup={() => setShowSetup(true)}
          />
          <HealthBottomNav
            module="diet"
            active="today"
            onFabPress={() => openAddMeal()}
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
        onSaveOwnFood={(food) => {
          setCustomFoods((list) => [food, ...list.filter((f) => f.id !== food.id)]);
          void saveCustomFood(food);
          handlePickFood(food);
        }}
        onQuickSlot={(slot) => {
          setAddOpen(false);
          void handleLogPlannedSlot(slot, true);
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
        preferredSlot={replacing}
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
