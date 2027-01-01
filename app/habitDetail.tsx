/**
 * Habit Detail Screen — Redesigned to match exact modern layout (Dark & Light aware):
 * - Header: Back < | Habit Name | Edit pencil
 * - Quick horizontal habit switcher strip
 * - Hero Violet Streak Card ("Streak now", Best, This month %, "Mark today as done")
 * - Interactive Monthly Calendar Card (Done / Missed / Today / Day off)
 * - Today Status Card ("Today: still open" / "Today: done" + Reminder time)
 * - "Where you did it" per-place horizontal progress bars (Home, Hostel, Office, Travel)
 * - Routine Anchor & Reminder Card
 */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useMemo, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { HabitIconView } from "@/components/HabitIconView";
import { HabitLoader } from "@/components/HabitLoader";
import {
  HabitMonthCalendar,
  type HabitHistoryPoint,
} from "@/components/habits/HabitMonthCalendar";
import { todayISO } from "@/lib/dateUtils";
import {
  deleteHabit,
  getAllHabits,
  getHabitById,
  getHabitHistory,
  getLongestStreak,
  getStreak,
  setHabitSteps,
} from "@/lib/firestoreDatabase";
import { noticeSavedLater } from "@/lib/savedLater";
import type { Habit, Mode, TimeSlot } from "@/lib/types";
import { parseHabitIcon } from "@/lib/types";
import { SPIRITUAL_CARD_SHADOW } from "@/lib/spiritual/spiritualTheme";
import { useAppearance } from "@/store/AppearanceContext";

const VIOLET_DARK = "#6A62F6";
const VIOLET_LIGHT = "#4F3FF0";

const PLACE_ORDER: Array<{ mode: Mode; label: string }> = [
  { mode: "home", label: "Home" },
  { mode: "hostel", label: "Hostel" },
  { mode: "office", label: "Office" },
  { mode: "travel", label: "Travel" },
];

function reminderLabelForSlot(slot?: TimeSlot): string {
  switch (slot) {
    case "morning":
      return "7:30 AM";
    case "afternoon":
      return "2:00 PM";
    case "evening":
      return "6:30 PM";
    case "night":
      return "9:00 PM";
    default:
      return "9:00 PM";
  }
}

function routineAnchorLabel(habit: Habit): string {
  if (habit.stackAnchorName?.trim()) {
    const raw = habit.stackAnchorName.trim();
    return /^(after|before)\b/i.test(raw) ? raw : `After ${raw}`;
  }
  switch (habit.timeSlot) {
    case "morning":
      return "After Fajr / Morning";
    case "afternoon":
      return "After Dhuhr / Afternoon";
    case "evening":
      return "After Maghrib / Evening";
    case "night":
      return "After Isha prayer";
    default:
      return "Anytime in your day";
  }
}

export default function HabitDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { scheme } = useAppearance();
  const isDark = scheme === "dark";

  const [activeId, setActiveId] = useState<number | null>(
    id ? Number(id) : null,
  );
  const [allHabits, setAllHabits] = useState<Habit[]>([]);
  const [habit, setHabit] = useState<Habit | null>(null);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [history, setHistory] = useState<HabitHistoryPoint[]>([]);
  const [placeCounts, setPlaceCounts] = useState<Record<Mode, number>>({
    home: 0,
    hostel: 0,
    office: 0,
    travel: 0,
  });
  const [loading, setLoading] = useState(true);
  const [togglingToday, setTogglingToday] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth());

  const loadData = useCallback(async () => {
    if (!activeId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [h, habitsList, s, best, hist] = await Promise.all([
        getHabitById(activeId),
        getAllHabits().catch(() => []),
        getStreak(activeId).catch(() => 0),
        getLongestStreak(activeId).catch(() => 0),
        getHabitHistory(activeId, 120).catch(() => []),
      ]);

      setAllHabits(habitsList);
      if (h) {
        setHabit(h);
        setStreak(s);
        setBestStreak(Math.max(best, s));
        setHistory(hist);

        // Compute per-place completed day counts across matching habits (same name)
        const matchingByName = habitsList.filter(
          (item) =>
            item.name.trim().toLowerCase() === h.name.trim().toLowerCase(),
        );
        const counts: Record<Mode, number> = {
          home: 0,
          hostel: 0,
          office: 0,
          travel: 0,
        };
        const currentDoneTotal = hist.filter((pt) => pt.completed > 0).length;
        counts[h.mode] = currentDoneTotal;

        const siblingModes = matchingByName.filter((m) => m.id !== h.id);
        if (siblingModes.length > 0) {
          const siblingHistories = await Promise.all(
            siblingModes.map((sib) =>
              getHabitHistory(sib.id, 120)
                .then((list) => ({
                  mode: sib.mode,
                  done: list.filter((pt) => pt.completed > 0).length,
                }))
                .catch(() => ({ mode: sib.mode, done: 0 })),
            ),
          );
          for (const sh of siblingHistories) {
            counts[sh.mode] = (counts[sh.mode] ?? 0) + sh.done;
          }
        }
        setPlaceCounts(counts);
      } else {
        setHabit(null);
      }
    } catch (err) {
      console.warn("HabitDetail load error:", err);
    } finally {
      setLoading(false);
    }
  }, [activeId]);

  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [loadData]),
  );

  const today = todayISO();
  const isDoneToday = useMemo(
    () => history.some((pt) => pt.date === today && pt.completed > 0),
    [history, today],
  );

  const monthPct = useMemo(() => {
    const prefix = `${calYear}-${String(calMonth + 1).padStart(2, "0")}-`;
    const inMonth = history.filter((pt) => pt.date.startsWith(prefix));
    const done = inMonth.filter((pt) => pt.completed > 0).length;
    const isCurrentMonth =
      calYear === now.getFullYear() && calMonth === now.getMonth();
    const denom = isCurrentMonth
      ? Math.max(1, now.getDate())
      : Math.max(1, new Date(calYear, calMonth + 1, 0).getDate());
    return Math.min(100, Math.round((done / denom) * 100));
  }, [history, calYear, calMonth, now]);

  const handleToggleToday = async () => {
    if (!habit || togglingToday) return;
    setTogglingToday(true);
    try {
      const target = Math.max(1, habit.targetPerDay ?? 1);
      const nextSteps = isDoneToday ? 0 : target;
      Haptics.notificationAsync(
        nextSteps > 0
          ? Haptics.NotificationFeedbackType.Success
          : Haptics.NotificationFeedbackType.Warning,
      ).catch(() => {});
      await setHabitSteps(habit.id, today, habit.mode, () => ({ steps: nextSteps }));
      await loadData();
    } catch (err) {
      if (!noticeSavedLater(err)) {
        Alert.alert("Could not update", "Please try again in a moment.");
      }
    } finally {
      setTogglingToday(false);
    }
  };

  const handleDelete = () => {
    if (!habit || deleting) return;
    Alert.alert(
      "Delete Habit",
      "This removes the habit from your lists. Days you already completed still count.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              setDeleting(true);
              Haptics.notificationAsync(
                Haptics.NotificationFeedbackType.Warning,
              ).catch(() => {});
              await deleteHabit(habit.id);
              router.back();
            } catch (err) {
              if (noticeSavedLater(err)) {
                router.back();
                return;
              }
              Alert.alert("Error", "Could not delete habit.");
              setDeleting(false);
            }
          },
        },
      ],
    );
  };

  const canGoNextMonth =
    calYear < now.getFullYear() ||
    (calYear === now.getFullYear() && calMonth < now.getMonth());

  const violet = isDark ? VIOLET_DARK : VIOLET_LIGHT;
  const bg = isDark ? "#0D0F1C" : "#F1F3F8";
  const cardBg = isDark ? "#171A2B" : "#FFFFFF";
  const iconCircleBg = isDark ? "#1F2337" : "#FFFFFF";
  const textPrimary = isDark ? "#F8FAFC" : "#0F172A";
  const textMuted = isDark ? "#94A3B8" : "#64748B";
  const divider = isDark ? "rgba(255,255,255,0.08)" : "#E2E8F0";
  const lightShadow = isDark ? undefined : SPIRITUAL_CARD_SHADOW;

  if (loading && !habit) {
    return (
      <>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={[styles.centered, { backgroundColor: bg }]}>
          <HabitLoader size={120} />
        </View>
      </>
    );
  }

  if (!habit) {
    return (
      <>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={[styles.centered, { backgroundColor: bg, padding: 24 }]}>
          <Text style={[styles.notFoundTitle, { color: textPrimary }]}>
            Habit not found
          </Text>
          <Pressable
            onPress={() => router.back()}
            style={[styles.goBackBtn, { backgroundColor: violet }]}
          >
            <Text style={styles.goBackText}>Go back</Text>
          </Pressable>
        </View>
      </>
    );
  }

  const maxPlaceCount = Math.max(
    1,
    ...PLACE_ORDER.map((p) => placeCounts[p.mode] ?? 0),
  );
  const reminderTime = reminderLabelForSlot(habit.timeSlot);

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />

      <View style={[styles.root, { backgroundColor: bg }]}>
        {/* Top Bar */}
        <View
          style={[
            styles.topBar,
            { paddingTop: Math.max(insets.top, 12) + 6 },
          ]}
        >
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
                () => {},
              );
              router.back();
            }}
            style={[styles.circleBtn, { backgroundColor: iconCircleBg }, lightShadow]}
            hitSlop={10}
          >
            <Ionicons name="chevron-back" size={20} color={textPrimary} />
          </Pressable>

          <Text
            style={[styles.headerTitle, { color: textPrimary }]}
            numberOfLines={1}
          >
            {habit.name}
          </Text>

          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
                () => {},
              );
              router.push({
                pathname: "/addHabit",
                params: { editId: String(habit.id) },
              });
            }}
            style={[styles.circleBtn, { backgroundColor: iconCircleBg }, lightShadow]}
            hitSlop={10}
          >
            <Ionicons name="create-outline" size={19} color={textPrimary} />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            { paddingBottom: Math.max(insets.bottom, 20) + 28 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* Horizontal Quick Habit Switcher */}
          {allHabits.length > 1 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.switcherRow}
            >
              {allHabits.map((item) => {
                const selected = item.id === habit.id;
                const parsed = parseHabitIcon(item.icon);
                const tintBg = isDark
                  ? `${item.color || violet}24`
                  : `${item.color || violet}18`;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => {
                      if (selected) return;
                      Haptics.selectionAsync().catch(() => {});
                      setActiveId(item.id);
                    }}
                    style={[
                      styles.switcherTile,
                      { backgroundColor: tintBg },
                      selected && { borderColor: violet },
                    ]}
                  >
                    <HabitIconView
                      icon={parsed}
                      color={item.color || violet}
                      size={22}
                    />
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

          {/* Hero Violet Streak Card */}
          <View style={[styles.heroCard, { backgroundColor: violet }]}>
            <View style={styles.heroTopRow}>
              <View>
                <Text style={styles.heroLabel}>Streak now</Text>
                <View style={styles.heroStreakRow}>
                  <Text style={styles.heroStreakNum}>{streak}</Text>
                  <Text style={styles.heroStreakUnit}>
                    {streak === 1 ? "day" : "days"}
                  </Text>
                </View>
              </View>

              <View style={styles.heroRightStats}>
                <Text style={styles.heroRightLine}>
                  Best: {bestStreak} {bestStreak === 1 ? "day" : "days"}
                </Text>
                <Text style={styles.heroRightLine}>
                  This month: {monthPct}%
                </Text>
              </View>
            </View>

            <Pressable
              disabled={togglingToday}
              onPress={handleToggleToday}
              style={({ pressed }) => [
                styles.heroCta,
                pressed && { opacity: 0.92, transform: [{ scale: 0.99 }] },
              ]}
            >
              <Text style={styles.heroCtaText}>
                {isDoneToday ? "Marked done today ✓" : "Mark today as done"}
              </Text>
            </Pressable>
          </View>

          {/* Monthly Calendar Card */}
          <HabitMonthCalendar
            year={calYear}
            month={calMonth}
            history={history}
            createdAtISO={habit.createdAt}
            isDark={isDark}
            canGoNext={canGoNextMonth}
            onPrevMonth={() => {
              if (calMonth === 0) {
                setCalYear((y) => y - 1);
                setCalMonth(11);
              } else {
                setCalMonth((m) => m - 1);
              }
            }}
            onNextMonth={() => {
              if (!canGoNextMonth) return;
              if (calMonth === 11) {
                setCalYear((y) => y + 1);
                setCalMonth(0);
              } else {
                setCalMonth((m) => m + 1);
              }
            }}
          />

          {/* Today Status Card */}
          <View style={[styles.infoCard, { backgroundColor: cardBg }, lightShadow]}>
            <View
              style={[
                styles.iconSquare,
                {
                  backgroundColor: isDoneToday
                    ? isDark ? "rgba(70,158,116,0.2)" : "#DCF6EA"
                    : isDark ? "rgba(106,98,246,0.2)" : "#EAE7FF",
                },
              ]}
            >
              <Ionicons
                name={isDoneToday ? "checkmark-circle-outline" : "time-outline"}
                size={20}
                color={
                  isDoneToday
                    ? isDark ? "#469E74" : "#0B7A57"
                    : isDark ? "#A5A0FF" : violet
                }
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.infoTitle, { color: textPrimary }]}>
                {isDoneToday ? "Today: done" : "Today: still open"}
              </Text>
              <Text style={[styles.infoSub, { color: textMuted }]}>
                Reminder at {reminderTime}
              </Text>
            </View>
          </View>

          {/* Where You Did It Card */}
          <View style={[styles.whereCard, { backgroundColor: cardBg }, lightShadow]}>
            <Text style={[styles.whereTitle, { color: textPrimary }]}>
              Where you did it
            </Text>
            <Text style={[styles.whereSub, { color: textMuted }]}>
              Every place keeps its own count
            </Text>

            <View style={styles.placeList}>
              {PLACE_ORDER.map((pl) => {
                const count = placeCounts[pl.mode] ?? 0;
                const fillPct =
                  count > 0
                    ? Math.max(10, Math.round((count / maxPlaceCount) * 100))
                    : 0;
                return (
                  <View key={pl.mode} style={styles.placeRow}>
                    <Text style={[styles.placeName, { color: textPrimary }]}>
                      {pl.label}
                    </Text>
                    <View
                      style={[
                        styles.placeTrack,
                        {
                          backgroundColor: isDark
                            ? "rgba(255,255,255,0.08)"
                            : "#E8ECF5",
                        },
                      ]}
                    >
                      {fillPct > 0 ? (
                        <View
                          style={[
                            styles.placeFill,
                            { width: `${fillPct}%` as const, backgroundColor: violet },
                          ]}
                        />
                      ) : null}
                    </View>
                    <Text style={[styles.placeCount, { color: textPrimary }]}>
                      {count} {count === 1 ? "day" : "days"}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>

          {/* Routine Anchor & Reminder Card */}
          <View style={[styles.routineCard, { backgroundColor: cardBg }, lightShadow]}>
            <View style={styles.routineRow}>
              <View
                style={[
                  styles.iconSquare,
                  { backgroundColor: isDark ? "rgba(106,98,246,0.2)" : "#EAE7FF" },
                ]}
              >
                <Ionicons name="link-outline" size={20} color={isDark ? "#A5A0FF" : violet} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.infoTitle, { color: textPrimary }]}>
                  {routineAnchorLabel(habit)}
                </Text>
                <Text style={[styles.infoSub, { color: textMuted }]}>
                  Routine anchor
                </Text>
              </View>
            </View>

            <View style={[styles.dividerLine, { backgroundColor: divider }]} />

            <View style={styles.routineRow}>
              <View
                style={[
                  styles.iconSquare,
                  { backgroundColor: isDark ? "rgba(245,185,76,0.18)" : "#FEF3C7" },
                ]}
              >
                <Ionicons
                  name="notifications-outline"
                  size={20}
                  color={isDark ? "#F5B94C" : "#B45309"}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.infoTitle, { color: textPrimary }]}>
                  {reminderTime}
                </Text>
                <Text style={[styles.infoSub, { color: textMuted }]}>
                  Reminder, only if it is not done
                </Text>
              </View>
            </View>
          </View>

          {/* Subtle Delete Habit Action */}
          <Pressable
            onPress={handleDelete}
            disabled={deleting}
            style={styles.deleteBtn}
          >
            <Ionicons name="trash-outline" size={16} color="#E05A47" />
            <Text style={styles.deleteText}>
              {deleting ? "Deleting..." : "Delete habit"}
            </Text>
          </Pressable>
        </ScrollView>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  notFoundTitle: {
    fontSize: 20,
    fontWeight: "800",
    marginBottom: 14,
  },
  goBackBtn: {
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 999,
  },
  goBackText: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingBottom: 12,
    gap: 12,
  },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    flex: 1,
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.4,
  },
  scroll: {
    paddingHorizontal: 18,
    gap: 14,
  },
  switcherRow: {
    gap: 8,
    paddingVertical: 2,
  },
  switcherTile: {
    width: 48,
    height: 48,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "transparent",
  },
  switcherTileSelected: {
    borderColor: "#8B84FF",
  },
  heroCard: {
    borderRadius: 24,
    padding: 18,
    gap: 16,
  },
  heroTopRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
  },
  heroLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "rgba(255,255,255,0.88)",
  },
  heroStreakRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 6,
    marginTop: 2,
  },
  heroStreakNum: {
    fontSize: 44,
    fontWeight: "900",
    color: "#FFFFFF",
    letterSpacing: -1,
    lineHeight: 48,
  },
  heroStreakUnit: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  heroRightStats: {
    alignItems: "flex-end",
    gap: 4,
    paddingBottom: 6,
  },
  heroRightLine: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "rgba(255,255,255,0.92)",
  },
  heroCta: {
    height: 50,
    borderRadius: 25,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  heroCtaText: {
    fontSize: 15.5,
    fontWeight: "800",
    color: "#3F37C9",
  },
  infoCard: {
    borderRadius: 20,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  iconSquare: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  infoTitle: {
    fontSize: 15.5,
    fontWeight: "800",
  },
  infoSub: {
    marginTop: 2,
    fontSize: 13,
    fontWeight: "500",
  },
  whereCard: {
    borderRadius: 22,
    padding: 18,
  },
  whereTitle: {
    fontSize: 17,
    fontWeight: "800",
  },
  whereSub: {
    marginTop: 2,
    fontSize: 13,
    fontWeight: "500",
    marginBottom: 14,
  },
  placeList: {
    gap: 13,
  },
  placeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  placeName: {
    width: 58,
    fontSize: 14,
    fontWeight: "700",
  },
  placeTrack: {
    flex: 1,
    height: 9,
    borderRadius: 5,
    overflow: "hidden",
  },
  placeFill: {
    height: "100%",
    borderRadius: 5,
  },
  placeCount: {
    width: 56,
    textAlign: "right",
    fontSize: 13.5,
    fontWeight: "700",
  },
  routineCard: {
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  routineRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 13,
  },
  dividerLine: {
    height: StyleSheet.hairlineWidth,
  },
  deleteBtn: {
    marginTop: 4,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
  },
  deleteText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#E05A47",
  },
});
