import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
} from "react-native-svg";

import {
  formatTimerMMSS,
  type UrgePlanStep,
} from "@/lib/urgeModeEngine";
import type { UrgeSupportContact } from "@/lib/types";
import { AthleteFigure } from "./figures/AthleteFigure";
import { BreathFigure, type BreathPhaseKind } from "./figures/BreathFigure";
import { PrayerFigure, type NamazPosture } from "./figures/PrayerFigure";
import { StepProgressBar } from "./StepProgressBar";
import type { UrgePalette } from "./urgeTheme";

// ─── Shared Icon Helper ────────────────────────────────────────

export function UrgeStepIcon({
  step,
  size,
  color,
  style,
}: {
  step: UrgePlanStep;
  size: number;
  color: string;
  style?: any;
}) {
  if (step.iconFamily === "mci") {
    return (
      <MaterialCommunityIcons
        name={step.iconIon as any}
        size={size}
        color={color}
        style={style}
      />
    );
  }
  return (
    <Ionicons
      name={step.iconIon as any}
      size={size}
      color={color}
      style={style}
    />
  );
}

// ─── Shared Arc Path Helper ────────────────────────────────────

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number,
): string {
  const safeEnd = Math.max(startAngle + 0.5, endAngle);
  const start = polarToCartesian(cx, cy, r, safeEnd);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = safeEnd - startAngle <= 180 ? "0" : "1";
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 0 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

// ─── Shared Top Chrome for Step Screens ────────────────────────

function StepHeader({
  stepIndex,
  totalSteps,
  completedIndices,
  p,
  onClose,
}: {
  stepIndex: number;
  totalSteps: number;
  completedIndices: number[];
  p: UrgePalette;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.headerWrap, { paddingTop: insets.top + 8 }]}>
      <View style={styles.headerRow}>
        <Pressable
          onPress={onClose}
          hitSlop={12}
          style={[
            styles.closeBtn,
            { backgroundColor: p.iconBtnBg, borderColor: p.iconBtnBorder },
          ]}
        >
          <Ionicons name="close" size={20} color={p.textPrimary} />
        </Pressable>
        <Text style={[styles.stepCounter, { color: p.textPrimary }]}>
          Step {stepIndex + 1} of {totalSteps}
        </Text>
        <View style={{ width: 44 }} />
      </View>
      <StepProgressBar
        total={totalSteps}
        completedIndices={completedIndices}
        activeIndex={stepIndex}
        p={p}
      />
    </View>
  );
}

// ─── 1. Deep Breathing Step (Screen 6: 3-arc ring + Lung figure + Cosine wave) ──

export function BreathingStepView({
  step,
  stepIndex,
  totalSteps,
  completedIndices,
  p,
  onComplete,
  onSkip,
  onRequestLeave,
}: {
  step: UrgePlanStep;
  stepIndex: number;
  totalSteps: number;
  completedIndices: number[];
  p: UrgePalette;
  onComplete: () => void;
  onSkip: () => void;
  onRequestLeave: () => void;
}) {
  const insets = useSafeAreaInsets();
  const inhale = step.inhaleSec ?? 4;
  const hold = step.holdSec ?? 4;
  const exhale = step.exhaleSec ?? 6;
  const totalCycles = step.cycles ?? 6;
  const cycleLen = inhale + hold + exhale;
  const totalSec = totalCycles * cycleLen;

  const [paused, setPaused] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const lastPhaseRef = useRef<BreathPhaseKind>("in");

  const finished = elapsedMs >= totalSec * 1000;

  useEffect(() => {
    if (paused || finished) return;
    let last = Date.now();
    const timer = setInterval(() => {
      const now = Date.now();
      const dt = now - last;
      last = now;
      setElapsedMs((prev) => Math.min(totalSec * 1000, prev + dt));
    }, 60);
    return () => clearInterval(timer);
  }, [paused, finished, totalSec]);

  const elapsedSec = elapsedMs / 1000;
  const cycleIdx = Math.min(totalCycles - 1, Math.floor(elapsedSec / cycleLen));
  const secInCycle = finished ? cycleLen : elapsedSec % cycleLen;

  let phase: BreathPhaseKind = "in";
  let phaseRemaining = inhale - secInCycle;
  let lungFill = 0;
  if (secInCycle < inhale) {
    phase = "in";
    const u = secInCycle / inhale;
    lungFill = 0.5 - 0.5 * Math.cos(u * Math.PI);
    phaseRemaining = Math.ceil(inhale - secInCycle);
  } else if (secInCycle < inhale + hold) {
    phase = "hold";
    lungFill = 1;
    phaseRemaining = Math.ceil(inhale + hold - secInCycle);
  } else {
    phase = "out";
    const u = (secInCycle - inhale - hold) / exhale;
    lungFill = 0.5 + 0.5 * Math.cos(u * Math.PI);
    phaseRemaining = Math.max(1, Math.ceil(cycleLen - secInCycle));
  }

  useEffect(() => {
    if (phase !== lastPhaseRef.current && !finished) {
      lastPhaseRef.current = phase;
      if (!paused) {
        Haptics.impactAsync(
          phase === "in"
            ? Haptics.ImpactFeedbackStyle.Light
            : Haptics.ImpactFeedbackStyle.Soft,
        ).catch(() => {});
      }
    }
  }, [phase, paused, finished]);

  const phaseColor =
    phase === "in" ? "#7af1c7" : phase === "hold" ? "#F5B94C" : "#8cc6ff";
  const phaseLabel =
    finished
      ? "All done"
      : phase === "in"
        ? "In"
        : phase === "hold"
          ? "Hold"
          : "Out";
  const subtitle =
    phase === "in"
      ? "Breathe in slowly through your nose."
      : phase === "hold"
        ? "Keep the air in. Shoulders soft"
        : "Slowly out. Let your shoulders drop.";

  // 3-arc outer ring geometry
  const ringSize = 266;
  const c = ringSize / 2;
  const r = 120;
  const gap = 8;
  const inEnd = (inhale / cycleLen) * 360 - gap / 2;
  const holdStart = (inhale / cycleLen) * 360 + gap / 2;
  const holdEnd = ((inhale + hold) / cycleLen) * 360 - gap / 2;
  const outStart = ((inhale + hold) / cycleLen) * 360 + gap / 2;
  const outEnd = 360 - gap / 2;

  const inProgress = Math.min(1, secInCycle / inhale);
  const holdProgress = Math.max(0, Math.min(1, (secInCycle - inhale) / hold));
  const outProgress = Math.max(0, Math.min(1, (secInCycle - inhale - hold) / exhale));

  // Cosine 3-segment breathing wave
  const waveW = 300;
  const waveY = (tSec: number) => {
    const base = 44;
    const top = 12;
    if (tSec <= inhale) {
      const u = tSec / inhale;
      return base - (base - top) * (0.5 - 0.5 * Math.cos(u * Math.PI));
    }
    if (tSec <= inhale + hold) return top;
    const u = Math.min(1, (tSec - inhale - hold) / exhale);
    return top + (base - top) * (0.5 - 0.5 * Math.cos(u * Math.PI));
  };
  const segPath = (fromSec: number, toSec: number) => {
    const pts = 18;
    let d = "";
    for (let i = 0; i <= pts; i++) {
      const s = fromSec + ((toSec - fromSec) * i) / pts;
      const x = 6 + (s / cycleLen) * (waveW - 12);
      const y = waveY(s);
      d += i === 0 ? `M ${x.toFixed(1)} ${y.toFixed(1)}` : ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    return d;
  };
  const dotX = 6 + (secInCycle / cycleLen) * (waveW - 12);
  const dotY = waveY(secInCycle);
  const timeLeft = Math.max(0, Math.ceil(totalSec - elapsedSec));

  return (
    <Animated.View entering={FadeIn.duration(220)} style={styles.flex}>
      <StepHeader
        stepIndex={stepIndex}
        totalSteps={totalSteps}
        completedIndices={completedIndices}
        p={p}
        onClose={onRequestLeave}
      />

      <View style={styles.breathBody}>
        {/* 3 Top Phase Pills (In / Hold / Out) */}
        <View style={styles.phasePillsRow}>
          {[
            {
              key: "in" as BreathPhaseKind,
              title: "In",
              sec: `${inhale} seconds`,
              bg: "#7af1c7",
              ink: "#06261B",
            },
            {
              key: "hold" as BreathPhaseKind,
              title: "Hold",
              sec: `${hold} seconds`,
              bg: "#F5B94C",
              ink: "#231904",
            },
            {
              key: "out" as BreathPhaseKind,
              title: "Out",
              sec: `${exhale} seconds`,
              bg: "#8cc6ff",
              ink: "#091E36",
            },
          ].map((pill) => {
            const active = !finished && phase === pill.key;
            return (
              <View
                key={pill.key}
                style={[
                  styles.phasePillBox,
                  {
                    backgroundColor: active ? pill.bg : p.card,
                    borderColor: active ? pill.bg : p.cardBorder,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.phasePillTitle,
                    { color: active ? pill.ink : p.textPrimary },
                  ]}
                >
                  {pill.title}
                </Text>
                <Text
                  style={[
                    styles.phasePillSec,
                    { color: active ? pill.ink : p.textSecondary },
                  ]}
                >
                  {pill.sec}
                </Text>
              </View>
            );
          })}
        </View>

        {/* 3-Arc Ring + Animated Cross-Legged Lung Figure */}
        <View style={[styles.figureRingStage, { width: ringSize, height: ringSize }]}>
          <Svg width={ringSize} height={ringSize} style={StyleSheet.absoluteFill}>
            <Circle
              cx={c}
              cy={c}
              r={r - 12}
              fill={p.isDark ? "rgba(29,29,66,0.62)" : "rgba(82,67,240,0.06)"}
            />
            {/* Background tracks */}
            <Path d={describeArc(c, c, r, gap / 2, inEnd)} stroke={p.track} strokeWidth={8} strokeLinecap="round" fill="none" />
            <Path d={describeArc(c, c, r, holdStart, holdEnd)} stroke={p.track} strokeWidth={8} strokeLinecap="round" fill="none" />
            <Path d={describeArc(c, c, r, outStart, outEnd)} stroke={p.track} strokeWidth={8} strokeLinecap="round" fill="none" />
            {/* Active fills */}
            {inProgress > 0.01 && (
              <Path
                d={describeArc(c, c, r, gap / 2, gap / 2 + (inEnd - gap / 2) * inProgress)}
                stroke="#7af1c7"
                strokeWidth={8}
                strokeLinecap="round"
                fill="none"
              />
            )}
            {holdProgress > 0.01 && (
              <Path
                d={describeArc(c, c, r, holdStart, holdStart + (holdEnd - holdStart) * holdProgress)}
                stroke="#F5B94C"
                strokeWidth={8}
                strokeLinecap="round"
                fill="none"
              />
            )}
            {outProgress > 0.01 && (
              <Path
                d={describeArc(c, c, r, outStart, outStart + (outEnd - outStart) * outProgress)}
                stroke="#8cc6ff"
                strokeWidth={8}
                strokeLinecap="round"
                fill="none"
              />
            )}
          </Svg>

          <BreathFigure size={198} phase={phase} fill={lungFill} paused={paused || finished} />
        </View>

        {/* Big Phase Countdown Inline ("Hold 3") */}
        <View style={styles.inlinePhaseRow}>
          <Text style={[styles.phaseLabelInline, { color: phaseColor }]}>
            {phaseLabel}
          </Text>
          {!finished && (
            <Text style={[styles.phaseCountBig, { color: p.textPrimary }]}>
              {Math.max(1, phaseRemaining)}
            </Text>
          )}
        </View>

        <Text style={[styles.stepSubtitle, { color: p.textSecondary, textAlign: "center" }]}>
          {subtitle}
        </Text>

        {/* Round Dots + Round X of Y */}
        <View style={styles.roundDotsRow}>
          <View style={styles.dotsCluster}>
            {Array.from({ length: totalCycles }).map((_, idx) => (
              <View
                key={idx}
                style={[
                  styles.roundDot,
                  {
                    backgroundColor:
                      idx < cycleIdx
                        ? "#7af1c7"
                        : idx === cycleIdx
                          ? p.textPrimary
                          : p.track,
                  },
                ]}
              />
            ))}
          </View>
          <Text style={[styles.roundText, { color: p.textSecondary }]}>
            Round {Math.min(totalCycles, cycleIdx + 1)} of {totalCycles}
          </Text>
        </View>
      </View>

      {/* Bottom Controls */}
      <View
        style={[
          styles.stepFooter,
          { paddingBottom: Math.max(insets.bottom, 18) + 12 },
        ]}
      >
        <View style={styles.dualBtnRow}>
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              if (finished) {
                setElapsedMs(0);
                setPaused(false);
              } else {
                setPaused((v) => !v);
              }
            }}
            style={({ pressed }) => [
              styles.dualBtn,
              {
                backgroundColor: p.card,
                borderColor: p.cardBorder,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <Text style={[styles.dualBtnText, { color: p.textPrimary }]}>
              {finished ? "Breathe again" : paused ? "Resume" : "Pause"}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              if (finished) {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
                onComplete();
              } else {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                onSkip();
              }
            }}
            style={({ pressed }) => [
              styles.dualBtn,
              {
                backgroundColor: finished ? p.mintSolid : p.card,
                borderColor: finished ? p.mintSolid : p.cardBorder,
                opacity: pressed ? 0.88 : 1,
              },
            ]}
          >
            <Text
              style={[
                styles.dualBtnText,
                { color: finished ? p.mintTextOnSolid : p.textPrimary },
              ]}
            >
              {finished ? "Next" : "Skip step"}
            </Text>
          </Pressable>
        </View>
      </View>
    </Animated.View>
  );
}

// ─── 2. Reps Step: Pushups & Squats (Screens 7 & 8) ───────────

export function RepsStepView({
  step,
  stepIndex,
  totalSteps,
  completedIndices,
  p,
  onComplete,
  onSkip,
  onRequestLeave,
}: {
  step: UrgePlanStep;
  stepIndex: number;
  totalSteps: number;
  completedIndices: number[];
  p: UrgePalette;
  onComplete: (repsCompleted: number) => void;
  onSkip: () => void;
  onRequestLeave: () => void;
}) {
  const insets = useSafeAreaInsets();
  const targetReps = step.targetReps ?? 10;
  const move = step.kind === "squats" ? "squats" : "pushups";

  const [reps, setReps] = useState(0);
  const [autoCountOn, setAutoCountOn] = useState(false);
  const [manualMode, setManualMode] = useState(false);
  const [paused, setPaused] = useState(false);
  const [goingDown, setGoingDown] = useState(true);
  const ringPulse = useSharedValue(1);
  const done = reps >= targetReps;

  // Rhythm pacing cue synced to athlete figure (+ auto-counts reps when in guided mode)
  useEffect(() => {
    if (done || paused) return;
    const halfPeriod = move === "pushups" ? 1300 : 1450;
    const t = setInterval(() => {
      setGoingDown((prevDown) => {
        // Complete a rep when transitioning from Up -> Down (after finishing Up phase)
        if (!prevDown && !manualMode) {
          incrementRep.current();
        }
        return !prevDown;
      });
    }, halfPeriod);
    return () => clearInterval(t);
  }, [move, done, paused, manualMode]);

  const incrementRep = useRef<() => void>(() => {});
  incrementRep.current = () => {
    setReps((prev) => {
      if (prev >= targetReps) return prev;
      const next = prev + 1;
      ringPulse.value = withSequence(
        withSpring(1.045, { damping: 10, stiffness: 320 }),
        withSpring(1, { damping: 12, stiffness: 220 }),
      );
      if (next >= targetReps) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      } else {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      }
      return next;
    });
  };

  // Beta Accelerometer auto-rep detector
  useEffect(() => {
    if (!autoCountOn || done) return;
    if (Platform.OS === "web") {
      setAutoCountOn(false);
      Alert.alert(
        "Auto-count (beta)",
        "Motion sensors are not available on web. Tap the button after each rep.",
      );
      return;
    }

    let sub: { remove: () => void } | null = null;
    let active = true;
    let wasDip = false;
    let lastRepTs = 0;

    (async () => {
      try {
        const { Accelerometer } = await import("expo-sensors");
        const avail = await Accelerometer.isAvailableAsync();
        if (!avail) {
          if (active) {
            setAutoCountOn(false);
            Alert.alert(
              "Auto-count (beta)",
              "Motion sensor is unavailable on this device. Tap after each rep instead.",
            );
          }
          return;
        }
        Accelerometer.setUpdateInterval(120);
        sub = Accelerometer.addListener(({ x, y, z }) => {
          if (!active) return;
          const mag = Math.sqrt(x * x + y * y + z * z);
          const now = Date.now();
          if (mag < 0.84) {
            wasDip = true;
          } else if (wasDip && mag > 1.16 && now - lastRepTs > 950) {
            wasDip = false;
            lastRepTs = now;
            incrementRep.current();
          }
        });
      } catch {
        if (active) setAutoCountOn(false);
      }
    })();

    return () => {
      active = false;
      sub?.remove();
    };
  }, [autoCountOn, done]);

  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: ringPulse.value }],
  }));

  // Segmented n-arc ring around AthleteFigure
  const ringSize = 258;
  const cx = ringSize / 2;
  const r = 116;
  const segSpan = 360 / targetReps;
  const gapDeg = targetReps > 12 ? 6.5 : 8.5;

  const segments = useMemo(
    () =>
      Array.from({ length: targetReps }).map((_, i) => ({
        idx: i,
        d: describeArc(
          cx,
          cx,
          r,
          i * segSpan + gapDeg / 2,
          (i + 1) * segSpan - gapDeg / 2,
        ),
      })),
    [targetReps, segSpan, gapDeg, cx, r],
  );

  const pacingLabel = done
    ? "All reps done"
    : goingDown
      ? step.downCue ?? "Down, breathe in"
      : step.upCue ?? "Up, breathe out";

  return (
    <Animated.View entering={FadeIn.duration(220)} style={styles.flex}>
      <StepHeader
        stepIndex={stepIndex}
        totalSteps={totalSteps}
        completedIndices={completedIndices}
        p={p}
        onClose={onRequestLeave}
      />

      <View style={styles.repsBody}>
        <View style={styles.titleCenter}>
          <Text style={[styles.stepBigTitle, { color: p.textPrimary }]}>
            {step.title}
          </Text>
          <Text style={[styles.stepSubtitle, { color: p.textSecondary }]}>
            Move with the figure
          </Text>
        </View>

        {/* Segmented Ring + Down/Up Badge + Animated Character */}
        <Animated.View
          style={[
            styles.figureRingStage,
            { width: ringSize, height: ringSize },
            pulseStyle,
          ]}
        >
          <Svg width={ringSize} height={ringSize} style={StyleSheet.absoluteFill}>
            <Circle
              cx={cx}
              cy={cx}
              r={r - 12}
              fill={p.isDark ? "rgba(29,29,66,0.58)" : "rgba(82,67,240,0.05)"}
            />
            {segments.map((seg) => (
              <Path
                key={seg.idx}
                d={seg.d}
                stroke={seg.idx < reps ? "#7af1c7" : p.track}
                strokeWidth={9}
                strokeLinecap="round"
                fill="none"
              />
            ))}
          </Svg>

          {/* Down / Up pill inside top of ring */}
          {!done && (
            <View
              style={[
                styles.ringCuePill,
                {
                  backgroundColor: p.card,
                  borderColor: p.cardBorder,
                },
              ]}
            >
              <Text style={[styles.ringCueText, { color: p.textPrimary }]}>
                {paused ? "Paused" : goingDown ? "Down" : "Up"}
              </Text>
            </View>
          )}

          <AthleteFigure move={move} size={184} paused={done || paused} />
        </Animated.View>

        {/* Big Inline Rep Counter ("7 of 10") */}
        <View style={styles.inlineRepRow}>
          <Text style={[styles.repCountBig, { color: p.textPrimary }]}>
            {reps}
          </Text>
          <Text style={[styles.repCountOf, { color: p.textSecondary }]}>
            {" "}
            of {targetReps}
          </Text>
        </View>

        <Text
          style={[
            styles.stepSubtitle,
            { color: p.textSecondary, textAlign: "center" },
          ]}
        >
          {move === "pushups"
            ? "Too hard? Put your knees down"
            : step.hintText}
        </Text>
      </View>

      {/* Bottom Controls matching screenshot: Pause / Count rep + Count myself | Skip step */}
      <View
        style={[
          styles.stepFooter,
          { paddingBottom: Math.max(insets.bottom, 18) + 12 },
        ]}
      >
        <Pressable
          onPress={() => {
            if (done) {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
              onComplete(reps);
            } else if (manualMode) {
              incrementRep.current();
            } else {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              setPaused((v) => !v);
            }
          }}
          style={({ pressed }) => [
            styles.primaryBtn,
            {
              backgroundColor: done || manualMode ? p.mintSolid : p.card,
              borderWidth: done || manualMode ? 0 : 1,
              borderColor: p.cardBorder,
              opacity: pressed ? 0.9 : 1,
            },
          ]}
        >
          <Text
            style={[
              styles.primaryBtnText,
              {
                color:
                  done || manualMode ? p.mintTextOnSolid : p.textPrimary,
              },
            ]}
          >
            {done
              ? "Done, next"
              : manualMode
                ? "Tap to count rep"
                : paused
                  ? "Resume"
                  : "Pause"}
          </Text>
        </Pressable>

        <View style={styles.repsBottomLinksRow}>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setManualMode((m) => !m);
            }}
            hitSlop={10}
          >
            <Text style={[styles.skipLinkText, { color: p.textSecondary }]}>
              {manualMode ? "Auto pace" : "Count myself"}
            </Text>
          </Pressable>

          <Pressable onPress={onSkip} hitSlop={10}>
            <Text style={[styles.skipLinkText, { color: p.textSecondary }]}>
              Skip step
            </Text>
          </Pressable>
        </View>
      </View>
    </Animated.View>
  );
}

// ─── 3. Namaz Step (Screen 9: Mihrab + 8 postures + 2 rakat bar) ─

export function NamazStepView({
  step,
  stepIndex,
  totalSteps,
  completedIndices,
  p,
  onComplete,
  onSkip,
  onRequestLeave,
}: {
  step: UrgePlanStep;
  stepIndex: number;
  totalSteps: number;
  completedIndices: number[];
  p: UrgePalette;
  onComplete: () => void;
  onSkip: () => void;
  onRequestLeave: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [info, setInfo] = useState<{
    posture: NamazPosture;
    rakat: 1 | 2;
    rakatIdx: number;
    rakatTotal: number;
  }>({
    posture: { id: "qiyam", label: "Qiyam", cue: "Al-Fatiha, then a surah", hip: [0,0], shoulder: [0,0], head: [0,0], knee: [0,0], foot: [0,0], elbow: [0,0], hand: [0,0] },
    rakat: 1,
    rakatIdx: 0,
    rakatTotal: 6,
  });

  return (
    <Animated.View entering={FadeIn.duration(220)} style={styles.flex}>
      <StepHeader
        stepIndex={stepIndex}
        totalSteps={totalSteps}
        completedIndices={completedIndices}
        p={p}
        onClose={onRequestLeave}
      />

      <View style={styles.namazBody}>
        <Text style={[styles.stepBigTitle, { color: p.textPrimary }]}>
          {step.title}
        </Text>

        <View style={styles.namazFigureWrap}>
          <PrayerFigure size={276} onStepChange={setInfo} />
        </View>

        <View style={styles.postureBlock}>
          <Text style={[styles.postureTitle, { color: p.textPrimary }]}>
            {info.posture.label}
          </Text>
          <Text style={[styles.postureCue, { color: p.textSecondary }]}>
            {info.posture.cue}
          </Text>
        </View>

        {/* Rakat X of 2 Segmented Track */}
        <View style={styles.rakatRow}>
          <Text style={[styles.rakatLabel, { color: p.textSecondary }]}>
            Rakat {info.rakat} of 2
          </Text>
          <View style={styles.rakatBars}>
            {Array.from({ length: info.rakatTotal }).map((_, i) => (
              <View
                key={i}
                style={[
                  styles.rakatBar,
                  {
                    backgroundColor:
                      i < info.rakatIdx
                        ? p.mintDoneCheck
                        : i === info.rakatIdx
                          ? p.indigo
                          : p.track,
                  },
                ]}
              />
            ))}
          </View>
        </View>

        <View
          style={[
            styles.hintCard,
            { backgroundColor: p.card, borderColor: p.cardBorder },
          ]}
        >
          <Text style={[styles.hintText, { color: p.textPrimary }]}>
            {step.hintText ??
              "Put the phone down and pray at your own pace. This loop is only a guide."}
          </Text>
        </View>
      </View>

      <View
        style={[
          styles.stepFooter,
          { paddingBottom: Math.max(insets.bottom, 18) + 12 },
        ]}
      >
        <Pressable
          onPress={() => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
            onComplete();
          }}
          style={({ pressed }) => [
            styles.primaryBtn,
            { backgroundColor: p.mintSolid, opacity: pressed ? 0.9 : 1 },
          ]}
        >
          <Text style={[styles.primaryBtnText, { color: p.mintTextOnSolid }]}>
            I've prayed 2 rakat
          </Text>
        </Pressable>

        <Pressable onPress={onSkip} style={styles.skipLink} hitSlop={8}>
          <Text style={[styles.skipLinkText, { color: p.textSecondary }]}>
            Skip this step
          </Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}

// ─── 4. Timer Step: Walk (animated) + Call / Wudu / Ground / Dhikr (orb) ─

export function TimerStepView({
  step,
  stepIndex,
  totalSteps,
  completedIndices,
  contact,
  p,
  onCall,
  onComplete,
  onSkip,
  onRequestLeave,
}: {
  step: UrgePlanStep;
  stepIndex: number;
  totalSteps: number;
  completedIndices: number[];
  contact: UrgeSupportContact;
  p: UrgePalette;
  onCall?: () => void;
  onComplete: () => void;
  onSkip: () => void;
  onRequestLeave: () => void;
}) {
  const insets = useSafeAreaInsets();
  const isWalk = step.kind === "walk";
  const isCall = step.kind === "call";
  const totalSec = step.durationSeconds;

  const [remaining, setRemaining] = useState(totalSec);
  const [called, setCalled] = useState(false);

  const ripple = useSharedValue(1);
  useEffect(() => {
    if (isWalk) return;
    ripple.value = withRepeat(
      withSequence(
        withTiming(1.18, { duration: 1900, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.95, { duration: 1900, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      true,
    );
  }, [isWalk, ripple]);

  useEffect(() => {
    const t = setInterval(() => {
      setRemaining((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(t);
  }, []);

  const rippleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: ripple.value }],
  }));

  const progress = totalSec > 0 ? (totalSec - remaining) / totalSec : 0;
  const ringSize = 258;
  const stroke = 10;
  const r = (ringSize - stroke) / 2 - 6;
  const circumference = 2 * Math.PI * r;
  const dashOffset = circumference * (1 - progress);
  const firstName = contact.name.split(" ")[0] || "Ramzan";

  const primaryLabel = isCall
    ? called
      ? "We talked"
      : `Call ${firstName}`
    : "I'm done";

  return (
    <Animated.View entering={FadeIn.duration(220)} style={styles.flex}>
      <StepHeader
        stepIndex={stepIndex}
        totalSteps={totalSteps}
        completedIndices={completedIndices}
        p={p}
        onClose={onRequestLeave}
      />

      <View style={styles.timerBody}>
        <View style={styles.titleCenter}>
          <Text style={[styles.stepBigTitle, { color: p.textPrimary }]}>
            {step.title}
          </Text>
          <Text style={[styles.stepSubtitle, { color: p.textSecondary }]}>
            {step.shortSubtitle}
          </Text>
        </View>

        {isWalk ? (
          <View style={[styles.figureRingStage, { width: ringSize, height: ringSize }]}>
            <Svg width={ringSize} height={ringSize} style={StyleSheet.absoluteFill}>
              <Circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={r}
                stroke={p.track}
                strokeWidth={stroke}
                fill="none"
              />
              <Circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={r}
                stroke="#7af1c7"
                strokeWidth={stroke}
                fill="none"
                strokeLinecap="round"
                strokeDasharray={`${circumference} ${circumference}`}
                strokeDashoffset={dashOffset}
                transform={`rotate(-90 ${ringSize / 2} ${ringSize / 2})`}
              />
            </Svg>
            <AthleteFigure move="walk" size={184} />
          </View>
        ) : (
          <View style={styles.orbTimerStage}>
            <Animated.View
              style={[
                styles.orbRippleOuter,
                { borderColor: p.indigoSoftBorder },
                rippleStyle,
              ]}
            />
            <Animated.View
              style={[
                styles.orbRippleInner,
                { borderColor: p.indigoSoftBorder },
                rippleStyle,
              ]}
            />
            <View style={styles.purpleOrb}>
              <Svg width={118} height={118} viewBox="0 0 118 118">
                <Defs>
                  <RadialGradient id="timerOrbGrad" cx="35%" cy="28%" r="72%">
                    <Stop offset="0%" stopColor={p.orbIndigoStart} stopOpacity="1" />
                    <Stop offset="100%" stopColor={p.orbIndigoEnd} stopOpacity="1" />
                  </RadialGradient>
                </Defs>
                <Circle cx={59} cy={59} r={58} fill="url(#timerOrbGrad)" />
              </Svg>
              <View style={styles.purpleOrbIcon}>
                <UrgeStepIcon step={step} size={42} color="#FFFFFF" />
              </View>
            </View>
          </View>
        )}

        <Text style={[styles.timerBig, { color: p.textPrimary }]}>
          {formatTimerMMSS(remaining)}
        </Text>

        {!!step.timerTip && (
          <View
            style={[
              styles.hintCard,
              { backgroundColor: p.card, borderColor: p.cardBorder },
            ]}
          >
            <Text style={[styles.hintText, { color: p.textPrimary }]}>
              {step.timerTip}
            </Text>
          </View>
        )}
      </View>

      <View
        style={[
          styles.stepFooter,
          { paddingBottom: Math.max(insets.bottom, 18) + 12 },
        ]}
      >
        <Pressable
          onPress={() => {
            if (isCall && !called) {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              setCalled(true);
              onCall?.();
            } else {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
              onComplete();
            }
          }}
          style={({ pressed }) => [
            styles.primaryBtn,
            isCall && !called ? styles.btnWithIcon : undefined,
            { backgroundColor: p.mintSolid, opacity: pressed ? 0.9 : 1 },
          ]}
        >
          {isCall && !called && (
            <Ionicons name="call" size={20} color={p.mintTextOnSolid} />
          )}
          <Text style={[styles.primaryBtnText, { color: p.mintTextOnSolid }]}>
            {primaryLabel}
          </Text>
        </Pressable>

        <Pressable onPress={onSkip} style={styles.skipLink} hitSlop={8}>
          <Text style={[styles.skipLinkText, { color: p.textSecondary }]}>
            Skip this step
          </Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  headerWrap: {
    paddingHorizontal: 20,
    gap: 12,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  stepCounter: {
    fontSize: 15.5,
    fontWeight: "700",
  },
  titleCenter: {
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
  },
  stepBigTitle: {
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: -0.5,
    textAlign: "center",
  },
  stepSubtitle: {
    fontSize: 14.5,
    lineHeight: 20,
    textAlign: "center",
  },

  // Breathing
  breathBody: {
    flex: 1,
    alignItems: "center",
    justifyContent: "space-evenly",
    paddingHorizontal: 20,
  },
  figureRingStage: {
    alignItems: "center",
    justifyContent: "center",
  },
  inlinePhaseRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 10,
  },
  phaseCountBig: {
    fontSize: 52,
    fontWeight: "800",
    lineHeight: 56,
    fontVariant: ["tabular-nums"],
  },
  phaseLabelInline: {
    fontSize: 24,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  waveCard: {
    width: "100%",
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 13,
    gap: 6,
  },
  waveTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  waveTopLabel: {
    fontSize: 13.5,
    fontWeight: "700",
  },
  waveTopTime: {
    fontSize: 13.5,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  waveLegendRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 4,
  },
  waveLegend: {
    fontSize: 12.5,
  },

  // Pushups & Squats
  repsBody: {
    flex: 1,
    alignItems: "center",
    justifyContent: "space-evenly",
    paddingHorizontal: 20,
  },
  inlineRepRow: {
    flexDirection: "row",
    alignItems: "baseline",
  },
  repCountBig: {
    fontSize: 58,
    fontWeight: "800",
    lineHeight: 62,
    fontVariant: ["tabular-nums"],
  },
  repCountOf: {
    fontSize: 18,
    fontWeight: "700",
  },
  pillPairRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  metaChipBtn: {
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  metaChipText: {
    fontSize: 13.5,
    fontWeight: "700",
  },

  // Namaz
  namazBody: {
    flex: 1,
    alignItems: "center",
    justifyContent: "space-evenly",
    paddingHorizontal: 20,
  },
  namazFigureWrap: {
    alignItems: "center",
    justifyContent: "center",
  },
  postureBlock: {
    alignItems: "center",
    gap: 3,
  },
  postureTitle: {
    fontSize: 24,
    fontWeight: "800",
  },
  postureCue: {
    fontSize: 14.5,
    fontWeight: "500",
  },
  rakatRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  rakatLabel: {
    fontSize: 13.5,
    fontWeight: "700",
    minWidth: 74,
  },
  rakatBars: {
    flex: 1,
    flexDirection: "row",
    gap: 6,
  },
  rakatBar: {
    flex: 1,
    height: 6,
    borderRadius: 3,
  },

  // Timer
  timerBody: {
    flex: 1,
    alignItems: "center",
    justifyContent: "space-evenly",
    paddingHorizontal: 20,
  },
  orbTimerStage: {
    width: 224,
    height: 224,
    alignItems: "center",
    justifyContent: "center",
  },
  orbRippleOuter: {
    position: "absolute",
    width: 214,
    height: 214,
    borderRadius: 107,
    borderWidth: 1.5,
    opacity: 0.45,
  },
  orbRippleInner: {
    position: "absolute",
    width: 168,
    height: 168,
    borderRadius: 84,
    borderWidth: 1.5,
    opacity: 0.72,
  },
  purpleOrb: {
    width: 118,
    height: 118,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#6a5cf5",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.45,
    shadowRadius: 24,
    elevation: 10,
  },
  purpleOrbIcon: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  timerBig: {
    fontSize: 52,
    fontWeight: "800",
    lineHeight: 56,
    fontVariant: ["tabular-nums"],
  },

  // Shared Hint & Footer
  hintCard: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 1,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  hintText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
  },
  stepFooter: {
    paddingHorizontal: 20,
    gap: 10,
  },
  dualBtnRow: {
    flexDirection: "row",
    gap: 12,
  },
  dualBtn: {
    flex: 1,
    height: 54,
    borderRadius: 27,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  dualBtnText: {
    fontSize: 15.5,
    fontWeight: "700",
  },
  primaryBtn: {
    height: 58,
    borderRadius: 29,
    alignItems: "center",
    justifyContent: "center",
  },
  btnWithIcon: {
    flexDirection: "row",
    gap: 8,
  },
  primaryBtnText: {
    fontSize: 16.5,
    fontWeight: "800",
  },
  skipLink: {
    alignItems: "center",
    paddingVertical: 8,
  },
  skipLinkText: {
    fontSize: 14.5,
    fontWeight: "600",
  },
  phasePillsRow: {
    flexDirection: "row",
    gap: 10,
    width: "100%",
    paddingHorizontal: 6,
  },
  phasePillBox: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 10,
    alignItems: "center",
    gap: 2,
  },
  phasePillTitle: {
    fontSize: 14,
    fontWeight: "800",
  },
  phasePillSec: {
    fontSize: 11.5,
    fontWeight: "600",
  },
  roundDotsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    marginTop: 6,
  },
  dotsCluster: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  roundDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  roundText: {
    fontSize: 13,
    fontWeight: "600",
  },
  ringCuePill: {
    position: "absolute",
    top: 28,
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    zIndex: 2,
  },
  ringCueText: {
    fontSize: 12.5,
    fontWeight: "700",
  },
  repsBottomLinksRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
});
