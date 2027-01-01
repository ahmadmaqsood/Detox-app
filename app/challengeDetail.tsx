import { type DrawerNavigationProp } from "@react-navigation/drawer";
import * as Haptics from "expo-haptics";
import {
  useFocusEffect,
  useLocalSearchParams,
  useNavigation,
  useRouter,
} from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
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
  heroDarkShadow,
  useChallengePalette,
} from "@/components/challenges/challengeTheme";
import { getChallenges, getTodayHabits } from "@/lib/firestoreDatabase";
import type { Challenge, ChallengeCategory } from "@/lib/types";
import { radius, spacing } from "@/theme/spacing";

export default function ChallengeDetailScreen() {
  const p = useChallengePalette();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<DrawerNavigationProp<any>>();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const challengeId = Number(id);

  const [loading, setLoading] = useState(true);
  const [allChallenges, setAllChallenges] = useState<Challenge[]>([]);
  const [todayDone, setTodayDone] = useState(0);
  const [todayTotal, setTodayTotal] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [all, todayHabits] = await Promise.all([
        getChallenges(),
        getTodayHabits().catch(() => []),
      ]);
      setAllChallenges(all);
      const counted = todayHabits.filter((h) => !h.excused);
      setTodayTotal(counted.length);
      setTodayDone(counted.filter((h) => h.completed === 1).length);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const challenge = useMemo(
    () => allChallenges.find((x) => x.id === challengeId) ?? null,
    [allChallenges, challengeId],
  );

  const activeChallenge = useMemo(
    () => allChallenges.find((x) => x.status === "active") ?? null,
    [allChallenges],
  );

  const nextChallenge = useMemo(
    () =>
      challenge
        ? allChallenges.find((x) => x.id === challenge.id + 1) ?? null
        : null,
    [allChallenges, challenge],
  );

  // Build dynamic unlock path from active challenge -> current locked challenge
  const unlockPath = useMemo(() => {
    if (!challenge || challenge.status !== "locked") return [];
    const sorted = [...allChallenges].sort((a, b) => a.id - b.id);
    const startIdx = activeChallenge
      ? sorted.findIndex((c) => c.id === activeChallenge.id)
      : 0;
    const endIdx = sorted.findIndex((c) => c.id === challenge.id);
    if (startIdx < 0 || endIdx < 0 || endIdx < startIdx) {
      return [challenge];
    }
    const slice = sorted.slice(startIdx, endIdx + 1);
    // If the chain is long, show active, next, ellipsis placeholder, prev, and current
    if (slice.length > 5) {
      return [
        slice[0],
        slice[1],
        {
          id: -1,
          name: `${slice.length - 4} more challenges`,
          duration: 0,
          progress: 0,
          description: "",
          startedAt: null,
          completedAt: null,
          category: "discipline" as ChallengeCategory,
          rules: "",
          status: "locked" as const,
        },
        slice[slice.length - 2],
        slice[slice.length - 1],
      ];
    }
    return slice;
  }, [allChallenges, activeChallenge, challenge]);

  const isCompleted =
    challenge?.status === "completed" || !!challenge?.completedAt;
  const isActive = challenge?.status === "active" && !isCompleted;
  const isLocked = !isActive && !isCompleted;

  const pct = useMemo(() => {
    if (!challenge) return 0;
    if (isCompleted) return 100;
    const d = challenge.duration || 1;
    return Math.max(0, Math.min(100, Math.round((challenge.progress / d) * 100)));
  }, [challenge, isCompleted]);

  const todayPct = todayTotal > 0 ? Math.round((todayDone / todayTotal) * 100) : 0;
  const neededFor50 = Math.max(0, Math.ceil(todayTotal * 0.5) - todayDone);
  const todayMet = todayTotal > 0 && todayPct >= 50;

  const cat = (challenge?.category ?? "streak") as ChallengeCategory;
  const cv = categoryVisual(cat);
  const tier = challenge ? challengeTier(challenge.duration) : "Starter";
  const milestones = challenge
    ? buildChallengeMilestones(challenge.duration)
    : [1, 3, 5, 7];

  const openChallengeById = (targetId: number) => {
    if (targetId <= 0 || targetId === challengeId) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.replace({
      pathname: "/challengeDetail",
      params: { id: String(targetId) },
    } as any);
  };

  return (
    <View style={{ flex: 1, backgroundColor: p.screenBg }}>
      {/* ─── Header ──────────────────────────────── */}
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            navigation.goBack();
          }}
          hitSlop={12}
          style={[styles.backBtn, { backgroundColor: p.surface }]}
        >
          <PlatformSymbol
            ios="chevron.left"
            material="chevron-left"
            tintColor={p.textPrimary}
            size={20}
          />
        </Pressable>

        <Heading
          variant="title3"
          style={[styles.headerTitle, { color: p.textPrimary }]}
        >
          Challenge
        </Heading>

        {challenge ? (
          <View
            style={[
              styles.headerStatusPill,
              {
                backgroundColor: isActive
                  ? p.mintBadgeBg
                  : isCompleted
                    ? p.mintBadgeBg
                    : p.slateSoftBg,
              },
            ]}
          >
            <Caption
              variant="caption1"
              color={
                isActive || isCompleted ? p.mintBadgeText : p.slateSoftText
              }
              style={{ fontWeight: "700" }}
            >
              {isCompleted ? "Completed" : isActive ? "Active" : "Locked"}
            </Caption>
          </View>
        ) : (
          <View style={{ width: 64 }} />
        )}
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 20) + spacing.xl },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {!challenge ? (
          loading ? (
            <View style={styles.loaderContainer}>
              <HabitLoader size={124} />
            </View>
          ) : (
            <View
              style={[
                styles.sectionCard,
                { backgroundColor: p.surface, borderColor: p.surfaceBorder },
              ]}
            >
              <Body variant="callout" color={p.textSecondary}>
                Challenge not found.
              </Body>
            </View>
          )
        ) : (
          <>
            {/* ─── Hero Card (Dynamic by Status) ─────── */}
            <Animated.View entering={FadeInDown.duration(240)}>
              <View
                style={[
                  styles.heroCard,
                  isLocked
                    ? [{ backgroundColor: p.lockedHeroBg }, heroDarkShadow]
                    : isCompleted
                      ? [{ backgroundColor: p.completedHeroBg }, heroBrandShadow]
                      : [{ backgroundColor: p.brand }, heroBrandShadow],
                ]}
              >
                {/* Top Icon + Title */}
                <View style={styles.heroTopRow}>
                  <View
                    style={[
                      styles.heroIconBox,
                      {
                        backgroundColor: isLocked
                          ? p.lockedHeroBadgeBg
                          : "#FFFFFF",
                      },
                    ]}
                  >
                    <PlatformSymbol
                      ios={
                        isLocked
                          ? "lock"
                          : isCompleted
                            ? "trophy.fill"
                            : cv.ios
                      }
                      material={
                        isLocked
                          ? "lock-outline"
                          : isCompleted
                            ? "emoji-events"
                            : cv.material
                      }
                      tintColor={
                        isLocked
                          ? "#FFFFFF"
                          : isCompleted
                            ? p.completedHeroBg
                            : cv.color
                      }
                      size={24}
                    />
                  </View>
                  <View style={styles.heroTitleCol}>
                    <Heading variant="title2" style={{ color: "#FFFFFF" }}>
                      {challenge.name}
                    </Heading>
                    <Caption
                      variant="footnote"
                      color="rgba(255,255,255,0.78)"
                      style={{ fontWeight: "500" }}
                    >
                      #{challenge.id} · {CATEGORY_LABELS[cat]} · {tier}
                    </Caption>
                  </View>
                </View>

                {/* Description */}
                {!!challenge.description && (
                  <Body
                    variant="callout"
                    color="rgba(255,255,255,0.92)"
                    style={{ fontWeight: "500" }}
                  >
                    {challenge.description}
                  </Body>
                )}

                {/* Meta Pills */}
                <View style={styles.badgeRow}>
                  <View
                    style={[
                      styles.heroPill,
                      {
                        backgroundColor: isLocked
                          ? p.lockedHeroBadgeBg
                          : "rgba(255,255,255,0.18)",
                      },
                    ]}
                  >
                    <Caption
                      variant="caption1"
                      color="#FFFFFF"
                      style={{ fontWeight: "700" }}
                    >
                      {challenge.duration}{" "}
                      {challenge.duration === 1 ? "day" : "days"}
                    </Caption>
                  </View>
                  <View
                    style={[
                      styles.heroPill,
                      {
                        backgroundColor: isLocked
                          ? p.lockedHeroBadgeBg
                          : "rgba(255,255,255,0.18)",
                      },
                    ]}
                  >
                    <Caption
                      variant="caption1"
                      color="#FFFFFF"
                      style={{ fontWeight: "700" }}
                    >
                      {formatDifficulty(challenge.difficulty)}
                    </Caption>
                  </View>
                  {challenge.xp != null && (
                    <View
                      style={[styles.heroPill, { backgroundColor: p.xpBg }]}
                    >
                      <Caption
                        variant="caption1"
                        color={p.xpText}
                        style={{ fontWeight: "800" }}
                      >
                        {challenge.xp} XP
                      </Caption>
                    </View>
                  )}
                </View>

                {/* Big Progress Counter */}
                <View style={styles.bigProgressRow}>
                  <View style={styles.bigCounterGroup}>
                    <Heading
                      variant="largeTitle"
                      style={{ color: "#FFFFFF", fontSize: 38, lineHeight: 42 }}
                    >
                      {isCompleted ? challenge.duration : challenge.progress}
                    </Heading>
                    <Body
                      variant="title3"
                      color="rgba(255,255,255,0.75)"
                      style={{ fontWeight: "600", marginBottom: 4 }}
                    >
                      / {challenge.duration}{" "}
                      {challenge.duration === 1 ? "days" : "days"}
                    </Body>
                  </View>
                  <Body
                    variant="headline"
                    color="#FFFFFF"
                    style={{ fontWeight: "800" }}
                  >
                    {pct}%
                  </Body>
                </View>

                {/* Dynamic Progress Visual: Segmented bar for Locked (<=10d) vs Smooth Bar + Milestones for Active/Completed */}
                {isLocked ? (
                  challenge.duration <= 10 ? (
                    <View style={styles.segmentedRow}>
                      {Array.from({ length: challenge.duration }).map((_, i) => (
                        <View
                          key={i}
                          style={[
                            styles.segmentBar,
                            { backgroundColor: p.lockedHeroTrack },
                          ]}
                        />
                      ))}
                    </View>
                  ) : (
                    <View
                      style={[
                        styles.heroTrack,
                        { backgroundColor: p.lockedHeroTrack },
                      ]}
                    />
                  )
                ) : (
                  <>
                    <View style={styles.heroTrack}>
                      <View
                        style={[
                          styles.heroFill,
                          {
                            width: `${pct}%`,
                            backgroundColor: p.mintBright,
                          },
                        ]}
                      />
                    </View>

                    <View style={styles.milestoneTrackWrap}>
                      <View style={styles.milestoneLine} />
                      <View style={styles.milestoneRow}>
                        {milestones.map((m, idx) => {
                          const reached =
                            isCompleted || challenge.progress >= m || idx === 0;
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
                                  reached
                                    ? "#FFFFFF"
                                    : "rgba(255,255,255,0.7)"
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
                  </>
                )}
              </View>
            </Animated.View>

            {/* ─── LOCKED STATE: Unlock Banner + Path to Unlock ─── */}
            {isLocked && (
              <>
                <Animated.View entering={FadeInDown.delay(60).duration(240)}>
                  <View
                    style={[
                      styles.lockNoticeBanner,
                      { backgroundColor: p.brandSoft },
                    ]}
                  >
                    <PlatformSymbol
                      ios="lock"
                      material="lock-outline"
                      tintColor={p.brandSoftText}
                      size={18}
                    />
                    <Body
                      variant="subhead"
                      color={p.brandSoftText}
                      style={{ flex: 1, fontWeight: "600", lineHeight: 20 }}
                    >
                      Complete Challenge #{Math.max(1, challenge.id - 1)} to
                      unlock this challenge.
                    </Body>
                  </View>
                </Animated.View>

                {unlockPath.length > 0 && (
                  <Animated.View
                    entering={FadeInDown.delay(100).duration(240)}
                    style={styles.sectionWrap}
                  >
                    <Heading
                      variant="title3"
                      style={{ color: p.textPrimary, fontSize: 18 }}
                    >
                      Your path to unlock
                    </Heading>

                    <View
                      style={[
                        styles.sectionCard,
                        {
                          backgroundColor: p.surface,
                          borderColor: p.surfaceBorder,
                        },
                      ]}
                    >
                      {unlockPath.map((step, idx) => {
                        const isLast = idx === unlockPath.length - 1;
                        const isEllipsis = step.id === -1;
                        const isStepActive = step.status === "active";
                        const isCurrentTarget = step.id === challenge.id;

                        return (
                          <Pressable
                            key={`${step.id}-${idx}`}
                            disabled={isEllipsis || isCurrentTarget}
                            onPress={() => openChallengeById(step.id)}
                            style={styles.pathRow}
                          >
                            {/* Left vertical stepper column */}
                            <View style={styles.pathRailCol}>
                              {isStepActive ? (
                                <View
                                  style={[
                                    styles.pathDotFilled,
                                    { backgroundColor: p.brand },
                                  ]}
                                />
                              ) : isCurrentTarget ? (
                                <View
                                  style={[
                                    styles.pathDotLockedDark,
                                    { backgroundColor: p.lockedHeroBg },
                                  ]}
                                >
                                  <PlatformSymbol
                                    ios="lock.fill"
                                    material="lock"
                                    tintColor="#FFFFFF"
                                    size={11}
                                  />
                                </View>
                              ) : (
                                <View
                                  style={[
                                    styles.pathDotOutlined,
                                    {
                                      borderColor: p.divider,
                                      backgroundColor: p.surface,
                                    },
                                  ]}
                                />
                              )}
                              {!isLast && (
                                <View
                                  style={[
                                    styles.pathConnector,
                                    { backgroundColor: p.divider },
                                  ]}
                                />
                              )}
                            </View>

                            {/* Middle title + meta */}
                            <View
                              style={[
                                styles.pathTextCol,
                                !isLast && { paddingBottom: 18 },
                              ]}
                            >
                              <Body
                                variant="callout"
                                color={
                                  isEllipsis ? p.textMuted : p.textPrimary
                                }
                                style={{ fontWeight: "700" }}
                              >
                                {step.name}
                              </Body>
                              {!isEllipsis && (
                                <Caption
                                  variant="caption1"
                                  color={p.textSecondary}
                                >
                                  #{step.id} · {step.duration}{" "}
                                  {step.duration === 1 ? "day" : "days"}
                                  {isCurrentTarget ? " · this challenge" : ""}
                                </Caption>
                              )}
                            </View>

                            {/* Right status badge */}
                            {!isEllipsis && !isCurrentTarget && (
                              <View
                                style={[
                                  styles.pathBadge,
                                  {
                                    backgroundColor: isStepActive
                                      ? p.mintBadgeBg
                                      : p.slateSoftBg,
                                  },
                                ]}
                              >
                                <Caption
                                  variant="caption2"
                                  color={
                                    isStepActive
                                      ? p.mintBadgeText
                                      : p.slateSoftText
                                  }
                                  style={{ fontWeight: "700" }}
                                >
                                  {isStepActive ? "In progress" : "Locked"}
                                </Caption>
                              </View>
                            )}
                          </Pressable>
                        );
                      })}
                    </View>
                  </Animated.View>
                )}
              </>
            )}

            {/* ─── ACTIVE STATE: Today's Requirement Card ─── */}
            {isActive && (
              <Animated.View
                entering={FadeInDown.delay(60).duration(240)}
                style={styles.sectionWrap}
              >
                <Heading variant="title3" style={{ color: p.textPrimary, fontSize: 18 }}>
                  Today's requirement
                </Heading>

                <View
                  style={[
                    styles.sectionCard,
                    {
                      backgroundColor: p.surface,
                      borderColor: p.surfaceBorder,
                      gap: 14,
                    },
                  ]}
                >
                  <View style={styles.reqTopRow}>
                    <Body
                      variant="callout"
                      color={p.textPrimary}
                      style={{ fontWeight: "700" }}
                    >
                      Daily habit checklist
                    </Body>
                    <Caption
                      variant="footnote"
                      color={p.textSecondary}
                      style={{ fontWeight: "600" }}
                    >
                      {todayDone} of {todayTotal} · {todayPct}%
                    </Caption>
                  </View>

                  {/* Progress bar with 50% marker */}
                  <View style={{ gap: 6 }}>
                    <View style={styles.reqBarWrap}>
                      <View
                        style={[
                          styles.reqTrack,
                          { backgroundColor: p.slateSoftBg },
                        ]}
                      >
                        <View
                          style={[
                            styles.reqFill,
                            {
                              width: `${Math.min(100, todayPct)}%`,
                              backgroundColor: p.statActive,
                            },
                          ]}
                        />
                      </View>
                      <View
                        style={[
                          styles.reqMidMarker,
                          { backgroundColor: p.textPrimary },
                        ]}
                      />
                    </View>
                    <View style={styles.reqScaleRow}>
                      <Caption variant="caption2" color={p.textMuted}>
                        0%
                      </Caption>
                      <Caption
                        variant="caption2"
                        color={p.textSecondary}
                        style={{ fontWeight: "600" }}
                      >
                        50% needed
                      </Caption>
                      <Caption variant="caption2" color={p.textMuted}>
                        100%
                      </Caption>
                    </View>
                  </View>

                  {/* Dynamic Requirement Callout */}
                  <View
                    style={[
                      styles.reqCallout,
                      {
                        backgroundColor: todayMet
                          ? p.mintBadgeBg
                          : p.amberSoftBg,
                      },
                    ]}
                  >
                    <Body
                      variant="footnote"
                      color={todayMet ? p.mintBadgeText : p.amberSoftText}
                      style={{ fontWeight: "600", lineHeight: 19 }}
                    >
                      {todayTotal === 0
                        ? "Add daily habits on Today's screen to start tracking this challenge."
                        : todayMet
                          ? "Today's 50% requirement is met! This day counts toward your challenge."
                          : `Complete ${neededFor50} more ${neededFor50 === 1 ? "habit" : "habits"} today to count this day toward the challenge.`}
                    </Body>
                  </View>

                  {/* Open Today's Habits CTA */}
                  <Pressable
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      router.push("/(drawer)/(tabs)/today" as any);
                    }}
                    style={({ pressed }) => [
                      styles.primaryCtaBtn,
                      {
                        backgroundColor: p.brand,
                        opacity: pressed ? 0.9 : 1,
                      },
                    ]}
                  >
                    <Body
                      variant="callout"
                      color="#FFFFFF"
                      style={{ fontWeight: "700" }}
                    >
                      Open today's habits
                    </Body>
                  </Pressable>
                </View>
              </Animated.View>
            )}

            {/* ─── COMPLETED STATE: Reward Earned Banner ─── */}
            {isCompleted && (
              <Animated.View entering={FadeInDown.delay(60).duration(240)}>
                <View
                  style={[
                    styles.lockNoticeBanner,
                    { backgroundColor: p.mintBadgeBg },
                  ]}
                >
                  <PlatformSymbol
                    ios="checkmark.seal.fill"
                    material="verified"
                    tintColor={p.mintBadgeText}
                    size={20}
                  />
                  <Body
                    variant="subhead"
                    color={p.mintBadgeText}
                    style={{ flex: 1, fontWeight: "700", lineHeight: 20 }}
                  >
                    Challenge completed!
                    {challenge.xp != null
                      ? ` You earned +${challenge.xp} XP.`
                      : ""}
                  </Body>
                </View>
              </Animated.View>
            )}

            {/* ─── How It Works (Dynamic per challenge) ─── */}
            <Animated.View
              entering={FadeInDown.delay(120).duration(240)}
              style={styles.sectionWrap}
            >
              <Heading variant="title3" style={{ color: p.textPrimary, fontSize: 18 }}>
                How it works
              </Heading>

              <View
                style={[
                  styles.sectionCard,
                  {
                    backgroundColor: p.surface,
                    borderColor: p.surfaceBorder,
                    gap: 16,
                  },
                ]}
              >
                <HowItWorksRow
                  iconIos="bolt.fill"
                  iconMaterial="bolt"
                  iconBg={p.mintBadgeBg}
                  iconColor={p.mintBadgeText}
                  title="Tracked automatically"
                  subtitle="A day counts when 50% or more of your daily habits are done."
                  titleColor={p.textPrimary}
                  subtitleColor={p.textSecondary}
                />

                <HowItWorksRow
                  iconIos="arrow.counterclockwise"
                  iconMaterial="refresh"
                  iconBg={p.coralSoftBg}
                  iconColor={p.coralIcon}
                  title="Miss a day, restart"
                  subtitle={
                    isLocked
                      ? "Progress restarts from day 0 once the challenge is active."
                      : "If you miss a day, progress restarts from day 0."
                  }
                  titleColor={p.textPrimary}
                  subtitleColor={p.textSecondary}
                />

                {!isLocked && challenge.xp != null && (
                  <HowItWorksRow
                    iconIos="star"
                    iconMaterial="star-outline"
                    iconBg={p.amberSoftBg}
                    iconColor={p.amberIcon}
                    title={`Earn ${challenge.xp} XP`}
                    subtitle="Finish the challenge to collect your reward and unlock the next one."
                    titleColor={p.textPrimary}
                    subtitleColor={p.textSecondary}
                  />
                )}

                {!!challenge.rules && (
                  <HowItWorksRow
                    iconIos="checklist"
                    iconMaterial="fact-check"
                    iconBg={p.brandSoft}
                    iconColor={p.brand}
                    title="Challenge rule"
                    subtitle={challenge.rules}
                    titleColor={p.textPrimary}
                    subtitleColor={p.textSecondary}
                  />
                )}
              </View>
            </Animated.View>

            {/* ─── ACTIVE / COMPLETED: Unlocks Next Card ─── */}
            {!isLocked && nextChallenge && (
              <Animated.View entering={FadeInDown.delay(160).duration(240)}>
                <Pressable
                  onPress={() => openChallengeById(nextChallenge.id)}
                  style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
                >
                  <View
                    style={[
                      styles.unlocksNextCard,
                      {
                        backgroundColor: p.surface,
                        borderColor: p.surfaceBorder,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.unlocksNextIcon,
                        { backgroundColor: p.slateSoftBg },
                      ]}
                    >
                      <PlatformSymbol
                        ios="lock"
                        material="lock-outline"
                        tintColor={p.textSecondary}
                        size={18}
                      />
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Caption variant="caption1" color={p.textSecondary}>
                        Unlocks next
                      </Caption>
                      <Body
                        variant="callout"
                        color={p.textPrimary}
                        style={{ fontWeight: "700" }}
                      >
                        #{nextChallenge.id} {nextChallenge.name} ·{" "}
                        {nextChallenge.duration}-day{" "}
                        {CATEGORY_LABELS[
                          (nextChallenge.category ??
                            "streak") as ChallengeCategory
                        ].toLowerCase()}
                      </Body>
                    </View>
                    <PlatformSymbol
                      ios="chevron.right"
                      material="chevron-right"
                      tintColor={p.textMuted}
                      size={18}
                    />
                  </View>
                </Pressable>
              </Animated.View>
            )}

            {/* ─── LOCKED: Bottom CTA to Active Challenge ─── */}
            {isLocked && activeChallenge && (
              <Animated.View entering={FadeInDown.delay(160).duration(240)}>
                <Pressable
                  onPress={() => openChallengeById(activeChallenge.id)}
                  style={({ pressed }) => [
                    styles.primaryCtaBtn,
                    heroBrandShadow,
                    {
                      backgroundColor: p.brand,
                      opacity: pressed ? 0.9 : 1,
                    },
                  ]}
                >
                  <Body
                    variant="callout"
                    color="#FFFFFF"
                    style={{ fontWeight: "700" }}
                  >
                    Go to {activeChallenge.name}
                  </Body>
                </Pressable>
              </Animated.View>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

// ─── Helper Row ─────────────────────────────────────────────────

function HowItWorksRow({
  iconIos,
  iconMaterial,
  iconBg,
  iconColor,
  title,
  subtitle,
  titleColor,
  subtitleColor,
}: {
  iconIos: string;
  iconMaterial: string;
  iconBg: string;
  iconColor: string;
  title: string;
  subtitle: string;
  titleColor: string;
  subtitleColor: string;
}) {
  return (
    <View style={styles.howRow}>
      <View style={[styles.howIconBox, { backgroundColor: iconBg }]}>
        <PlatformSymbol
          ios={iconIos as any}
          material={iconMaterial}
          tintColor={iconColor}
          size={18}
        />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Body
          variant="callout"
          color={titleColor}
          style={{ fontWeight: "700" }}
        >
          {title}
        </Body>
        <Caption
          variant="footnote"
          color={subtitleColor}
          style={{ lineHeight: 19 }}
        >
          {subtitle}
        </Caption>
      </View>
    </View>
  );
}

// ─── Styles ─────────────────────────────────────────────────────

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    paddingBottom: spacing.md,
    gap: 12,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    ...cardShadow,
  },
  headerTitle: {
    flex: 1,
  },
  headerStatusPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: radius.full,
  },
  content: {
    paddingHorizontal: spacing.lg,
    gap: spacing.lg,
    flexGrow: 1,
  },
  loaderContainer: {
    flex: 1,
    minHeight: 380,
    alignItems: "center",
    justifyContent: "center",
  },

  heroCard: {
    borderRadius: 26,
    padding: 20,
    gap: 14,
  },
  heroTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  heroIconBox: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  heroTitleCol: {
    flex: 1,
    gap: 2,
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  heroPill: {
    paddingHorizontal: 13,
    paddingVertical: 5,
    borderRadius: radius.full,
  },
  bigProgressRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    marginTop: 4,
  },
  bigCounterGroup: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 6,
  },
  heroTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: "rgba(255,255,255,0.22)",
    overflow: "hidden",
  },
  heroFill: {
    height: 8,
    borderRadius: 4,
  },
  segmentedRow: {
    flexDirection: "row",
    gap: 6,
    marginTop: 2,
  },
  segmentBar: {
    flex: 1,
    height: 7,
    borderRadius: 4,
  },
  milestoneTrackWrap: {
    position: "relative",
    paddingTop: 4,
  },
  milestoneLine: {
    position: "absolute",
    top: 10,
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

  lockNoticeBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 18,
  },

  sectionWrap: {
    gap: 10,
  },
  sectionCard: {
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    ...cardShadow,
  },

  // Today's requirement
  reqTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  reqBarWrap: {
    position: "relative",
    justifyContent: "center",
    height: 18,
  },
  reqTrack: {
    height: 8,
    borderRadius: 4,
    overflow: "hidden",
  },
  reqFill: {
    height: 8,
    borderRadius: 4,
  },
  reqMidMarker: {
    position: "absolute",
    left: "50%",
    width: 2.5,
    height: 16,
    borderRadius: 2,
    marginLeft: -1.25,
  },
  reqScaleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  reqCallout: {
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  primaryCtaBtn: {
    borderRadius: radius.full,
    paddingVertical: 15,
    alignItems: "center",
    justifyContent: "center",
  },

  // Path to unlock stepper
  pathRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  pathRailCol: {
    width: 24,
    alignItems: "center",
  },
  pathDotFilled: {
    width: 20,
    height: 20,
    borderRadius: 10,
    marginTop: 2,
  },
  pathDotOutlined: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    marginTop: 2,
  },
  pathDotLockedDark: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  pathConnector: {
    width: 2,
    flex: 1,
    minHeight: 26,
    marginVertical: 3,
  },
  pathTextCol: {
    flex: 1,
    gap: 2,
  },
  pathBadge: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: radius.full,
    marginTop: 2,
  },

  // How it works
  howRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  howIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },

  // Unlocks next
  unlocksNextCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    ...cardShadow,
  },
  unlocksNextIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
});
