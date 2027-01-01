import { toLocalISO } from "@/lib/dateUtils";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useEffect, useState } from "react";
import {
  Dimensions,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";

import { useLoopPhase } from "@/components/urge/figures/useLoopPhase";
import {
  computeFitGrams,
  computeItemMacros,
  sumMealTotals,
} from "@/lib/health/calculations";
import { resolveDishVisual } from "@/lib/health/dishVisualResolver";
import { HEALTH_COLORS, HEALTH_RADIUS } from "@/lib/health/healthTheme";
import type {
  DishVisualKind,
  MealItemRecord,
  MealParseDraft,
  MealRecord,
  MealSlot,
} from "@/lib/health/types";
import { CoachFigure } from "../figures/CoachFigure";
import { DishFigure } from "../figures/DishFigure";
import { ActionButton, ProgressRing } from "../HealthPrimitives";

/** Exact 2-layer prototype dark backdrop: radial #4a42a0 glow + 5-stop #26255a -> #0b0e1d */
function DarkStageBg() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="dietDarkVert" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor="#26255a" stopOpacity="1" />
            <Stop offset="24%" stopColor="#1f1f45" stopOpacity="1" />
            <Stop offset="36%" stopColor="#181937" stopOpacity="1" />
            <Stop offset="54%" stopColor="#0e1021" stopOpacity="1" />
            <Stop offset="100%" stopColor="#0b0e1d" stopOpacity="1" />
          </LinearGradient>
          <RadialGradient id="dietTopGlow" cx="50%" cy="0%" r="55%">
            <Stop offset="0%" stopColor="#4a42a0" stopOpacity="0.45" />
            <Stop offset="100%" stopColor="#4a42a0" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#dietDarkVert)" />
        <Rect width="100%" height="100%" fill="url(#dietTopGlow)" />
      </Svg>
    </View>
  );
}

// ─── Screen 11: MealScan (1:1 port of MealScan.dc.html) ─────────
// Ping-pong 1.5s laser beam (scaleY flipped on ascent), 26px dot grid,
// callouts popping at t=1.3s & t=2.2s (250ms fade), 420°/s spinner, steps 1.3/2.7/4.3s!
const SCAN_STEPS = [
  "Finding the foods",
  "Estimating the grams",
  "Adding up the nutrition",
];

export function MealScanOverlay({
  visible,
  label = "Reading your meal",
  dishKind = "chicken_roti",
  onCancel,
}: {
  visible: boolean;
  label?: string;
  dishKind?: DishVisualKind;
  onCancel: () => void;
}) {
  const insets = useSafeAreaInsets();
  const phase = useLoopPhase(5200, !visible, 30);
  const t = visible ? phase * 5.2 : 0;

  // Ping-pong laser beam (1.5s per sweep, travels y=30..250)
  const uSweep = Math.abs(((t / 1.5) % 2) - 1);
  const down = (t / 1.5) % 2 > 1;
  const beamY = 250 - uSweep * 218;
  const beamVisible = t <= 4.3;

  // Callout linear 250ms fades at t=1.3s & t=2.2s
  const op1 = Math.max(0, Math.min(1, (t - 1.3) * 4));
  const op2 = Math.max(0, Math.min(1, (t - 2.2) * 4));

  // Sequential step thresholds: 1.3s, 2.7s, 4.3s
  const thresholds = [1.3, 2.7, 4.3];
  const spinDeg = Math.round(t * 420) % 360;

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent>
      <View
        style={[
          styles.darkRoot,
          { paddingTop: insets.top + 10, paddingBottom: Math.max(insets.bottom, 22) },
        ]}
      >
        <DarkStageBg />

        <View style={styles.darkHeader}>
          <Pressable onPress={onCancel} hitSlop={10} style={styles.darkClose}>
            <Ionicons name="close" size={20} color="#FFFFFF" />
          </Pressable>
          <Text style={styles.darkHeaderTitle}>{label}</Text>
          <View style={{ width: 42 }} />
        </View>

        <View style={styles.scanBody}>
          {/* 350x286-equivalent dot-grid frame */}
          <View style={styles.scanBox}>
            <Svg width="100%" height="100%" viewBox="0 0 340 280" style={StyleSheet.absoluteFill}>
              {/* 26px #a79dfe dot grid @ 0.28 opacity */}
              {Array.from({ length: 10 }).map((_, r) =>
                Array.from({ length: 12 }).map((__, c) => (
                  <Circle
                    key={`${r}-${c}`}
                    cx={24 + c * 26}
                    cy={22 + r * 26}
                    r={1.5}
                    fill="#a79dfe"
                    opacity={0.28}
                  />
                )),
              )}

              {/* Callout leader lines */}
              {op1 > 0.02 && (
                <>
                  <Line x1="108" y1="160" x2="90" y2="86" stroke="#ffffff" strokeWidth={2.2} opacity={op1} />
                  <Circle cx="108" cy="160" r={6.5} fill="#7af1c7" stroke="#0b0e1d" strokeWidth={2.5} opacity={op1} />
                </>
              )}
              {op2 > 0.02 && (
                <>
                  <Line x1="226" y1="166" x2="246" y2="86" stroke="#ffffff" strokeWidth={2.2} opacity={op2} />
                  <Circle cx="226" cy="166" r={6.5} fill="#7af1c7" stroke="#0b0e1d" strokeWidth={2.5} opacity={op2} />
                </>
              )}
            </Svg>

            {/* Mint Brackets */}
            <View style={[styles.corner, styles.cornerTL]} />
            <View style={[styles.corner, styles.cornerTR]} />
            <View style={[styles.corner, styles.cornerBL]} />
            <View style={[styles.corner, styles.cornerBR]} />

            {/* Dish */}
            <DishFigure kind={dishKind} size={172} darkBg animated />

            {/* Ping-pong laser beam w/ trailing gradient */}
            {beamVisible && (
              <Svg
                width="100%"
                height="100%"
                viewBox="0 0 340 280"
                style={StyleSheet.absoluteFill}
              >
                <Defs>
                  <LinearGradient id="scanTailGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                    <Stop offset="0%" stopColor="#7af1c7" stopOpacity="0" />
                    <Stop offset="100%" stopColor="#7af1c7" stopOpacity="0.45" />
                  </LinearGradient>
                </Defs>
                <Rect
                  x={12}
                  y={down ? beamY - 56 : beamY}
                  width={316}
                  height={56}
                  fill="url(#scanTailGrad)"
                  opacity={down ? 1 : 0.8}
                />
                <Line x1={12} y1={beamY} x2={328} y2={beamY} stroke="#c9ffeb" strokeWidth={3.2} />
              </Svg>
            )}

            {/* Floating callout bubbles */}
            {op1 > 0.02 && (
              <View style={[styles.callout, { top: 24, left: 18, opacity: op1 }]}>
                <Text style={styles.calloutTitle}>Reading dish</Text>
                <Text style={styles.calloutSub}>matching foods</Text>
              </View>
            )}
            {op2 > 0.02 && (
              <View style={[styles.callout, { top: 24, right: 18, opacity: op2 }]}>
                <Text style={styles.calloutTitle}>Portion size</Text>
                <Text style={styles.calloutSub}>estimating grams</Text>
              </View>
            )}
          </View>

          {/* 3-step checklist card w/ 420°/s spinner */}
          <View style={styles.stepsCard}>
            {SCAN_STEPS.map((st, idx) => {
              const prevTh = idx === 0 ? 0 : thresholds[idx - 1];
              const done = t >= thresholds[idx];
              const active = !done && t >= prevTh;

              return (
                <View key={st} style={styles.scanStepRow}>
                  {done ? (
                    <View style={styles.stepDoneCircle}>
                      <Ionicons name="checkmark" size={14} color={HEALTH_COLORS.actionInk} />
                    </View>
                  ) : active ? (
                    <Svg width={24} height={24} viewBox="-12 -12 24 24">
                      <Circle cx={0} cy={0} r={10} stroke="rgba(255,255,255,0.22)" strokeWidth={2.8} fill="none" />
                      <Path
                        d="M0 -10 A10 10 0 0 1 10 0"
                        stroke="#7af1c7"
                        strokeWidth={2.8}
                        strokeLinecap="round"
                        fill="none"
                        transform={`rotate(${spinDeg})`}
                      />
                    </Svg>
                  ) : (
                    <View style={styles.stepPendingRing} />
                  )}
                  <Text
                    style={[
                      styles.scanStepText,
                      { color: done || active ? "#FFFFFF" : "#a9a9c6" },
                    ]}
                  >
                    {st}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>

        <Text style={styles.scanFoot}>
          You can fix any food or weight on the next screen.
        </Text>
      </View>
    </Modal>
  );
}

// ─── Screens 4 & 5: MealResult / MealOver (1200ms cubic ease-out) ───
const LOG_AS_SLOTS = ["Breakfast", "Lunch", "Snack", "Dinner"];

function usualMealNow(): string {
  const hour = new Date().getHours();
  if (hour >= 4 && hour < 11) return "Breakfast";
  if (hour >= 11 && hour < 16) return "Lunch";
  return hour >= 16 && hour < 19 ? "Snack" : "Dinner";
}

export function MealResultModal({
  visible,
  draft,
  leftBeforeKcal,
  targetKcal = 1870,
  slots,
  preferredSlot,
  onClose,
  onConfirmLog,
}: {
  visible: boolean;
  draft: MealParseDraft | null;
  leftBeforeKcal: number;
  targetKcal?: number;
  slots: MealSlot[];
  /** The planned meal this one replaces, if any. */
  preferredSlot?: string | null;
  onClose: () => void;
  onConfirmLog: (meal: Omit<MealRecord, "id" | "createdAt" | "updatedAt">) => void;
}) {
  const insets = useSafeAreaInsets();
  const [slotName, setSlotName] = useState("Lunch");
  const [items, setItems] = useState<MealItemRecord[]>([]);
  const [k, setK] = useState(1);

  useEffect(() => {
    if (!draft) return;
    setSlotName(preferredSlot ?? usualMealNow());
    setItems(
      draft.items.map((it) => {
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
          id: it.id,
          foodId: it.foodId ?? null,
          name: it.nameEn,
          grams: it.grams,
          ...m,
          kcalPer100g: it.kcalPer100g,
          proteinPer100g: it.proteinPer100g,
          carbsPer100g: it.carbsPer100g,
          fatPer100g: it.fatPer100g,
          isEstimate: it.isEstimate,
        };
      }),
    );

    // 1200ms cubic ease-out mount tween (matching MealResult.dc.html)
    const start = Date.now();
    let raf = 0;
    const step = () => {
      const u = Math.min(1, (Date.now() - start) / 1200);
      setK(1 - Math.pow(1 - u, 3));
      if (u < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [draft, preferredSlot]);

  const totals = sumMealTotals(items);
  const eatenAlready = Math.max(0, targetKcal - leftBeforeKcal);
  const fit = computeFitGrams({
    leftBeforeKcal,
    mealKcal: totals.kcal,
    mealGrams: totals.totalGrams,
  });

  const adjustGrams = (id: string, delta: number) => {
    Haptics.selectionAsync().catch(() => { });
    setK(1);
    setItems((prev) =>
      // Taking the last grams off removes a food that isn't there
      (delta < 0 && prev.length > 1 ? prev.filter((it) => it.id !== id || it.grams > 25) : prev).map((it) => {
        if (it.id !== id) return it;
        const nextG = Math.max(10, Math.min(2500, it.grams + delta));
        const m = computeItemMacros(
          {
            kcal: it.kcalPer100g,
            protein: it.proteinPer100g,
            carbs: it.carbsPer100g,
            fat: it.fatPer100g,
          },
          nextG,
        );
        return { ...it, grams: nextG, ...m };
      }),
    );
  };

  const scaleToFit = () => {
    if (totals.totalGrams <= 0 || fit.fitGrams <= 0) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setK(1);
    const ratio = fit.fitGrams / totals.totalGrams;
    setItems((prev) =>
      prev.map((it) => {
        const g = Math.max(10, Math.round(it.grams * ratio));
        const m = computeItemMacros(
          {
            kcal: it.kcalPer100g,
            protein: it.proteinPer100g,
            carbs: it.carbsPer100g,
            fat: it.fatPer100g,
          },
          g,
        );
        return { ...it, grams: g, ...m };
      }),
    );
  };

  if (!draft) return null;

  const logAs =
    preferredSlot && !LOG_AS_SLOTS.includes(preferredSlot)
      ? [preferredSlot, ...LOG_AS_SLOTS]
      : LOG_AS_SLOTS;

  const dishKind: DishVisualKind = resolveDishVisual(draft.dishName, items);
  const eatenPct = targetKcal > 0 ? Math.min(100, (eatenAlready / targetKcal) * 100) : 0;
  const mealPct = targetKcal > 0 ? Math.min(100 - eatenPct, ((totals.kcal * k) / targetKcal) * 100) : 0;
  const finalLeft = leftBeforeKcal - totals.kcal;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={[styles.lightRoot, { paddingTop: Math.max(insets.top, 14) }]}>
        <View style={styles.sheetHeader}>
          <Pressable onPress={onClose} hitSlop={10} style={styles.closeBtn}>
            <Ionicons name="chevron-back" size={20} color={HEALTH_COLORS.ink} />
          </Pressable>
          <Text style={styles.sheetTitle}>Check your meal</Text>
          <View style={{ width: 42 }} />
        </View>

        <ScrollView
          contentContainerStyle={[
            styles.sheetScroll,
            { paddingBottom: Math.max(insets.bottom, 18) + 18 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* Indigo Hero Summary Card */}
          <View style={styles.heroCard}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.heroDish}>{draft.dishName || "Meal"}</Text>
                <Text style={styles.heroBigNum}>{Math.round(totals.kcal * k)}</Text>
                <Text style={styles.heroUnit}>calories</Text>
              </View>
              <DishFigure kind={dishKind} size={102} darkBg animated />
            </View>

            <View style={styles.macroRow}>
              <View style={styles.macroPill}>
                <Text style={styles.macroVal}>{Math.round(totals.proteinG * k)} g</Text>
                <View style={styles.macroLblRow}>
                  <View style={[styles.dot, { backgroundColor: "#7af1c7" }]} />
                  <Text style={styles.macroLbl}>Protein</Text>
                </View>
              </View>
              <View style={styles.macroPill}>
                <Text style={styles.macroVal}>{Math.round(totals.carbsG * k)} g</Text>
                <View style={styles.macroLblRow}>
                  <View style={[styles.dot, { backgroundColor: "#ffc061" }]} />
                  <Text style={styles.macroLbl}>Carbs</Text>
                </View>
              </View>
              <View style={styles.macroPill}>
                <Text style={styles.macroVal}>{Math.round(totals.fatG * k)} g</Text>
                <View style={styles.macroLblRow}>
                  <View style={[styles.dot, { backgroundColor: "#ffab99" }]} />
                  <Text style={styles.macroLbl}>Fat</Text>
                </View>
              </View>
            </View>
          </View>

          {/* Portions Stepper Card */}
          <View style={styles.whiteCard}>
            <Text style={styles.cardHeading}>Are the portions right?</Text>
            {items.map((it, idx) => (
              <View
                key={it.id}
                style={[styles.portionRow, idx < items.length - 1 && styles.rowDivider]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemName}>{it.name}</Text>
                  <Text style={styles.itemMeta}>
                    {Math.round(it.kcal)} kcal, {it.isEstimate ? "estimated" : "from the food list"}
                  </Text>
                </View>
                <Pressable onPress={() => adjustGrams(it.id, -25)} style={styles.stepCircle}>
                  <Ionicons name="remove" size={18} color={HEALTH_COLORS.primarySoftInk} />
                </Pressable>
                <Text style={styles.gramsVal}>{it.grams} g</Text>
                <Pressable onPress={() => adjustGrams(it.id, 25)} style={styles.stepCircle}>
                  <Ionicons name="add" size={18} color={HEALTH_COLORS.primarySoftInk} />
                </Pressable>
              </View>
            ))}
          </View>

          {/* Stacked Bar Card (#8f84fb eaten already + green/amber meal) */}
          <View style={styles.whiteCard}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
              <Text style={styles.cardHeading}>
                {fit.isOver
                  ? `${fit.overByKcal} over your target`
                  : `Then ${Math.max(0, finalLeft).toLocaleString()} left`}
              </Text>
              <Text style={styles.itemMeta}>of {targetKcal.toLocaleString()} today</Text>
            </View>

            <View style={styles.stackedTrack}>
              <View style={[styles.stackedSeg, { width: `${eatenPct}%`, backgroundColor: "#8f84fb" }]} />
              <View
                style={[
                  styles.stackedSeg,
                  {
                    width: `${Math.max(2, mealPct)}%`,
                    backgroundColor: fit.isOver ? HEALTH_COLORS.over : "#49C797",
                  },
                ]}
              />
            </View>

            <View style={{ flexDirection: "row", gap: 16 }}>
              <View style={styles.macroLblRow}>
                <View style={[styles.dot, { backgroundColor: "#8f84fb" }]} />
                <Text style={styles.itemMeta}>Eaten already</Text>
              </View>
              <View style={styles.macroLblRow}>
                <View style={[styles.dot, { backgroundColor: fit.isOver ? HEALTH_COLORS.over : "#49C797" }]} />
                <Text style={styles.itemMeta}>This meal</Text>
              </View>
            </View>
          </View>

          {/* Exact Cream Coach Card (#fdf0d3 / #4d3300) when Over Target */}
          {fit.isOver && (
            <View style={styles.overCoachCard}>
              <CoachFigure size={50} />
              <View style={{ flex: 1, gap: 10 }}>
                <Text style={styles.overCoachText}>
                  You have {Math.max(0, leftBeforeKcal)} left today. A smaller plate fits, or log it all. One day over won&apos;t undo your week.
                </Text>
                {fit.fitGrams > 0 && (
                  <Pressable onPress={scaleToFit} style={styles.makeFitBtn}>
                    <Text style={styles.makeFitText}>Make it {fit.fitGrams} g</Text>
                  </Pressable>
                )}
              </View>
            </View>
          )}

          {/* Log As */}
          <View style={{ gap: 8 }}>
            <Text style={styles.cardHeading}>Log as</Text>
            <View style={styles.segTrack}>
              {logAs.map((name) => (
                <Pressable
                  key={name}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => { });
                    setSlotName(name);
                  }}
                  style={[styles.segItem, slotName === name && styles.segActive]}
                >
                  <Text style={[styles.segText, slotName === name && { color: HEALTH_COLORS.ink, fontWeight: "800" }]}>
                    {name}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <ActionButton
            label={`Log ${totals.kcal} calories`}
            onPress={() => {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => { });
              const matchedSlot = slots.find((s) => s.name === slotName);
              onConfirmLog({
                slotId: matchedSlot?.id ?? null,
                slotName,
                title: draft.dishName || items[0]?.name || "Meal",
                eatenAt: new Date().toISOString(),
                localDate: toLocalISO(new Date()),
                source: draft.source,
                status: "eaten",
                kcal: totals.kcal,
                proteinG: totals.proteinG,
                carbsG: totals.carbsG,
                fatG: totals.fatG,
                items,
                dishVisual: dishKind,
              });
            }}
            style={{ height: 60, borderRadius: 30 }}
          />
        </ScrollView>
      </View>
    </Modal>
  );
}

// ─── Screen 12: MealLogged (1:1 port of MealLogged.dc.html) ─────
// 1900ms cubic ease-out, 14 radial #ffc061 sparks (r: 160->167),
// double-hop Dish bounce (-26 * |sin(2πu)| * (1-u)), simultaneous counter ramp!
export function MealLoggedOverlay({
  visible,
  kcal,
  proteinG = 0,
  carbsG = 0,
  fatG = 0,
  targetKcal,
  totalEaten,
  title,
  dishVisual,
  onDone,
}: {
  visible: boolean;
  kcal: number;
  proteinG?: number;
  carbsG?: number;
  fatG?: number;
  targetKcal: number;
  totalEaten: number;
  title: string;
  dishVisual?: DishVisualKind;
  onDone: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [u, setU] = useState(0);

  useEffect(() => {
    if (!visible) {
      setU(0);
      return;
    }
    const start = Date.now();
    let raf = 0;
    const tick = () => {
      const nextU = Math.min(1, (Date.now() - start) / 1900);
      setU(nextU);
      if (nextU < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [visible]);

  const k = 1 - Math.pow(1 - u, 3);
  const beforeEaten = Math.max(0, totalEaten - kcal);
  const shownEaten = beforeEaten + kcal * k;
  const pct = targetKcal > 0 ? Math.min(100, Math.round((shownEaten / targetKcal) * 100)) : 0;
  const left = Math.max(0, Math.round(targetKcal - shownEaten));
  const hopY = -26 * Math.abs(Math.sin(u * Math.PI * 2)) * (1 - u);
  const sparkOp = u < 0.15 ? u * 6 : Math.max(0, 1 - u);

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent>
      <View
        style={[
          styles.darkRoot,
          {
            paddingTop: insets.top + 32,
            paddingBottom: Math.max(insets.bottom, 22) + 12,
            justifyContent: "space-between",
          },
        ]}
      >
        <DarkStageBg />

        <View style={{ alignItems: "center", gap: 4 }}>
          <Text style={styles.loggedTitle}>Logged</Text>
          <Text style={styles.loggedSub}>{title}</Text>
        </View>

        <View style={{ alignItems: "center", gap: 16 }}>
          <View style={styles.ringStage}>
            {/* 14 radial #ffc061 burst sparks */}
            <Svg width={270} height={270} viewBox="-175 -175 350 350" style={StyleSheet.absoluteFill}>
              {Array.from({ length: 14 }).map((_, i) => {
                const ang = (i / 14) * Math.PI * 2;
                const r1 = 152 + 7 * k;
                const r2 = r1 + 9;
                return (
                  <Line
                    key={i}
                    x1={Math.cos(ang) * r1}
                    y1={Math.sin(ang) * r1}
                    x2={Math.cos(ang) * r2}
                    y2={Math.sin(ang) * r2}
                    stroke="#ffc061"
                    strokeWidth={6}
                    strokeLinecap="round"
                    opacity={sparkOp}
                  />
                );
              })}
            </Svg>

            <ProgressRing
              progress={targetKcal > 0 ? Math.min(1, shownEaten / targetKcal) : 0}
              size={236}
              stroke={14}
              color="#7af1c7"
              trackColor="rgba(255,255,255,0.14)"
            >
              <View style={{ alignItems: "center", gap: 2 }}>
                <View style={{ transform: [{ translateY: hopY }] }}>
                  <DishFigure
                    kind={dishVisual ?? resolveDishVisual(title)}
                    size={128}
                    darkBg
                    animated
                  />
                </View>
                <Text style={styles.ringCaption}>{pct}% of today</Text>
              </View>
            </ProgressRing>
          </View>

          <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
            <Text style={styles.leftNum}>{left.toLocaleString()}</Text>
            <Text style={styles.leftUnit}>calories left</Text>
          </View>

          <View style={styles.loggedMacroRow}>
            <View style={styles.loggedMacroPill}>
              <View style={[styles.dot, { backgroundColor: "#7af1c7" }]} />
              <Text style={styles.loggedMacroText}>+{Math.round(proteinG * k)} g protein</Text>
            </View>
            <View style={styles.loggedMacroPill}>
              <View style={[styles.dot, { backgroundColor: "#ffc061" }]} />
              <Text style={styles.loggedMacroText}>+{Math.round(carbsG * k)} g carbs</Text>
            </View>
            <View style={styles.loggedMacroPill}>
              <View style={[styles.dot, { backgroundColor: "#ffab99" }]} />
              <Text style={styles.loggedMacroText}>+{Math.round(fatG * k)} g fat</Text>
            </View>
          </View>

          <View style={styles.loggedCoach}>
            <CoachFigure size={48} talking={u < 0.8} />
            <Text style={styles.loggedCoachText}>
              {kcal} calories added. No more reminders for this meal today.
            </Text>
          </View>
        </View>

        <ActionButton
          label="Done"
          onPress={onDone}
          style={{ width: "100%", height: 60, borderRadius: 30 }}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  // On Android the modal is measured shorter than the screen and the page shows below it.
  darkRoot: { flex: 1, minHeight: Dimensions.get("screen").height, paddingHorizontal: 20 },
  darkHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  darkClose: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  darkHeaderTitle: { fontSize: 17, fontWeight: "800", color: "#FFFFFF" },
  scanBody: { flex: 1, justifyContent: "center", gap: 20 },
  scanBox: {
    height: 280,
    borderRadius: 32,
    backgroundColor: "#1d1d42",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    position: "relative",
  },
  corner: { position: "absolute", width: 32, height: 32, borderColor: "#7af1c7" },
  cornerTL: { top: 14, left: 14, borderTopWidth: 4.5, borderLeftWidth: 4.5, borderTopLeftRadius: 14 },
  cornerTR: { top: 14, right: 14, borderTopWidth: 4.5, borderRightWidth: 4.5, borderTopRightRadius: 14 },
  cornerBL: { bottom: 14, left: 14, borderBottomWidth: 4.5, borderLeftWidth: 4.5, borderBottomLeftRadius: 14 },
  cornerBR: { bottom: 14, right: 14, borderBottomWidth: 4.5, borderRightWidth: 4.5, borderBottomRightRadius: 14 },
  callout: {
    position: "absolute",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  calloutTitle: { fontSize: 12.5, fontWeight: "800", color: HEALTH_COLORS.ink },
  calloutSub: { fontSize: 11, color: HEALTH_COLORS.muted, fontWeight: "600" },
  stepsCard: {
    backgroundColor: "rgba(255,255,255,0.06)",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    paddingHorizontal: 18,
    paddingVertical: 14,
    gap: 14,
  },
  scanStepRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  stepDoneCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#7af1c7",
    alignItems: "center",
    justifyContent: "center",
  },
  stepPendingRing: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.25)",
  },
  scanStepText: { fontSize: 15.5, fontWeight: "700" },
  scanFoot: { fontSize: 13.5, color: HEALTH_COLORS.darkMuted, textAlign: "center" },

  // Result Modal
  lightRoot: { flex: 1, backgroundColor: HEALTH_COLORS.bg },
  sheetHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingBottom: 10,
  },
  closeBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: HEALTH_COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  sheetTitle: { fontSize: 18, fontWeight: "800", color: HEALTH_COLORS.ink },
  sheetScroll: { paddingHorizontal: 18, gap: 14 },
  heroCard: {
    backgroundColor: HEALTH_COLORS.primary,
    borderRadius: HEALTH_RADIUS.hero,
    padding: 20,
    gap: 14,
  },
  heroDish: { fontSize: 17, fontWeight: "800", color: "#FFFFFF" },
  heroBigNum: { fontSize: 54, lineHeight: 58, fontWeight: "800", color: "#FFFFFF", fontVariant: ["tabular-nums"] },
  heroUnit: { fontSize: 14, fontWeight: "600", color: "rgba(255,255,255,0.85)" },
  macroRow: { flexDirection: "row", gap: 8 },
  macroPill: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.15)",
    borderRadius: 16,
    paddingVertical: 9,
    paddingHorizontal: 11,
    gap: 2,
  },
  macroVal: { fontSize: 15.5, fontWeight: "800", color: "#FFFFFF" },
  macroLblRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  macroLbl: { fontSize: 11.5, fontWeight: "600", color: "rgba(255,255,255,0.9)" },
  whiteCard: { backgroundColor: "#FFFFFF", borderRadius: 24, padding: 16, gap: 12 },
  cardHeading: { fontSize: 15.5, fontWeight: "800", color: HEALTH_COLORS.ink },
  portionRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 8 },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: "#e9eaf2" },
  itemName: { fontSize: 14.5, fontWeight: "800", color: HEALTH_COLORS.ink },
  itemMeta: { fontSize: 12, color: HEALTH_COLORS.muted, fontWeight: "500" },
  stepCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#eae6fd",
    alignItems: "center",
    justifyContent: "center",
  },
  gramsVal: { minWidth: 52, textAlign: "center", fontSize: 14.5, fontWeight: "800", color: HEALTH_COLORS.ink },
  stackedTrack: {
    height: 12,
    borderRadius: 6,
    backgroundColor: "#ECEEF5",
    flexDirection: "row",
    overflow: "hidden",
  },
  stackedSeg: { height: 12 },
  overCoachCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    backgroundColor: "#fdf0d3",
    borderRadius: 24,
    paddingVertical: 16,
    paddingHorizontal: 18,
  },
  overCoachText: { fontSize: 13.5, fontWeight: "600", color: "#4d3300", lineHeight: 19 },
  makeFitBtn: {
    alignSelf: "flex-start",
    height: 46,
    paddingHorizontal: 18,
    borderRadius: 999,
    backgroundColor: "#111725",
    alignItems: "center",
    justifyContent: "center",
  },
  makeFitText: { fontSize: 15, fontWeight: "700", color: "#FFFFFF" },
  segTrack: {
    flexDirection: "row",
    backgroundColor: "#e3e7f0",
    borderRadius: 999,
    padding: 4,
    gap: 4,
  },
  segItem: { flex: 1, height: 40, borderRadius: 999, alignItems: "center", justifyContent: "center" },
  segActive: { backgroundColor: "#FFFFFF" },
  segText: { fontSize: 13, fontWeight: "600", color: HEALTH_COLORS.muted },

  // Logged Overlay
  ringStage: { width: 270, height: 270, alignItems: "center", justifyContent: "center" },
  loggedTitle: { fontSize: 32, fontWeight: "800", color: "#FFFFFF" },
  loggedSub: { fontSize: 15.5, color: HEALTH_COLORS.darkMuted, fontWeight: "600" },
  ringCaption: { fontSize: 14, fontWeight: "800", color: "#FFFFFF" },
  leftNum: { fontSize: 54, lineHeight: 58, fontWeight: "800", color: "#FFFFFF", fontVariant: ["tabular-nums"] },
  leftUnit: { fontSize: 17, fontWeight: "600", color: HEALTH_COLORS.darkMuted },
  loggedMacroRow: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8 },
  loggedMacroPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(255,255,255,0.1)",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  loggedMacroText: { fontSize: 12.5, fontWeight: "700", color: "#FFFFFF" },
  loggedCoach: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 22,
    paddingVertical: 13,
    paddingHorizontal: 16,
  },
  loggedCoachText: { flex: 1, fontSize: 13.5, fontWeight: "600", color: "#FFFFFF", lineHeight: 19 },
});
