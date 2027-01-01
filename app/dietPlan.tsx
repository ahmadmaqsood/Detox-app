import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CoachFigure } from "@/components/health/figures/CoachFigure";
import { DishFigure } from "@/components/health/figures/DishFigure";
import { FitAthleteFigure } from "@/components/health/figures/FitAthleteFigure";
import { HealthBottomNav } from "@/components/health/HealthBottomNav";
import { ActionButton, HealthHeader } from "@/components/health/HealthPrimitives";
import { sumSlotItems } from "@/lib/health/calculations";
import { resolveDishVisual } from "@/lib/health/dishVisualResolver";
import { searchFoods } from "@/lib/health/foodCatalog";
import { rebuildHealthNotifications } from "@/lib/health/healthNotifications";
import {
  deleteMealSlot,
  getCurrentDailyTargets,
  getMealSlots,
  makeId,
  saveMealSlot,
  seedStarterMealSlots,
} from "@/lib/health/healthStorage";
import { HEALTH_COLORS, HEALTH_RADIUS } from "@/lib/health/healthTheme";
import type { FoodItem, MealSlot, MealSlotItem } from "@/lib/health/types";

const MAX_BOOST_GRAMS = 300;

const DAY_LETTERS = [
  { wd: 1, lbl: "M" },
  { wd: 2, lbl: "T" },
  { wd: 3, lbl: "W" },
  { wd: 4, lbl: "T" },
  { wd: 5, lbl: "F" },
  { wd: 6, lbl: "S" },
  { wd: 7, lbl: "S" },
];

function formatShortTime(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(":");
  const h = Number(hStr) || 0;
  const m = Number(mStr) || 0;
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m === 0 ? `${h12} ${suffix}` : `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

export default function DietPlanScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [slots, setSlots] = useState<MealSlot[]>([]);
  const [targetKcal, setTargetKcal] = useState(1870);
  const [targetProtein, setTargetProtein] = useState(127);

  // Slot Editor state
  const [editing, setEditing] = useState<MealSlot | null>(null);
  const [slotName, setSlotName] = useState("");
  const [hour24, setHour24] = useState(14);
  const [minute, setMinute] = useState(0);
  const [editItems, setEditItems] = useState<MealSlotItem[]>([]);
  const [alarmOn, setAlarmOn] = useState(true);
  const [headsUpOn, setHeadsUpOn] = useState(true);
  const [repeatOn, setRepeatOn] = useState(true);
  const [weekdays, setWeekdays] = useState<number[]>([1, 2, 3, 4, 5, 6, 7]);
  const [addingFood, setAddingFood] = useState(false);
  const [foodQuery, setFoodQuery] = useState("");

  const load = useCallback(async () => {
    const [s, t] = await Promise.all([getMealSlots(), getCurrentDailyTargets()]);
    setSlots(s);
    setTargetKcal(t.kcal);
    setTargetProtein(t.proteinG);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const foodSlots = slots.filter((s) => !s.isGymMarker);
  const totalPlan = foodSlots.reduce(
    (acc, s) => {
      const m = sumSlotItems(s.items);
      return { kcal: acc.kcal + m.kcal, p: acc.p + m.proteinG };
    },
    { kcal: 0, p: 0 },
  );
  const proteinGap = Math.max(0, targetProtein - totalPlan.p);

  const openEditor = (slot: MealSlot) => {
    const [hStr, mStr] = slot.localTime.split(":");
    setEditing(slot);
    setSlotName(slot.name);
    setHour24(Number(hStr) || 12);
    setMinute(Number(mStr) || 0);
    setEditItems(slot.items.map((x) => ({ ...x })));
    setAlarmOn(slot.alarm);
    setHeadsUpOn(slot.headsUpMin > 0);
    setRepeatOn(slot.repeatMin > 0);
    setWeekdays(slot.weekdays.length > 0 ? [...slot.weekdays] : [1, 2, 3, 4, 5, 6, 7]);
    setAddingFood(false);
    setFoodQuery("");
  };

  // Meals are matched to their time by name too, so two times never share one
  const newSnackName = () => {
    const taken = new Set(slots.map((s) => s.name));
    let n = 1;
    while (taken.has(n === 1 ? "Snack" : `Snack ${n}`)) n++;
    return n === 1 ? "Snack" : `Snack ${n}`;
  };

  const handleSaveSlot = async () => {
    if (!editing) return;
    const localTime = `${String(hour24).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
    const resolvedName = slotName.trim() || editing.name;
    const next: MealSlot = {
      ...editing,
      name: resolvedName,
      localTime,
      items: editItems,
      dishVisual: resolveDishVisual(resolvedName, editItems),
      alarm: alarmOn,
      headsUpMin: headsUpOn ? 10 : 0,
      repeatMin: repeatOn ? 60 : 0,
      weekdays: weekdays.length > 0 ? weekdays : [1, 2, 3, 4, 5, 6, 7],
    };
    const updated = await saveMealSlot(next);
    setSlots(updated);
    setEditing(null);
    void rebuildHealthNotifications();
  };

  const handleLoadStarter = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const seeded = await seedStarterMealSlots();
    setSlots(seeded);
    void rebuildHealthNotifications();
  };

  // Bigger portions of the protein foods already in the plan, leanest first, just enough
  // and within the calorie goal. Bread or oats would mostly add calories.
  const applyCoachProteinBoost = async () => {
    const boosted = foodSlots.map((s) => ({ ...s, items: s.items.map((it) => ({ ...it })) }));
    const lean = (it: MealSlotItem) => it.proteinPer100g / Math.max(1, it.kcalPer100g);
    const candidates = boosted
      .flatMap((s) => s.items)
      .filter((it) => it.proteinPer100g >= 8 && lean(it) >= 0.05)
      .sort((a, b) => lean(b) - lean(a));
    let gap = proteinGap;
    let room = targetKcal * 1.05 - totalPlan.kcal;
    for (const it of candidates) {
      while (gap > 0 && it.grams + 25 <= MAX_BOOST_GRAMS && room >= it.kcalPer100g / 4) {
        it.grams += 25;
        gap -= it.proteinPer100g / 4;
        room -= it.kcalPer100g / 4;
      }
    }
    if (gap === proteinGap) {
      Alert.alert(
        "Add a protein food",
        "Bigger portions don't fit your calories. Swap some rice, bread or oil for chicken, fish, eggs or daal.",
      );
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => { });
    for (const [i, slot] of boosted.entries()) {
      if (slot.items.some((it, k) => it.grams !== foodSlots[i].items[k].grams)) await saveMealSlot(slot);
    }
    await load();
    void rebuildHealthNotifications();
  };

  const isNew = !!editing && !slots.some((s) => s.id === editing.id);
  const isPm = hour24 >= 12;
  const h12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  const editTotalKcal = sumSlotItems(editItems).kcal;
  const foundFoods: FoodItem[] = addingFood ? searchFoods(foodQuery, [], 6) : [];

  return (
    <View style={styles.root}>
      <HealthHeader
        title="Meal plan"
        subtitle="Every day"
        leftIcon="chevron-back"
        onLeftPress={() => router.back()}
        rightNode={
          <Pressable
            onPress={() => router.push("/healthReminders" as any)}
            style={styles.bellCircle}
          >
            <Ionicons name="notifications-outline" size={20} color={HEALTH_COLORS.ink} />
          </Pressable>
        }
      />

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Indigo Plan Summary Hero */}
        <View style={styles.heroCard}>
          <View style={styles.heroRow}>
            <Text style={styles.heroKcal}>
              {totalPlan.kcal.toLocaleString()}
              <Text style={styles.heroOf}> of {targetKcal.toLocaleString()} kcal</Text>
            </Text>
            <Text style={styles.heroP}>{totalPlan.p} g protein</Text>
          </View>
          <View style={styles.heroTrack}>
            <View
              style={[
                styles.heroFill,
                { width: `${Math.min(100, targetKcal > 0 ? (totalPlan.kcal / targetKcal) * 100 : 0)}%` },
              ]}
            />
          </View>
          <Text style={styles.heroNote}>
            {foodSlots.length === 0
              ? `Add your daily meal times below to plan toward ${targetKcal.toLocaleString()} kcal and ${targetProtein} g protein.`
              : proteinGap >= 10
                ? `Protein goal is ${targetProtein} g, so this plan is ${proteinGap} g short.`
                : totalPlan.p >= targetProtein
                  ? `Reaches your ${targetProtein} g protein goal.`
                  : `Close to your ${targetProtein} g protein goal.`}
          </Text>
        </View>

        {/* White Coach Card w/ Apply the fix (only shown once user has 2+ meals in plan) */}
        {foodSlots.length >= 2 && proteinGap >= 10 && (
          <View style={styles.coachCard}>
            <CoachFigure size={48} />
            <View style={{ flex: 1, gap: 8 }}>
              <Text style={styles.coachText}>
                Your plan is {proteinGap} g short on protein. Bigger portions of your protein foods close the gap.
              </Text>
              <Pressable onPress={applyCoachProteinBoost} style={styles.lavBtn}>
                <Text style={styles.lavBtnText}>Apply the fix</Text>
              </Pressable>
            </View>
          </View>
        )}

        {/* Empty State for Brand-New Users OR Vertical Timeline */}
        {slots.length === 0 ? (
          <View style={styles.emptyPlanCard}>
            <DishFigure kind="plate" size={76} withTile animated />
            <Text style={styles.emptyPlanTitle}>No meal times yet</Text>
            <Text style={styles.emptyPlanSub}>
              Add your own breakfast, lunch, or dinner times — or load a starter template you can edit freely.
            </Text>
            <Pressable onPress={handleLoadStarter} style={[styles.lavBtn, { alignSelf: "center" }]}>
              <Text style={styles.lavBtnText}>Load starter template</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.timelineWrap}>
            <View style={styles.timelineLine} />
            {slots.map((slot) => {
              const totals = sumSlotItems(slot.items);
              return (
                <Pressable
                  key={slot.id}
                  onPress={() => openEditor(slot)}
                  style={styles.timelineRow}
                >
                  <View
                    style={[
                      styles.timeBadge,
                      slot.isGymMarker && { backgroundColor: HEALTH_COLORS.darkBg },
                    ]}
                  >
                    <Text
                      style={[
                        styles.timeBadgeText,
                        slot.isGymMarker && { color: "#FFFFFF" },
                      ]}
                    >
                      {formatShortTime(slot.localTime)}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.slotCard,
                      slot.isGymMarker && { backgroundColor: HEALTH_COLORS.darkBg },
                    ]}
                  >
                    {slot.isGymMarker ? (
                      <FitAthleteFigure move="gym" size={48} />
                    ) : (
                      <DishFigure
                        kind={slot.dishVisual ?? resolveDishVisual(slot.name, slot.items)}
                        size={50}
                        withTile
                        animated={false}
                      />
                    )}
                    <View style={{ flex: 1, gap: 1 }}>
                      <Text
                        style={[
                          styles.slotEyebrow,
                          slot.isGymMarker && { color: HEALTH_COLORS.action },
                        ]}
                      >
                        {slot.isGymMarker ? "FITNESS" : slot.name}
                      </Text>
                      <Text
                        style={[
                          styles.slotName,
                          slot.isGymMarker && { color: "#FFFFFF" },
                        ]}
                        numberOfLines={2}
                      >
                        {slot.isGymMarker
                          ? "Gym"
                          : slot.items.map((i) => i.name).slice(0, 2).join(" and ") || slot.name}
                      </Text>
                      <Text
                        style={[
                          styles.slotSub,
                          slot.isGymMarker && { color: HEALTH_COLORS.darkMuted },
                        ]}
                      >
                        {slot.isGymMarker
                          ? "From your Fitness plan"
                          : `${totals.kcal} kcal, ${totals.proteinG} g protein`}
                      </Text>
                    </View>
                    {!slot.isGymMarker && (
                      <Ionicons name="pencil-outline" size={16} color={HEALTH_COLORS.muted} />
                    )}
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}

        {/* Dashed + Add a meal time Button */}
        <Pressable
          onPress={() =>
            openEditor({
              id: makeId("slot"),
              name: newSnackName(),
              localTime: "16:00",
              weekdays: [1, 2, 3, 4, 5, 6, 7],
              alarm: true,
              headsUpMin: 10,
              repeatMin: 60,
              position: slots.length,
              dishVisual: "plate",
              items: [],
            })
          }
          style={styles.dashedAddBtn}
        >
          <Text style={styles.dashedAddText}>+ Add a meal time</Text>
        </Pressable>
      </ScrollView>

      <HealthBottomNav
        module="diet"
        active="plan"
        onFabPress={() => router.replace("/(drawer)/diet?add=1" as any)}
      />

      {/* Exact Screenshot 7: Edit One Meal Time Modal */}
      <Modal visible={!!editing} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setEditing(null)}>
        <View style={[styles.modalRoot, { paddingTop: Math.max(insets.top, 14) }]}>
          <View style={styles.modalHeader}>
            <Pressable onPress={() => setEditing(null)} style={styles.backBtn}>
              <Ionicons name="chevron-back" size={20} color={HEALTH_COLORS.ink} />
            </Pressable>
            <Text style={styles.modalTitle}>{isNew ? "New" : "Edit"} {editing?.name.toLowerCase() ?? "meal"}</Text>
            <View style={{ width: 42 }} />
          </View>

          <ScrollView contentContainerStyle={[styles.modalScroll, { paddingBottom: Math.max(insets.bottom, 20) + 16 }]}>
            {/* Dark #1D1D42 Drum-Style Time Picker */}
            <View style={styles.drumCard}>
              <View style={styles.drumCol}>
                <Pressable onPress={() => setHour24((h) => (h + 1) % 24)}>
                  <Text style={styles.drumGhost}>{((h12 % 12) + 1)}</Text>
                </Pressable>
                <View style={styles.drumSelected}>
                  <Text style={styles.drumMain}>{h12}</Text>
                </View>
                <Pressable onPress={() => setHour24((h) => (h + 23) % 24)}>
                  <Text style={styles.drumGhost}>{h12 === 1 ? 12 : h12 - 1}</Text>
                </Pressable>
              </View>
              <Text style={styles.drumColon}>:</Text>
              <View style={styles.drumCol}>
                <Pressable onPress={() => setMinute((m) => (m + 5) % 60)}>
                  <Text style={styles.drumGhost}>{String((minute + 5) % 60).padStart(2, "0")}</Text>
                </Pressable>
                <View style={styles.drumSelected}>
                  <Text style={styles.drumMain}>{String(minute).padStart(2, "0")}</Text>
                </View>
                <Pressable onPress={() => setMinute((m) => (m + 55) % 60)}>
                  <Text style={styles.drumGhost}>{String((minute + 55) % 60).padStart(2, "0")}</Text>
                </Pressable>
              </View>
              <View style={styles.drumCol}>
                <Pressable onPress={() => setHour24((h) => (h + 12) % 24)}>
                  <Text style={styles.drumGhost}>{isPm ? "AM" : "PM"}</Text>
                </Pressable>
                <Pressable
                  onPress={() => setHour24((h) => (h + 12) % 24)}
                  style={styles.drumSelected}
                >
                  <Text style={styles.drumMain}>{isPm ? "PM" : "AM"}</Text>
                </Pressable>
                <Pressable onPress={() => setHour24((h) => (h + 12) % 24)}>
                  <Text style={styles.drumGhost}>{isPm ? "AM" : "PM"}</Text>
                </Pressable>
              </View>
            </View>

            {/* What you eat + steppers + add food */}
            {!editing?.isGymMarker && (
              <View style={styles.whiteCard}>
                <View style={styles.heroRow}>
                  <Text style={styles.cardHeading}>What you eat</Text>
                  <Text style={styles.mutedTxt}>{editTotalKcal} kcal</Text>
                </View>

                {editItems.map((it, idx) => (
                  <View key={it.id} style={[styles.itemRow, idx < editItems.length - 1 && styles.rowBorder]}>
                    <Text style={styles.itemTitle} numberOfLines={1}>{it.name}</Text>
                    <Pressable
                      onPress={() =>
                        setEditItems((prev) =>
                          prev
                            .map((x) => (x.id === it.id ? { ...x, grams: Math.max(0, x.grams - 25) } : x))
                            .filter((x) => x.grams > 0),
                        )
                      }
                      style={styles.stepCircle}
                    >
                      <Ionicons name="remove" size={16} color={HEALTH_COLORS.primarySoftInk} />
                    </Pressable>
                    <Text style={styles.gramsVal}>{it.grams} g</Text>
                    <Pressable
                      onPress={() =>
                        setEditItems((prev) =>
                          prev.map((x) => (x.id === it.id ? { ...x, grams: x.grams + 25 } : x)),
                        )
                      }
                      style={styles.stepCircle}
                    >
                      <Ionicons name="add" size={16} color={HEALTH_COLORS.primarySoftInk} />
                    </Pressable>
                  </View>
                ))}

                <Pressable onPress={() => setAddingFood((v) => !v)}>
                  <Text style={styles.addFoodLink}>
                    {addingFood ? "Close search" : "+ Add a food"}
                  </Text>
                </Pressable>

                {addingFood && (
                  <View style={{ gap: 8 }}>
                    <TextInput
                      value={foodQuery}
                      onChangeText={setFoodQuery}
                      placeholder="Search food..."
                      placeholderTextColor={HEALTH_COLORS.subtle}
                      style={styles.searchInput}
                    />
                    {foundFoods.map((f) => (
                      <Pressable
                        key={f.id}
                        onPress={() => {
                          setEditItems((prev) => [
                            ...prev,
                            {
                              id: makeId("sitem"),
                              foodId: f.id,
                              name: f.nameEn.split(",")[0],
                              grams: f.unitGrams ?? 100,
                              kcalPer100g: f.kcal,
                              proteinPer100g: f.protein,
                              carbsPer100g: f.carbs,
                              fatPer100g: f.fat,
                              unitName: f.unitName ?? null,
                              unitGrams: f.unitGrams ?? null,
                            },
                          ]);
                          setAddingFood(false);
                        }}
                        style={styles.searchResultRow}
                      >
                        <Text style={styles.itemTitle}>{f.nameEn}</Text>
                        <Ionicons name="add-circle" size={20} color={HEALTH_COLORS.primary} />
                      </Pressable>
                    ))}
                  </View>
                )}
              </View>
            )}

            {/* 3 Switches Card */}
            <View style={styles.whiteCard}>
              <SwitchRow
                title="Alarm at meal time"
                sub="Rings with sound, one tap to log it"
                value={alarmOn}
                onChange={setAlarmOn}
              />
              <SwitchRow
                title="Heads-up 10 minutes before"
                sub="So you can get it ready"
                value={headsUpOn}
                onChange={setHeadsUpOn}
              />
              <SwitchRow
                title="Ask again every hour"
                sub="Until you log it or skip it"
                value={repeatOn}
                onChange={setRepeatOn}
                last
              />
            </View>

            {/* Repeat On M T W T F S S */}
            <View style={{ gap: 10 }}>
              <Text style={styles.cardHeading}>Repeat on</Text>
              <View style={styles.daysRow}>
                {DAY_LETTERS.map((d) => {
                  const on = weekdays.includes(d.wd);
                  return (
                    <Pressable
                      key={d.wd}
                      onPress={() =>
                        setWeekdays((prev) =>
                          prev.includes(d.wd) ? prev.filter((x) => x !== d.wd) : [...prev, d.wd],
                        )
                      }
                      style={[styles.dayCircle, on && styles.dayCircleOn]}
                    >
                      <Text style={[styles.dayLbl, on && { color: "#FFFFFF" }]}>{d.lbl}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <ActionButton
              label={`Save ${slotName.toLowerCase() || "meal"}`}
              onPress={handleSaveSlot}
              style={{ height: 60, borderRadius: 30 }}
            />

            {editing && !isNew && !editing.isGymMarker && (
              <ActionButton
                label="Delete meal time"
                variant="outline"
                onPress={async () => {
                  const next = await deleteMealSlot(editing.id);
                  setSlots(next);
                  setEditing(null);
                  void rebuildHealthNotifications();
                }}
              />
            )}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

function SwitchRow({
  title,
  sub,
  value,
  onChange,
  last,
}: {
  title: string;
  sub: string;
  value: boolean;
  onChange: (v: boolean) => void;
  last?: boolean;
}) {
  return (
    <View style={[styles.swRow, !last && styles.rowBorder]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.itemTitle}>{title}</Text>
        <Text style={styles.mutedTxt}>{sub}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: "#CBD5E1", true: HEALTH_COLORS.steps }}
        thumbColor="#FFFFFF"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: HEALTH_COLORS.bg },
  bellCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: HEALTH_COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  scroll: { paddingHorizontal: 18, paddingBottom: 112, gap: 14 },
  heroCard: {
    backgroundColor: HEALTH_COLORS.primary,
    borderRadius: HEALTH_RADIUS.hero,
    padding: 18,
    gap: 10,
  },
  heroRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  heroKcal: { fontSize: 28, fontWeight: "800", color: "#FFFFFF" },
  heroOf: { fontSize: 13.5, fontWeight: "600", color: "rgba(255,255,255,0.82)" },
  heroP: { fontSize: 13.5, fontWeight: "800", color: "#FFFFFF" },
  heroTrack: { height: 7, borderRadius: 4, backgroundColor: "rgba(255,255,255,0.24)", overflow: "hidden" },
  heroFill: { height: 7, borderRadius: 4, backgroundColor: HEALTH_COLORS.action },
  heroNote: { fontSize: 12.5, color: "rgba(255,255,255,0.88)", fontWeight: "500" },
  coachCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    padding: 16,
  },
  coachText: { fontSize: 13.5, color: HEALTH_COLORS.ink, lineHeight: 19, fontWeight: "600" },
  lavBtn: {
    alignSelf: "flex-start",
    height: 38,
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: HEALTH_COLORS.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  lavBtnText: { fontSize: 13.5, fontWeight: "800", color: HEALTH_COLORS.primarySoftInk },
  emptyPlanCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: HEALTH_RADIUS.card,
    paddingVertical: 26,
    paddingHorizontal: 20,
    alignItems: "center",
    gap: 10,
  },
  emptyPlanTitle: { fontSize: 17, fontWeight: "800", color: HEALTH_COLORS.ink },
  emptyPlanSub: {
    fontSize: 13.5,
    color: HEALTH_COLORS.muted,
    textAlign: "center",
    lineHeight: 20,
  },

  timelineWrap: { gap: 10, position: "relative" },
  timelineLine: {
    position: "absolute",
    left: 28,
    top: 24,
    bottom: 24,
    width: 2,
    backgroundColor: "#DFE2ED",
  },
  timelineRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  timeBadge: {
    minWidth: 58,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: HEALTH_COLORS.primarySoft,
    alignItems: "center",
  },
  timeBadgeText: { fontSize: 11, fontWeight: "800", color: HEALTH_COLORS.primarySoftInk },
  slotCard: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 12,
  },
  slotEyebrow: { fontSize: 11, fontWeight: "700", color: HEALTH_COLORS.primary },
  slotName: { fontSize: 15, fontWeight: "800", color: HEALTH_COLORS.ink },
  slotSub: { fontSize: 12, color: HEALTH_COLORS.muted },
  dashedAddBtn: {
    height: 52,
    borderRadius: 999,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "#A79DFE",
    alignItems: "center",
    justifyContent: "center",
  },
  dashedAddText: { fontSize: 14.5, fontWeight: "800", color: HEALTH_COLORS.primary },

  // Slot editor modal
  modalRoot: { flex: 1, backgroundColor: HEALTH_COLORS.bg },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingBottom: 10,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: HEALTH_COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  modalTitle: { fontSize: 18, fontWeight: "800", color: HEALTH_COLORS.ink },
  modalScroll: { paddingHorizontal: 18, gap: 14 },
  drumCard: {
    backgroundColor: HEALTH_COLORS.darkBg,
    borderRadius: 26,
    paddingVertical: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  drumCol: { alignItems: "center", gap: 6 },
  drumGhost: { fontSize: 15, fontWeight: "700", color: "rgba(255,255,255,0.45)" },
  drumSelected: {
    minWidth: 74,
    paddingVertical: 8,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.10)",
    alignItems: "center",
  },
  drumMain: { fontSize: 32, fontWeight: "800", color: "#FFFFFF", fontVariant: ["tabular-nums"] },
  drumColon: { fontSize: 30, fontWeight: "800", color: "rgba(255,255,255,0.6)" },
  whiteCard: { backgroundColor: "#FFFFFF", borderRadius: 22, padding: 16, gap: 8 },
  cardHeading: { fontSize: 15.5, fontWeight: "800", color: HEALTH_COLORS.ink },
  mutedTxt: { fontSize: 12, color: HEALTH_COLORS.muted, fontWeight: "500" },
  itemRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 8 },
  rowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "#E8EAF2" },
  itemTitle: { flex: 1, fontSize: 14.5, fontWeight: "700", color: HEALTH_COLORS.ink },
  stepCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: HEALTH_COLORS.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  gramsVal: { minWidth: 48, textAlign: "center", fontSize: 14, fontWeight: "800", color: HEALTH_COLORS.ink },
  addFoodLink: { fontSize: 14, fontWeight: "800", color: HEALTH_COLORS.primary, paddingTop: 4 },
  searchInput: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: HEALTH_COLORS.border,
    backgroundColor: HEALTH_COLORS.cardMuted,
    paddingHorizontal: 12,
    color: HEALTH_COLORS.ink,
  },
  searchResultRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 6 },
  swRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10 },
  daysRow: { flexDirection: "row", justifyContent: "space-between" },
  dayCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: HEALTH_COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  dayCircleOn: { backgroundColor: HEALTH_COLORS.primary, borderColor: HEALTH_COLORS.primary },
  dayLbl: { fontSize: 13.5, fontWeight: "800", color: HEALTH_COLORS.muted },
});
