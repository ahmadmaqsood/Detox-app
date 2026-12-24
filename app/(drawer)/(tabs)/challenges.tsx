import { type DrawerNavigationProp } from "@react-navigation/drawer";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useNavigation, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Keyboard,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import Animated, {
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { HabitLoader } from "@/components/HabitLoader";
import { PlatformSymbol } from "@/components/PlatformSymbol";
import { Body, Caption, Heading } from "@/components/Typography";
import {
  buildChallengeMilestones,
  cardShadow,
  CATEGORY_LABELS,
  categoryVisual,
  challengeTier,
  formatDifficulty,
  heroBrandShadow,
  useChallengePalette,
  type ChallengePalette,
} from "@/components/challenges/challengeTheme";
import { getChallenges, getChallengeStats } from "@/lib/firestoreDatabase";
import type {
  Challenge,
  ChallengeCategory,
  ChallengeStats,
} from "@/lib/types";
import { useScrollToTopOnTabFocus } from "@/lib/useScrollToTopOnTabFocus";
import { radius, spacing } from "@/theme/spacing";

type CatFilter = "all" | ChallengeCategory;

const CATEGORY_FILTER_KEYS = [
  "all",
  "streak",
  "detox",
  "discipline",
  "mental",
  "physical",
  "consistency",
  "special",
  "spiritual",
] as const;

export default function ChallengesScreen() {
  const p = useChallengePalette();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<DrawerNavigationProp<any>>();
  const router = useRouter();
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [loading, setLoading] = useState(true);
  const [challengeStats, setChallengeStats] = useState<ChallengeStats>({
    totalCompleted: 0,
    totalDaysCompleted: 0,
  });
  const [catFilter, setCatFilter] = useState<CatFilter>("all");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "completed" | "locked"
  >("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const scrollRef = useScrollToTopOnTabFocus();

  const load = useCallback(async () => {
    setLoading((prev) => prev && challenges.length === 0);
    try {
      const [data, stats] = await Promise.all([
        getChallenges(),
        getChallengeStats(),
      ]);
      setChallenges(data);
      setChallengeStats(stats);
    } finally {
      setLoading(false);
    }
  }, [challenges.length]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const visible = useMemo(() => {
    let rows = challenges.filter(
      (c) => catFilter === "all" || (c.category ?? "discipline") === catFilter,
    );
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      rows = rows.filter((c) => c.name.toLowerCase().includes(q));
    }
    return rows;
  }, [challenges, catFilter, searchQuery]);

  const filtersAreDefault = catFilter === "all" && statusFilter === "all";
  const isDefaultView = filtersAreDefault && !searchQuery.trim();

  const activeChallenges = useMemo(
    () => visible.filter((c) => c.status === "active"),
    [visible],
  );
  const completedChallenges = useMemo(
    () => visible.filter((c) => c.status === "completed"),
    [visible],
  );
  const lockedChallenges = useMemo(
    () => visible.filter((c) => c.status === "locked"),
    [visible],
  );

  const listForStatus = useMemo(() => {
    if (statusFilter === "active") return activeChallenges;
    if (statusFilter === "completed") return completedChallenges;
    if (statusFilter === "locked") return lockedChallenges;
    return visible;
  }, [
    statusFilter,
    visible,
    activeChallenges,
    completedChallenges,
    lockedChallenges,
  ]);

  const openDetail = useCallback(
    (c: Challenge) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      router.push({
        pathname: "/challengeDetail",
        params: { id: String(c.id) },
      } as any);
    },
    [router],
  );

  const activeCategoryFilterKeys = useMemo(() => {
    const present = new Set(challenges.map((c) => c.category ?? "discipline"));
    return CATEGORY_FILTER_KEYS.filter((k) => k === "all" || present.has(k));
  }, [challenges]);

  const totalActiveCount = useMemo(
    () => challenges.filter((c) => c.status === "active").length,
    [challenges],
  );

  return (
    <View style={{ flex: 1, backgroundColor: p.screenBg }}>
      {/* ─── Top Header ──────────────────────────── */}
      <View
        style={[styles.screenHeader, { paddingTop: insets.top + spacing.sm }]}
      >
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            navigation.getParent<DrawerNavigationProp<any>>()?.openDrawer();
          }}
          hitSlop={12}
          style={[styles.menuBtn, { backgroundColor: p.surface }]}
        >
          <PlatformSymbol
            ios="line.3.horizontal"
            material="menu"
            tintColor={p.textPrimary}
            size={20}
          />
        </Pressable>

        <View style={styles.headerTextCol}>
          <Heading variant="title2" style={{ color: p.textPrimary }}>
            Challenges
          </Heading>
          <Caption variant="footnote" color={p.textSecondary}>
            Push your limits. Build discipline.
          </Caption>
        </View>

        <View style={[styles.trophyBadge, { backgroundColor: p.amberSoftBg }]}>
          <PlatformSymbol
            ios="trophy.fill"
            material="emoji-events"
            tintColor={p.amberIcon}
            size={20}
          />
        </View>
      </View>

      {loading && challenges.length === 0 ? (
        <View style={styles.loaderWrap}>
          <HabitLoader size={124} />
        </View>
      ) : (
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + 104 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* ─── Stats Summary Card ────────────────── */}
        <Animated.View entering={FadeIn.duration(320)}>
          <View
            style={[
              styles.statsCard,
              { backgroundColor: p.surface, borderColor: p.surfaceBorder },
            ]}
          >
            <View style={styles.statCol}>
              <Heading variant="title2" style={{ color: p.statActive }}>
                {totalActiveCount}
              </Heading>
              <Caption variant="caption1" color={p.textSecondary}>
                Active
              </Caption>
            </View>
            <View style={[styles.statDivider, { backgroundColor: p.divider }]} />
            <View style={styles.statCol}>
              <Heading variant="title2" style={{ color: p.statCompleted }}>
                {challengeStats.totalCompleted}
              </Heading>
              <Caption variant="caption1" color={p.textSecondary}>
                Completed
              </Caption>
            </View>
            <View style={[styles.statDivider, { backgroundColor: p.divider }]} />
            <View style={styles.statCol}>
              <Heading variant="title2" style={{ color: p.statDays }}>
                {challengeStats.totalDaysCompleted}
              </Heading>
              <Caption variant="caption1" color={p.textSecondary}>
                Days done
              </Caption>
            </View>
          </View>
        </Animated.View>

        {/* ─── Search + Filters Row ──────────────── */}
        <View style={styles.searchFilterRow}>
          <View
            style={[
              styles.searchField,
              { backgroundColor: p.inputBg, borderColor: p.inputBorder },
            ]}
          >
            <PlatformSymbol
              ios="magnifyingglass"
              material="search"
              tintColor={p.textMuted}
              size={18}
            />
            <TextInput
              style={[styles.searchInput, { color: p.textPrimary }]}
              placeholder="Search by name..."
              placeholderTextColor={p.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoCorrect={false}
              autoCapitalize="none"
              clearButtonMode="while-editing"
            />
          </View>
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              Keyboard.dismiss();
              setFilterSheetOpen(true);
            }}
            style={[
              styles.filterButton,
              {
                backgroundColor: filtersAreDefault ? p.surface : p.brandSoft,
                borderColor: filtersAreDefault ? p.inputBorder : p.brand,
              },
            ]}
          >
            <PlatformSymbol
              ios="slider.horizontal.3"
              material="tune"
              tintColor={filtersAreDefault ? p.textPrimary : p.brand}
              size={18}
            />
            <Body
              variant="subhead"
              color={filtersAreDefault ? p.textPrimary : p.brand}
              style={{ fontWeight: "700" }}
            >
              Filters
            </Body>
          </Pressable>
        </View>

        {/* ─── Default Grouped View (In progress -> Up next -> Completed) ── */}
        {isDefaultView ? (
          <>
            {activeChallenges.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeaderRow}>
                  <Heading variant="title3" style={{ color: p.textPrimary, fontSize: 18 }}>
                    In progress
                  </Heading>
                  <Caption variant="footnote" color={p.textSecondary}>
                    {challenges.length} challenges
                  </Caption>
                </View>

                {activeChallenges.map((c) => (
                  <Animated.View key={c.id} entering={FadeInDown.duration(260)}>
                    <ActiveHeroChallengeCard
                      challenge={c}
                      p={p}
                      onOpen={() => openDetail(c)}
                    />
                  </Animated.View>
                ))}
              </View>
            )}

            {lockedChallenges.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeaderRow}>
                  <Heading variant="title3" style={{ color: p.textPrimary, fontSize: 18 }}>
                    Up next
                  </Heading>
                  <Caption variant="footnote" color={p.textSecondary}>
                    Unlock in order
                  </Caption>
                </View>

                {lockedChallenges.map((c, i) => (
                  <Animated.View
                    key={c.id}
                    entering={FadeInDown.delay(Math.min(i * 25, 220)).duration(
                      220,
                    )}
                  >
                    <CompactChallengeRow
                      challenge={c}
                      p={p}
                      onOpen={() => openDetail(c)}
                    />
                  </Animated.View>
                ))}
              </View>
            )}

            {completedChallenges.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeaderRow}>
                  <Heading variant="title3" style={{ color: p.textPrimary, fontSize: 18 }}>
                    Completed
                  </Heading>
                  <Caption variant="footnote" color={p.statActive}>
                    {completedChallenges.length} done
                  </Caption>
                </View>

                {completedChallenges.map((c, i) => (
                  <Animated.View
                    key={c.id}
                    entering={FadeInDown.delay(Math.min(i * 25, 220)).duration(
                      220,
                    )}
                  >
                    <CompactChallengeRow
                      challenge={c}
                      p={p}
                      onOpen={() => openDetail(c)}
                    />
                  </Animated.View>
                ))}
              </View>
            )}
          </>
        ) : (
          /* ─── Filtered / Search View ─────────────── */
          <View style={styles.section}>
            <View style={styles.sectionHeaderRow}>
              <Heading variant="title3" style={{ color: p.textPrimary, fontSize: 18 }}>
                {statusFilter === "active"
                  ? "In progress"
                  : statusFilter === "completed"
                    ? "Completed"
                    : statusFilter === "locked"
                      ? "Locked"
                      : "Matching challenges"}
              </Heading>
              <Caption variant="footnote" color={p.textSecondary}>
                {listForStatus.length}{" "}
                {listForStatus.length === 1 ? "challenge" : "challenges"}
              </Caption>
            </View>

            {listForStatus.map((c, i) => (
              <Animated.View
                key={c.id}
                entering={FadeInDown.delay(Math.min(i * 25, 220)).duration(220)}
              >
                {c.status === "active" ? (
                  <ActiveHeroChallengeCard
                    challenge={c}
                    p={p}
                    onOpen={() => openDetail(c)}
                  />
                ) : (
                  <CompactChallengeRow
                    challenge={c}
                    p={p}
                    onOpen={() => openDetail(c)}
                  />
                )}
              </Animated.View>
            ))}

            {listForStatus.length === 0 && (
              <View
                style={[
                  styles.emptyCard,
                  { backgroundColor: p.surface, borderColor: p.surfaceBorder },
                ]}
              >
                <Body variant="callout" color={p.textSecondary}>
                  {searchQuery.trim()
                    ? "No challenges match your search."
                    : "No challenges in this filter."}
                </Body>
              </View>
            )}
          </View>
        )}
      </ScrollView>
      )}

      {/* ─── Filter Bottom Sheet ─────────────────── */}
      <Modal
        visible={filterSheetOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setFilterSheetOpen(false)}
      >
        <View style={styles.sheetRoot}>
          <Pressable
            style={[StyleSheet.absoluteFillObject, styles.sheetDim]}
            onPress={() => {
              Keyboard.dismiss();
              setFilterSheetOpen(false);
            }}
          />
          <View
            style={[
              styles.sheetCard,
              {
                backgroundColor: p.surface,
                paddingBottom: insets.bottom + spacing.lg,
              },
            ]}
          >
            <View style={[styles.sheetGrab, { backgroundColor: p.divider }]} />
            <Heading
              variant="title3"
              style={[styles.sheetTitle, { color: p.textPrimary }]}
            >
              Filters
            </Heading>
            <ScrollView
              style={styles.sheetScroll}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <Caption
                variant="caption1"
                color={p.textMuted}
                style={styles.sheetSectionLabel}
              >
                Category
              </Caption>
              <View style={styles.sheetChipWrap}>
                {activeCategoryFilterKeys.map((key) => {
                  const on = catFilter === key;
                  return (
                    <Pressable
                      key={key}
                      onPress={() => {
                        Haptics.selectionAsync();
                        setCatFilter(key);
                      }}
                      style={[
                        styles.sheetChip,
                        {
                          backgroundColor: on ? p.brandSoft : p.screenBg,
                          borderColor: on ? p.brand : p.surfaceBorder,
                        },
                      ]}
                    >
                      <Caption
                        variant="caption2"
                        color={on ? p.brand : p.textSecondary}
                        style={{ fontWeight: "700" }}
                      >
                        {key === "all" ? "All" : CATEGORY_LABELS[key]}
                      </Caption>
                    </Pressable>
                  );
                })}
              </View>
              <Caption
                variant="caption1"
                color={p.textMuted}
                style={styles.sheetSectionLabel}
              >
                Status
              </Caption>
              <View style={styles.sheetChipWrap}>
                {(["all", "active", "completed", "locked"] as const).map(
                  (k) => {
                    const on = statusFilter === k;
                    const label =
                      k === "all"
                        ? `All (${challenges.length || 49})`
                        : k === "active"
                          ? "Active"
                          : k === "completed"
                            ? "Completed"
                            : "Locked";
                    return (
                      <Pressable
                        key={k}
                        onPress={() => {
                          Haptics.selectionAsync();
                          setStatusFilter(k);
                        }}
                        style={[
                          styles.sheetChip,
                          {
                            backgroundColor: on ? p.brandSoft : p.screenBg,
                            borderColor: on ? p.brand : p.surfaceBorder,
                          },
                        ]}
                      >
                        <Caption
                          variant="caption2"
                          color={on ? p.brand : p.textSecondary}
                          style={{ fontWeight: "700" }}
                        >
                          {label}
                        </Caption>
                      </Pressable>
                    );
                  },
                )}
              </View>
            </ScrollView>
            <Pressable
              onPress={() => setFilterSheetOpen(false)}
              style={[styles.sheetDoneBtn, { backgroundColor: p.brand }]}
            >
              <Body variant="headline" color="#FFFFFF">
                Done
              </Body>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ─── Active Hero Card (Vibrant Indigo) ──────────────────────────

function ActiveHeroChallengeCard({
  challenge: c,
  p,
  onOpen,
}: {
  challenge: Challenge;
  p: ChallengePalette;
  onOpen: () => void;
}) {
  const cat = (c.category ?? "discipline") as ChallengeCategory;
  const cv = categoryVisual(cat);
  const tier = challengeTier(c.duration);
  const pct =
    c.duration > 0 ? Math.min(100, Math.round((c.progress / c.duration) * 100)) : 0;
  const milestones = buildChallengeMilestones(c.duration);

  const widthPct = useSharedValue(0);
  useEffect(() => {
    widthPct.value = withSpring(pct, { damping: 18, stiffness: 120 });
  }, [pct, widthPct]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${Math.max(widthPct.value, 0)}%` as any,
  }));

  return (
    <Pressable onPress={onOpen} style={({ pressed }) => ({ opacity: pressed ? 0.96 : 1 })}>
      <View style={[styles.heroCard, { backgroundColor: p.brand }]}>
        {/* Top Row: Icon + Title + Day Pill */}
        <View style={styles.heroTopRow}>
          <View style={styles.heroIconBox}>
            <PlatformSymbol
              ios={cv.ios}
              material={cv.material}
              tintColor={cv.color}
              size={24}
            />
          </View>
          <View style={styles.heroTitleCol}>
            <Heading variant="title3" style={{ color: "#FFFFFF" }}>
              {c.name}
            </Heading>
            <Caption
              variant="caption1"
              color="rgba(255,255,255,0.78)"
              style={{ fontWeight: "500" }}
            >
              #{c.id} · {CATEGORY_LABELS[cat]} · {tier}
            </Caption>
          </View>
          <View
            style={[styles.dayPill, { backgroundColor: p.mintBright }]}
          >
            <Caption
              variant="caption2"
              color={p.mintBrightText}
              style={{ fontWeight: "800" }}
            >
              Day {c.progress}/{c.duration}
            </Caption>
          </View>
        </View>

        {/* Description */}
        <Body
          variant="callout"
          color="rgba(255,255,255,0.92)"
          style={{ fontWeight: "500" }}
        >
          {c.description}
        </Body>

        {/* Badges Row */}
        <View style={styles.badgeRow}>
          <View style={styles.heroGlassPill}>
            <Caption
              variant="caption2"
              color="#FFFFFF"
              style={{ fontWeight: "700" }}
            >
              {c.duration} {c.duration === 1 ? "day" : "days"}
            </Caption>
          </View>
          <View style={styles.heroGlassPill}>
            <Caption
              variant="caption2"
              color="#FFFFFF"
              style={{ fontWeight: "700" }}
            >
              {formatDifficulty(c.difficulty)}
            </Caption>
          </View>
          {c.xp != null && (
            <View style={[styles.xpPill, { backgroundColor: p.xpBg }]}>
              <Caption
                variant="caption2"
                color={p.xpText}
                style={{ fontWeight: "800" }}
              >
                {c.xp} XP
              </Caption>
            </View>
          )}
        </View>

        {/* Progress Bar */}
        <View style={styles.progressSection}>
          <View style={styles.progressLabels}>
            <Caption
              variant="caption1"
              color="rgba(255,255,255,0.9)"
              style={{ fontWeight: "700" }}
            >
              {c.progress} / {c.duration} {c.duration === 1 ? "days" : "days"}
            </Caption>
            <Caption
              variant="caption1"
              color="#FFFFFF"
              style={{ fontWeight: "800" }}
            >
              {pct}%
            </Caption>
          </View>
          <View style={styles.heroProgressTrack}>
            <Animated.View
              style={[
                styles.heroProgressFill,
                { backgroundColor: p.mintBright },
                fillStyle,
              ]}
            />
          </View>
        </View>

        {/* Milestone Timeline */}
        <View style={styles.milestoneTrackWrap}>
          <View style={styles.milestoneLine} />
          <View style={styles.milestoneRow}>
            {milestones.map((m, idx) => {
              const reached = c.progress >= m || idx === 0;
              return (
                <View key={m} style={styles.milestoneItem}>
                  <View
                    style={[
                      styles.milestoneDot,
                      {
                        backgroundColor: reached
                          ? p.mintBright
                          : "rgba(255,255,255,0.32)",
                      },
                    ]}
                  />
                  <Caption
                    variant="caption2"
                    color={
                      reached ? "#FFFFFF" : "rgba(255,255,255,0.7)"
                    }
                    style={{ fontWeight: "700" }}
                  >
                    {m}d
                  </Caption>
                </View>
              );
            })}
          </View>
        </View>

        {/* Translucent Auto-Track Info Box */}
        <View style={styles.heroInfoBox}>
          <PlatformSymbol
            ios="bolt.fill"
            material="bolt"
            tintColor="#FDE047"
            size={16}
          />
          <Caption
            variant="caption1"
            color="rgba(255,255,255,0.92)"
            style={{ flex: 1, lineHeight: 18 }}
          >
            Auto-tracks with your daily habit checklist (50% or more). Miss a
            day and progress restarts from day 0.
          </Caption>
        </View>
      </View>
    </Pressable>
  );
}

// ─── Compact Row Card (Up Next / Locked / Completed) ───────────

function CompactChallengeRow({
  challenge: c,
  p,
  onOpen,
}: {
  challenge: Challenge;
  p: ChallengePalette;
  onOpen: () => void;
}) {
  const isCompleted = c.status === "completed" || !!c.completedAt;
  const cat = (c.category ?? "discipline") as ChallengeCategory;
  const cv = categoryVisual(cat);

  return (
    <Pressable
      onPress={onOpen}
      style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
    >
      <View
        style={[
          styles.compactCard,
          { backgroundColor: p.surface, borderColor: p.surfaceBorder },
        ]}
      >
        <View
          style={[
            styles.compactIconBox,
            {
              backgroundColor: isCompleted ? p.mintBadgeBg : p.slateSoftBg,
            },
          ]}
        >
          <PlatformSymbol
            ios={isCompleted ? "checkmark.seal.fill" : "lock"}
            material={isCompleted ? "verified" : "lock-outline"}
            tintColor={isCompleted ? p.mintBadgeText : p.textSecondary}
            size={20}
          />
        </View>

        <View style={styles.compactTextCol}>
          <Body
            variant="callout"
            color={p.textPrimary}
            style={{ fontWeight: "700" }}
            numberOfLines={1}
          >
            {c.name}
          </Body>
          <Caption
            variant="caption1"
            color={p.textSecondary}
            numberOfLines={2}
          >
            #{c.id} · {c.duration}-day {CATEGORY_LABELS[cat].toLowerCase()} ·{" "}
            {formatDifficulty(c.difficulty)}
            {c.xp != null ? ` · ${c.xp} XP` : ""}
          </Caption>
        </View>

        <View
          style={[
            styles.statusPill,
            {
              backgroundColor: isCompleted ? p.mintBadgeBg : p.slateSoftBg,
            },
          ]}
        >
          <Caption
            variant="caption2"
            color={isCompleted ? p.mintBadgeText : p.slateSoftText}
            style={{ fontWeight: "700" }}
          >
            {isCompleted ? "Done" : "Locked"}
          </Caption>
        </View>
      </View>
    </Pressable>
  );
}

// ─── Styles ─────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screenHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    gap: 12,
  },
  menuBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    ...cardShadow,
  },
  headerTextCol: {
    flex: 1,
    gap: 1,
  },
  trophyBadge: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  loaderWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingBottom: 96,
  },
  content: {
    paddingHorizontal: spacing.lg,
    gap: spacing.lg,
  },

  statsCard: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 16,
    borderRadius: 22,
    borderWidth: 1,
    ...cardShadow,
  },
  statCol: {
    flex: 1,
    alignItems: "center",
    gap: 2,
  },
  statDivider: {
    width: 1,
    height: 30,
  },

  searchFilterRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  searchField: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    height: 46,
    borderRadius: 23,
    borderWidth: 1,
    ...cardShadow,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 6,
  },
  filterButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    height: 46,
    borderRadius: 23,
    borderWidth: 1,
    ...cardShadow,
  },

  section: {
    gap: 12,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 2,
  },

  heroCard: {
    borderRadius: 26,
    padding: 20,
    gap: 14,
    ...heroBrandShadow,
  },
  heroTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  heroIconBox: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  heroTitleCol: {
    flex: 1,
    gap: 2,
  },
  dayPill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: radius.full,
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  heroGlassPill: {
    backgroundColor: "rgba(255,255,255,0.18)",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radius.full,
  },
  xpPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radius.full,
  },
  progressSection: {
    gap: 8,
  },
  progressLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  heroProgressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: "rgba(255,255,255,0.22)",
    overflow: "hidden",
  },
  heroProgressFill: {
    height: 8,
    borderRadius: 4,
  },
  milestoneTrackWrap: {
    position: "relative",
    paddingTop: 2,
  },
  milestoneLine: {
    position: "absolute",
    top: 8,
    left: 16,
    right: 16,
    height: 2,
    backgroundColor: "rgba(255,255,255,0.22)",
  },
  milestoneRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  milestoneItem: {
    alignItems: "center",
    gap: 6,
  },
  milestoneDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  heroInfoBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    backgroundColor: "rgba(255,255,255,0.14)",
    borderRadius: 16,
    padding: 14,
  },

  compactCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 20,
    borderWidth: 1,
    ...cardShadow,
  },
  compactIconBox: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  compactTextCol: {
    flex: 1,
    gap: 2,
  },
  statusPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.full,
  },

  emptyCard: {
    padding: spacing.xl,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
  },

  sheetRoot: {
    flex: 1,
    justifyContent: "flex-end",
  },
  sheetDim: {
    backgroundColor: "rgba(0,0,0,0.45)",
  },
  sheetCard: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    maxHeight: "76%",
  },
  sheetGrab: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: spacing.md,
  },
  sheetTitle: {
    marginBottom: spacing.md,
  },
  sheetScroll: {
    maxHeight: 380,
  },
  sheetSectionLabel: {
    fontWeight: "700",
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
  },
  sheetChipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  sheetChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  sheetDoneBtn: {
    marginTop: spacing.md,
    paddingVertical: 14,
    borderRadius: radius.full,
    alignItems: "center",
  },
});
