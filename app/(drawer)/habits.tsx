/**
 * Screen 5 — My Habits (`app/(drawer)/habits.tsx`)
 * Exact match to the redesigned My Habits screen:
 * - 3-Tab Segmented Control: Hostel | Home | Travel (Office removed per user request)
 * - Right circular violet + button to add a habit
 * - Tap a habit to edit it; toggle switch OFF to soft-pause without losing its history
 * - Light-blue auto-tick info banner at the bottom
 */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useMemo, useState } from "react";
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  IconTile,
  SpiritualCard,
  SpiritualLoadingView,
  SpiritualScreenHeader,
  SpiritualSegmentedControl,
  SpiritualToggle,
} from "@/components/spiritual/SpiritualPrimitives";
import { deleteHabit, getAllHabits } from "@/lib/firestoreDatabase";
import {
  getPausedHabitsMeta,
  toggleHabitPaused,
} from "@/lib/profile/profileStorage";
import { formatDayMonth } from "@/lib/spiritual/prayerMath";
import {
  SPIRITUAL_COLORS,
  SPIRITUAL_RADII,
} from "@/lib/spiritual/spiritualTheme";
import type { Habit, LifeArea } from "@/lib/types";
import { useMode } from "@/store/ModeContext";

type PlaceTab = "hostel" | "home" | "travel";

function getHabitTileVisual(habit: Habit): {
  icon: keyof typeof Ionicons.glyphMap;
  bg: string;
  color: string;
} {
  const lower = habit.name.toLowerCase();
  if (lower.includes("explicit") || lower.includes("detox") || lower.includes("porn")) {
    return {
      icon: "shield-checkmark-outline",
      bg: SPIRITUAL_COLORS.coralTint,
      color: SPIRITUAL_COLORS.coral,
    };
  }
  if (lower.includes("phone") || lower.includes("screen") || lower.includes("scroll")) {
    return {
      icon: "phone-portrait-outline",
      bg: SPIRITUAL_COLORS.goldTint,
      color: SPIRITUAL_COLORS.goldIcon,
    };
  }
  if (lower.includes("namaz") || lower.includes("prayer") || lower.includes("fajr")) {
    return {
      icon: "moon-outline",
      bg: SPIRITUAL_COLORS.emeraldTint,
      color: SPIRITUAL_COLORS.emeraldIcon,
    };
  }
  if (lower.includes("quran") || lower.includes("tilawat")) {
    return {
      icon: "book-outline",
      bg: SPIRITUAL_COLORS.emeraldTint,
      color: SPIRITUAL_COLORS.emeraldIcon,
    };
  }
  if (lower.includes("walk") || lower.includes("step")) {
    return {
      icon: "footsteps-outline",
      bg: SPIRITUAL_COLORS.blueTint,
      color: SPIRITUAL_COLORS.blueIcon,
    };
  }
  if (lower.includes("cold") || lower.includes("shower") || lower.includes("water")) {
    return {
      icon: "water-outline",
      bg: "#EEF0F7",
      color: SPIRITUAL_COLORS.lightInk,
    };
  }

  const byArea: Record<
    LifeArea,
    { icon: keyof typeof Ionicons.glyphMap; bg: string; color: string }
  > = {
    spiritual: {
      icon: "moon-outline",
      bg: SPIRITUAL_COLORS.emeraldTint,
      color: SPIRITUAL_COLORS.emeraldIcon,
    },
    physical: {
      icon: "barbell-outline",
      bg: SPIRITUAL_COLORS.blueTint,
      color: SPIRITUAL_COLORS.blueIcon,
    },
    walk: {
      icon: "footsteps-outline",
      bg: SPIRITUAL_COLORS.blueTint,
      color: SPIRITUAL_COLORS.blueIcon,
    },
    mental: {
      icon: "time-outline",
      bg: SPIRITUAL_COLORS.violetTint,
      color: SPIRITUAL_COLORS.violet,
    },
    work: {
      icon: "briefcase-outline",
      bg: SPIRITUAL_COLORS.violetTint,
      color: SPIRITUAL_COLORS.violet,
    },
    learning: {
      icon: "time-outline",
      bg: SPIRITUAL_COLORS.violetTint,
      color: SPIRITUAL_COLORS.violet,
    },
    cold_shower: {
      icon: "water-outline",
      bg: "#EEF0F7",
      color: SPIRITUAL_COLORS.lightInk,
    },
    reading: {
      icon: "book-outline",
      bg: SPIRITUAL_COLORS.emeraldTint,
      color: SPIRITUAL_COLORS.emeraldIcon,
    },
    meditation: {
      icon: "leaf-outline",
      bg: SPIRITUAL_COLORS.emeraldTint,
      color: SPIRITUAL_COLORS.emeraldIcon,
    },
    stretching: {
      icon: "body-outline",
      bg: SPIRITUAL_COLORS.blueTint,
      color: SPIRITUAL_COLORS.blueIcon,
    },
    food: {
      icon: "restaurant-outline",
      bg: SPIRITUAL_COLORS.goldTint,
      color: SPIRITUAL_COLORS.goldIcon,
    },
  };

  return (
    byArea[habit.lifeArea] ?? {
      icon: "checkmark-circle-outline",
      bg: SPIRITUAL_COLORS.violetTint,
      color: SPIRITUAL_COLORS.violet,
    }
  );
}

function getHabitSubtitle(
  habit: Habit,
  pausedMeta: Record<number, string>,
): string {
  if (habit.archived) {
    const pausedIso = pausedMeta[habit.id];
    return pausedIso ? `Paused since ${formatDayMonth(pausedIso)}` : "Paused";
  }
  const lower = habit.name.toLowerCase();
  if (habit.lifeArea === "spiritual" || lower.includes("namaz") || lower.includes("quran")) {
    return habit.targetPerDay > 1
      ? `${habit.targetPerDay} a day, from Deen`
      : "From Deen";
  }
  if (habit.lifeArea === "physical" || lower.includes("exercise") || lower.includes("gym")) {
    return "From Fitness";
  }
  if (habit.lifeArea === "learning" || lower.includes("study") || lower.includes("focus")) {
    return habit.targetPerDay > 1
      ? `${habit.targetPerDay} a day, from Focus`
      : "From Focus";
  }
  if (habit.timeSlot && habit.timeSlot !== "anytime") {
    const slotMap: Record<string, string> = {
      morning: "Morning",
      afternoon: "Afternoon",
      evening: "Evening",
      night: "At night",
    };
    return slotMap[habit.timeSlot] ?? "Every day";
  }
  return "Every day";
}

export default function MyHabitsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { mode: currentMode } = useMode();

  const initialTab: PlaceTab =
    currentMode === "home" || currentMode === "travel" ? currentMode : "hostel";

  const [tab, setTab] = useState<PlaceTab>(initialTab);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [pausedMeta, setPausedMeta] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [all, meta] = await Promise.all([
        getAllHabits().catch(() => [] as Habit[]),
        getPausedHabitsMeta(),
      ]);
      setHabits(all);
      setPausedMeta(meta);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const visibleHabits = useMemo(() => {
    return habits
      .filter((h) => h.mode === tab)
      .sort((a, b) => {
        // Active habits first, paused at bottom
        if (Boolean(a.archived) !== Boolean(b.archived)) {
          return a.archived ? 1 : -1;
        }
        return (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
      });
  }, [habits, tab]);

  const handleTogglePause = async (habit: Habit, isActiveNext: boolean) => {
    const willPause = !isActiveNext;
    // Optimistic UI update
    setHabits((prev) =>
      prev.map((h) => (h.id === habit.id ? { ...h, archived: willPause } : h)),
    );
    const nextMeta = await toggleHabitPaused(habit, willPause);
    setPausedMeta(nextMeta);
  };

  const handleLongPressDelete = (habit: Habit) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => { });
    Alert.alert(
      "Delete habit?",
      `Delete "${habit.name}" permanently, or switch it off to pause without losing its history.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            await deleteHabit(habit.id).catch(() => { });
            setHabits((prev) => prev.filter((h) => h.id !== habit.id));
          },
        },
      ],
    );
  };

  if (loading) {
    return <SpiritualLoadingView label="Loading your habits..." />;
  }

  return (
    <View style={styles.root}>
      <SpiritualScreenHeader
        title="My habits"
        onBack={() => router.back()}
        right={
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { });
              router.push("/addHabit" as any);
            }}
            accessibilityRole="button"
            accessibilityLabel="Add new habit"
            style={({ pressed }) => [
              styles.addBtn,
              pressed && { opacity: 0.88, transform: [{ scale: 0.94 }] },
            ]}
          >
            <Ionicons name="add" size={24} color="#FFFFFF" />
          </Pressable>
        }
      />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + 28 },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void load();
            }}
            tintColor={SPIRITUAL_COLORS.violet}
          />
        }
      >
        {/* 3-Tab Segmented Control: Hostel | Home | Travel (NO Office) */}
        <SpiritualSegmentedControl<PlaceTab>
          value={tab}
          onChange={setTab}
          options={[
            { value: "hostel", label: "Hostel" },
            { value: "home", label: "Home" },
            { value: "travel", label: "Travel" },
          ]}
        />

        <Text style={styles.helperText}>
          Tap a habit to edit it. Switch it off to pause without losing its history.
        </Text>

        {/* Habits List Card */}
        {visibleHabits.length === 0 ? (
          <SpiritualCard style={styles.emptyCard}>
            <IconTile
              icon="sparkles-outline"
              bg={SPIRITUAL_COLORS.violetTint}
              color={SPIRITUAL_COLORS.violet}
            />
            <Text style={styles.emptyTitle}>
              No habits in {tab.charAt(0).toUpperCase() + tab.slice(1)} yet
            </Text>
            <Text style={styles.emptySub}>
              Tap the + button above to add a daily habit for this place.
            </Text>
          </SpiritualCard>
        ) : (
          <SpiritualCard style={styles.listCard}>
            {visibleHabits.map((habit, idx) => {
              const vis = getHabitTileVisual(habit);
              const isPaused = Boolean(habit.archived);
              const subtitle = getHabitSubtitle(habit, pausedMeta);

              return (
                <View key={habit.id}>
                  {idx > 0 ? <View style={styles.divider} /> : null}
                  <Pressable
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => { });
                      router.push(`/habitDetail?id=${habit.id}` as any);
                    }}
                    onLongPress={() => handleLongPressDelete(habit)}
                    style={[styles.habitRow, isPaused && { opacity: 0.68 }]}
                  >
                    <IconTile icon={vis.icon} bg={vis.bg} color={vis.color} />
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={styles.habitTitle}>
                        {habit.name}
                      </Text>
                      <Text numberOfLines={1} style={styles.habitSub}>
                        {subtitle}
                      </Text>
                    </View>
                    <SpiritualToggle
                      value={!isPaused}
                      onValueChange={(nextVal) => void handleTogglePause(habit, nextVal)}
                      accessibilityLabel={`Toggle ${habit.name}`}
                    />
                  </Pressable>
                </View>
              );
            })}
          </SpiritualCard>
        )}

        {/* Bottom Blue Auto-Tick Info Banner */}
        <View style={styles.infoBanner}>
          <Text style={styles.infoBannerText}>
            Habits marked "from Deen", "from Fitness" or "from Focus" tick themselves when you finish them there.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: SPIRITUAL_COLORS.lightBg,
  },
  addBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: SPIRITUAL_COLORS.violet,
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 4,
    gap: 16,
  },
  helperText: {
    fontSize: 13.5,
    lineHeight: 20,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.lightMuted,
  },
  listCard: {
    paddingVertical: 4,
    paddingHorizontal: 16,
  },
  habitRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    paddingVertical: 14,
  },
  divider: {
    height: 1,
    backgroundColor: SPIRITUAL_COLORS.lightDivider,
  },
  habitTitle: {
    fontSize: 15.5,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  habitSub: {
    fontSize: 13,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.lightMuted,
    marginTop: 2,
  },
  emptyCard: {
    alignItems: "center",
    paddingVertical: 28,
    gap: 10,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  emptySub: {
    fontSize: 13.5,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.lightMuted,
    textAlign: "center",
  },
  infoBanner: {
    backgroundColor: SPIRITUAL_COLORS.blueTint,
    borderRadius: SPIRITUAL_RADII.callout,
    padding: 16,
  },
  infoBannerText: {
    fontSize: 13.5,
    lineHeight: 20,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.blueDeepText,
  },
});
