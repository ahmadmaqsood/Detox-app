import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";

import { AthleteFigure } from "@/components/urge/figures/AthleteFigure";
import { BreathFigure } from "@/components/urge/figures/BreathFigure";
import { PrayerFigure } from "@/components/urge/figures/PrayerFigure";
import { HowItWorksView } from "@/components/urge/HowItWorksView";
import { IntensitySlider } from "@/components/urge/IntensitySlider";
import { LeaveUrgeSheet } from "@/components/urge/LeaveUrgeSheet";
import { RecheckView } from "@/components/urge/RecheckView";
import { StepProgressBar } from "@/components/urge/StepProgressBar";
import { UrgeResistedView } from "@/components/urge/UrgeResistedView";
import {
  BreathingStepView,
  NamazStepView,
  RepsStepView,
  TimerStepView,
  UrgeStepIcon,
} from "@/components/urge/UrgeSteps";
import { UrgeWaveCard } from "@/components/urge/UrgeWaveCard";
import { UrgeBackdrop, useUrgePalette } from "@/components/urge/urgeTheme";
import { todayISO } from "@/lib/dateUtils";
import { getCurrentFirebaseUser } from "@/lib/firebase";
import { syncFirestoreAchievements } from "@/lib/firestoreAchievements";
import {
  addExerciseEntry,
  getUrgeLogs,
  getUrgeSessions,
  logUrge,
  recordDailyInterventionAction,
  saveUrgeSession,
} from "@/lib/firestoreDatabase";
import {
  analyzeUrgePattern,
  buildSmartUrgePlan,
  computeDynamicXp,
  detectDefaultTriggers,
  estimateRemainingMinutes,
  estimateUrgeStrength,
  TRIGGER_LABEL_MAP,
  URGE_TRIGGERS,
  type RecheckDecision,
  type UrgePlanStep,
} from "@/lib/urgeModeEngine";
import {
  callSupportContact,
  DEFAULT_SUPPORT_CONTACT,
  getLocalUrgeLogs,
  getLocalUrgeSessions,
  getSupportContact,
  getUrgeReminderPref,
  mergeUrgeLogs,
  mergeUrgeSessions,
  saveLocalUrgeSession,
  scheduleUrgeGentleReminder,
} from "@/lib/urgeSupportService";
import type {
  Mode,
  UrgeLog,
  UrgeRecheckEntry,
  UrgeSessionRecord,
  UrgeStepLogEntry,
  UrgeSupportContact,
  UrgeTriggerKey,
} from "@/lib/types";
import { useFocusLock } from "@/store/FocusContext";
import { useMode } from "@/store/ModeContext";

type Stage =
  | "intro"
  | "checkin"
  | "protocol"
  | "how_it_works"
  | "step"
  | "recheck"
  | "resisted";

const LOCATION_MODES: { value: Mode; label: string }[] = [
  { value: "home", label: "Home" },
  { value: "hostel", label: "Hostel" },
  { value: "office", label: "Office" },
  { value: "travel", label: "Travel" },
];

const PLAN_SLOT_COUNT = 7;

function formatLiveClock(date: Date): string {
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export default function UrgeModeScreen() {
  const p = useUrgePalette();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { mode: currentMode } = useMode();
  const { focusLock, setFocusLock } = useFocusLock();

  // Stage state machine
  const [stage, setStage] = useState<Stage>("intro");
  const [activeStepIdx, setActiveStepIdx] = useState<number>(0);
  const [leaveSheetOpen, setLeaveSheetOpen] = useState(false);

  // Live clock & wave timer
  const [nowClock, setNowClock] = useState(() => formatLiveClock(new Date()));
  const [waveElapsedSec, setWaveElapsedSec] = useState(0);
  const sessionIdRef = useRef<number>(Date.now());
  const sessionStartIsoRef = useRef<string>(new Date().toISOString());
  const savedOnceRef = useRef(false);

  // Check-in inputs
  const [triggers, setTriggers] = useState<UrgeTriggerKey[]>(() =>
    detectDefaultTriggers(),
  );
  const [intensity, setIntensity] = useState<number>(() => {
    const h = new Date().getHours();
    return h >= 22 || h < 5 ? 8 : 6;
  });
  const [location, setLocation] = useState<Mode>(currentMode);

  // Backend hydrated state
  const [supportContact, setSupportContact] = useState<UrgeSupportContact>(
    DEFAULT_SUPPORT_CONTACT,
  );
  const [pastLogs, setPastLogs] = useState<UrgeLog[]>([]);
  const [pastSessions, setPastSessions] = useState<UrgeSessionRecord[]>([]);
  const [reminderEnabled, setReminderEnabled] = useState(false);

  // Active mutable plan (frozen once user taps "Build my plan", can grow via Re-check escalation)
  const [activePlanSteps, setActivePlanSteps] = useState<UrgePlanStep[]>([]);
  const [sparePool, setSparePool] = useState<UrgePlanStep[]>([]);

  // Session progress tracking
  const [completedStepIds, setCompletedStepIds] = useState<string[]>([]);
  const [skippedStepIds, setSkippedStepIds] = useState<string[]>([]);
  const [stepLogs, setStepLogs] = useState<UrgeStepLogEntry[]>([]);
  const [rechecks, setRechecks] = useState<UrgeRecheckEntry[]>([]);
  const [lastCompletedStep, setLastCompletedStep] = useState<UrgePlanStep | null>(
    null,
  );
  const [reportedStrength, setReportedStrength] = useState<number | null>(null);
  const [helpedMost, setHelpedMost] = useState<string[]>([]);
  const [focusLockUsed, setFocusLockUsed] = useState(false);
  const [supportCalled, setSupportCalled] = useState(false);
  const [supportNotified, setSupportNotified] = useState(false);
  const [finalElapsedSec, setFinalElapsedSec] = useState(0);
  const [savingDone, setSavingDone] = useState(false);

  // Hydrate contact, reminder pref, and historical urge data
  useEffect(() => {
    let active = true;
    (async () => {
      const [
        contact,
        remPref,
        localLogs,
        localSessions,
        remoteLogs,
        remoteSessions,
      ] = await Promise.all([
        getSupportContact().catch(() => DEFAULT_SUPPORT_CONTACT),
        getUrgeReminderPref().catch(() => null),
        getLocalUrgeLogs(),
        getLocalUrgeSessions(),
        getCurrentFirebaseUser()
          ? getUrgeLogs(120).catch(() => [])
          : Promise.resolve([]),
        getCurrentFirebaseUser()
          ? getUrgeSessions(60).catch(() => [])
          : Promise.resolve([]),
      ]);
      if (!active) return;
      setSupportContact(contact);
      if (remPref) setReminderEnabled(remPref.enabled);
      setPastLogs(mergeUrgeLogs(remoteLogs, localLogs));
      setPastSessions(mergeUrgeSessions(remoteSessions, localSessions));
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const t = setInterval(
      () => setNowClock(formatLiveClock(new Date())),
      15_000,
    );
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const ticking =
      stage === "protocol" || stage === "step" || stage === "recheck";
    if (!ticking) return;
    const t = setInterval(() => setWaveElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [stage]);

  // Live preview plan during Check-in
  const previewPlan = useMemo(
    () =>
      buildSmartUrgePlan({
        triggers,
        intensity,
        location,
        supportContact,
        pastSessions,
      }),
    [triggers, intensity, location, supportContact, pastSessions],
  );

  // Active plan steps once built
  const planSteps =
    activePlanSteps.length > 0 ? activePlanSteps : previewPlan.steps;

  const insight = useMemo(
    () =>
      analyzeUrgePattern(
        pastLogs,
        pastSessions,
        new Date(sessionStartIsoRef.current),
      ),
    [pastLogs, pastSessions],
  );

  const completedIndices = useMemo(() => {
    const indices: number[] = [];
    planSteps.forEach((st, idx) => {
      if (completedStepIds.includes(st.id)) indices.push(idx);
    });
    return indices;
  }, [planSteps, completedStepIds]);

  const firstPendingIdx = useMemo(() => {
    const idx = planSteps.findIndex(
      (st) =>
        !completedStepIds.includes(st.id) && !skippedStepIds.includes(st.id),
    );
    if (idx >= 0) return idx;
    return planSteps.findIndex((st) => !completedStepIds.includes(st.id));
  }, [planSteps, completedStepIds, skippedStepIds]);

  const estimatedStrength = useMemo(
    () =>
      estimateUrgeStrength({
        startIntensity: intensity,
        elapsedSeconds: waveElapsedSec,
        completedCount: completedStepIds.length,
        totalSteps: planSteps.length,
        waveMinutes: previewPlan.waveMinutes,
      }),
    [
      intensity,
      waveElapsedSec,
      completedStepIds.length,
      planSteps.length,
      previewPlan.waveMinutes,
    ],
  );

  const currentStrength = reportedStrength ?? estimatedStrength;

  const remainingMinutes = useMemo(
    () =>
      estimateRemainingMinutes({
        steps: planSteps,
        completedIds: completedStepIds,
      }),
    [planSteps, completedStepIds],
  );

  const xpEarned = useMemo(
    () =>
      computeDynamicXp({
        startIntensity: intensity,
        completedCount: completedStepIds.length,
        totalSteps: planSteps.length,
        elapsedSeconds: finalElapsedSec || waveElapsedSec,
      }),
    [
      intensity,
      completedStepIds.length,
      planSteps.length,
      finalElapsedSec,
      waveElapsedSec,
    ],
  );

  // Android hardware back handler
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (leaveSheetOpen) {
        setLeaveSheetOpen(false);
        return true;
      }
      if (stage === "checkin") {
        setStage("intro");
        return true;
      }
      if (stage === "protocol" || stage === "step" || stage === "recheck") {
        setLeaveSheetOpen(true);
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [stage, leaveSheetOpen]);

  // ─── Persistence ────────────────────────────────────────────

  const buildSessionRecord = useCallback(
    (
      status: UrgeSessionRecord["status"],
      overrideEndIntensity?: number,
      overrideElapsed?: number,
    ): UrgeSessionRecord => {
      const elapsed = overrideElapsed ?? (finalElapsedSec || waveElapsedSec);
      const latestRecheck =
        rechecks.length > 0 ? rechecks[rechecks.length - 1].value : null;
      const endInt =
        overrideEndIntensity ??
        (status === "resisted"
          ? latestRecheck ??
            Math.max(1, Math.min(3, Math.round(intensity * 0.25)))
          : currentStrength);

      return {
        id: sessionIdRef.current,
        startedAt: sessionStartIsoRef.current,
        endedAt: new Date().toISOString(),
        durationSeconds: Math.max(60, elapsed),
        triggers,
        location,
        startIntensity: intensity,
        endIntensity: endInt,
        plannedSteps: planSteps.map((s) => s.title),
        completedSteps: planSteps
          .filter((s) => completedStepIds.includes(s.id))
          .map((s) => s.title),
        skippedSteps: planSteps
          .filter((s) => skippedStepIds.includes(s.id))
          .map((s) => s.title),
        helpedMost,
        focusLockUsed,
        xpEarned:
          status === "resisted"
            ? computeDynamicXp({
                startIntensity: intensity,
                completedCount: completedStepIds.length,
                totalSteps: planSteps.length,
                elapsedSeconds: elapsed,
              })
            : 0,
        status,
        supportContactCalled: supportCalled,
        supportContactNotified: supportNotified,
        planTier: previewPlan.tier,
        rechecks,
        stepLogs,
      };
    },
    [
      finalElapsedSec,
      waveElapsedSec,
      rechecks,
      intensity,
      currentStrength,
      triggers,
      location,
      planSteps,
      completedStepIds,
      skippedStepIds,
      helpedMost,
      focusLockUsed,
      supportCalled,
      supportNotified,
      previewPlan.tier,
      stepLogs,
    ],
  );

  const persistSession = useCallback(
    async (
      status: UrgeSessionRecord["status"],
      overrideEndIntensity?: number,
      overrideElapsed?: number,
    ) => {
      const record = buildSessionRecord(
        status,
        overrideEndIntensity,
        overrideElapsed,
      );
      // Save locally first (fast & offline-safe). Never block UI/navigation on Firestore setDoc,
      // because Firestore promises hang indefinitely while the device is offline.
      await saveLocalUrgeSession(record);
      savedOnceRef.current = true;
      if (getCurrentFirebaseUser()) {
        void saveUrgeSession(record).catch((e) => {
          const msg = String(e?.message ?? "");
          if (!msg.includes("client is offline") && e?.code !== "unavailable") {
            console.warn("Failed to save urge session:", e);
          }
        });
      }
      return record;
    },
    [buildSessionRecord],
  );

  // ─── Actions ────────────────────────────────────────────────

  const toggleTrigger = (key: UrgeTriggerKey) => {
    Haptics.selectionAsync().catch(() => {});
    setTriggers((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const handleBuildPlan = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    sessionIdRef.current = Date.now();
    sessionStartIsoRef.current = new Date().toISOString();
    savedOnceRef.current = false;

    const freshPlan = buildSmartUrgePlan({
      triggers,
      intensity,
      location,
      supportContact,
      pastSessions,
    });
    setActivePlanSteps(freshPlan.steps);
    setSparePool(freshPlan.spare);
    setWaveElapsedSec(0);
    setCompletedStepIds([]);
    setSkippedStepIds([]);
    setStepLogs([]);
    setRechecks([]);
    setReportedStrength(null);
    setLastCompletedStep(null);
    setHelpedMost([]);

    if (getCurrentFirebaseUser()) {
      const triggerTag = triggers.map((k) => TRIGGER_LABEL_MAP[k]).join(", ");
      logUrge({
        intensity,
        triggerTag: triggerTag || "general",
        note: `Urge Mode (${location}) · ${freshPlan.tierTitle}`,
      }).catch(() => {});
    }

    if (freshPlan.recommendFocusLock) {
      setFocusLockUsed(true);
      if (!focusLock) {
        setFocusLock(true).catch(() => {});
      }
    } else {
      setFocusLockUsed(false);
    }

    setStage("protocol");
  };

  const finishToCelebration = useCallback(
    (nextCompletedIds: string[], endVal?: number) => {
      setFinalElapsedSec(waveElapsedSec);
      if (endVal !== undefined) setReportedStrength(endVal);
      const firstDoneStep = planSteps.find((s) =>
        nextCompletedIds.includes(s.id),
      );
      if (firstDoneStep) {
        setHelpedMost((prev) =>
          prev.length > 0 ? prev : [firstDoneStep.reflectionKey],
        );
      }
      setStage("resisted");
    },
    [waveElapsedSec, planSteps],
  );

  const handleCompleteStep = useCallback(
    async (stepId: string, repsCompleted?: number) => {
      const stepObj = planSteps.find((s) => s.id === stepId);
      const nextCompleted = completedStepIds.includes(stepId)
        ? completedStepIds
        : [...completedStepIds, stepId];

      setCompletedStepIds(nextCompleted);
      setSkippedStepIds((prev) => prev.filter((id) => id !== stepId));

      if (stepObj) {
        setStepLogs((prev) => {
          const rest = prev.filter((l) => l.stepId !== stepObj.id);
          return [
            ...rest,
            {
              stepId: stepObj.id,
              kind: stepObj.kind,
              title: stepObj.title,
              durationLabel: stepObj.durationLabel,
              durationSeconds: stepObj.durationSeconds,
              status: "done",
              repsCompleted,
            },
          ];
        });
        setLastCompletedStep(stepObj);

        if (getCurrentFirebaseUser()) {
          recordDailyInterventionAction(stepObj.title, planSteps.length).catch(
            () => {},
          );
          if (
            (stepObj.kind === "pushups" || stepObj.kind === "squats") &&
            repsCompleted &&
            repsCompleted > 0
          ) {
            const label = stepObj.kind === "squats" ? "Squats" : "Pushups";
            addExerciseEntry(todayISO(), label, 2, {
              reps: repsCompleted,
            }).catch(() => {});
          }
        }
      }

      // Mandatory Re-check after every completed step
      setStage("recheck");
    },
    [planSteps, completedStepIds],
  );

  const handleSkipStep = useCallback(
    (stepId: string) => {
      const stepObj = planSteps.find((s) => s.id === stepId);
      const nextSkipped = skippedStepIds.includes(stepId)
        ? skippedStepIds
        : [...skippedStepIds, stepId];
      setSkippedStepIds(nextSkipped);

      if (stepObj) {
        setStepLogs((prev) => {
          const rest = prev.filter((l) => l.stepId !== stepObj.id);
          return [
            ...rest,
            {
              stepId: stepObj.id,
              kind: stepObj.kind,
              title: stepObj.title,
              durationLabel: stepObj.durationLabel,
              durationSeconds: stepObj.durationSeconds,
              status: "skipped",
            },
          ];
        });
      }

      const handledCount = new Set([...completedStepIds, ...nextSkipped]).size;
      if (handledCount >= planSteps.length && completedStepIds.length > 0) {
        finishToCelebration(completedStepIds);
      } else {
        setStage("protocol");
      }
    },
    [planSteps, skippedStepIds, completedStepIds, finishToCelebration],
  );

  const handleRecheckSubmit = useCallback(
    (value: number, decision: RecheckDecision) => {
      setReportedStrength(value);
      setRechecks((prev) => [
        ...prev,
        {
          afterStepId: lastCompletedStep?.id ?? "step",
          afterStepLabel: lastCompletedStep?.title ?? "Step",
          value,
          timestamp: new Date().toISOString(),
        },
      ]);

      if (
        decision.primaryAction === "finish" ||
        decision.primaryAction === "see_result"
      ) {
        finishToCelebration(completedStepIds, value);
        return;
      }

      if (decision.primaryAction === "add_two" && sparePool.length > 0) {
        const added = sparePool.slice(0, 2);
        setActivePlanSteps((prev) => [...prev, ...added]);
        setSparePool((prev) => prev.slice(2));
        setStage("protocol");
        return;
      }

      if (decision.autoAddOneStep && sparePool.length > 0) {
        const [extra, ...rest] = sparePool;
        setActivePlanSteps((prev) => [...prev, extra]);
        setSparePool(rest);
      }

      const handledCount = new Set([...completedStepIds, ...skippedStepIds])
        .size;
      if (handledCount >= planSteps.length && !decision.autoAddOneStep) {
        finishToCelebration(completedStepIds, value);
      } else {
        setStage("protocol");
      }
    },
    [
      lastCompletedStep,
      completedStepIds,
      skippedStepIds,
      sparePool,
      planSteps.length,
      finishToCelebration,
    ],
  );

  const handleToggleFocusLock = async (val: boolean) => {
    Haptics.selectionAsync().catch(() => {});
    if (val) setFocusLockUsed(true);
    await setFocusLock(val);
  };

  const handleCallSupport = async () => {
    setSupportCalled(true);
    await callSupportContact(supportContact);
  };

  const handleOpenShare = async () => {
    const endInt =
      reportedStrength ??
      Math.max(1, Math.min(3, Math.round(intensity * 0.25)));
    const rec = await persistSession(
      "resisted",
      endInt,
      finalElapsedSec || waveElapsedSec,
    );
    router.push({
      pathname: "/urgeShare",
      params: { sessionId: String(rec.id) },
    } as any);
  };

  const handleToggleReminder = async (val: boolean) => {
    setReminderEnabled(val);
    void scheduleUrgeGentleReminder({
      enabled: val,
      hour: insight.reminderHour,
      minute: insight.reminderMinute,
    }).catch(() => {});
  };

  const handleLeaveAnyway = async () => {
    setLeaveSheetOpen(false);
    await persistSession("left_early");
    router.back();
  };

  const handleFinishDone = async () => {
    if (savingDone) return;
    setSavingDone(true);
    const endInt =
      reportedStrength ??
      Math.max(1, Math.min(3, Math.round(intensity * 0.25)));
    try {
      await persistSession(
        "resisted",
        endInt,
        finalElapsedSec || waveElapsedSec,
      );
      // Sync achievements in background with a short timeout so navigation never stalls offline
      if (getCurrentFirebaseUser()) {
        void syncFirestoreAchievements().catch(() => []);
      }
    } finally {
      setSavingDone(false);
    }
    router.replace("/urgeHistory" as any);
  };

  // ─── Intro Orb Animation ────────────────────────────────────
  const introOrbScale = useSharedValue(0.95);
  const introRingScale = useSharedValue(0.97);
  useEffect(() => {
    introOrbScale.value = withRepeat(
      withSequence(
        withTiming(1.07, { duration: 3000, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.95, { duration: 3000, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      true,
    );
    introRingScale.value = withRepeat(
      withSequence(
        withTiming(1.06, { duration: 3000, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.96, { duration: 3000, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      true,
    );
  }, [introOrbScale, introRingScale]);

  const introOrbStyle = useAnimatedStyle(() => ({
    transform: [{ scale: introOrbScale.value }],
  }));
  const introRingStyle = useAnimatedStyle(() => ({
    transform: [{ scale: introRingScale.value }],
  }));

  const activeStep = planSteps[activeStepIdx] ?? planSteps[0];
  const nextStepToStart =
    firstPendingIdx >= 0 ? planSteps[firstPendingIdx] : null;
  const endIntensityPreview =
    reportedStrength ??
    Math.max(1, Math.min(3, Math.round(intensity * 0.25)));
  const prevRecheckValue =
    rechecks.length > 0 ? rechecks[rechecks.length - 1].value : intensity;
  const remainingStepsAfterCurrent = Math.max(
    0,
    planSteps.length -
      new Set([...completedStepIds, ...skippedStepIds]).size,
  );

  const renderMiniFigure = (step: UrgePlanStep) => {
    if (step.kind === "breathing") {
      return <BreathFigure size={88} quiet />;
    }
    if (step.kind === "pushups") {
      return <AthleteFigure move="pushups" size={96} />;
    }
    if (step.kind === "squats") {
      return <AthleteFigure move="squats" size={88} />;
    }
    if (step.kind === "walk") {
      return <AthleteFigure move="walk" size={88} />;
    }
    if (step.kind === "prayer") {
      return <PrayerFigure size={84} bare />;
    }
    return null;
  };

  return (
    <View style={[styles.root, { backgroundColor: p.bg }]}>
      <UrgeBackdrop p={p} />

      {/* ─── SCREEN 1: WELCOME ────────────────────────────────── */}
      {stage === "intro" && (
        <Animated.View entering={FadeIn.duration(260)} style={styles.flex}>
          <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
            <Pressable
              onPress={() => router.back()}
              hitSlop={12}
              accessibilityLabel="Close Urge Mode"
              style={[
                styles.circleBtn,
                {
                  backgroundColor: p.iconBtnBg,
                  borderColor: p.iconBtnBorder,
                  opacity: 0.72,
                },
              ]}
            >
              <Ionicons name="close" size={19} color={p.textPrimary} />
            </Pressable>
            <Text style={[styles.topTitle, { color: p.textPrimary }]}>
              Urge Mode
            </Text>
            <View
              style={[
                styles.statusPill,
                { backgroundColor: p.pillBg, borderColor: p.pillBorder },
              ]}
            >
              <View style={[styles.redDot, { backgroundColor: p.dangerDot }]} />
              <Text style={[styles.statusPillText, { color: p.textPrimary }]}>
                {nowClock}
              </Text>
            </View>
          </View>

          <View style={styles.introCenter}>
            <View style={styles.introOrbStage}>
              <Animated.View
                style={[
                  styles.introOuterRing,
                  { borderColor: p.orbOuterRing },
                  introRingStyle,
                ]}
              />
              <Animated.View style={[styles.introMidRing, { borderColor: p.orbInnerRing }, introRingStyle]} />
              <Animated.View style={[styles.introOrbWrap, introOrbStyle]}>
                <Svg width={176} height={176} viewBox="0 0 176 176">
                  <Defs>
                    <RadialGradient
                      id="introOrbGrad"
                      cx="38%"
                      cy="30%"
                      r="72%"
                    >
                      <Stop
                        offset="0%"
                        stopColor={p.orbIndigoStart}
                        stopOpacity="1"
                      />
                      <Stop
                        offset="100%"
                        stopColor={p.orbIndigoEnd}
                        stopOpacity="1"
                      />
                    </RadialGradient>
                  </Defs>
                  <Circle cx={88} cy={88} r={87} fill="url(#introOrbGrad)" />
                </Svg>
                <Text style={styles.introOrbLabel}>Breathe</Text>
              </Animated.View>
            </View>

            <View style={styles.introTextBlock}>
              <Text style={[styles.introTitle, { color: p.textPrimary }]}>
                You're not alone.
              </Text>
              <Text style={[styles.introSub, { color: p.textSecondary }]}>
                Urges peak and fade in about 15 to 20 minutes. Tell me how
                strong it is and I'll build a plan that fits.
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.introFooter,
              { paddingBottom: Math.max(insets.bottom, 20) + 14 },
            ]}
          >
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                setStage("checkin");
              }}
              style={({ pressed }) => [
                styles.primaryCta,
                { backgroundColor: p.mintSolid, opacity: pressed ? 0.9 : 1 },
              ]}
            >
              <Text style={[styles.primaryCtaText, { color: p.mintTextOnSolid }]}>
                I'm ready
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                router.push("/urgeHistory" as any);
              }}
              style={styles.secondaryTextBtn}
              hitSlop={8}
            >
              <Text
                style={[styles.secondaryTextLabel, { color: p.textPrimary }]}
              >
                See my past wins
              </Text>
            </Pressable>
          </View>
        </Animated.View>
      )}

      {/* ─── SCREEN 2: QUICK CHECK-IN (with Live Plan Preview) ─── */}
      {stage === "checkin" && (
        <Animated.View entering={FadeIn.duration(220)} style={styles.flex}>
          <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
            <Pressable
              onPress={() => setStage("intro")}
              hitSlop={12}
              style={[
                styles.circleBtn,
                { backgroundColor: p.iconBtnBg, borderColor: p.iconBtnBorder },
              ]}
            >
              <Ionicons name="chevron-back" size={20} color={p.textPrimary} />
            </Pressable>
            <Text style={[styles.topTitle, { color: p.textPrimary }]}>
              Quick check-in
            </Text>
            <Text style={[styles.stepFrac, { color: p.textSecondary }]}>
              1 / 2
            </Text>
          </View>

          <ScrollView
            contentContainerStyle={[
              styles.checkinScroll,
              { paddingBottom: Math.max(insets.bottom, 20) + 14 },
            ]}
            showsVerticalScrollIndicator={false}
          >
            <View style={{ gap: 5 }}>
              <Text style={[styles.checkinTitle, { color: p.textPrimary }]}>
                What's pulling you?
              </Text>
              <Text style={[styles.checkinSub, { color: p.textSecondary }]}>
                Pick all that fit. It takes 10 seconds.
              </Text>
            </View>

            {/* Trigger chips */}
            <View style={styles.chipWrap}>
              {URGE_TRIGGERS.map((trig) => {
                const on = triggers.includes(trig.key);
                return (
                  <Pressable
                    key={trig.key}
                    onPress={() => toggleTrigger(trig.key)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: on ? p.mintSolid : p.card,
                        borderColor: on ? p.mintSolid : p.cardBorder,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        { color: on ? p.mintTextOnSolid : p.textPrimary },
                      ]}
                    >
                      {trig.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Strength Slider */}
            <IntensitySlider value={intensity} onChange={setIntensity} p={p} />

            {/* Location chips */}
            <View style={{ gap: 9 }}>
              <Text style={[styles.whereLabel, { color: p.textPrimary }]}>
                Where are you?
              </Text>
              <View style={styles.locationRow}>
                {LOCATION_MODES.map((loc) => {
                  const on = location === loc.value;
                  return (
                    <Pressable
                      key={loc.value}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setLocation(loc.value);
                      }}
                      style={[
                        styles.locChip,
                        {
                          backgroundColor: on ? p.mintSolid : p.card,
                          borderColor: on ? p.mintSolid : p.cardBorder,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.locChipText,
                          { color: on ? p.mintTextOnSolid : p.textPrimary },
                        ]}
                      >
                        {loc.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Live Plan Preview Card with 7-slot icon grid */}
            <View
              style={[
                styles.previewCard,
                { backgroundColor: p.insightBg, borderColor: p.insightBorder },
              ]}
            >
              <View style={styles.previewHeader}>
                <Text style={[styles.previewTier, { color: p.textPrimary }]}>
                  {previewPlan.tierTitle}
                </Text>
                <Text style={[styles.previewSize, { color: p.planSizeTint }]}>
                  {previewPlan.steps.length}{" "}
                  {previewPlan.steps.length === 1 ? "step" : "steps"}, about{" "}
                  {previewPlan.totalMinutes} min
                </Text>
              </View>

              <View style={styles.slotGrid}>
                {Array.from({ length: PLAN_SLOT_COUNT }).map((_, idx) => {
                  const step = previewPlan.steps[idx];
                  if (step) {
                    return (
                      <View
                        key={step.id}
                        style={[
                          styles.slotFilled,
                          { backgroundColor: p.mintSolid },
                        ]}
                      >
                        <UrgeStepIcon
                          step={step}
                          size={20}
                          color={p.mintTextOnSolid}
                        />
                      </View>
                    );
                  }
                  return (
                    <View
                      key={`empty-${idx}`}
                      style={[
                        styles.slotEmpty,
                        {
                          borderColor: p.isDark
                            ? "rgba(255,255,255,0.20)"
                            : "#CBD5E1",
                        },
                      ]}
                    />
                  );
                })}
              </View>

              <Text style={[styles.previewCopy, { color: p.textSecondary }]}>
                {previewPlan.tuningSummary}
              </Text>
            </View>

            <Pressable
              onPress={handleBuildPlan}
              style={({ pressed }) => [
                styles.primaryCta,
                { backgroundColor: p.mintSolid, opacity: pressed ? 0.9 : 1 },
              ]}
            >
              <Text style={[styles.primaryCtaText, { color: p.mintTextOnSolid }]}>
                Build my plan
              </Text>
            </Pressable>
          </ScrollView>
        </Animated.View>
      )}

      {/* ─── SCREENS 3–5: YOUR PROTOCOL ───────────────────────── */}
      {stage === "protocol" && (
        <Animated.View entering={FadeIn.duration(220)} style={styles.flex}>
          <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
            <Pressable
              onPress={() => setLeaveSheetOpen(true)}
              hitSlop={12}
              style={[
                styles.circleBtn,
                { backgroundColor: p.iconBtnBg, borderColor: p.iconBtnBorder },
              ]}
            >
              <Ionicons name="close" size={20} color={p.textPrimary} />
            </Pressable>
            <Text style={[styles.topTitle, { color: p.textPrimary }]}>
              Your plan
            </Text>
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setStage("how_it_works");
              }}
              hitSlop={12}
              accessibilityLabel="How the plan works"
              style={[
                styles.circleBtn,
                { backgroundColor: p.iconBtnBg, borderColor: p.iconBtnBorder },
              ]}
            >
              <Ionicons name="help" size={18} color={p.textPrimary} />
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={styles.protocolScroll}
            showsVerticalScrollIndicator={false}
          >
            {/* Live Adjustable Urge Now Card */}
            {(() => {
              const strengthVal = Math.max(1, Math.min(10, currentStrength));
              const tierLabel =
                strengthVal <= 4
                  ? "Mild"
                  : strengthVal <= 7
                    ? "Medium"
                    : "Strong";
              const tierColor =
                strengthVal <= 4
                  ? "#5CE1B8"
                  : strengthVal <= 7
                    ? "#F5B94C"
                    : "#F2746B";

              const adjustStrength = (delta: number) => {
                const next = Math.max(1, Math.min(10, strengthVal + delta));
                if (next === strengthVal) return;
                Haptics.selectionAsync().catch(() => {});
                if (completedStepIds.length === 0) {
                  setIntensity(next);
                  const rebuilt = buildSmartUrgePlan({
                    triggers,
                    intensity: next,
                    location,
                    supportContact,
                    pastSessions,
                  });
                  setActivePlanSteps(rebuilt.steps);
                  setSparePool(rebuilt.spare);
                } else {
                  setReportedStrength(next);
                }
              };

              return (
                <View
                  style={[
                    styles.urgeNowCard,
                    { backgroundColor: p.card, borderColor: p.cardBorder },
                  ]}
                >
                  <View style={styles.urgeNowTopRow}>
                    <View>
                      <Text
                        style={[
                          styles.urgeNowCaption,
                          { color: p.textSecondary },
                        ]}
                      >
                        Urge now
                      </Text>
                      <View style={styles.urgeNowValRow}>
                        <Text style={[styles.urgeNowNum, { color: tierColor }]}>
                          {strengthVal}
                        </Text>
                        <Text
                          style={[styles.urgeNowTier, { color: tierColor }]}
                        >
                          {tierLabel}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.stepperRow}>
                      <Pressable
                        onPress={() => adjustStrength(-1)}
                        hitSlop={8}
                        style={[
                          styles.stepperBtn,
                          {
                            backgroundColor: p.iconBtnBg,
                            borderColor: p.iconBtnBorder,
                          },
                        ]}
                      >
                        <Ionicons
                          name="remove"
                          size={18}
                          color={p.textPrimary}
                        />
                      </Pressable>
                      <Pressable
                        onPress={() => adjustStrength(1)}
                        hitSlop={8}
                        style={[
                          styles.stepperBtn,
                          {
                            backgroundColor: p.iconBtnBg,
                            borderColor: p.iconBtnBorder,
                          },
                        ]}
                      >
                        <Ionicons name="add" size={18} color={p.textPrimary} />
                      </Pressable>
                    </View>
                  </View>

                  {/* 10-segment strength bar */}
                  <View style={styles.segBarRow}>
                    {Array.from({ length: 10 }).map((_, i) => (
                      <View
                        key={i}
                        style={[
                          styles.segBarItem,
                          {
                            backgroundColor:
                              i < strengthVal ? tierColor : p.track,
                          },
                        ]}
                      />
                    ))}
                  </View>

                  <Text
                    style={[styles.urgeNowSub, { color: p.textSecondary }]}
                  >
                    Do them in order. Most urges fade in 15 to 20 minutes.
                  </Text>
                </View>
              );
            })()}

            <View style={{ gap: 10 }}>
              <View style={styles.planHeaderRow}>
                <Text style={[styles.planTitle, { color: p.textPrimary }]}>
                  {planSteps.length} steps for you
                </Text>
                <Text style={[styles.planCount, { color: p.textSecondary }]}>
                  About {remainingMinutes} min
                </Text>
              </View>

              {/* Context tags row: Place + Triggers */}
              <View style={styles.contextTagsRow}>
                <View
                  style={[
                    styles.contextTag,
                    {
                      backgroundColor: p.cardSubtle,
                      borderColor: p.cardBorder,
                    },
                  ]}
                >
                  <Text
                    style={[styles.contextTagText, { color: p.textSecondary }]}
                  >
                    {LOCATION_MODES.find((m) => m.value === location)?.label ??
                      location}
                  </Text>
                </View>
                {triggers.slice(0, 3).map((tKey) => {
                  const found = URGE_TRIGGERS.find((u) => u.key === tKey);
                  return (
                    <View
                      key={tKey}
                      style={[
                        styles.contextTag,
                        {
                          backgroundColor: p.cardSubtle,
                          borderColor: p.cardBorder,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.contextTagText,
                          { color: p.textSecondary },
                        ]}
                      >
                        {found?.label ?? tKey}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>

            {/* Step Cards */}
            <View style={{ gap: 11 }}>
              {planSteps.map((step, idx) => {
                const isDone = completedStepIds.includes(step.id);
                const isUpNext = !isDone && idx === firstPendingIdx;

                if (isUpNext) {
                  const miniFig = renderMiniFigure(step);
                  return (
                    <Animated.View
                      key={step.id}
                      entering={FadeInDown.duration(240)}
                    >
                      <Pressable
                        onPress={() => {
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                          setActiveStepIdx(idx);
                          setStage("step");
                        }}
                        style={({ pressed }) => [
                          styles.upNextCard,
                          {
                            backgroundColor: p.activeStepBg,
                            borderColor: p.activeStepBorder,
                            opacity: pressed ? 0.92 : 1,
                          },
                        ]}
                      >
                        <View style={styles.upNextTop}>
                          <View
                            style={[
                              styles.upNextIconBox,
                              { backgroundColor: p.mintSolid },
                            ]}
                          >
                            <UrgeStepIcon
                              step={step}
                              size={22}
                              color={p.mintTextOnSolid}
                            />
                          </View>
                          <View style={{ flex: 1, gap: 1 }}>
                            <Text style={[styles.upNextBadge, { color: p.mint }]}>
                              Up next
                            </Text>
                            <Text
                              style={[
                                styles.upNextTitle,
                                { color: p.textPrimary },
                              ]}
                            >
                              {step.title}
                            </Text>
                          </View>
                          <Text
                            style={[styles.stepDur, { color: p.textSecondary }]}
                          >
                            {step.durationLabel}
                          </Text>
                        </View>

                        <View style={styles.upNextBottomRow}>
                          <Text
                            style={[
                              styles.upNextDesc,
                              { color: p.textSecondary },
                            ]}
                          >
                            {step.shortSubtitle}
                          </Text>
                          {miniFig && (
                            <View style={styles.miniFigBox}>{miniFig}</View>
                          )}
                        </View>
                      </Pressable>
                    </Animated.View>
                  );
                }

                return (
                  <Pressable
                    key={step.id}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setActiveStepIdx(idx);
                      setStage("step");
                    }}
                    style={({ pressed }) => [
                      styles.stepRowCard,
                      {
                        backgroundColor: isDone ? p.cardSubtle : p.card,
                        borderColor: isDone ? p.cardSubtleBorder : p.cardBorder,
                        opacity: pressed ? 0.85 : isDone ? 0.72 : 1,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.stepRowIconBox,
                        { backgroundColor: p.cardSubtle },
                      ]}
                    >
                      <UrgeStepIcon
                        step={step}
                        size={19}
                        color={isDone ? p.textMuted : p.textSecondary}
                      />
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text
                        style={[
                          styles.stepRowTitle,
                          { color: isDone ? p.textSecondary : p.textPrimary },
                        ]}
                      >
                        {step.title}
                      </Text>
                      <Text
                        style={[styles.stepRowSub, { color: p.textMuted }]}
                        numberOfLines={2}
                      >
                        {step.shortSubtitle}
                      </Text>
                    </View>
                    <Text style={[styles.stepDur, { color: p.textSecondary }]}>
                      {step.durationLabel}
                    </Text>

                    <View
                      style={[
                        styles.stepCheckCircle,
                        isDone
                          ? {
                              backgroundColor: p.mintDoneCheck,
                              borderColor: p.mintDoneCheck,
                            }
                          : {
                              backgroundColor: "transparent",
                              borderColor: p.isDark
                                ? "rgba(255,255,255,0.28)"
                                : "#CBD5E1",
                            },
                      ]}
                    >
                      {isDone && (
                        <Ionicons name="checkmark" size={14} color="#0c1f1a" />
                      )}
                    </View>
                  </Pressable>
                );
              })}

              {/* Small & steady note vs Strong Focus lock */}
              {previewPlan.recommendFocusLock ? (
                <View
                  style={[
                    styles.focusCard,
                    { backgroundColor: p.card, borderColor: p.cardBorder },
                  ]}
                >
                  <View
                    style={[
                      styles.focusIconBox,
                      { backgroundColor: p.indigoSoft },
                    ]}
                  >
                    <Ionicons
                      name="lock-closed-outline"
                      size={20}
                      color={p.indigo}
                    />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text
                      style={[styles.stepRowTitle, { color: p.textPrimary }]}
                    >
                      Focus lock
                    </Text>
                    <Text style={[styles.stepRowSub, { color: p.textMuted }]}>
                      Reels and social apps blocked for{" "}
                      {Math.max(20, previewPlan.waveMinutes)} min
                    </Text>
                  </View>
                  <Switch
                    value={focusLock}
                    onValueChange={handleToggleFocusLock}
                    trackColor={{
                      false: p.switchTrackOff,
                      true: p.switchTrackOn,
                    }}
                    thumbColor={p.switchThumb}
                  />
                </View>
              ) : (
                <Text style={[styles.smallPlanNote, { color: p.textSecondary }]}>
                  If the urge grows, tell me at the re-check and I'll add a step.
                </Text>
              )}
            </View>
          </ScrollView>

          <View
            style={[
              styles.protocolFooter,
              {
                backgroundColor: p.bg,
                borderTopColor: p.cardBorder,
                paddingBottom: Math.max(insets.bottom, 16) + 10,
              },
            ]}
          >
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                if (nextStepToStart) {
                  const idx = planSteps.findIndex(
                    (s) => s.id === nextStepToStart.id,
                  );
                  setActiveStepIdx(Math.max(0, idx));
                  setStage("step");
                } else {
                  finishToCelebration(completedStepIds);
                }
              }}
              style={({ pressed }) => [
                styles.primaryCta,
                { backgroundColor: p.mintSolid, opacity: pressed ? 0.9 : 1 },
              ]}
            >
              <Text style={[styles.primaryCtaText, { color: p.mintTextOnSolid }]}>
                {nextStepToStart
                  ? `Start: ${nextStepToStart.title}`
                  : "See my result"}
              </Text>
            </Pressable>
          </View>
        </Animated.View>
      )}

      {/* ─── SCREEN 4: HOW THE PLAN WORKS ─────────────────────── */}
      {stage === "how_it_works" && (
        <HowItWorksView
          supportContactName={supportContact.name}
          p={p}
          onBack={() => setStage("protocol")}
        />
      )}

      {/* ─── SCREENS 6–10: ACTIVE STEP VIEWS ──────────────────── */}
      {stage === "step" && activeStep && (
        <>
          {activeStep.kind === "breathing" && (
            <BreathingStepView
              step={activeStep}
              stepIndex={activeStepIdx}
              totalSteps={planSteps.length}
              completedIndices={completedIndices}
              p={p}
              onComplete={() => handleCompleteStep(activeStep.id)}
              onSkip={() => handleSkipStep(activeStep.id)}
              onRequestLeave={() => setLeaveSheetOpen(true)}
            />
          )}

          {(activeStep.kind === "pushups" || activeStep.kind === "squats") && (
            <RepsStepView
              step={activeStep}
              stepIndex={activeStepIdx}
              totalSteps={planSteps.length}
              completedIndices={completedIndices}
              p={p}
              onComplete={(reps) => handleCompleteStep(activeStep.id, reps)}
              onSkip={() => handleSkipStep(activeStep.id)}
              onRequestLeave={() => setLeaveSheetOpen(true)}
            />
          )}

          {activeStep.kind === "prayer" && (
            <NamazStepView
              step={activeStep}
              stepIndex={activeStepIdx}
              totalSteps={planSteps.length}
              completedIndices={completedIndices}
              p={p}
              onComplete={() => handleCompleteStep(activeStep.id)}
              onSkip={() => handleSkipStep(activeStep.id)}
              onRequestLeave={() => setLeaveSheetOpen(true)}
            />
          )}

          {(activeStep.kind === "walk" ||
            activeStep.kind === "call" ||
            activeStep.kind === "wudu" ||
            activeStep.kind === "ground" ||
            activeStep.kind === "dhikr" ||
            activeStep.kind === "cold_water" ||
            activeStep.kind === "stretch") && (
            <TimerStepView
              step={activeStep}
              stepIndex={activeStepIdx}
              totalSteps={planSteps.length}
              completedIndices={completedIndices}
              contact={supportContact}
              p={p}
              onCall={activeStep.kind === "call" ? handleCallSupport : undefined}
              onComplete={() => handleCompleteStep(activeStep.id)}
              onSkip={() => handleSkipStep(activeStep.id)}
              onRequestLeave={() => setLeaveSheetOpen(true)}
            />
          )}
        </>
      )}

      {/* ─── SCREEN 11: QUICK RE-CHECK ────────────────────────── */}
      {stage === "recheck" && (
        <RecheckView
          afterStepTitle={lastCompletedStep?.title ?? "Step"}
          startIntensity={intensity}
          prevIntensity={prevRecheckValue}
          initialValue={Math.max(1, prevRecheckValue - 1)}
          remainingSteps={remainingStepsAfterCurrent}
          spareCount={sparePool.length}
          supportName={supportContact.name}
          p={p}
          onSubmit={handleRecheckSubmit}
        />
      )}

      {/* ─── SCREEN 12: URGE RESISTED ─────────────────────────── */}
      {stage === "resisted" && (
        <UrgeResistedView
          elapsedSeconds={finalElapsedSec || waveElapsedSec}
          completedStepsCount={completedStepIds.length}
          totalSteps={planSteps.length}
          xpEarned={xpEarned}
          startIntensity={intensity}
          endIntensity={endIntensityPreview}
          stepLogs={stepLogs}
          insight={insight}
          reminderEnabled={reminderEnabled}
          helpedMost={helpedMost}
          p={p}
          onToggleReminder={handleToggleReminder}
          onToggleHelpedMost={(key) => {
            setHelpedMost((prev) =>
              prev.includes(key)
                ? prev.filter((k) => k !== key)
                : [...prev, key],
            );
          }}
          onOpenHistory={handleFinishDone}
          onShare={handleOpenShare}
          onDone={handleFinishDone}
        />
      )}

      {/* ─── LEAVE SHEET ──────────────────────────────────────── */}
      <LeaveUrgeSheet
        visible={leaveSheetOpen}
        startIntensity={intensity}
        currentIntensity={currentStrength}
        remainingMinutes={remainingMinutes}
        completedSteps={completedStepIds.length}
        totalSteps={planSteps.length}
        supportName={supportContact.name}
        p={p}
        onKeepGoing={() => setLeaveSheetOpen(false)}
        onCallSupport={handleCallSupport}
        onLeaveAnyway={handleLeaveAnyway}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  topBar: {
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 10,
  },
  circleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  topTitle: {
    fontSize: 16.5,
    fontWeight: "700",
  },
  stepFrac: {
    fontSize: 15,
    fontWeight: "600",
  },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  redDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  statusPillText: {
    fontSize: 13,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },

  // Welcome
  introCenter: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
    gap: 28,
  },
  introOrbStage: {
    width: 268,
    height: 268,
    alignItems: "center",
    justifyContent: "center",
  },
  introOuterRing: {
    position: "absolute",
    width: 264,
    height: 264,
    borderRadius: 132,
    borderWidth: 1,
  },
  introMidRing: {
    position: "absolute",
    width: 218,
    height: 218,
    borderRadius: 109,
    borderWidth: 1,
  },
  introOrbWrap: {
    width: 176,
    height: 176,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#6a5cf5",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 30,
    elevation: 10,
  },
  introOrbLabel: {
    position: "absolute",
    fontSize: 18,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  introTextBlock: {
    alignItems: "center",
    gap: 10,
  },
  introTitle: {
    fontSize: 34,
    fontWeight: "800",
    letterSpacing: -0.7,
    textAlign: "center",
  },
  introSub: {
    fontSize: 15.5,
    lineHeight: 23,
    textAlign: "center",
  },
  introFooter: {
    paddingHorizontal: 20,
    gap: 8,
  },

  // Check-in
  checkinScroll: {
    paddingHorizontal: 20,
    paddingTop: 8,
    gap: 16,
  },
  checkinTitle: {
    fontSize: 30,
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  checkinSub: {
    fontSize: 15,
  },
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 9,
  },
  chip: {
    height: 44,
    paddingHorizontal: 17,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  chipText: {
    fontSize: 14.5,
    fontWeight: "700",
  },
  whereLabel: {
    fontSize: 16.5,
    fontWeight: "700",
  },
  locationRow: {
    flexDirection: "row",
    gap: 8,
  },
  locChip: {
    flex: 1,
    height: 44,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  locChipText: {
    fontSize: 14,
    fontWeight: "700",
  },
  previewCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  previewHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  previewTier: {
    fontSize: 16.5,
    fontWeight: "800",
  },
  previewSize: {
    fontSize: 13.5,
    fontWeight: "600",
  },
  slotGrid: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 7,
  },
  slotFilled: {
    flex: 1,
    aspectRatio: 1,
    maxWidth: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  slotEmpty: {
    flex: 1,
    aspectRatio: 1,
    maxWidth: 44,
    borderRadius: 12,
    borderWidth: 1.4,
    borderStyle: "dashed",
  },
  previewCopy: {
    fontSize: 13.5,
    lineHeight: 19,
  },

  // Protocol
  protocolScroll: {
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 24,
    gap: 15,
  },
  urgeNowCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  urgeNowTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  urgeNowCaption: {
    fontSize: 12.5,
    fontWeight: "600",
  },
  urgeNowValRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
    marginTop: 2,
  },
  urgeNowNum: {
    fontSize: 32,
    fontWeight: "800",
    letterSpacing: -0.6,
  },
  urgeNowTier: {
    fontSize: 16,
    fontWeight: "700",
  },
  stepperRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  stepperBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  segBarRow: {
    flexDirection: "row",
    gap: 5,
  },
  segBarItem: {
    flex: 1,
    height: 6,
    borderRadius: 3,
  },
  urgeNowSub: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  contextTagsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
  },
  contextTag: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  contextTagText: {
    fontSize: 12,
    fontWeight: "600",
  },
  planHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  planTitle: {
    fontSize: 20,
    fontWeight: "800",
  },
  planCount: {
    fontSize: 14,
    fontWeight: "600",
  },
  planExplanation: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  upNextCard: {
    borderRadius: 22,
    borderWidth: 1.5,
    padding: 16,
    gap: 10,
  },
  upNextTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  upNextIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  upNextBadge: {
    fontSize: 12,
    fontWeight: "700",
  },
  upNextTitle: {
    fontSize: 18,
    fontWeight: "800",
  },
  upNextBottomRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  upNextDesc: {
    flex: 1,
    fontSize: 13.5,
    lineHeight: 19,
  },
  miniFigBox: {
    alignItems: "center",
    justifyContent: "center",
  },
  stepRowCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  stepRowIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  stepRowTitle: {
    fontSize: 15.5,
    fontWeight: "700",
  },
  stepRowSub: {
    fontSize: 13,
    lineHeight: 17,
  },
  stepDur: {
    fontSize: 13,
    fontWeight: "600",
  },
  stepCheckCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.8,
    alignItems: "center",
    justifyContent: "center",
  },
  focusCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  focusIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  smallPlanNote: {
    fontSize: 14,
    lineHeight: 20,
    paddingHorizontal: 4,
    paddingTop: 4,
  },
  protocolFooter: {
    paddingHorizontal: 20,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },

  // Shared CTAs
  primaryCta: {
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryCtaText: {
    fontSize: 16.5,
    fontWeight: "800",
  },
  secondaryTextBtn: {
    alignItems: "center",
    paddingVertical: 12,
  },
  secondaryTextLabel: {
    fontSize: 15.5,
    fontWeight: "700",
  },
});
