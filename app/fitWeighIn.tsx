import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Line, Text as SvgText } from "react-native-svg";

import { ScaleFigure } from "@/components/health/figures/ScaleFigure";
import { todayISO } from "@/lib/dateUtils";
import {
  getAllWeightLogs,
  getGoalsOrDefaults,
  saveWeightLog,
} from "@/lib/health/healthStorage";

const MIN_KG = 35;
const MAX_KG = 180;

function clampKg(val: number): number {
  return Math.max(MIN_KG, Math.min(MAX_KG, Math.round(val * 10) / 10));
}

/**
 * 1:1 port of prototype `Weight.dc.html` (`Weigh in`):
 * - Dark #1d1d42 hero stage w/ animated standing `ScaleFigure` (6s damped LCD bounce)
 * - 64px weight readout + green/amber delta vs previous weigh-in
 * - Interactive horizontal ruler slider (100 px/kg, 10 px per 0.1 kg, #4f3eef center needle)
 * - Lavender − 0.1 kg / + 0.1 kg quick pills + morning tip + mint "Save weight" button
 */
export default function FitWeighInScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [kg, setKg] = useState(70.0);
  const [prevKg, setPrevKg] = useState<number | null>(null);
  const kgRef = useRef(kg);
  kgRef.current = kg;
  const dragStartKgRef = useRef(kg);
  const lastTickKgRef = useRef(kg);

  const load = useCallback(async () => {
    const [logs, goals] = await Promise.all([
      getAllWeightLogs(),
      getGoalsOrDefaults(),
    ]);
    const today = todayISO();
    const latest = logs[logs.length - 1];
    const prior =
      [...logs].reverse().find((l) => l.localDate !== today) ??
      (logs.length >= 2 ? logs[logs.length - 2] : null);
    setKg(latest?.kg ?? goals.weightKg);
    setPrevKg(prior?.kg ?? null);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  // Smooth 100 px/kg horizontal drag ruler
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          dragStartKgRef.current = kgRef.current;
          lastTickKgRef.current = kgRef.current;
        },
        onPanResponderMove: (_, gesture) => {
          // Dragging left increases kg (ruler slides left under center needle)
          const next = clampKg(dragStartKgRef.current - gesture.dx / 100);
          if (next !== lastTickKgRef.current) {
            lastTickKgRef.current = next;
            Haptics.selectionAsync().catch(() => {});
            setKg(next);
          }
        },
      }),
    [],
  );

  const stepKg = (delta: number) => {
    Haptics.selectionAsync().catch(() => {});
    setKg((v) => clampKg(v + delta));
  };

  const handleSave = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    await saveWeightLog(kg, todayISO());
    router.back();
  };

  // Diff label & color (#0a6b50 green, #8a5200 amber)
  const diffInfo = useMemo(() => {
    if (prevKg == null) {
      return { text: "First weigh-in — once a week is enough", color: "#5c6475" };
    }
    const d = Math.round((kg - prevKg) * 10) / 10;
    if (d === 0) {
      return { text: "Same as your last weigh-in", color: "#0a6b50" };
    }
    if (d < 0) {
      return {
        text: `${Math.abs(d).toFixed(1)} kg less than last weigh-in`,
        color: "#0a6b50",
      };
    }
    return {
      text: `${d.toFixed(1)} kg more than last weigh-in`,
      color: "#8a5200",
    };
  }, [kg, prevKg]);

  // Build visible ruler ticks (kg ± 1.8 kg, 100px per kg = 10px per 0.1 kg)
  const ticks = useMemo(() => {
    const startTenth = Math.floor((kg - 1.8) * 10);
    const endTenth = Math.ceil((kg + 1.8) * 10);
    const list: Array<{
      key: number;
      x: number;
      isMajor: boolean;
      isHalf: boolean;
      label: string | null;
    }> = [];
    for (let t = startTenth; t <= endTenth; t++) {
      const val = t / 10;
      const x = 175 + (val - kg) * 100;
      if (x < 2 || x > 348) continue;
      const mod = ((t % 10) + 10) % 10;
      const isMajor = mod === 0;
      const isHalf = mod === 5;
      list.push({
        key: t,
        x,
        isMajor,
        isHalf,
        label: isMajor && x > 14 && x < 336 ? String(Math.round(val)) : null,
      });
    }
    return list;
  }, [kg]);

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8 }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          style={styles.backBtn}
        >
          <Ionicons name="chevron-back" size={20} color="#111827" />
        </Pressable>
        <Text style={styles.headerTitle}>Weigh in</Text>
        <View style={{ width: 46 }} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: Math.max(insets.bottom, 20) + 16 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Dark #1d1d42 Hero Stage with Animated ScaleFigure */}
        <View style={styles.heroStage}>
          <ScaleFigure kg={kg} width={240} height={304} animated />
        </View>

        {/* Big Weight Readout + Last Weigh-in Diff */}
        <View style={styles.readoutBlock}>
          <Text style={styles.bigVal}>
            {kg.toFixed(1)}
            <Text style={styles.bigUnit}> kg</Text>
          </Text>
          <Text style={[styles.diffText, { color: diffInfo.color }]}>
            {diffInfo.text}
          </Text>
        </View>

        {/* Horizontal Interactive Ruler Slider (100 px/kg) */}
        <View style={styles.rulerCard} {...panResponder.panHandlers}>
          <Svg width="100%" height={104} viewBox="0 0 350 104">
            {ticks.map((tk) => (
              <Line
                key={tk.key}
                x1={tk.x}
                y1={tk.isMajor ? 16 : 28}
                x2={tk.x}
                y2={tk.isMajor ? 58 : tk.isHalf ? 54 : 46}
                stroke={tk.isMajor ? "#5c6475" : "#c3c8d8"}
                strokeWidth={tk.isMajor ? 3 : 2.5}
                strokeLinecap="round"
              />
            ))}
            {ticks.map((tk) =>
              tk.label ? (
                <SvgText
                  key={`lbl_${tk.key}`}
                  x={tk.x}
                  y={90}
                  textAnchor="middle"
                  fontSize="14"
                  fontWeight="700"
                  fill="#5c6475"
                >
                  {tk.label}
                </SvgText>
              ) : null,
            )}
            {/* Center Indigo Needle */}
            <Line
              x1={175}
              y1={12}
              x2={175}
              y2={66}
              stroke="#4f3eef"
              strokeWidth={5}
              strokeLinecap="round"
            />
          </Svg>
        </View>

        {/* Lavender Quick Stepper Pills */}
        <View style={styles.stepRow}>
          <Pressable
            onPress={() => stepKg(-0.1)}
            style={({ pressed }) => [styles.stepPill, pressed && { opacity: 0.85 }]}
          >
            <Text style={styles.stepPillText}>− 0.1 kg</Text>
          </Pressable>
          <Pressable
            onPress={() => stepKg(0.1)}
            style={({ pressed }) => [styles.stepPill, pressed && { opacity: 0.85 }]}
          >
            <Text style={styles.stepPillText}>+ 0.1 kg</Text>
          </Pressable>
        </View>

        <Text style={styles.tip}>
          Weigh in after waking up and before eating. Once a week is enough.
        </Text>

        <Pressable
          onPress={handleSave}
          style={({ pressed }) => [styles.saveBtn, pressed && { opacity: 0.88 }]}
        >
          <Text style={styles.saveBtnText}>Save weight</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#f1f2f7" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingBottom: 12,
  },
  backBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { fontSize: 17, fontWeight: "700", color: "#111827" },
  scroll: { paddingHorizontal: 18, gap: 16 },
  heroStage: {
    backgroundColor: "#1d1d42",
    borderRadius: 32,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  readoutBlock: { alignItems: "center", gap: 4 },
  bigVal: {
    fontSize: 60,
    lineHeight: 64,
    fontWeight: "800",
    letterSpacing: -2.4,
    color: "#111827",
    fontVariant: ["tabular-nums"],
  },
  bigUnit: {
    fontSize: 24,
    fontWeight: "600",
    letterSpacing: -0.5,
    color: "#5c6475",
  },
  diffText: { fontSize: 15, fontWeight: "700" },
  rulerCard: {
    backgroundColor: "#ffffff",
    borderRadius: 24,
    height: 104,
    overflow: "hidden",
    justifyContent: "center",
  },
  stepRow: { flexDirection: "row", gap: 10 },
  stepPill: {
    flex: 1,
    height: 52,
    borderRadius: 999,
    backgroundColor: "#eae6fd",
    alignItems: "center",
    justifyContent: "center",
  },
  stepPillText: { fontSize: 15, fontWeight: "700", color: "#3a2fd0" },
  tip: {
    fontSize: 13.5,
    lineHeight: 20,
    fontWeight: "500",
    color: "#5c6475",
    textAlign: "center",
    paddingHorizontal: 12,
  },
  saveBtn: {
    height: 60,
    borderRadius: 999,
    backgroundColor: "#7af1c7",
    alignItems: "center",
    justifyContent: "center",
  },
  saveBtnText: { fontSize: 17, fontWeight: "700", color: "#0c1f1a" },
});

