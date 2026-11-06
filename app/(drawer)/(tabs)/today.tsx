import { Ionicons } from "@expo/vector-icons";
import { type DrawerNavigationProp } from "@react-navigation/drawer";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useNavigation, useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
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

import { HabitsLoadingSkeleton } from "@/components/HabitSkeleton";
import { PlatformSymbol, type MaterialIconName } from "@/components/PlatformSymbol";
import { todayISO } from "@/lib/dateUtils";
import { getCurrentFirebaseUser } from "@/lib/firebase";
import {
  getChallenges,
  getDailyIntervention,
  getModeStreak,
  getTodayHabits,
  recordDailyInterventionAction,
  syncAutoChallengeProgress,
  toggleHabit
} from "@/lib/firestoreDatabase";
import type { Challenge, Habit, HabitDifficultyTier, Mode } from "@/lib/types";
import { useScrollToTopOnTabFocus } from "@/lib/useScrollToTopOnTabFocus";
import { useDetox } from "@/store/DetoxContext";
import { useFocusLock } from "@/store/FocusContext";
import { useHardMode } from "@/store/HardModeContext";
import { useMode } from "@/store/ModeContext";
import { styles } from "@/styles/today.styles";
import { useAppTheme } from "@/theme";
import { spacing } from "@/theme/spacing";

type HabitRow = Habit & { completed: number; completedTier?: HabitDifficultyTier };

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

export default function TodayScreen() {
  const t = useAppTheme();
  const router = useRouter();
  const navigation = useNavigation<DrawerNavigationProp<any>>();
  const insets = useSafeAreaInsets();
  const { mode, setMode } = useMode();
  const { detox, setDetox, streak: detoxStreak, refreshStreak } = useDetox();
  const { hardMode } = useHardMode();
  const { focusLock, frequentOpenWarning, dismissWarning } = useFocusLock();

  const [selectedDate, setSelectedDate] = useState<string>(todayISO());
  const [habits, setHabits] = useState<HabitRow[]>([]);
  const [loadingHabits, setLoadingHabits] = useState(true);
  const [homeStreak, setHomeStreak] = useState(0);
  const [hostelStreak, setHostelStreak] = useState(0);
  const [urgeToolsOn, setUrgeToolsOn] = useState(false);
  const [activeChallenge, setActiveChallenge] = useState<Challenge | null>(null);
  const scrollRef = useScrollToTopOnTabFocus();

  const habitsRef = useRef<HabitRow[]>([]);
  habitsRef.current = habits;
  const togglingHabitsRef = useRef<Set<number>>(new Set());

  const loadHabits = useCallback(
    async (silent = false, targetDate?: string, force = false) => {
      if (!getCurrentFirebaseUser()) {
        setHabits([]);
        setHomeStreak(0);
        setHostelStreak(0);
        setActiveChallenge(null);
        setLoadingHabits(false);
        return;
      }
      const day = targetDate ?? selectedDate ?? todayISO();
      try {
        if (!silent && habitsRef.current.length === 0) {
          setLoadingHabits(true);
        }
        const [rows, challengesList] = await Promise.all([
          getTodayHabits(mode, detox, force, day),
          getChallenges().catch(() => []),
        ]);
        setHabits(rows);

        const curChall = challengesList.find((c) => c.status === "active") ?? null;
        setActiveChallenge(curChall);

        const [hs, hos] = await Promise.all([
          getModeStreak("home"),
          getModeStreak("hostel"),
        ]);
        setHomeStreak(hs);
        setHostelStreak(hos);

        if (detox) {
          await refreshStreak();
        }
      } catch (e) {
        console.error("Failed to load habits", e);
      } finally {
        setLoadingHabits(false);
      }
    },
    [mode, detox, refreshStreak, selectedDate],
  );

  useFocusEffect(
    useCallback(() => {
      const hasExistingHabits = habitsRef.current.length > 0;
      loadHabits(hasExistingHabits, selectedDate);
    }, [loadHabits, selectedDate]),
  );

  const handleToggle = async (habitId: number, tier?: HabitDifficultyTier) => {
    if (selectedDate > todayISO()) {
      Alert.alert("Future Date", "Habits cannot be logged in advance for future dates.");
      return;
    }

    if (togglingHabitsRef.current.has(habitId)) {
      return;
    }
    togglingHabitsRef.current.add(habitId);

    const row = habits.find((h) => h.id === habitId);
    if (hardMode && row && row.completed) {
      togglingHabitsRef.current.delete(habitId);
      Alert.alert("Hard Mode", "Unchecking habits is disabled. Stay accountable — finish the day clean.");
      return;
    }

    const previousHabits = habitsRef.current;
    const nextCompleted = row ? !row.completed : true;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

    // 1. Instant optimistic update in local state (0ms)
    setHabits((prev) =>
      prev.map((h) =>
        h.id === habitId
          ? {
            ...h,
            completed: nextCompleted ? 1 : 0,
            completedTier: nextCompleted ? tier ?? "standard" : undefined,
          }
          : h,
      ),
    );

    // 2. Persist to Firestore & sync cache + challenge progression
    try {
      await toggleHabit(habitId, selectedDate, mode, tier, nextCompleted);
      const challProg = await syncAutoChallengeProgress();
      if (challProg?.completedChallenge) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        Alert.alert(
          "🏆 Challenge Completed!",
          `Congratulations! You completed Challenge #${challProg.completedChallenge.id}: "${challProg.completedChallenge.name}" (+${challProg.completedChallenge.xp} XP)!\n\nNext challenge is now unlocked.`,
        );
      }
      await loadHabits(true, selectedDate, true);
    } catch (e) {
      console.error("Failed to toggle habit:", e);
      setHabits(previousHabits);
      Alert.alert("Sync Failed", "Could not update habit in Firestore. Please check your internet connection.");
      await loadHabits(true, selectedDate, true);
    } finally {
      togglingHabitsRef.current.delete(habitId);
    }
  };

  const handleDetoxToggle = async (value: boolean) => {
    Haptics.notificationAsync(
      value ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning,
    );
    await setDetox(value);
  };

  const completed = habits.filter((h) => h.completed).length;
  const pending = Math.max(0, habits.length - completed);
  const pct = habits.length > 0 ? Math.round((completed / habits.length) * 100) : 0;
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

  return (
    <ScrollView
      ref={scrollRef}
      style={{ flex: 1, backgroundColor: "#F4F5FA" }}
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
          <Text style={styles.headerDateLabel}>{formatDisplayDate(selectedDate)}</Text>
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
            value={detox}
            onValueChange={handleDetoxToggle}
            trackColor={{ false: "#E2E8F0", true: "#10B981" }}
            thumbColor="#FFFFFF"
            ios_backgroundColor="#E2E8F0"
            style={Platform.OS === "ios" ? { transform: [{ scaleX: 0.8 }, { scaleY: 0.8 }] } : undefined}
          />
        </View>
      </View>

      {/* ─── 2. 7-Day Strip (Sun..Sat) ───────────────────────────── */}
      <View style={styles.calendarStrip}>
        {weekDays.map((day) => (
          <Pressable
            key={day.iso}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setSelectedDate(day.iso);
              loadHabits(false, day.iso);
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
          <Text style={styles.heroLabel}>Habits done today</Text>

          {/* Main Stat & Percentage Badge */}
          <View style={styles.heroStatRow}>
            <View style={styles.heroNumberGroup}>
              <Text style={styles.heroLargeNumber}>{completed}</Text>
              <Text style={styles.heroTotalFraction}> / {habits.length}</Text>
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
            <View style={styles.streakBox}>
              <Text style={styles.streakLabel}>Home streak</Text>
              <Text style={styles.streakValue}>{homeStreak} days</Text>
            </View>
            <View style={styles.streakBox}>
              <Text style={styles.streakLabel}>Hostel streak</Text>
              <Text style={styles.streakValue}>{hostelStreak} days</Text>
            </View>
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
                  Day {activeChallenge?.progress ? (activeChallenge.progress === 1 ? "One" : activeChallenge.progress) : "One"} · {completed} / {Math.max(1, Math.ceil(habits.length * 0.5))}
                </Text>
              </View>
            </View>
            <Text style={styles.challengeRightText}>
              Finish 50% to{"\n"}advance
            </Text>
          </Pressable>
        </View>
      </View>

      {/* ─── 5. Urge / Recovery Alert Card ────────────────────────── */}
      <Pressable
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          setUrgeToolsOn((prev) => !prev);
        }}
        style={({ pressed }) => [styles.urgeCard, pressed && { opacity: 0.92 }]}
      >
        <View style={styles.urgeIconBox}>
          <Ionicons name="warning" size={22} color="#FFFFFF" />
        </View>
        <View style={styles.urgeTextBox}>
          <Text style={styles.urgeTitle}>Feeling an urge?</Text>
          <Text style={styles.urgeSubtitle}>Open recovery actions and log it</Text>
        </View>
        <Ionicons
          name={urgeToolsOn ? "chevron-down" : "chevron-forward"}
          size={18}
          color="#94A3B8"
        />
      </Pressable>

      {/* Expandable Recovery Actions Panel */}
      <UrgeRecoveryPanel
        visible={urgeToolsOn}
        onLogged={() => loadHabits(true)}
        onAllComplete={() => setUrgeToolsOn(false)}
        t={t}
      />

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
        <Text style={styles.habitsSectionTitle}>Today's habits</Text>
        <Text style={styles.habitsCountText}>{pending} left</Text>
      </View>

      {loadingHabits ? (
        <HabitsLoadingSkeleton />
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
                  onToggle={handleToggle}
                  onPress={() =>
                    router.push({
                      pathname: "/habitDetail",
                      params: { id: String(habit.id) },
                    })
                  }
                />
              ))}
              {pair.length === 1 && <View style={{ flex: 1 }} />}
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

/** 2-Column Habit Card matching the PDF design */
function HabitGridCard({
  habit,
  onToggle,
  onPress,
}: {
  habit: HabitRow;
  onToggle: (id: number) => void;
  onPress: () => void;
}) {
  const isDone = habit.completed === 1;
  const visuals = getHabitVisuals(habit.name, habit.color);
  const target = habit.targetPerDay ?? 1;
  const isMultiStep = target > 1;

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
        <View style={[styles.gridIconWrap, { backgroundColor: visuals.bg }]}>
          <Ionicons name={visuals.iconName as any} size={22} color={visuals.color} />
        </View>

        <Pressable
          onPress={(e) => {
            e.stopPropagation();
            onToggle(habit.id);
          }}
          hitSlop={10}
          style={[
            styles.checkCircle,
            isDone ? styles.checkCircleDone : styles.checkCircleTodo,
          ]}
        >
          {isDone && <Ionicons name="checkmark" size={17} color="#FFFFFF" />}
        </Pressable>
      </View>

      {/* Bottom block: Title & Status */}
      <View style={styles.gridCardBottom}>
        <Text style={styles.gridCardTitle} numberOfLines={2}>
          {habit.name}
        </Text>

        {isMultiStep ? (
          <View style={{ marginTop: 4 }}>
            <Text style={styles.gridCardStatus}>
              {habit.completed || 0} of {target} today
            </Text>
            <View style={styles.miniBarRow}>
              {Array.from({ length: target }).map((_, i) => (
                <View
                  key={i}
                  style={[
                    styles.miniBar,
                    {
                      backgroundColor:
                        i < (habit.completed || 0) ? "#3B82F6" : "#E2E8F0",
                    },
                  ]}
                />
              ))}
            </View>
          </View>
        ) : (
          <Text style={styles.gridCardStatus}>
            {isDone ? "Done" : "To do"}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

// ─── Recovery Actions Data & Panel ─────────────────────────────

const RECOVERY_ACTIONS = [
  {
    label: "Walk 10 minutes",
    icon: { ios: "figure.walk", android: "directions-walk", web: "directions-walk" },
    material: "directions-walk" as MaterialIconName,
    color: "#34D399",
  },
  {
    label: "Do pushups",
    icon: { ios: "figure.strengthtraining.traditional", android: "fitness-center", web: "fitness-center" },
    material: "fitness-center",
    color: "#22D3EE",
  },
  {
    label: "Cold shower",
    icon: { ios: "drop.fill", android: "water-drop", web: "water-drop" },
    material: "water-drop",
    color: "#60A5FA",
  },
  {
    label: "Read Quran",
    icon: { ios: "book.fill", android: "menu-book", web: "menu-book" },
    material: "menu-book",
    color: "#4ADE80",
  },
  {
    label: "Pray",
    icon: { ios: "moon.stars.fill", android: "self-improvement", web: "self-improvement" },
    material: "hands-pray",
    color: "#A78BFA",
  },
  {
    label: "Deep breathing",
    icon: { ios: "wind", android: "air", web: "air" },
    material: "air",
    color: "#F472B6",
  },
];

function UrgeRecoveryPanel({
  visible,
  onLogged,
  onAllComplete,
  t,
}: {
  visible: boolean;
  onLogged: () => void;
  onAllComplete: () => void;
  t: ReturnType<typeof useAppTheme>;
}) {
  const [completedActions, setCompletedActions] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (visible) {
      getDailyIntervention()
        .then((doc) => {
          if (doc && Array.isArray(doc.actions)) {
            const doneLabels = doc.actions
              .filter((a) => a.completed)
              .map((a) => a.action || a.actionName)
              .filter(Boolean) as string[];
            if (doneLabels.length > 0) {
              setCompletedActions(new Set(doneLabels));
            }
          }
        })
        .catch(() => { });
    }
  }, [visible]);

  if (!visible) return null;

  const handlePickAction = async (label: string) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

    let nextSize = 0;
    setCompletedActions((prev) => {
      const next = new Set(prev).add(label);
      nextSize = next.size;
      return next;
    });

    onLogged();

    try {
      await recordDailyInterventionAction(label, RECOVERY_ACTIONS.length);
    } catch (e) {
      console.warn("Failed to record recovery intervention:", e);
    }

    if (nextSize >= RECOVERY_ACTIONS.length) {
      Alert.alert(
        "Proud of you",
        "Congratulations — you completed the full recovery plan. That urge is done. Stay strong.",
        [{ text: "Alhamdulillah", onPress: onAllComplete }],
      );
    }
  };

  return (
    <Animated.View entering={FadeInDown.duration(280)} style={styles.urgePanel}>
      <Text style={[styles.urgePanelTitle, { color: t.textPrimary }]}>
        Pick a recovery action
      </Text>
      <View style={styles.actionList}>
        {RECOVERY_ACTIONS.map((action, i) => {
          const done = completedActions.has(action.label);
          return (
            <Animated.View
              key={action.label}
              entering={FadeInDown.delay(i * 40).springify().damping(18)}
            >
              <Pressable
                style={[
                  styles.actionRow,
                  { backgroundColor: done ? action.color + "18" : "#FFFFFF" },
                  done && { borderColor: action.color, borderWidth: 1 },
                ]}
                onPress={() => !done && handlePickAction(action.label)}
                disabled={done}
              >
                <View style={[styles.actionIcon, { backgroundColor: action.color + "22" }]}>
                  <PlatformSymbol
                    ios={action.icon.ios}
                    material={action.material}
                    tintColor={action.color}
                    size={18}
                  />
                </View>
                <Text style={[styles.actionLabel, { opacity: done ? 0.55 : 1, color: t.textPrimary }]}>
                  {action.label}
                </Text>
                {done ? (
                  <View style={[styles.actionCheck, { backgroundColor: action.color }]}>
                    <PlatformSymbol ios="checkmark" material="check" tintColor="#fff" size={12} />
                  </View>
                ) : (
                  <PlatformSymbol
                    ios="chevron.right"
                    material="chevron-right"
                    tintColor={t.textMuted}
                    size={14}
                  />
                )}
              </Pressable>
            </Animated.View>
          );
        })}
      </View>
    </Animated.View>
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

