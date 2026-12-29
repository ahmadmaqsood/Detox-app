/**
 * Screen 3 — Redesigned Profile Screen (`app/(drawer)/(tabs)/profile.tsx`)
 * Exact match to the new Profile design:
 * - Violet XP Hero Card with mint avatar, member-since date, edit pencil button & XP bar
 * - 3-Column KPI Card (Day streak, Best streak, Urges resisted)
 * - Last 7 Days Card (green tick if >=50% habits done, else count) -> Insights
 * - Badges Card (unlocked amber badges + dashed next-up progress badge) -> Achievements
 * - My Setup Card (My habits, Places, Support contact, Body details)
 */

import { Ionicons } from "@expo/vector-icons";
import { type DrawerNavigationProp } from "@react-navigation/drawer";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useNavigation, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  IconTile,
  RoundIconBtn,
  SectionTitleRow,
  SpiritualCard,
  SpiritualLoadingView,
} from "@/components/spiritual/SpiritualPrimitives";
import {
  evaluateAchievementProgress,
  loadAchievementSnapshot,
} from "@/lib/achievementProgress";
import { todayISO } from "@/lib/dateUtils";
import {
  getGlobalLongestStreak,
  getGlobalStreak,
  getRecentDailyEntries,
  getUnlockedAchievementIds,
  getUrgeSessions,
} from "@/lib/firestoreDatabase";
import {
  buildLastSevenDayDots,
  getActiveAndPausedHabitCounts,
  getPlacesPrefs,
  getSupportContactPrefs,
  getUserProfilePrefs,
  resolvePlaceLabel,
} from "@/lib/profile/profileStorage";
import type {
  SevenDayHabitDot,
  UserProfilePrefs,
} from "@/lib/profile/types";
import { MASTER_ACHIEVEMENTS } from "@/lib/seed/masterCatalog";
import { formatDayMonth } from "@/lib/spiritual/prayerMath";
import {
  SPIRITUAL_COLORS
} from "@/lib/spiritual/spiritualTheme";
import {
  getLocalUrgeSessions,
  mergeUrgeSessions,
} from "@/lib/urgeSupportService";
import { useScrollToTopOnTabFocus } from "@/lib/useScrollToTopOnTabFocus";
import { useMode } from "@/store/ModeContext";

interface ProfileBadgePreview {
  id: string;
  title: string;
  unlocked: boolean;
  current: number;
  target: number;
  icon: keyof typeof Ionicons.glyphMap;
}

const BADGE_ICONS: Array<keyof typeof Ionicons.glyphMap> = [
  "flame-outline",
  "sparkles-outline",
  "trophy-outline",
];

interface ProfileState {
  prefs: UserProfilePrefs;
  streak: number;
  bestStreak: number;
  urgesResisted: number;
  xp: number;
  xpToNext: number;
  xpProgressPct: number;
  sevenDays: SevenDayHabitDot[];
  unlockedCount: number;
  totalBadges: number;
  featuredBadges: ProfileBadgePreview[];
  activeHabits: number;
  pausedHabits: number;
  activePlaceLabel: string;
  supportName: string;
}

export default function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<DrawerNavigationProp<any>>();
  const scrollRef = useScrollToTopOnTabFocus();
  const { mode } = useMode();

  const [data, setData] = useState<ProfileState | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const today = todayISO();
    const [
      prefs,
      streak,
      bestStreak,
      entries,
      remoteUrges,
      localUrges,
      unlockedIds,
      snapshot,
      habitCounts,
      placesPrefs,
      supportPrefs,
    ] = await Promise.all([
      getUserProfilePrefs(),
      getGlobalStreak().catch(() => 0),
      getGlobalLongestStreak().catch(() => 0),
      getRecentDailyEntries(14).catch(() => []),
      getUrgeSessions(100).catch(() => []),
      getLocalUrgeSessions().catch(() => []),
      getUnlockedAchievementIds().catch(
        () => [] as Array<{ achievementId: string; unlockedAt: string }>,
      ),
      loadAchievementSnapshot().catch(() => null),
      getActiveAndPausedHabitCounts(),
      getPlacesPrefs(mode),
      getSupportContactPrefs(),
    ]);

    const mergedUrges = mergeUrgeSessions(remoteUrges, localUrges);
    const urgesResisted = mergedUrges.filter((u) => u.status === "resisted").length;

    const progressMap = snapshot ? evaluateAchievementProgress(snapshot) : {};
    const unlockedSet = new Set(unlockedIds.map((u) => u.achievementId));

    // Build 3 featured badges: up to 2 unlocked + next closest in-progress
    const unlockedDefs = MASTER_ACHIEVEMENTS.filter((a) => unlockedSet.has(a.id));
    const lockedDefs = MASTER_ACHIEVEMENTS.filter((a) => !unlockedSet.has(a.id));

    // Sort locked by highest % completion so "next up" feels real & motivating
    const sortedLocked = [...lockedDefs].sort((a, b) => {
      const pa = progressMap[a.id];
      const pb = progressMap[b.id];
      const ra = pa && pa.target > 0 ? pa.current / pa.target : 0;
      const rb = pb && pb.target > 0 ? pb.current / pb.target : 0;
      return rb - ra;
    });

    const pickedUnlocked = unlockedDefs.slice(-2);
    const needLocked = Math.max(1, 3 - pickedUnlocked.length);
    const pickedLocked = sortedLocked.slice(0, needLocked);

    const featuredBadges: ProfileBadgePreview[] = [
      ...pickedUnlocked.map((def, idx) => ({
        id: def.id,
        title: def.title,
        unlocked: true,
        current: progressMap[def.id]?.target ?? 1,
        target: progressMap[def.id]?.target ?? 1,
        icon: BADGE_ICONS[idx % BADGE_ICONS.length],
      })),
      ...pickedLocked.map((def) => ({
        id: def.id,
        title: def.title,
        unlocked: false,
        current: Math.min(
          progressMap[def.id]?.current ?? 0,
          progressMap[def.id]?.target ?? 1,
        ),
        target: progressMap[def.id]?.target ?? 1,
        icon: "star-outline" as keyof typeof Ionicons.glyphMap,
      })),
    ].slice(0, 3);

    const xp = unlockedIds.length * 25 + urgesResisted * 25 + streak * 5;
    const stepSize = 75;
    const xpInBand = xp % stepSize;
    const xpToNext = stepSize - xpInBand;
    const xpProgressPct = Math.round((xpInBand / stepSize) * 100);

    setData({
      prefs,
      streak,
      bestStreak: Math.max(streak, bestStreak),
      urgesResisted,
      xp,
      xpToNext,
      xpProgressPct,
      sevenDays: buildLastSevenDayDots(entries, today),
      unlockedCount: unlockedIds.length,
      totalBadges: MASTER_ACHIEVEMENTS.length,
      featuredBadges,
      activeHabits: habitCounts.active,
      pausedHabits: habitCounts.paused,
      activePlaceLabel: resolvePlaceLabel(placesPrefs, mode),
      supportName: supportPrefs.primaryName.trim() || "Add someone",
    });
  }, [mode]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  if (!data) {
    return <SpiritualLoadingView label="Loading your profile..." />;
  }

  const displayName = data.prefs.displayName.trim() || "Your name";
  const initial = data.prefs.avatarEmoji || displayName.charAt(0).toUpperCase() || "U";

  return (
    <View style={styles.root}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: Math.max(insets.top, 14) + 10,
            paddingBottom: Math.max(insets.bottom, 16) + 104,
          },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={SPIRITUAL_COLORS.violet}
          />
        }
      >
        {/* Top Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <RoundIconBtn
              icon="menu"
              onPress={() => navigation.openDrawer()}
              accessibilityLabel="Open navigation menu"
            />
            <Text style={styles.headerTitle}>Profile</Text>
          </View>
          <RoundIconBtn
            icon="settings-outline"
            onPress={() => router.push("/(drawer)/settings" as any)}
            accessibilityLabel="Open settings"
          />
        </View>

        {/* Violet Profile Hero Card (#4F3FF0) */}
        <Animated.View entering={FadeInDown.duration(260)} style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View
              style={[
                styles.avatar,
                { backgroundColor: data.prefs.avatarColor || SPIRITUAL_COLORS.mint },
              ]}
            >
              <Text style={styles.avatarText}>{initial}</Text>
            </View>

            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={styles.heroName}>
                {displayName}
              </Text>
              <Text style={styles.heroSince}>
                Here since {formatDayMonth(data.prefs.memberSinceIso)}
              </Text>
            </View>

            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => { });
                router.push("/editProfile" as any);
              }}
              accessibilityRole="button"
              accessibilityLabel="Edit profile"
              style={({ pressed }) => [styles.editBtn, pressed && { opacity: 0.8 }]}
            >
              <Ionicons name="pencil" size={18} color="#FFFFFF" />
            </Pressable>
          </View>

          <View style={styles.xpBlock}>
            <View style={styles.xpRow}>
              <Text style={styles.xpBold}>{data.xp} XP</Text>
              <Text style={styles.xpSub}>
                {data.xpToNext} XP to the next badge
              </Text>
            </View>
            <View style={styles.xpTrack}>
              <View
                style={[
                  styles.xpFill,
                  { width: `${Math.max(data.xp > 0 ? 8 : 0, data.xpProgressPct)}%` },
                ]}
              />
            </View>
          </View>
        </Animated.View>

        {/* 3-Column KPI Card */}
        <Animated.View entering={FadeInDown.delay(40).duration(260)}>
          <SpiritualCard style={styles.kpiCard}>
            <View style={styles.kpiCol}>
              <Ionicons
                name="flame-outline"
                size={21}
                color={SPIRITUAL_COLORS.goldIcon}
              />
              <Text style={styles.kpiNum}>{data.streak}</Text>
              <Text style={styles.kpiLabel}>Day streak</Text>
            </View>

            <View style={styles.kpiCol}>
              <Ionicons
                name="trophy-outline"
                size={21}
                color={SPIRITUAL_COLORS.violet}
              />
              <Text style={styles.kpiNum}>{data.bestStreak}</Text>
              <Text style={styles.kpiLabel}>Best streak</Text>
            </View>

            <View style={styles.kpiCol}>
              <Ionicons
                name="shield-checkmark-outline"
                size={21}
                color={SPIRITUAL_COLORS.emerald}
              />
              <Text style={styles.kpiNum}>{data.urgesResisted}</Text>
              <Text style={styles.kpiLabel}>Urges resisted</Text>
            </View>
          </SpiritualCard>
        </Animated.View>

        {/* Last 7 Days Card */}
        <Animated.View entering={FadeInDown.delay(80).duration(260)}>
          <SpiritualCard style={styles.cardGap}>
            <View style={styles.cardHeadRow}>
              <Text style={styles.cardHeading}>Last 7 days</Text>
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => { });
                  router.navigate("/(drawer)/(tabs)/streaks" as any);
                }}
                hitSlop={8}
                style={styles.linkRow}
              >
                <Text style={styles.linkText}>Insights</Text>
                <Ionicons
                  name="chevron-forward"
                  size={15}
                  color={SPIRITUAL_COLORS.lightMuted}
                />
              </Pressable>
            </View>

            <View style={styles.daysRow}>
              {data.sevenDays.map((day) => (
                <View key={day.isoDate} style={styles.dayCol}>
                  <View
                    style={[
                      styles.dayBox,
                      day.metHalf ? styles.dayBoxDone : styles.dayBoxIdle,
                    ]}
                  >
                    {day.metHalf ? (
                      <Ionicons name="checkmark" size={18} color="#FFFFFF" />
                    ) : (
                      <Text style={styles.dayBoxNum}>{day.doneCount}</Text>
                    )}
                  </View>
                  <Text style={styles.dayLetter}>{day.letter}</Text>
                </View>
              ))}
            </View>

            <Text style={styles.footnote}>
              A tick is a day with at least half your habits done.
            </Text>
          </SpiritualCard>
        </Animated.View>

        {/* Badges Card */}
        <Animated.View entering={FadeInDown.delay(120).duration(260)}>
          <SpiritualCard style={styles.cardGap}>
            <View style={styles.cardHeadRow}>
              <Text style={styles.cardHeading}>Badges</Text>
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => { });
                  router.navigate("/(drawer)/achievements" as any);
                }}
                hitSlop={8}
                style={styles.linkRow}
              >
                <Text style={styles.linkText}>
                  {data.unlockedCount} of {data.totalBadges}
                </Text>
                <Ionicons
                  name="chevron-forward"
                  size={15}
                  color={SPIRITUAL_COLORS.lightMuted}
                />
              </Pressable>
            </View>

            <View style={styles.badgesRow}>
              {data.featuredBadges.map((b) => (
                <Pressable
                  key={b.id}
                  onPress={() => router.navigate("/(drawer)/achievements" as any)}
                  style={styles.badgeCol}
                >
                  {b.unlocked ? (
                    <View style={styles.badgeUnlocked}>
                      <Ionicons name={b.icon} size={26} color="#FFFFFF" />
                    </View>
                  ) : (
                    <View style={styles.badgeLocked}>
                      <Text style={styles.badgeProgText}>
                        {b.current}/{b.target}
                      </Text>
                    </View>
                  )}
                  <Text numberOfLines={1} style={styles.badgeTitle}>
                    {b.title}
                  </Text>
                </Pressable>
              ))}
            </View>
          </SpiritualCard>
        </Animated.View>

        {/* My Setup Section */}
        <Animated.View entering={FadeInDown.delay(160).duration(260)} style={styles.setupSection}>
          <SectionTitleRow title="My setup" />

          <SpiritualCard style={styles.setupCard}>
            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => { });
                router.navigate("/(drawer)/habits" as any);
              }}
              style={styles.setupRow}
            >
              <IconTile
                icon="list-outline"
                bg={SPIRITUAL_COLORS.violetTint}
                color={SPIRITUAL_COLORS.violet}
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>My habits</Text>
                <Text style={styles.rowSub}>
                  {data.activeHabits} active
                  {data.pausedHabits > 0 ? `, ${data.pausedHabits} paused` : ""}
                </Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={SPIRITUAL_COLORS.lightMuted}
              />
            </Pressable>

            <View style={styles.divider} />

            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => { });
                router.push("/places" as any);
              }}
              style={styles.setupRow}
            >
              <IconTile
                icon="location-outline"
                bg={SPIRITUAL_COLORS.blueTint}
                color={SPIRITUAL_COLORS.blueIcon}
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>Places</Text>
                <Text style={styles.rowSub}>{data.activePlaceLabel} now</Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={SPIRITUAL_COLORS.lightMuted}
              />
            </Pressable>

            <View style={styles.divider} />

            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => { });
                router.push("/supportContact" as any);
              }}
              style={styles.setupRow}
            >
              <IconTile
                icon="call-outline"
                bg={SPIRITUAL_COLORS.emeraldTint}
                color={SPIRITUAL_COLORS.emeraldIcon}
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>Support contact</Text>
                <Text style={styles.rowSub}>{data.supportName}</Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={SPIRITUAL_COLORS.lightMuted}
              />
            </Pressable>

            <View style={styles.divider} />

            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => { });
                router.push("/editProfile" as any);
              }}
              style={styles.setupRow}
            >
              <IconTile
                icon="scale-outline"
                bg={SPIRITUAL_COLORS.goldTint}
                color={SPIRITUAL_COLORS.goldIcon}
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>Body details</Text>
                <Text style={styles.rowSub}>Used by Diet and Fitness</Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={SPIRITUAL_COLORS.lightMuted}
              />
            </Pressable>
          </SpiritualCard>
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: SPIRITUAL_COLORS.lightBg,
  },
  content: {
    paddingHorizontal: 20,
    gap: 16,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "800",
    letterSpacing: -0.6,
    color: SPIRITUAL_COLORS.lightInk,
  },
  heroCard: {
    backgroundColor: SPIRITUAL_COLORS.violet,
    borderRadius: 28,
    padding: 20,
    gap: 18,
  },
  heroTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontSize: 24,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.mintInk,
  },
  heroName: {
    fontSize: 22,
    fontWeight: "800",
    color: "#FFFFFF",
    letterSpacing: -0.4,
  },
  heroSince: {
    fontSize: 13.5,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.darkHeroSub,
    marginTop: 2,
  },
  editBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  xpBlock: {
    gap: 8,
  },
  xpRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  xpBold: {
    fontSize: 13.5,
    fontWeight: "800",
    color: "#FFFFFF",
  },
  xpSub: {
    fontSize: 13,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.darkHeroSub,
  },
  xpTrack: {
    height: 9,
    borderRadius: 5,
    backgroundColor: "rgba(255,255,255,0.22)",
    overflow: "hidden",
  },
  xpFill: {
    height: "100%",
    borderRadius: 5,
    backgroundColor: SPIRITUAL_COLORS.mint,
  },
  kpiCard: {
    flexDirection: "row",
    paddingVertical: 18,
    paddingHorizontal: 10,
  },
  kpiCol: {
    flex: 1,
    alignItems: "center",
    gap: 4,
  },
  kpiNum: {
    fontSize: 26,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
    letterSpacing: -0.6,
    marginTop: 2,
  },
  kpiLabel: {
    fontSize: 12.5,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.lightMuted,
  },
  cardGap: {
    gap: 14,
  },
  cardHeadRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cardHeading: {
    fontSize: 17,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
    letterSpacing: -0.3,
  },
  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  linkText: {
    fontSize: 13.5,
    fontWeight: "700",
    color: SPIRITUAL_COLORS.lightMuted,
  },
  daysRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 6,
  },
  dayCol: {
    flex: 1,
    alignItems: "center",
    gap: 6,
  },
  dayBox: {
    width: "100%",
    aspectRatio: 1,
    maxWidth: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  dayBoxDone: {
    backgroundColor: SPIRITUAL_COLORS.emerald,
  },
  dayBoxIdle: {
    backgroundColor: "#EEF0F7",
  },
  dayBoxNum: {
    fontSize: 13.5,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightChipText,
  },
  dayLetter: {
    fontSize: 12,
    fontWeight: "700",
    color: SPIRITUAL_COLORS.lightMuted,
  },
  footnote: {
    fontSize: 12.5,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.lightMuted,
  },
  badgesRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    gap: 10,
    paddingTop: 2,
  },
  badgeCol: {
    flex: 1,
    alignItems: "center",
    gap: 8,
  },
  badgeUnlocked: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#D9822B",
    alignItems: "center",
    justifyContent: "center",
  },
  badgeLocked: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: "#9BA3B7",
    alignItems: "center",
    justifyContent: "center",
  },
  badgeProgText: {
    fontSize: 14,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightMuted,
  },
  badgeTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
    textAlign: "center",
  },
  setupSection: {
    gap: 12,
  },
  setupCard: {
    paddingVertical: 4,
    paddingHorizontal: 16,
  },
  setupRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    paddingVertical: 14,
  },
  divider: {
    height: 1,
    backgroundColor: SPIRITUAL_COLORS.lightDivider,
  },
  rowTitle: {
    fontSize: 15.5,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  rowSub: {
    fontSize: 13,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.lightMuted,
    marginTop: 2,
  },
});
