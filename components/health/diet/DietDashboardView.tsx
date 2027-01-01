import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { todayISO } from "@/lib/dateUtils";
import { sumSlotItems } from "@/lib/health/calculations";
import { resolveDishVisual } from "@/lib/health/dishVisualResolver";
import { HEALTH_COLORS, HEALTH_RADIUS } from "@/lib/health/healthTheme";
import { isMealOfSlot, isSlotOnDay } from "@/lib/health/plannedMeal";
import type {
  DailyTargets,
  MealRecord,
  MealSlot,
  WaterLog,
} from "@/lib/health/types";
import { CoachFigure } from "../figures/CoachFigure";
import { DishFigure } from "../figures/DishFigure";
import { HydrateFigure } from "../figures/HydrateFigure";
import { MacroBar, ProgressRing } from "../HealthPrimitives";
import { DietDayCard } from "./DietDayCard";

export function DietDashboardView({
  targets,
  meals,
  mealSlots,
  waterLogs,
  waterGoalMl,
  coachTip,
  onLogSlot,
  onOpenAddMeal,
  onOpenPlan,
  onOpenWater,
  onQuickWater,
  onOpenTrends,
  onOpenCoachReport,
  onOpenReminders,
  onOpenMeal,
  onOpenSetup,
}: {
  targets: DailyTargets;
  meals: MealRecord[];
  mealSlots: MealSlot[];
  waterLogs: WaterLog[];
  waterGoalMl: number;
  coachTip: string;
  onLogSlot: (slot: MealSlot) => void;
  onOpenAddMeal: (insteadOf?: MealSlot) => void;
  onOpenPlan: () => void;
  onOpenWater: () => void;
  onQuickWater: (ml: number) => void;
  onOpenTrends: () => void;
  onOpenCoachReport: () => void;
  onOpenReminders: () => void;
  onOpenMeal: (meal: MealRecord, slot?: MealSlot) => void;
  onOpenSetup: () => void;
}) {
  const eatenMeals = meals.filter((m) => m.status === "eaten");
  const eatenKcal = Math.round(eatenMeals.reduce((s, m) => s + m.kcal, 0));
  const proteinG = eatenMeals.reduce((s, m) => s + m.proteinG, 0);
  const carbsG = eatenMeals.reduce((s, m) => s + m.carbsG, 0);
  const fatG = eatenMeals.reduce((s, m) => s + m.fatG, 0);
  const leftKcal = targets.kcal - eatenKcal;
  const isOver = leftKcal < 0;
  const waterMl = waterLogs.reduce((s, w) => s + w.ml, 0);

  const foodSlots = mealSlots.filter((s) => !s.isGymMarker && isSlotOnDay(s, todayISO()));
  // An eaten meal counts before a skipped one
  const mealOf = (slot: MealSlot) =>
    eatenMeals.find((m) => isMealOfSlot(m, slot)) ?? meals.find((m) => isMealOfSlot(m, slot));
  const matchedMealIds = new Set<string>();
  for (const slot of foodSlots) {
    const found = mealOf(slot);
    if (found) matchedMealIds.add(found.id);
  }
  const extraMeals = meals.filter((m) => m.status === "eaten" && !matchedMealIds.has(m.id));
  const doneCount = eatenMeals.length;
  const totalRowCount = foodSlots.length + extraMeals.length;
  // The meal around now comes before one from this morning
  const open = foodSlots.filter((slot) => !mealOf(slot));
  const recent = new Date(Date.now() - 2 * 3600_000);
  const from =
    recent.getDate() === new Date().getDate()
      ? `${String(recent.getHours()).padStart(2, "0")}:${String(recent.getMinutes()).padStart(2, "0")}`
      : "00:00";
  const nextSlot = open.find((slot) => slot.localTime >= from) ?? open[open.length - 1] ?? null;
  const nextIsLate = nextSlot !== null && nextSlot.localTime < from;

  return (
    <ScrollView
      contentContainerStyle={styles.scroll}
      showsVerticalScrollIndicator={false}
    >
      {/* Hero Indigo Calories Card */}
      <Pressable
        onPress={onOpenSetup}
        style={styles.heroCard}
        accessibilityHint="Changes your targets"
      >
        <View style={styles.heroTop}>
          <View style={{ flex: 1, gap: 2 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Text style={styles.heroEyebrow}>
                {isOver ? "Over target" : "Calories left"}
              </Text>
              <Ionicons name="create-outline" size={15} color="rgba(255,255,255,0.8)" />
            </View>
            <Text style={styles.heroKcal}>
              {Math.abs(leftKcal).toLocaleString()}
            </Text>
            <Text style={styles.heroSub}>
              {eatenKcal.toLocaleString()} eaten of {targets.kcal.toLocaleString()}
            </Text>
          </View>

          <ProgressRing
            progress={targets.kcal > 0 ? Math.min(1, eatenKcal / targets.kcal) : 0}
            size={84}
            stroke={9}
            color={isOver ? HEALTH_COLORS.over : HEALTH_COLORS.action}
            trackColor="rgba(255,255,255,0.22)"
          >
            <Text style={styles.ringPct}>
              {targets.kcal > 0 ? Math.round((eatenKcal / targets.kcal) * 100) : 0}%
            </Text>
          </ProgressRing>
        </View>

        <View style={styles.macroRow}>
          <MacroBar label="Protein" value={proteinG} target={targets.proteinG} color={HEALTH_COLORS.protein} dark />
          <MacroBar label="Carbs" value={carbsG} target={targets.carbsG} color={HEALTH_COLORS.carbs} dark />
          <MacroBar label="Fat" value={fatG} target={targets.fatG} color="#ffab99" dark />
        </View>
      </Pressable>

      {/* The day's calories are complete: how much over or short, also kept in History */}
      {targets.kcal > 0 && eatenKcal >= targets.kcal * 0.95 && (
        <Pressable onPress={onOpenTrends} accessibilityHint="Opens your diet history">
          <DietDayCard
            title={
              eatenKcal > targets.kcal * 1.05
                ? "You went over today's calories"
                : "Today's calories are complete"
            }
            day={{
              localDate: todayISO(),
              meals: eatenMeals.length,
              kcal: eatenKcal,
              proteinG: Math.round(proteinG),
              carbsG: Math.round(carbsG),
              fatG: Math.round(fatG),
              targetKcal: targets.kcal,
              targetProteinG: targets.proteinG,
              targetCarbsG: targets.carbsG,
              targetFatG: targets.fatG,
              updatedAt: "",
            }}
          />
        </Pressable>
      )}

      {/* Dark #1D1D42 Up Next Planned Meal Card */}
      {nextSlot && (
        <View style={styles.upNextCard}>
          <View style={styles.upNextTop}>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={styles.upNextEyebrow}>{nextIsLate ? "Not logged yet" : "Up next"}, {nextSlot.localTime}</Text>
              <Text style={styles.upNextTitle}>
                {nextSlot.items.map((i) => i.name).slice(0, 2).join(" and ") || nextSlot.name}
              </Text>
              <Text style={styles.upNextSub}>
                {sumSlotItems(nextSlot.items).kcal} kcal, {sumSlotItems(nextSlot.items).proteinG} g protein
              </Text>
            </View>
            <DishFigure
              kind={nextSlot.dishVisual ?? resolveDishVisual(nextSlot.name, nextSlot.items)}
              size={86}
              darkBg
              animated
            />
          </View>
          <View style={styles.upNextBtns}>
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                onLogSlot(nextSlot);
              }}
              style={styles.ateBtn}
            >
              <Text style={styles.ateBtnText}>I ate this</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                onOpenAddMeal(nextSlot);
              }}
              style={styles.otherBtn}
            >
              <Text style={styles.otherBtnText}>Something else</Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* Today's Meals White Checklist Card */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Today&apos;s meals</Text>
        <Text style={styles.sectionCount}>
          {totalRowCount > 0 ? `${doneCount} of ${totalRowCount}` : "No meals yet"}
        </Text>
      </View>

      <View style={styles.listCard}>
        {foodSlots.length === 0 && extraMeals.length === 0 ? (
          <Pressable onPress={() => onOpenAddMeal()} style={styles.emptyMealsBox}>
            <DishFigure kind="plate" size={56} withTile animated />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.slotName}>Log your first meal</Text>
              <Text style={styles.slotSub}>
                Snap a photo, type what you ate, or set up your daily meal plan.
              </Text>
            </View>
            <Ionicons name="add-circle" size={24} color={HEALTH_COLORS.primary} />
          </Pressable>
        ) : (
          <>
            {foodSlots.map((slot, idx) => {
              const logged = mealOf(slot);
              const skipped = logged?.status === "skipped";
              const kcal = logged ? logged.kcal : sumSlotItems(slot.items).kcal;
              const visual = logged
                ? logged.dishVisual ?? resolveDishVisual(logged.title, logged.items)
                : slot.dishVisual ?? resolveDishVisual(slot.name, slot.items);
              const rowTitle = logged
                ? logged.title
                : slot.items.map((i) => i.name).slice(0, 2).join(" with ") || slot.name;
              const isLast = idx === foodSlots.length - 1 && extraMeals.length === 0;
              return (
                <Pressable
                  key={slot.id}
                  onPress={() => (logged ? onOpenMeal(logged, slot) : onLogSlot(slot))}
                  style={[styles.slotRow, !isLast && styles.slotBorder]}
                >
                  <DishFigure kind={visual} size={48} withTile animated={Boolean(logged)} />
                  <View style={{ flex: 1, gap: 1 }}>
                    <Text style={styles.slotName} numberOfLines={1}>
                      {rowTitle}
                    </Text>
                    <Text style={styles.slotSub}>
                      {slot.name}, {slot.localTime}
                    </Text>
                  </View>
                  <Text style={styles.slotKcal}>{skipped ? "Skipped" : `${kcal} kcal`}</Text>
                  <View style={[styles.checkCircle, logged && !skipped && styles.checkCircleDone]}>
                    {logged && !skipped && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
                  </View>
                </Pressable>
              );
            })}

            {extraMeals.map((m, idx) => {
              const visual = m.dishVisual ?? resolveDishVisual(m.title, m.items);
              const timeStr = new Date(m.eatenAt).toLocaleTimeString([], {
                hour: "numeric",
                minute: "2-digit",
              });
              return (
                <Pressable
                  key={m.id}
                  onPress={() => onOpenMeal(m)}
                  style={[styles.slotRow, idx < extraMeals.length - 1 && styles.slotBorder]}
                >
                  <DishFigure kind={visual} size={48} withTile animated />
                  <View style={{ flex: 1, gap: 1 }}>
                    <Text style={styles.slotName} numberOfLines={1}>
                      {m.title}
                    </Text>
                    <Text style={styles.slotSub}>
                      {m.slotName}, {timeStr}
                    </Text>
                  </View>
                  <Text style={styles.slotKcal}>{m.kcal} kcal</Text>
                  <View style={[styles.checkCircle, styles.checkCircleDone]}>
                    <Ionicons name="checkmark" size={14} color="#FFFFFF" />
                  </View>
                </Pressable>
              );
            })}
          </>
        )}
      </View>

      {/* Sky Blue #DCEBFD Water Hero Card */}
      <View style={styles.waterCard}>
        <HydrateFigure
          progress={waterGoalMl > 0 ? waterMl / waterGoalMl : 0}
          size={64}
          animated
        />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.waterBig}>{waterMl.toLocaleString()} ml</Text>
          <Text style={styles.waterSub}>
            {waterMl >= waterGoalMl
              ? "Goal reached today!"
              : `${Math.max(0, waterGoalMl - waterMl).toLocaleString()} ml to go`}
          </Text>
        </View>
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            onOpenWater();
          }}
          style={styles.logWaterBtn}
        >
          <Text style={styles.logWaterText}>Log water</Text>
        </Pressable>
      </View>

      {/* Coach Tip Row */}
      <Pressable onPress={onOpenCoachReport} style={styles.coachCard}>
        <CoachFigure size={48} />
        <Text style={styles.coachText}>{coachTip}</Text>
        <Ionicons name="chevron-forward" size={18} color={HEALTH_COLORS.muted} />
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: 18,
    paddingTop: 4,
    paddingBottom: 112,
    gap: 14,
  },
  heroCard: {
    backgroundColor: HEALTH_COLORS.primary,
    borderRadius: HEALTH_RADIUS.hero,
    paddingHorizontal: 20,
    paddingVertical: 18,
    gap: 14,
  },
  heroTop: { flexDirection: "row", alignItems: "center", gap: 14 },
  heroEyebrow: { fontSize: 13, fontWeight: "600", color: "rgba(255,255,255,0.86)" },
  heroKcal: {
    fontSize: 48,
    lineHeight: 52,
    fontWeight: "800",
    letterSpacing: -1.8,
    color: "#FFFFFF",
    fontVariant: ["tabular-nums"],
  },
  heroSub: { fontSize: 13, fontWeight: "600", color: "rgba(255,255,255,0.82)" },
  ringPct: { fontSize: 16, fontWeight: "800", color: "#FFFFFF" },
  macroRow: { flexDirection: "row", gap: 12 },

  upNextCard: {
    backgroundColor: HEALTH_COLORS.darkBg,
    borderRadius: HEALTH_RADIUS.card,
    padding: 18,
    gap: 14,
  },
  upNextTop: { flexDirection: "row", alignItems: "center", gap: 10 },
  upNextEyebrow: { fontSize: 12.5, fontWeight: "600", color: HEALTH_COLORS.darkMuted },
  upNextTitle: { fontSize: 19, fontWeight: "800", color: "#FFFFFF", lineHeight: 24 },
  upNextSub: { fontSize: 13, fontWeight: "600", color: HEALTH_COLORS.darkMuted },
  upNextBtns: { flexDirection: "row", gap: 10 },
  ateBtn: {
    flex: 1,
    height: 46,
    borderRadius: 999,
    backgroundColor: HEALTH_COLORS.action,
    alignItems: "center",
    justifyContent: "center",
  },
  ateBtnText: { fontSize: 15, fontWeight: "800", color: HEALTH_COLORS.actionInk },
  otherBtn: {
    flex: 1.1,
    height: 46,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  otherBtnText: { fontSize: 14.5, fontWeight: "700", color: "#FFFFFF" },

  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 2 },
  sectionTitle: { fontSize: 17, fontWeight: "800", color: HEALTH_COLORS.ink },
  sectionCount: { fontSize: 13.5, fontWeight: "700", color: HEALTH_COLORS.muted },

  listCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: HEALTH_RADIUS.card,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  slotRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 11,
  },
  emptyMealsBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
  },
  slotBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "#E8EAF2" },
  slotName: { fontSize: 14.5, fontWeight: "800", color: HEALTH_COLORS.ink },
  slotSub: { fontSize: 12, color: HEALTH_COLORS.muted },
  slotKcal: { fontSize: 13.5, fontWeight: "700", color: HEALTH_COLORS.ink, fontVariant: ["tabular-nums"] },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.6,
    borderColor: "#CBD5E1",
    alignItems: "center",
    justifyContent: "center",
  },
  checkCircleDone: { backgroundColor: HEALTH_COLORS.steps, borderColor: HEALTH_COLORS.steps },

  waterCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#e1effd",
    borderRadius: HEALTH_RADIUS.card,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  waterBig: { fontSize: 19, fontWeight: "800", color: HEALTH_COLORS.ink },
  waterSub: { fontSize: 12.5, fontWeight: "600", color: HEALTH_COLORS.muted },
  logWaterBtn: {
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 999,
    backgroundColor: HEALTH_COLORS.water,
    alignItems: "center",
    justifyContent: "center",
  },
  logWaterText: { fontSize: 14, fontWeight: "800", color: "#FFFFFF" },

  coachCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#FFFFFF",
    borderRadius: HEALTH_RADIUS.card,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  coachText: { flex: 1, fontSize: 13.5, fontWeight: "700", color: HEALTH_COLORS.ink, lineHeight: 19 },
});
