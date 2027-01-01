import { Ionicons } from "@expo/vector-icons";
import { type DrawerNavigationProp } from "@react-navigation/drawer";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useNavigation, useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  AppState,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { DetoxActiveView } from "@/components/detox/DetoxActiveView";
import { DetoxFinishedView } from "@/components/detox/DetoxFinishedView";
import { StartDetoxModal } from "@/components/detox/StartDetoxModal";
import { StopDetoxModal } from "@/components/detox/StopDetoxModal";
import { HabitsLoadingSkeleton } from "@/components/HabitSkeleton";
import { HabitIconView } from "@/components/HabitIconView";
import { PlatformSymbol } from "@/components/PlatformSymbol";
import { todayISO } from "@/lib/dateUtils";
import { autoTickHabits, onHabitsAutoTicked } from "@/lib/habitAutoTick";
import { useAuth } from "@/store/AuthContext";
import { syncFirestoreAchievements } from "@/lib/firestoreAchievements";
import {
  getChallenges,
  getModeStreak,
  getTodayHabits,
  setHabitSteps,
  syncAutoChallengeProgress,
} from "@/lib/firestoreDatabase";
import { noticeSavedLater } from "@/lib/savedLater";
import type { Challenge, Habit, HabitDifficultyTier, Mode } from "@/lib/types";
import { parseHabitIcon } from "@/lib/types";
import { useScrollToTopOnTabFocus } from "@/lib/useScrollToTopOnTabFocus";
import { useDetox } from "@/store/DetoxContext";
import { useFocusLock } from "@/store/FocusContext";
import { useHardMode } from "@/store/HardModeContext";
import { useMode } from "@/store/ModeContext";
import { styles } from "@/styles/today.styles";
import { useAppTheme } from "@/theme";
import { spacing } from "@/theme/spacing";

type HabitRow = Habit & {
  completed: number;
  completedTier?: HabitDifficultyTier;
  steps?: number;
  excused?: boolean;
};

const targetOf = (habit: Habit) => Math.max(1, habit.targetPerDay ?? 1);

const STANDARD_MODES: { label: string; value: Mode }[] = [
  { label: "Home", value: "home" },
  { label: "Hostel", value: "hostel" },
  { label: "Office", value: "office" },
  { label: "Travel", value: "travel" },
];

/** Formats ISO string YYYY-MM-DD into "Tuesday, 20 October" matching the PDF header */
function formatDisplayDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dateObj = new Date(y, m - 1, d);
  const weekday = dateObj.toLocaleDateString("en-US", { weekday: "long" });
  const day = dateObj.getDate();
  const month = dateObj.toLocaleDateString("en-US", { month: "long" });
  return `${weekday}, ${day} ${month}`;
}

/** Computes the 7-day strip (Sun..Sat) containing the selected date */
function getWeekDays(selectedIso: string) {
  const [y, m, d] = selectedIso.split("-").map(Number);
  const current = new Date(y, m - 1, d);
  const dayOfWeek = current.getDay(); // 0: Sun, 1: Mon, ...
  const sunday = new Date(current);
  sunday.setDate(current.getDate() - dayOfWeek);

  const days: { iso: string; dayName: string; dayNum: number; isSelected: boolean }[] = [];
  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  for (let i = 0; i < 7; i++) {
    const dt = new Date(sunday);
    dt.setDate(sunday.getDate() + i);
    const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
    days.push({
      iso,
      dayName: dayNames[i],
      dayNum: dt.getDate(),
      isSelected: iso === selectedIso,
    });
  }
  return days;
}

/** Matches the exact pastel color scheme and icons from the PDF */
function getHabitVisuals(habitName: string, defaultColor?: string) {
  const lower = habitName.toLowerCase();

  if (lower.includes("explicit") || lower.includes("content") || lower.includes("porn") || lower.includes("relapse")) {
    return {
      iconName: "shield-outline" as const,
      color: "#DC2626",
      bg: "#FEE2E2", // Soft pastel peach/red
    };
  }
  if (lower.includes("office") || lower.includes("work") || lower.includes("job") || lower.includes("career")) {
    return {
      iconName: "briefcase-outline" as const,
      color: "#7C3AED",
      bg: "#EDE9FE", // Soft pastel purple
    };
  }
  if (lower.includes("phone") || lower.includes("screen") || lower.includes("scroll") || lower.includes("social")) {
    return {
      iconName: "phone-portrait-outline" as const,
      color: "#D97706",
      bg: "#FEF3C7", // Soft pastel yellow/amber
    };
  }
  if (
    lower.includes("namaz") ||
    lower.includes("prayer") ||
    lower.includes("salah") ||
    lower.includes("fajr") ||
    lower.includes("zuhr") ||
    lower.includes("asr") ||
    lower.includes("maghrib") ||
    lower.includes("isha")
  ) {
    return {
      iconName: "moon-outline" as const,
      color: "#0D9488",
      bg: "#CCFBF1", // Soft pastel teal/cyan
    };
  }
  if (lower.includes("quran") || lower.includes("yaseen") || lower.includes("surah") || lower.includes("book") || lower.includes("read")) {
    return {
      iconName: "reader-outline" as const,
      color: "#059669",
      bg: "#D1FAE5", // Soft pastel emerald
    };
  }
  if (lower.includes("exercise") || lower.includes("workout") || lower.includes("gym") || lower.includes("pushup") || lower.includes("fitness")) {
    return {
      iconName: "barbell-outline" as const,
      color: "#10B981",
      bg: "#D1FAE5", // Soft pastel green
    };
  }
  if (lower.includes("walk") || lower.includes("step") || lower.includes("run") || lower.includes("jog")) {
    return {
      iconName: "walk-outline" as const,
      color: "#2563EB",
      bg: "#DBEAFE", // Soft pastel light blue
    };
  }
  if (lower.includes("study") || lower.includes("deep") || lower.includes("focus") || lower.includes("block") || lower.includes("learn")) {
    return {
      iconName: "time-outline" as const,
      color: "#7C3AED",
      bg: "#EDE9FE", // Soft pastel purple
    };
  }

  const color = defaultColor || "#4F46E5";
  return {
    iconName: "sparkles-outline" as const,
    color,
    bg: color + "18",
  };
}

const DOUBLE_TAP_MS = 700;

export default function TodayScreen() {
  const t = useAppTheme();
  const router = useRouter();
  const navigation = useNavigation<DrawerNavigationProp<any>>();
  const insets = useSafeAreaInsets();
  const { mode, setMode, ready: modeReady } = useMode();
  const { user, ready: authReady } = useAuth();
  const {
    detox,
    setDetox,
    streak: detoxStreak,
    refreshStreak,
    activeSession,
    finishedSession,
    startSession,
    toggleTask,
    logBlockedOpen,
    stopSessionEarly,
    dismissFinished,
  } = useDetox();
  const [startDetoxOpen, setStartDetoxOpen] = useState(false);
  const [stopDetoxOpen, setStopDetoxOpen] = useState(false);
  const [showUsualHabitsInDetox, setShowUsualHabitsInDetox] = useState(false);
  const { hardMode } = useHardMode();
  const { focusLock, frequentOpenWarning, dismissWarning } = useFocusLock();

  const [selectedDate, setSelectedDate] = useState<string>(todayISO());
  const [habits, setHabits] = useState<HabitRow[]>([]);
  const [loadingHabits, setLoadingHabits] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  // The current place first, then the one people compare it with
  const streakPlaces: [Mode, Mode] =
    mode === "home" ? ["home", "hostel"] : [mode, "home"];
  const [placeStreaks, setPlaceStreaks] = useState<Partial<Record<Mode, number>>>({});
  const [activeChallenge, setActiveChallenge] = useState<Challenge | null>(null);
  const scrollRef = useScrollToTopOnTabFocus();

  const habitsRef = useRef<HabitRow[]>([]);
  habitsRef.current = habits;
  /** Ticks still being saved, per habit */
  const togglingHabitsRef = useRef<Map<number, number>>(new Map());
  const lastTickRef = useRef({ id: 0, at: 0 });
  const loadIdRef = useRef(0);
  const listKeyRef = useRef("");

  // The app can stay open past midnight: if it was showing today, move on to the new day
  const lastTodayRef = useRef(todayISO());
  useEffect(() => {
    const check = () => {
      const today = todayISO();
      const previous = lastTodayRef.current;
      if (today === previous) return;
      lastTodayRef.current = today;
      setSelectedDate((day) => (day === previous ? today : day));
    };
    const timer = setInterval(check, 30_000);
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") check();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);

  const loadHabits = useCallback(
    async (silent = false, targetDate?: string, force = false) => {
      // At launch the session and place are still being restored. Keep the loading cards
      // until then; this runs again once they are known.
      if (!authReady || !modeReady) return;
      if (!user) {
        setHabits([]);
        setPlaceStreaks({});
        setActiveChallenge(null);
        setLoadingHabits(false);
        return;
      }
      const day = targetDate ?? selectedDate ?? todayISO();
      const loadId = ++loadIdRef.current;
      // Another day or place: don't leave the old list up to be ticked by mistake
      const listKey = `${user.uid}_${day}_${mode}`;
      if (listKey !== listKeyRef.current) {
        listKeyRef.current = listKey;
        habitsRef.current = [];
        setHabits([]);
        setLoadingHabits(true);
      }
      setLoadFailed(false);
      try {
        if (!silent && habitsRef.current.length === 0) {
          setLoadingHabits(true);
        }
        const [rows, challengesList] = await Promise.all([
          getTodayHabits(mode, detox, force, day),
          getChallenges().catch(() => []),
        ]);
        if (loadId !== loadIdRef.current) return; // a newer load is on its way
        // A tick still being saved isn't in these rows yet
        setHabits((prev) =>
          rows.map((row) => {
            const shown = togglingHabitsRef.current.has(row.id)
              ? prev.find((h) => h.id === row.id)
              : undefined;
            return shown
              ? {
                ...row,
                completed: shown.completed,
                completedTier: shown.completedTier,
                steps: shown.steps,
              }
              : row;
          }),
        );
        setLoadingHabits(false);

        const curChall = challengesList.find((c) => c.status === "active") ?? null;
        setActiveChallenge(curChall);

        const [hs, hos] = await Promise.all([
          getModeStreak("home"),
          getModeStreak(mode === "home" ? "hostel" : mode),
        ]);
        setPlaceStreaks({ home: hs, [mode === "home" ? "hostel" : mode]: hos });

        if (detox) {
          await refreshStreak();
        }
      } catch (e) {
        console.error("Failed to load habits", e);
        if (loadId === loadIdRef.current) setLoadFailed(true);
      } finally {
        if (loadId === loadIdRef.current) setLoadingHabits(false);
      }
    },
    [mode, detox, refreshStreak, selectedDate, user, authReady, modeReady],
  );

  useFocusEffect(
    useCallback(() => {
      const hasExistingHabits = habitsRef.current.length > 0;
      void loadHabits(hasExistingHabits, selectedDate).then(async () => {
        // Show what was logged in Deen, Fitness, Focus or Diet since the last visit
        if (!user || !authReady || !modeReady || selectedDate !== todayISO()) return;
        const changed = await autoTickHabits().catch(() => false);
        if (changed) await loadHabits(true, selectedDate, true);
      });
    }, [loadHabits, selectedDate, user, authReady, modeReady]),
  );

  // A log saved just before coming back here can finish ticking after the list was read
  useEffect(
    () =>
      onHabitsAutoTicked(() => {
        if (selectedDate === todayISO()) void loadHabits(true, selectedDate, true);
      }),
    [loadHabits, selectedDate],
  );

  /** Saves how many times a habit is done; reaching its target ticks it. */
  const saveSteps = async (habitId: number, nextSteps: number, tier?: HabitDifficultyTier) => {
    if (selectedDate > todayISO()) {
      Alert.alert("Future Date", "Habits cannot be logged in advance for future dates.");
      return;
    }
    const row = habitsRef.current.find((h) => h.id === habitId);
    if (!row) return;
    const target = targetOf(row);
    const steps = Math.max(0, Math.min(target, nextSteps));
    const isDone = steps >= target;
    const wasDone = Boolean(row.completed);
    if (hardMode && steps < (row.steps ?? 0)) {
      Alert.alert("Hard Mode", "Unchecking habits is disabled. Stay accountable — finish the day clean.");
      return;
    }

    const saving = togglingHabitsRef.current;
    saving.set(habitId, (saving.get(habitId) ?? 0) + 1);
    const finishSaving = () => {
      const left = (saving.get(habitId) ?? 1) - 1;
      if (left > 0) saving.set(habitId, left);
      else saving.delete(habitId);
    };
    const listKey = listKeyRef.current;
    if (isDone) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    // 1. Show it at once. The ref is updated too, so the next quick tap counts on from here.
    const show = (change: Partial<HabitRow>) => {
      habitsRef.current = habitsRef.current.map((h) => (h.id === habitId ? { ...h, ...change } : h));
      setHabits((prev) => prev.map((h) => (h.id === habitId ? { ...h, ...change } : h)));
    };
    show({
      steps,
      completed: isDone ? 1 : 0,
      completedTier: isDone ? tier ?? "standard" : undefined,
    });

    // 2. Save it, then update the challenge when the habit was finished or reopened
    try {
      await setHabitSteps(habitId, selectedDate, mode, () => ({ steps }), tier);
      finishSaving();
      if (isDone === wasDone) return;
      const challProg = await syncAutoChallengeProgress();
      if (challProg?.completedChallenge) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        Alert.alert(
          "🏆 Challenge Completed!",
          `Congratulations! You completed Challenge #${challProg.completedChallenge.id}: "${challProg.completedChallenge.name}" (+${challProg.completedChallenge.xp} XP)!\n\nNext challenge is now unlocked.`,
        );
      }
      if (saving.size === 0 && listKeyRef.current === listKey) {
        await loadHabits(true, selectedDate, true);
      }

      // Real-time Achievement Unlocked celebration when user checks off a habit
      if (isDone) {
        syncFirestoreAchievements()
          .then((newly) => {
            if (newly.length > 0) {
              router.push({
                pathname: "/achievementUnlocked",
                params: {
                  id: newly[0],
                  queue: newly.join(","),
                },
              } as any);
            }
          })
          .catch(() => { });
      }
    } catch (e) {
      finishSaving();
      if (noticeSavedLater(e)) return;
      console.error("Failed to save habit:", e);
      if (listKeyRef.current === listKey) {
        show({ steps: row.steps, completed: row.completed, completedTier: row.completedTier });
      }
      Alert.alert("Not saved", "Check your internet connection and try again.");
      if (saving.size === 0) await loadHabits(true, selectedDate, true);
    }
  };

  /** One tap is one time done. A finished habit goes back by one. */
  const handleTick = (habitId: number) => {
    const row = habitsRef.current.find((h) => h.id === habitId);
    if (!row) return;
    // An accidental double tap must not take back the tick it just made
    const now = Date.now();
    const repeated = lastTickRef.current.id === habitId && now - lastTickRef.current.at < DOUBLE_TAP_MS;
    lastTickRef.current = { id: habitId, at: now };
    if (row.completed && repeated) return;
    const next = (row.steps ?? 0) + (row.completed ? -1 : 1);
    const levels = (
      [
        ["Minimum", "minimum"],
        ["Standard", "standard"],
        ["Ambitious", "ambitious"],
      ] as const
    ).filter(([, tier]) => row.difficultyLevels?.[tier]);
    // With difficulty levels, finishing asks which one was done
    if (next < targetOf(row) || levels.length < 2 || selectedDate > todayISO()) {
      void saveSteps(habitId, next, levels.length === 1 ? levels[0][1] : undefined);
      return;
    }
    Alert.alert(
      "Which level did you do?",
      levels.map(([label, tier]) => `${label}: ${row.difficultyLevels?.[tier]}`).join("\n"),
      [
        ...levels.map(([label, tier]) => ({
          text: label,
          onPress: () => void saveSteps(habitId, next, tier),
        })),
        // Android shows three buttons at most; there, tapping outside cancels
        ...(Platform.OS === "ios" ? [{ text: "Cancel", style: "cancel" as const }] : []),
      ],
      { cancelable: true },
    );
  };

  const handleUndoStep = (habitId: number) => {
    const row = habitsRef.current.find((h) => h.id === habitId);
    if (row) void saveSteps(habitId, (row.steps ?? 0) - 1);
  };

  const handleDetoxToggle = async (value: boolean) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (value) {
      setStartDetoxOpen(true);
      return;
    }
    if (activeSession) {
      setStopDetoxOpen(true);
      return;
    }
    await setDetox(false);
  };

  // Namaz on an Excused day stays on the list but isn't part of the score
  const counted = habits.filter((h) => !h.excused);
  const completed = counted.filter((h) => h.completed).length;
  const pending = Math.max(0, counted.length - completed);
  const pct = counted.length > 0 ? Math.round((completed / counted.length) * 100) : 0;
  const weekDays = useMemo(() => getWeekDays(selectedDate), [selectedDate]);

  // Pair habits for 2-column grid rendering
  const habitPairs = useMemo(() => {
    const pairs: HabitRow[][] = [];
    for (let i = 0; i < habits.length; i += 2) {
      pairs.push(habits.slice(i, i + 2));
    }
    return pairs;
  }, [habits]);

  const progressBarCount = Math.max(habits.length, 8);

  const isDetoxCanvas = Boolean(activeSession || finishedSession);

  return (
    <>
    <ScrollView
      ref={scrollRef}
      style={{ flex: 1, backgroundColor: isDetoxCanvas ? "#DDF6EC" : "#F4F5FA" }}
      contentContainerStyle={[
        styles.scroll,
        {
          paddingTop: insets.top + spacing.sm,
          paddingBottom: spacing["5xl"] + 32 + insets.bottom,
        },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {/* ─── 1. Header (Date, Title & Detox Toggle) ────────────────── */}
      <View style={styles.headerRow}>
        <View style={styles.headerTitleWrap}>
          <Text style={styles.headerDateLabel}>
            {activeSession
              ? "Detox is on"
              : finishedSession
                ? "Detox finished"
                : formatDisplayDate(selectedDate)}
          </Text>
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              navigation.getParent<DrawerNavigationProp<any>>()?.openDrawer();
            }}
            hitSlop={8}
          >
            <Text style={styles.headerTitle}>Control Center</Text>
          </Pressable>
        </View>

        {/* Detox Capsule Switch Toggle */}
        <View style={styles.detoxCapsule}>
          <Text style={styles.detoxCapsuleText}>Detox</Text>
          <Switch
            value={Boolean(activeSession) || detox}
            onValueChange={handleDetoxToggle}
            trackColor={{ false: "#E2E8F0", true: "#0B6B53" }}
            thumbColor="#FFFFFF"
            ios_backgroundColor="#E2E8F0"
            style={Platform.OS === "ios" ? { transform: [{ scaleX: 0.8 }, { scaleY: 0.8 }] } : undefined}
          />
        </View>
      </View>

      {/* ─── DETOX 4: FINISHED CELEBRATION ─────────────────────────── */}
      {finishedSession ? (
        <DetoxFinishedView
          session={finishedSession}
          onBackToDay={() => {
            void dismissFinished();
          }}
        />
      ) : activeSession ? (
        /* ─── DETOX 2: ACTIVE EMERALD VIEW ─────────────────────────── */
        <>
          <DetoxActiveView
            session={activeSession}
            usualDoneCount={completed}
            usualTotalCount={counted.length}
            showUsualHabits={showUsualHabitsInDetox}
            onToggleShowUsualHabits={() =>
              setShowUsualHabitsInDetox((v) => !v)
            }
            onToggleTask={(taskId) => {
              void toggleTask(taskId);
            }}
            onTapBlockedCategory={() => {
              void logBlockedOpen();
            }}
            onPressUrge={() => router.push("/urgeMode")}
          />

          {showUsualHabitsInDetox && habitPairs.length > 0 ? (
            <View style={styles.gridContainer}>
              {habitPairs.map((pair, rowIdx) => (
                <View key={rowIdx} style={styles.gridRow}>
                  {pair.map((habit) => (
                    <HabitGridCard
                      key={habit.id}
                      habit={habit}
                      onToggle={handleTick}
                      onUndoStep={hardMode ? undefined : handleUndoStep}
                      onPress={() =>
                        router.push({
                          pathname: "/habitDetail",
                          params: { id: String(habit.id) },
                        })
                      }
                    />
                  ))}
                  {pair.length === 1 && (
                    <View style={[styles.gridCard, { opacity: 0, elevation: 0 }]} />
                  )}
                </View>
              ))}
            </View>
          ) : null}
        </>
      ) : (
        <>
      {/* ─── 2. 7-Day Strip (Sun..Sat) ───────────────────────────── */}
      <View style={styles.calendarStrip}>
        {weekDays.map((day) => (
          <Pressable
            key={day.iso}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setSelectedDate(day.iso);
            }}
            style={styles.calendarDayCol}
          >
            <Text style={styles.calendarDayName}>{day.dayName}</Text>
            <View style={[styles.calendarNumWrap, day.isSelected && styles.calendarNumWrapSelected]}>
              <Text style={[styles.calendarDayNum, day.isSelected && styles.calendarDayNumSelected]}>
                {day.dayNum}
              </Text>
            </View>
          </Pressable>
        ))}
      </View>

      {/* ─── 3. Environment Mode Selector (Home, Hostel, Office, Travel) ── */}
      <View style={styles.modeSelectorBar}>
        {STANDARD_MODES.map((item) => {
          const isSelected = mode === item.value;
          return (
            <Pressable
              key={item.value}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setMode(item.value);
              }}
              style={[styles.modePill, isSelected && styles.modePillSelected]}
            >
              <Text style={[styles.modePillText, isSelected && styles.modePillTextSelected]}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* ─── 4. Hero Blue/Indigo Gradient Card ───────────────────── */}
      <View style={styles.heroCard}>
        {/* Rich vibrant Royal Blue/Violet SVG Gradient */}
        <Svg style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id="heroGradient" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#3D4BF7" />
              <Stop offset="1" stopColor="#4F36EC" />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" rx={28} fill="url(#heroGradient)" />
        </Svg>

        <View style={styles.heroContent}>
          {/* Top Label */}
          <Text style={styles.heroLabel}>
            {selectedDate === todayISO() ? "Habits done today" : "Habits done that day"}
          </Text>

          {/* Main Stat & Percentage Badge */}
          <View style={styles.heroStatRow}>
            <View style={styles.heroNumberGroup}>
              <Text style={styles.heroLargeNumber}>{completed}</Text>
              <Text style={styles.heroTotalFraction}> / {counted.length}</Text>
            </View>
            <View style={styles.heroPctBadge}>
              <Text style={styles.heroPctText}>{pct}%</Text>
            </View>
          </View>

          {/* Segmented Progress Bar */}
          <View style={styles.heroProgressRow}>
            {Array.from({ length: progressBarCount }).map((_, i) => (
              <View
                key={i}
                style={[
                  styles.heroProgressSegment,
                  {
                    backgroundColor: i < completed ? "#34D399" : "rgba(255, 255, 255, 0.22)",
                  },
                ]}
              />
            ))}
          </View>

          {/* Two Streak Boxes */}
          <View style={styles.streaksRow}>
            {streakPlaces.map((place) => (
              <View key={place} style={styles.streakBox}>
                <Text style={styles.streakLabel}>
                  {STANDARD_MODES.find((m) => m.value === place)?.label} streak
                </Text>
                <Text style={styles.streakValue}>
                  {placeStreaks[place] ?? 0} {placeStreaks[place] === 1 ? "day" : "days"}
                </Text>
              </View>
            ))}
          </View>

          {/* Bottom Challenge Row */}
          <Pressable
            onPress={() => router.push("/(drawer)/(tabs)/challenges")}
            style={styles.challengeHeroRow}
          >
            <View style={styles.challengeLeft}>
              <View style={styles.challengeIconCircle}>
                <Ionicons name="water" size={18} color="#4338CA" />
              </View>
              <View style={{ marginLeft: 10 }}>
                <Text style={styles.challengeTitle}>
                  Challenge #{activeChallenge?.id ?? 1}
                </Text>
                <Text style={styles.challengeSubtitle}>
                  Day {activeChallenge?.progress ?? 0} of {activeChallenge?.duration ?? 1}
                </Text>
              </View>
            </View>
            <Text style={styles.challengeRightText}>
              {selectedDate === todayISO() && pct >= 50
                ? "Done for\ntoday"
                : "Finish 50% to\nadvance"}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* ─── 5. Urge / Recovery Alert Card -> Full-screen Urge Mode ── */}
      <Pressable
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          router.push("/urgeMode" as any);
        }}
        style={({ pressed }) => [styles.urgeCard, pressed && { opacity: 0.92 }]}
      >
        <View style={styles.urgeIconBox}>
          <Ionicons name="warning" size={22} color="#FFFFFF" />
        </View>
        <View style={styles.urgeTextBox}>
          <Text style={styles.urgeTitle}>Feeling an urge?</Text>
          <Text style={styles.urgeSubtitle}>Open Urge Mode — guided 5-step reset</Text>
        </View>
        <Ionicons
          name="chevron-forward"
          size={18}
          color="#94A3B8"
        />
      </Pressable>

      {/* Focus lock reminder if triggered */}
      {focusLock && frequentOpenWarning && (
        <FocusLockBanner
          t={t}
          onDismiss={dismissWarning}
          onOpenFocus={() => router.push("/(drawer)/focusMode")}
        />
      )}

      {/* ─── 6. Today's Habits Section & 2-Column Grid ─────────────── */}
      <View style={styles.habitsHeaderRow}>
        <Text style={styles.habitsSectionTitle}>
          {selectedDate === todayISO() ? "Today's habits" : "That day's habits"}
        </Text>
        <Text style={styles.habitsCountText}>{pending} left</Text>
      </View>

      {loadingHabits ? (
        <HabitsLoadingSkeleton count={4} variant="grid" tone="light" />
      ) : habits.length === 0 && loadFailed ? (
        <Pressable style={styles.emptyStateCard} onPress={() => loadHabits(false, selectedDate, true)}>
          <Ionicons name="cloud-offline-outline" size={32} color="#94A3B8" />
          <Text style={styles.emptyStateTitle}>Couldn't load your habits</Text>
          <Text style={styles.emptyStateSubtitle}>Check your connection, then tap here to try again.</Text>
        </Pressable>
      ) : habits.length === 0 ? (
        <View style={styles.emptyStateCard}>
          <Ionicons name="sparkles-outline" size={32} color="#94A3B8" />
          <Text style={styles.emptyStateTitle}>No habits for {mode} mode</Text>
          <Text style={styles.emptyStateSubtitle}>Tap the plus button to add your first habit.</Text>
        </View>
      ) : (
        <View style={styles.gridContainer}>
          {habitPairs.map((pair, rowIndex) => (
            <View key={rowIndex} style={styles.gridRow}>
              {pair.map((habit) => (
                <HabitGridCard
                  key={habit.id}
                  habit={habit}
                  onToggle={handleTick}
                  onUndoStep={hardMode ? undefined : handleUndoStep}
                  onPress={() =>
                    router.push({
                      pathname: "/habitDetail",
                      params: { id: String(habit.id) },
                    })
                  }
                />
              ))}
              {/* An invisible card keeps a lone last card the same width */}
              {pair.length === 1 && <View style={[styles.gridCard, { opacity: 0, elevation: 0 }]} />}
            </View>
          ))}
        </View>
      )}
        </>
      )}
    </ScrollView>

    {/* ─── DETOX 1: START MODAL ──────────────────────────────────── */}
    <StartDetoxModal
      visible={startDetoxOpen}
      onClose={() => setStartDetoxOpen(false)}
      onStart={async (preset, blocked) => {
        setStartDetoxOpen(false);
        setShowUsualHabitsInDetox(false);
        await startSession(preset, blocked);
      }}
    />

    {/* ─── DETOX 3: STOP EARLY MODAL ─────────────────────────────── */}
    <StopDetoxModal
      visible={stopDetoxOpen}
      session={activeSession}
      onKeepGoing={() => setStopDetoxOpen(false)}
      onStopDetox={async () => {
        setStopDetoxOpen(false);
        await stopSessionEarly();
      }}
    />
    </>
  );
}

/** 2-Column Habit Card matching the PDF design */
function HabitGridCard({
  habit,
  onToggle,
  onUndoStep,
  onPress,
}: {
  habit: HabitRow;
  onToggle: (id: number) => void;
  onUndoStep?: (id: number) => void;
  onPress: () => void;
}) {
  const isDone = habit.completed === 1;
  const visuals = getHabitVisuals(habit.name, habit.color);
  const target = targetOf(habit);
  const isMultiStep = target > 1;
  const doneSteps = isDone ? target : Math.min(target, habit.steps ?? 0);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.gridCard,
        pressed && { transform: [{ scale: 0.98 }] },
      ]}
    >
      {/* Top row: Left Icon container, Right Checkbox circle */}
      <View style={styles.gridCardTop}>
        {habit.customLook ? (
          <View style={[styles.gridIconWrap, { backgroundColor: habit.color + "20" }]}>
            <HabitIconView icon={parseHabitIcon(habit.icon)} color={habit.color} size={22} />
          </View>
        ) : (
          <View style={[styles.gridIconWrap, { backgroundColor: visuals.bg }]}>
            <Ionicons name={visuals.iconName as any} size={22} color={visuals.color} />
          </View>
        )}

        <Pressable
          onPress={(e) => {
            e.stopPropagation();
            onToggle(habit.id);
          }}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={
            isDone
              ? `Undo ${habit.name}`
              : isMultiStep
                ? `Add one to ${habit.name}`
                : `Mark ${habit.name} done`
          }
          style={[
            styles.checkCircle,
            isDone ? styles.checkCircleDone : styles.checkCircleTodo,
          ]}
        >
          {isDone ? (
            <Ionicons name="checkmark" size={17} color="#FFFFFF" />
          ) : isMultiStep ? (
            <Ionicons name="add" size={18} color="#64748B" />
          ) : null}
        </Pressable>
      </View>

      {/* Bottom block: Title & Status */}
      <View style={styles.gridCardBottom}>
        <Text style={styles.gridCardTitle} numberOfLines={2}>
          {habit.name}
        </Text>

        {isMultiStep ? (
          <View style={{ marginTop: 4 }}>
            <View style={styles.stepRow}>
              <Text style={styles.gridCardStatus}>
                {habit.excused ? "Excused today" : `${doneSteps} of ${target} today`}
              </Text>
              {onUndoStep && doneSteps > 0 && !isDone ? (
                <Pressable
                  onPress={(e) => {
                    e.stopPropagation();
                    onUndoStep(habit.id);
                  }}
                  hitSlop={12}
                  accessibilityRole="button"
                  accessibilityLabel={`Take one off ${habit.name}`}
                >
                  <Ionicons name="remove-circle-outline" size={20} color="#94A3B8" />
                </Pressable>
              ) : null}
            </View>
            <View style={styles.miniBarRow}>
              {Array.from({ length: target }).map((_, i) => (
                <View
                  key={i}
                  style={[
                    styles.miniBar,
                    {
                      backgroundColor:
                        i < doneSteps ? "#3B82F6" : "#E2E8F0",
                    },
                  ]}
                />
              ))}
            </View>
          </View>
        ) : (
          <Text style={styles.gridCardStatus}>
            {!isDone
              ? habit.excused
                ? "Excused today"
                : "To do"
              : habit.difficultyLevels && habit.completedTier
                ? `Done · ${habit.completedTier}`
                : "Done"}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

function FocusLockBanner({
  t,
  onDismiss,
  onOpenFocus,
}: {
  t: ReturnType<typeof useAppTheme>;
  onDismiss: () => void;
  onOpenFocus: () => void;
}) {
  return (
    <Animated.View entering={FadeInDown.duration(280)}>
      <View
        style={[
          styles.focusBanner,
          { backgroundColor: t.warning + "18", borderColor: t.warning + "55" },
        ]}
      >
        <PlatformSymbol
          ios="iphone.slash"
          material="phone-off"
          tintColor={t.warning}
          size={22}
        />
        <View style={{ flex: 1 }}>
          <Text style={[styles.focusBannerTitle, { color: t.textPrimary }]}>Frequent app opening detected</Text>
          <Text style={[styles.focusBannerSubtitle, { color: t.textSecondary }]}>
            Break the impulse loop — turn on Focus Lock or try an intervention.
          </Text>
        </View>
        <Pressable onPress={onOpenFocus} style={[styles.focusBannerBtn, { backgroundColor: t.warning }]}>
          <Text style={styles.focusBannerBtnText}>Lock</Text>
        </Pressable>
        <Pressable onPress={onDismiss} hitSlop={8} style={{ padding: 4 }}>
          <PlatformSymbol
            ios="xmark"
            material="close"
            tintColor={t.textMuted}
            size={16}
          />
        </Pressable>
      </View>
    </Animated.View>
  );
}

