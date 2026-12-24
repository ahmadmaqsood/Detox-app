import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useMemo, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Svg, { Path } from "react-native-svg";

import {
  ACTIVITY_FACTORS,
  calculateDailyTargets,
  calculateMinSafeGoalKg,
  DEFAULT_SLEEP_GOAL_MIN,
  DEFAULT_STEPS_GOAL,
  DEFAULT_WATER_GOAL_ML,
  PACE_DEFICITS,
} from "@/lib/health/calculations";
import { HEALTH_COLORS, HEALTH_RADIUS } from "@/lib/health/healthTheme";
import type {
  ActivityLevel,
  BiologicalSex,
  HealthProfile,
  WeightGoalType,
  WeightPace,
} from "@/lib/health/types";
import { ActionButton } from "../HealthPrimitives";

function polar(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function arc(cx: number, cy: number, r: number, s: number, e: number) {
  const start = polar(cx, cy, r, e);
  const end = polar(cx, cy, r, s);
  const large = e - s <= 180 ? "0" : "1";
  return `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} A ${r} ${r} 0 ${large} 0 ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
}

export function DietSetupView({
  initial,
  onSave,
}: {
  initial?: HealthProfile | null;
  onSave: (profile: HealthProfile) => Promise<void>;
}) {
  const [sex, setSex] = useState<BiologicalSex>(initial?.sex ?? "male");
  const [age, setAge] = useState<number>(initial?.age ?? 24);
  const [heightCm, setHeightCm] = useState<number>(initial?.heightCm ?? 175);
  const [weightKg, setWeightKg] = useState<number>(initial?.currentWeightKg ?? 74.7);
  const [goalKg, setGoalKg] = useState<number>(initial?.goalKg ?? 70);
  const [activity, setActivity] = useState<ActivityLevel>(initial?.activity ?? "light");
  const [goalType, setGoalType] = useState<WeightGoalType>(initial?.goalType ?? "lose");
  const [pace, setPace] = useState<WeightPace>(initial?.pace ?? "steady");
  const [saving, setSaving] = useState(false);

  const minGoalKg = calculateMinSafeGoalKg(heightCm);

  const preview = useMemo(
    () =>
      calculateDailyTargets({
        sex,
        age,
        heightCm,
        currentWeightKg: weightKg,
        activity,
        goalType,
        pace,
        goalKg,
      }),
    [sex, age, heightCm, weightKg, activity, goalType, pace, goalKg],
  );

  // Macro donut ring proportions
  const pKcal = preview.proteinG * 4;
  const cKcal = preview.carbsG * 4;
  const fKcal = preview.fatG * 9;
  const totalMacroKcal = Math.max(1, pKcal + cKcal + fKcal);
  const pEnd = (pKcal / totalMacroKcal) * 360 - 5;
  const cStart = (pKcal / totalMacroKcal) * 360 + 5;
  const cEnd = ((pKcal + cKcal) / totalMacroKcal) * 360 - 5;
  const fStart = ((pKcal + cKcal) / totalMacroKcal) * 360 + 5;

  // Projected goal date
  const goalDateLabel = useMemo(() => {
    if (goalType === "maintain" || preview.kgPerWeek <= 0) return "Maintaining current weight";
    const diffKg = Math.abs(weightKg - goalKg);
    const weeks = diffKg / preview.kgPerWeek;
    if (weeks <= 0 || weeks > 260) return `${goalKg} kg target`;
    const targetDate = new Date(Date.now() + weeks * 7 * 86_400_000);
    const formatted = targetDate.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
    return `${goalKg} kg around ${formatted}, ${preview.kgPerWeek.toFixed(1)} kg a week.`;
  }, [goalType, preview.kgPerWeek, weightKg, goalKg]);

  const handleConfirm = async () => {
    if (age < 18) {
      Alert.alert(
        "Age 18+ required",
        "These targets are designed for adults 18+. Please ask your doctor for guidance.",
      );
      return;
    }
    if (goalType === "lose" && goalKg < minGoalKg) {
      Alert.alert(
        "Goal weight too low",
        `For ${heightCm} cm height, minimum safe weight (BMI 18.5) is ${minGoalKg} kg.`,
      );
      return;
    }
    setSaving(true);
    try {
      const birthYear = new Date().getFullYear() - age;
      await onSave({
        sex,
        age,
        birthDate: `${birthYear}-06-15`,
        heightCm,
        currentWeightKg: weightKg,
        activity,
        goalType,
        pace,
        goalKg,
        timezone: "Asia/Karachi",
        waterGoalMl: initial?.waterGoalMl ?? DEFAULT_WATER_GOAL_ML,
        stepsGoal: initial?.stepsGoal ?? DEFAULT_STEPS_GOAL,
        sleepGoalMin: initial?.sleepGoalMin ?? DEFAULT_SLEEP_GOAL_MIN,
        hasMedicalNoticeAck: true,
        setupCompleted: true,
        aiPhotoConsentGiven: initial?.aiPhotoConsentGiven ?? false,
        updatedAt: new Date().toISOString(),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <View style={{ gap: 4 }}>
        <Text style={styles.title}>Set your daily targets</Text>
        <Text style={styles.sub}>Change anything. Your numbers update live.</Text>
      </View>

      {/* Indigo Hero Preview Card with 3-Segment Macro Ring */}
      <View style={styles.heroCard}>
        <View style={styles.heroTopRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroSmall}>Eat about</Text>
            <Text style={styles.heroKcal}>{preview.kcal.toLocaleString()}</Text>
            <Text style={styles.heroSmall}>calories a day</Text>
          </View>

          <Svg width={94} height={94} viewBox="0 0 94 94">
            <Path d={arc(47, 47, 36, 4, pEnd)} stroke={HEALTH_COLORS.protein} strokeWidth={11} strokeLinecap="round" fill="none" />
            <Path d={arc(47, 47, 36, cStart, cEnd)} stroke={HEALTH_COLORS.carbs} strokeWidth={11} strokeLinecap="round" fill="none" />
            <Path d={arc(47, 47, 36, fStart, 356)} stroke={HEALTH_COLORS.fat} strokeWidth={11} strokeLinecap="round" fill="none" />
          </Svg>
        </View>

        <View style={styles.macroRow}>
          <View style={styles.macroPill}>
            <Text style={styles.macroVal}>{preview.proteinG} g</Text>
            <View style={styles.macroLblRow}>
              <View style={[styles.dot, { backgroundColor: HEALTH_COLORS.protein }]} />
              <Text style={styles.macroLbl}>Protein</Text>
            </View>
          </View>
          <View style={styles.macroPill}>
            <Text style={styles.macroVal}>{preview.carbsG} g</Text>
            <View style={styles.macroLblRow}>
              <View style={[styles.dot, { backgroundColor: HEALTH_COLORS.carbs }]} />
              <Text style={styles.macroLbl}>Carbs</Text>
            </View>
          </View>
          <View style={styles.macroPill}>
            <Text style={styles.macroVal}>{preview.fatG} g</Text>
            <View style={styles.macroLblRow}>
              <View style={[styles.dot, { backgroundColor: HEALTH_COLORS.fat }]} />
              <Text style={styles.macroLbl}>Fat</Text>
            </View>
          </View>
        </View>

        <Text style={styles.heroFoot}>{goalDateLabel}</Text>
      </View>

      {/* Clean White Stepper Card (#eae6fd circular -/+ buttons!) */}
      <View style={styles.stepperCard}>
        <StepperRow
          label="Weight now"
          value={`${weightKg.toFixed(1)} kg`}
          onMinus={() => setWeightKg((v) => Math.max(30, Math.round((v - 0.5) * 10) / 10))}
          onPlus={() => setWeightKg((v) => Math.min(250, Math.round((v + 0.5) * 10) / 10))}
        />
        <StepperRow
          label="Goal weight"
          value={`${goalKg.toFixed(0)} kg`}
          onMinus={() => setGoalKg((v) => Math.max(30, Math.round(v - 1)))}
          onPlus={() => setGoalKg((v) => Math.min(250, Math.round(v + 1)))}
        />
        <StepperRow
          label="Height"
          value={`${heightCm} cm`}
          onMinus={() => setHeightCm((v) => Math.max(120, v - 1))}
          onPlus={() => setHeightCm((v) => Math.min(230, v + 1))}
        />
        <StepperRow
          label="Age"
          value={`${age}`}
          last
          onMinus={() => setAge((v) => Math.max(18, v - 1))}
          onPlus={() => setAge((v) => Math.min(95, v + 1))}
        />
      </View>

      {/* Sex segmented control */}
      <View style={{ gap: 8 }}>
        <Text style={styles.sectionLbl}>Sex, for the formula</Text>
        <View style={styles.segTrack}>
          {(["male", "female"] as BiologicalSex[]).map((opt) => (
            <Pressable
              key={opt}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setSex(opt);
              }}
              style={[styles.segItem, sex === opt && styles.segItemActive]}
            >
              <Text style={[styles.segText, sex === opt && styles.segTextActive]}>
                {opt === "male" ? "Male" : "Female"}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* Activity */}
      <View style={{ gap: 8 }}>
        <Text style={styles.sectionLbl}>How active is a normal day?</Text>
        <View style={styles.segTrack}>
          {(Object.keys(ACTIVITY_FACTORS) as ActivityLevel[]).map((act) => (
            <Pressable
              key={act}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setActivity(act);
              }}
              style={[styles.segItem, activity === act && styles.segItemActive]}
            >
              <Text style={[styles.segText, activity === act && styles.segTextActive]}>
                {ACTIVITY_FACTORS[act].label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* Goal Type + Pace */}
      <View style={{ gap: 8 }}>
        <Text style={styles.sectionLbl}>Goal & pace</Text>
        <View style={styles.segTrack}>
          {(["lose", "maintain", "gain"] as WeightGoalType[]).map((g) => (
            <Pressable
              key={g}
              onPress={() => setGoalType(g)}
              style={[styles.segItem, goalType === g && styles.segItemActive]}
            >
              <Text style={[styles.segText, goalType === g && styles.segTextActive]}>
                {g.charAt(0).toUpperCase() + g.slice(1)}
              </Text>
            </Pressable>
          ))}
        </View>
        {goalType === "lose" && (
          <View style={styles.segTrack}>
            {(["gentle", "steady"] as WeightPace[]).map((pc) => (
              <Pressable
                key={pc}
                onPress={() => setPace(pc)}
                style={[styles.segItem, pace === pc && styles.segItemActive]}
              >
                <Text style={[styles.segText, pace === pc && styles.segTextActive]}>
                  {PACE_DEFICITS[pc].label} ({PACE_DEFICITS[pc].kgPerWeekApprox})
                </Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>

      <Text style={styles.disclaimer}>
        An estimate for healthy adults (protein 1.7 g/kg). If you are pregnant or have a medical condition, ask your doctor for your numbers.
      </Text>

      <ActionButton
        label={saving ? "Saving..." : "Use these targets"}
        onPress={handleConfirm}
        disabled={saving}
        style={{ height: 60, borderRadius: 30 }}
      />
    </ScrollView>
  );
}

function StepperRow({
  label,
  value,
  last,
  onMinus,
  onPlus,
}: {
  label: string;
  value: string;
  last?: boolean;
  onMinus: () => void;
  onPlus: () => void;
}) {
  return (
    <View style={[styles.stepRow, !last && styles.stepRowBorder]}>
      <Text style={styles.stepLabel}>{label}</Text>
      <View style={styles.stepRight}>
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            onMinus();
          }}
          style={styles.circleStepBtn}
        >
          <Ionicons name="remove" size={20} color={HEALTH_COLORS.primarySoftInk} />
        </Pressable>
        <Text style={styles.stepVal}>{value}</Text>
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            onPlus();
          }}
          style={styles.circleStepBtn}
        >
          <Ionicons name="add" size={20} color={HEALTH_COLORS.primarySoftInk} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: 18,
    paddingTop: 4,
    paddingBottom: 42,
    gap: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: -0.8,
    color: HEALTH_COLORS.ink,
  },
  sub: {
    fontSize: 14.5,
    fontWeight: "500",
    color: HEALTH_COLORS.muted,
  },
  heroCard: {
    backgroundColor: HEALTH_COLORS.primary,
    borderRadius: HEALTH_RADIUS.hero,
    paddingHorizontal: 20,
    paddingVertical: 18,
    gap: 14,
  },
  heroTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  heroSmall: {
    fontSize: 13.5,
    fontWeight: "600",
    color: "rgba(255,255,255,0.88)",
  },
  heroKcal: {
    fontSize: 52,
    lineHeight: 56,
    fontWeight: "800",
    letterSpacing: -2,
    color: "#FFFFFF",
    fontVariant: ["tabular-nums"],
  },
  macroRow: {
    flexDirection: "row",
    gap: 8,
  },
  macroPill: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.15)",
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 2,
  },
  macroVal: {
    fontSize: 15.5,
    fontWeight: "800",
    color: "#FFFFFF",
    fontVariant: ["tabular-nums"],
  },
  macroLblRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  macroLbl: {
    fontSize: 12,
    fontWeight: "600",
    color: "rgba(255,255,255,0.92)",
  },
  heroFoot: {
    fontSize: 13.5,
    fontWeight: "600",
    color: "rgba(255,255,255,0.94)",
  },
  stepperCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: HEALTH_RADIUS.card,
    paddingHorizontal: 18,
    paddingVertical: 4,
  },
  stepRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 11,
  },
  stepRowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#E8EAF2",
  },
  stepLabel: {
    fontSize: 15.5,
    fontWeight: "700",
    color: HEALTH_COLORS.ink,
  },
  stepRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  circleStepBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: HEALTH_COLORS.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  stepVal: {
    minWidth: 68,
    textAlign: "center",
    fontSize: 16,
    fontWeight: "800",
    color: HEALTH_COLORS.ink,
    fontVariant: ["tabular-nums"],
  },
  sectionLbl: {
    fontSize: 14.5,
    fontWeight: "800",
    color: HEALTH_COLORS.ink,
  },
  segTrack: {
    flexDirection: "row",
    backgroundColor: "#E4E7F0",
    borderRadius: 999,
    padding: 4,
    gap: 4,
  },
  segItem: {
    flex: 1,
    minHeight: 42,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  segItemActive: {
    backgroundColor: "#FFFFFF",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  segText: {
    fontSize: 13.5,
    fontWeight: "600",
    color: HEALTH_COLORS.muted,
  },
  segTextActive: {
    fontWeight: "800",
    color: HEALTH_COLORS.ink,
  },
  disclaimer: {
    fontSize: 12.5,
    color: HEALTH_COLORS.muted,
    lineHeight: 18,
    textAlign: "center",
  },
});
