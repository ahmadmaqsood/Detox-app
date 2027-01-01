import { toLocalISO } from "@/lib/dateUtils";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Image, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  ZoomIn,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle } from "react-native-svg";

import { HabitLoader } from "@/components/HabitLoader";
import { PlatformSymbol } from "@/components/PlatformSymbol";
import { Body, Caption, Heading } from "@/components/Typography";
import {
  CATEGORY_CONFIGS,
  computeTotalEarnedXp,
  formatShortSubtitle,
  getAchievementCategory,
  getAchievementMeta,
  normalizeMaterialName,
  parseTargetFromId,
  selectVisibleWindow,
  softCardShadow,
  useAchievementPalette,
  type AchievementCategoryKey,
  type AchievementPalette,
  type CategoryThemeConfig,
} from "@/components/achievements/achievementTheme";
import { getBadgeAsset } from "@/components/achievements/badgeAssets";
import {
  computeAllAchievementProgress,
  type AchievementProgressMap,
} from "@/lib/achievementProgress";
import {
  syncFirestoreAchievements,
  type AchievementDefV2,
} from "@/lib/firestoreAchievements";
import {
  getAchievementDefinitions,
  getUnlockedAchievementIds,
} from "@/lib/firestoreDatabase";
import { radius, spacing } from "@/theme/spacing";

const WEEK_LABELS = ["M", "T", "W", "T", "F", "S", "S"] as const;

function getCurrentWeekSlots(
  entries: Array<{ date: string; completionPercentage: number }>,
): Array<{ label: string; done: boolean; isToday: boolean }> {
  const byDate = new Map(entries.map((e) => [e.date, e.completionPercentage]));
  const now = new Date();
  const todayStr = toLocalISO(now);
  // Monday-based week start (0 = Mon ... 6 = Sun)
  const jsDay = now.getDay();
  const mondayOffset = jsDay === 0 ? -6 : 1 - jsDay;
  const monday = new Date(now);
  monday.setDate(now.getDate() + mondayOffset);

  return WEEK_LABELS.map((label, idx) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + idx);
    const iso = toLocalISO(d);
    const pct = byDate.get(iso) ?? 0;
    return {
      label,
      done: pct >= 50,
      isToday: iso === todayStr,
    };
  });
}

// ─── Animated Progress Bar ──────────────────────────────────────

function AnimatedBar({
  pct,
  trackColor,
  fillColor,
  height = 8,
}: {
  pct: number;
  trackColor: string;
  fillColor: string;
  height?: number;
}) {
  const animPct = useSharedValue(0);

  useEffect(() => {
    animPct.value = withSpring(Math.max(0, Math.min(100, pct)), {
      damping: 18,
      stiffness: 110,
    });
  }, [pct, animPct]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${animPct.value}%` as any,
  }));

  return (
    <View
      style={{
        height,
        borderRadius: height / 2,
        backgroundColor: trackColor,
        overflow: "hidden",
      }}
    >
      <Animated.View
        style={[
          { height, borderRadius: height / 2, backgroundColor: fillColor },
          fillStyle,
        ]}
      />
    </View>
  );
}

// ─── Pulsing Shield / Emblem Centerpiece (Detox, Mental, Physical, Discipline) ──

function PulsingEmblem({
  ios,
  material,
  iconColor,
}: {
  ios: string;
  material: string;
  iconColor: string;
}) {
  const pulse = useSharedValue(1);
  const floatY = useSharedValue(0);

  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(1.1, { duration: 1800, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      true,
    );
    floatY.value = withRepeat(
      withSequence(
        withTiming(-3, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
        withTiming(3, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      true,
    );
  }, [pulse, floatY]);

  const ringStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));

  const tileStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: floatY.value }],
  }));

  return (
    <View style={styles.emblemStage}>
      <Animated.View style={[styles.emblemOuterRing, ringStyle]} />
      <View style={styles.emblemInnerRing} />
      <View style={styles.sparkleTop} />
      <View style={styles.sparkleBottom} />
      <Animated.View style={[styles.emblemTile, tileStyle]}>
        <PlatformSymbol
          ios={ios as any}
          material={material}
          tintColor={iconColor}
          size={28}
        />
      </Animated.View>
    </View>
  );
}

// ─── Interactive Breathing Circle (Urge Control) ───────────────

function BreathingCircle({ accent }: { accent: string }) {
  const [phase, setPhase] = useState<"Breathe" | "Inhale" | "Exhale">("Breathe");
  const scale = useSharedValue(1);
  const ripple = useSharedValue(1);

  useEffect(() => {
    scale.value = withRepeat(
      withSequence(
        withTiming(1.1, { duration: 2200, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.96, { duration: 2200, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      true,
    );
    ripple.value = withRepeat(
      withSequence(
        withTiming(1.22, { duration: 2200, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 2200, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      true,
    );
  }, [scale, ripple]);

  const circleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const rippleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: ripple.value }],
  }));

  const onTapBreathe = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft);
    setPhase((cur) =>
      cur === "Breathe" ? "Inhale" : cur === "Inhale" ? "Exhale" : "Breathe",
    );
  };

  return (
    <Pressable onPress={onTapBreathe} style={styles.breatheStage}>
      <Animated.View style={[styles.breatheOuterRing, rippleStyle]} />
      <View style={styles.breatheMidRing} />
      <Animated.View style={[styles.breatheCore, circleStyle]}>
        <Caption
          variant="footnote"
          color={accent}
          style={{ fontWeight: "800" }}
        >
          {phase}
        </Caption>
      </Animated.View>
    </Pressable>
  );
}

// ─── Tactile Spring Grid Card ──────────────────────────────────

function CategoryBadgeCard({
  p,
  config,
  def,
  state,
  progressPct,
  currentValue,
  targetValue,
  onPress,
}: {
  p: AchievementPalette;
  config: CategoryThemeConfig;
  def: AchievementDefV2;
  state: "unlocked" | "progress" | "locked";
  progressPct: number;
  currentValue: number | null;
  targetValue: number | null;
  onPress?: () => void;
}) {
  const isUnlocked = state === "unlocked";
  const isProgress = state === "progress";
  const isLocked = state === "locked";

  const scale = useSharedValue(1);
  const pressStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const softBg = p.isDark ? config.softBgDark : config.softBgLight;
  const iconIos = def.icon?.ios ?? config.iconIos;
  const iconMaterial = normalizeMaterialName(
    def.icon?.android ?? config.iconMaterial,
  );
  const badge = getBadgeAsset(def.id);

  const ringSize = 62;
  const stroke = 3.5;
  const r = (ringSize - stroke) / 2;
  const c = 2 * Math.PI * r;
  const dashOffset = c * (1 - Math.max(progressPct, 5) / 100);

  return (
    <Animated.View style={pressStyle}>
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        onPressIn={() => {
          scale.value = withSpring(0.94, { damping: 14, stiffness: 300 });
        }}
        onPressOut={() => {
          scale.value = withSpring(1, { damping: 14, stiffness: 220 });
        }}
        style={[
          styles.gridCard,
          {
            backgroundColor: p.surface,
            borderColor: isProgress ? config.accent : p.surfaceBorder,
            borderWidth: isProgress ? 1.8 : 1,
          },
        ]}
      >
        <View style={styles.gridMedalWrap}>
          {isUnlocked &&
            (badge ? (
              <Image
                source={badge.unlocked}
                style={{ width: 60, height: 60 }}
                resizeMode="contain"
              />
            ) : (
              <View
                style={[
                  styles.unlockedMedal,
                  {
                    backgroundColor: config.accent,
                    shadowColor: config.accent,
                  },
                ]}
              >
                <View style={styles.medalShine} />
                <PlatformSymbol
                  ios={iconIos as any}
                  material={iconMaterial}
                  tintColor="#FFFFFF"
                  size={24}
                />
              </View>
            ))}

          {isProgress && (
            <View
              style={{
                width: ringSize,
                height: ringSize,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Svg
                width={ringSize}
                height={ringSize}
                style={StyleSheet.absoluteFill}
              >
                <Circle
                  cx={ringSize / 2}
                  cy={ringSize / 2}
                  r={r}
                  stroke={p.progressTrack}
                  strokeWidth={stroke}
                  fill="none"
                />
                <Circle
                  cx={ringSize / 2}
                  cy={ringSize / 2}
                  r={r}
                  stroke={config.accent}
                  strokeWidth={stroke}
                  fill="none"
                  strokeLinecap="round"
                  strokeDasharray={`${c} ${c}`}
                  strokeDashoffset={dashOffset}
                  transform={`rotate(-90 ${ringSize / 2} ${ringSize / 2})`}
                />
              </Svg>
              {badge ? (
                <Image
                  source={badge.unlocked}
                  style={{ width: 50, height: 50, opacity: 0.92 }}
                  resizeMode="contain"
                />
              ) : (
                <View
                  style={[styles.progressInnerCircle, { backgroundColor: softBg }]}
                >
                  <PlatformSymbol
                    ios={iconIos as any}
                    material={iconMaterial}
                    tintColor={config.accent}
                    size={21}
                  />
                </View>
              )}
            </View>
          )}

          {isLocked &&
            (badge ? (
              <Image
                source={badge.locked}
                style={{ width: 60, height: 60 }}
                resizeMode="contain"
              />
            ) : (
              <View
                style={[
                  styles.lockedCircle,
                  { backgroundColor: p.progressTrack },
                ]}
              >
                <PlatformSymbol
                  ios={iconIos as any}
                  material={iconMaterial}
                  tintColor={p.textMuted}
                  size={22}
                />
              </View>
            ))}
        </View>

        <Caption
          variant="footnote"
          color={p.textPrimary}
          style={{ fontWeight: "700", textAlign: "center" }}
          numberOfLines={1}
        >
          {def.title}
        </Caption>

        {isProgress && targetValue != null && currentValue != null ? (
          <Caption
            variant="caption2"
            color={config.accent}
            style={{ fontWeight: "800", textAlign: "center" }}
            numberOfLines={1}
          >
            {Math.min(currentValue, targetValue)} / {targetValue}
          </Caption>
        ) : (
          <Caption
            variant="caption2"
            color={p.textMuted}
            style={{ textAlign: "center" }}
            numberOfLines={1}
          >
            {formatShortSubtitle(def)}
          </Caption>
        )}
      </Pressable>
    </Animated.View>
  );
}

// ─── Main Dynamic Category Screen ──────────────────────────────

export default function AchievementCategoryScreen() {
  const p = useAchievementPalette();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ category?: string }>();

  const categoryKey: AchievementCategoryKey =
    params.category && params.category in CATEGORY_CONFIGS
      ? (params.category as AchievementCategoryKey)
      : "diet";

  const config = CATEGORY_CONFIGS[categoryKey];
  const softBg = p.isDark ? config.softBgDark : config.softBgLight;

  const [loading, setLoading] = useState(true);
  const [defs, setDefs] = useState<AchievementDefV2[]>([]);
  const [unlocked, setUnlocked] = useState<Set<string>>(new Set());
  const [progressMap, setProgressMap] = useState<AchievementProgressMap>({});
  const [weekSlots, setWeekSlots] = useState<
    Array<{ label: string; done: boolean; isToday: boolean }>
  >([]);

  const load = useCallback(async () => {
    setLoading((prev) => prev && defs.length === 0);
    try {
      const [catalog, computed] = await Promise.all([
        getAchievementDefinitions(),
        computeAllAchievementProgress(),
      ]);
      setDefs(catalog);
      setProgressMap(computed.progressMap);
      setWeekSlots(getCurrentWeekSlots(computed.snapshot.entries.slice(-7)));

      await syncFirestoreAchievements(computed.progressMap);
      const unlockedRows = await getUnlockedAchievementIds();
      setUnlocked(new Set(unlockedRows.map((r) => r.achievementId)));
    } finally {
      setLoading(false);
    }
  }, [defs.length]);

  useFocusEffect(
    useCallback(() => {
      load();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [categoryKey]),
  );

  const categoryItems = useMemo(
    () => defs.filter((d) => getAchievementCategory(d.id) === categoryKey),
    [defs, categoryKey],
  );

  const visibleSix = useMemo(
    () => selectVisibleWindow(categoryItems, unlocked, 6),
    [categoryItems, unlocked],
  );

  const unlockedInCategory = useMemo(
    () => categoryItems.filter((d) => unlocked.has(d.id)).length,
    [categoryItems, unlocked],
  );

  const unlockedInWindow = useMemo(
    () => visibleSix.filter((d) => unlocked.has(d.id)).length,
    [visibleSix, unlocked],
  );

  const categoryXp = useMemo(
    () => computeTotalEarnedXp(categoryItems, unlocked),
    [categoryItems, unlocked],
  );

  const heroPct =
    categoryItems.length > 0
      ? Math.round((unlockedInCategory / categoryItems.length) * 100)
      : 0;

  const nextUpItem = useMemo(
    () => categoryItems.find((d) => !unlocked.has(d.id)) ?? null,
    [categoryItems, unlocked],
  );

  const nextUpMeta = nextUpItem ? getAchievementMeta(nextUpItem.id) : null;
  const nextUpProg = nextUpItem ? progressMap[nextUpItem.id] : undefined;
  const nextUpTarget = nextUpProg?.target ?? (nextUpItem ? parseTargetFromId(nextUpItem.id) : null);
  const nextUpCurrent = nextUpProg?.current ?? 0;
  const nextUpPct = nextUpProg?.pct ?? 0;
  const nextUpLeft =
    nextUpTarget != null ? Math.max(0, nextUpTarget - nextUpCurrent) : null;

  const openUnlockedCelebration = (def: AchievementDefV2) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push({
      pathname: "/achievementUnlocked",
      params: { id: def.id },
    } as any);
  };

  return (
    <View style={{ flex: 1, backgroundColor: p.screenBg }}>
      {/* ─── Header ─────────────────────────────── */}
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.back();
          }}
          hitSlop={12}
          style={[
            styles.backBtn,
            { backgroundColor: p.surface, borderColor: p.surfaceBorder },
          ]}
        >
          <PlatformSymbol
            ios="chevron.left"
            material="chevron-left"
            tintColor={p.textPrimary}
            size={20}
          />
        </Pressable>

        <Heading
          variant="title2"
          style={[styles.headerTitle, { color: p.textPrimary }]}
        >
          {config.label}
        </Heading>

        <View style={[styles.xpHeaderPill, { backgroundColor: p.xpBg }]}>
          <PlatformSymbol
            ios="star"
            material="star-outline"
            tintColor={p.xpStar}
            size={14}
          />
          <Caption
            variant="footnote"
            color={p.xpText}
            style={{ fontWeight: "800" }}
          >
            {categoryXp} XP
          </Caption>
        </View>
      </View>

      {loading && defs.length === 0 ? (
        <View style={styles.loaderWrap}>
          <HabitLoader size={124} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: Math.max(insets.bottom, 20) + spacing["2xl"] },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* ─── Bespoke Animated Hero Card ──────── */}
          <Animated.View entering={FadeIn.duration(280)}>
            <View
              style={[
                styles.heroCard,
                {
                  backgroundColor: config.heroBg,
                  shadowColor: config.heroBg,
                },
              ]}
            >
              {config.showWeeklyStrip ? (
                <>
                  <View style={styles.heroTagPill}>
                    <Caption
                      variant="caption2"
                      color="#FFFFFF"
                      style={{ fontWeight: "800", letterSpacing: 1 }}
                    >
                      {config.badgeTag}
                    </Caption>
                  </View>

                  <View style={styles.heroBigNumGroup}>
                    <Heading
                      variant="largeTitle"
                      style={{ color: "#FFFFFF", fontSize: 38, lineHeight: 42 }}
                    >
                      {unlockedInCategory}
                    </Heading>
                    <Body
                      variant="callout"
                      color="rgba(255,255,255,0.85)"
                      style={{ fontWeight: "600", marginBottom: 4 }}
                    >
                      / {categoryItems.length} unlocked
                    </Body>
                  </View>

                  <Caption
                    variant="footnote"
                    color="rgba(255,255,255,0.85)"
                    style={{ lineHeight: 18 }}
                  >
                    {config.tagline}
                  </Caption>

                  {/* Animated 7-day M-S Strip */}
                  <View style={styles.weekRow}>
                    {weekSlots.map((slot, idx) => (
                      <Animated.View
                        key={`${slot.label}-${idx}`}
                        entering={ZoomIn.delay(idx * 50).springify().damping(14)}
                        style={styles.weekCol}
                      >
                        <View
                          style={[
                            styles.weekTile,
                            slot.done
                              ? { backgroundColor: "#FFFFFF" }
                              : slot.isToday
                                ? {
                                    backgroundColor: "rgba(255,255,255,0.14)",
                                    borderWidth: 2,
                                    borderColor: "#FFFFFF",
                                  }
                                : { backgroundColor: "rgba(255,255,255,0.16)" },
                          ]}
                        >
                          {slot.done && (
                            <PlatformSymbol
                              ios="checkmark"
                              material="check"
                              tintColor={config.heroBg}
                              size={16}
                            />
                          )}
                        </View>
                        <Caption
                          variant="caption2"
                          color="rgba(255,255,255,0.85)"
                          style={{ fontWeight: "700" }}
                        >
                          {slot.label}
                        </Caption>
                      </Animated.View>
                    ))}
                  </View>

                  <AnimatedBar
                    pct={Math.max(heroPct, unlockedInCategory > 0 ? 8 : 0)}
                    trackColor="rgba(255,255,255,0.22)"
                    fillColor={config.heroFill}
                  />
                </>
              ) : (
                <>
                  <View style={styles.heroSplitRow}>
                    <View style={styles.heroLeftCol}>
                      <View style={styles.heroTagPill}>
                        <Caption
                          variant="caption2"
                          color="#FFFFFF"
                          style={{ fontWeight: "800", letterSpacing: 1 }}
                        >
                          {config.badgeTag}
                        </Caption>
                      </View>

                      <View style={styles.heroBigNumGroup}>
                        <Heading
                          variant="largeTitle"
                          style={{
                            color: "#FFFFFF",
                            fontSize: 38,
                            lineHeight: 42,
                          }}
                        >
                          {unlockedInCategory}
                        </Heading>
                        <Body
                          variant="callout"
                          color="rgba(255,255,255,0.85)"
                          style={{ fontWeight: "600", marginBottom: 4 }}
                        >
                          / {categoryItems.length} unlocked
                        </Body>
                      </View>

                      <Caption
                        variant="footnote"
                        color="rgba(255,255,255,0.86)"
                        style={{ lineHeight: 18 }}
                      >
                        {config.tagline}
                      </Caption>
                    </View>

                    {/* Right Animated Centerpiece */}
                    {categoryKey === "mental" ? (
                      <BreathingCircle accent={config.heroBg} />
                    ) : (
                      <PulsingEmblem
                        ios={config.iconIos}
                        material={config.iconMaterial}
                        iconColor={config.heroBg}
                      />
                    )}
                  </View>

                  <AnimatedBar
                    pct={Math.max(heroPct, unlockedInCategory > 0 ? 12 : 0)}
                    trackColor="rgba(255,255,255,0.22)"
                    fillColor={config.heroFill}
                  />
                </>
              )}
            </View>
          </Animated.View>

          {/* ─── Badges 3×2 Sliding Window Grid ─── */}
          <View style={styles.sectionWrap}>
            <View style={styles.sectionHeaderRow}>
              <Heading
                variant="title3"
                style={{ color: p.textPrimary, fontSize: 18 }}
              >
                Badges
              </Heading>
              <Caption variant="footnote" color={p.textSecondary}>
                {unlockedInWindow} of {visibleSix.length}
              </Caption>
            </View>

            <View style={styles.grid}>
              {visibleSix.map((item, idx) => {
                const isUnlocked = unlocked.has(item.id);
                const isProgress = !isUnlocked && nextUpItem?.id === item.id;
                const prog = progressMap[item.id];
                const target = prog?.target ?? parseTargetFromId(item.id);
                const currentVal = prog?.current ?? 0;
                const itemPct = isProgress ? (prog?.pct ?? 0) : 0;

                return (
                  <Animated.View
                    key={item.id}
                    entering={FadeInDown.delay(idx * 45)
                      .springify()
                      .damping(16)}
                    style={styles.gridCell}
                  >
                    <CategoryBadgeCard
                      p={p}
                      config={config}
                      def={item}
                      state={
                        isUnlocked
                          ? "unlocked"
                          : isProgress
                            ? "progress"
                            : "locked"
                      }
                      progressPct={itemPct}
                      currentValue={currentVal}
                      targetValue={target}
                      onPress={
                        isUnlocked
                          ? () => openUnlockedCelebration(item)
                          : undefined
                      }
                    />
                  </Animated.View>
                );
              })}
            </View>
          </View>

          {/* ─── Next Up Card ────────────────────── */}
          {nextUpItem && nextUpMeta && (
            <Animated.View entering={FadeInDown.delay(180).duration(260)}>
              <View
                style={[
                  styles.nextUpCard,
                  { backgroundColor: p.surface, borderColor: p.surfaceBorder },
                ]}
              >
                <View style={styles.nextUpHeader}>
                  <View
                    style={[styles.nextUpIconBox, { backgroundColor: softBg }]}
                  >
                    {getBadgeAsset(nextUpItem.id) ? (
                      <Image
                        source={getBadgeAsset(nextUpItem.id)!.unlocked}
                        style={{ width: 38, height: 38 }}
                        resizeMode="contain"
                      />
                    ) : (
                      <PlatformSymbol
                        ios={(nextUpItem.icon?.ios ?? config.iconIos) as any}
                        material={normalizeMaterialName(
                          nextUpItem.icon?.android ?? config.iconMaterial,
                        )}
                        tintColor={config.accent}
                        size={20}
                      />
                    )}
                  </View>

                  <View style={{ flex: 1, gap: 1 }}>
                    <Caption variant="caption1" color={p.textSecondary}>
                      Next up
                    </Caption>
                    <Body
                      variant="callout"
                      color={p.textPrimary}
                      style={{ fontWeight: "700" }}
                    >
                      {nextUpItem.title}
                    </Body>
                  </View>

                  <View
                    style={[styles.nextUpXpPill, { backgroundColor: p.xpBg }]}
                  >
                    <Caption
                      variant="caption1"
                      color={p.xpText}
                      style={{ fontWeight: "800" }}
                    >
                      +{nextUpMeta.xp} XP
                    </Caption>
                  </View>
                </View>

                <AnimatedBar
                  pct={nextUpPct}
                  trackColor={p.progressTrack}
                  fillColor={config.accent}
                  height={7}
                />

                <Caption
                  variant="footnote"
                  color={p.textSecondary}
                  style={{ lineHeight: 19 }}
                >
                  {nextUpTarget != null
                    ? `${Math.min(nextUpCurrent, nextUpTarget)} of ${nextUpTarget} ${nextUpMeta.unit}. ${nextUpLeft && nextUpLeft > 0 ? "Keep going." : "Ready to unlock!"}`
                    : `${nextUpItem.description} to earn +${nextUpMeta.xp} XP.`}
                </Caption>
              </View>
            </Animated.View>
          )}

          {/* ─── How to Earn Card ────────────────── */}
          <Animated.View
            entering={FadeInDown.delay(240).duration(260)}
            style={styles.sectionWrap}
          >
            <Heading
              variant="title3"
              style={{ color: p.textPrimary, fontSize: 18 }}
            >
              How to earn
            </Heading>

            <View
              style={[
                styles.howCard,
                { backgroundColor: p.surface, borderColor: p.surfaceBorder },
              ]}
            >
              {config.howToEarn.map((stepText, idx) => (
                <View
                  key={idx}
                  style={[
                    styles.howRow,
                    idx < config.howToEarn.length - 1 && {
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: p.divider,
                    },
                  ]}
                >
                  <View
                    style={[styles.howStepBadge, { backgroundColor: softBg }]}
                  >
                    <Caption
                      variant="caption1"
                      color={config.accent}
                      style={{ fontWeight: "800" }}
                    >
                      {idx + 1}
                    </Caption>
                  </View>
                  <Body
                    variant="subhead"
                    color={p.textPrimary}
                    style={{ flex: 1, fontWeight: "500", lineHeight: 20 }}
                  >
                    {stepText}
                  </Body>
                </View>
              ))}
            </View>
          </Animated.View>
        </ScrollView>
      )}
    </View>
  );
}

// ─── Styles ────────────────────────────────────────────────────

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
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    ...softCardShadow,
  },
  headerTitle: {
    flex: 1,
  },
  xpHeaderPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: radius.full,
  },
  loaderWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingBottom: 80,
  },
  content: {
    paddingHorizontal: spacing.lg,
    gap: spacing.lg,
  },

  // Hero Card
  heroCard: {
    borderRadius: 26,
    padding: 20,
    gap: 14,
    ...Platform.select({
      ios: {
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.25,
        shadowRadius: 18,
      },
      android: { elevation: 7 },
      default: {},
    }),
  },
  heroSplitRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  heroLeftCol: {
    flex: 1,
    gap: 10,
  },
  heroTagPill: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(255,255,255,0.18)",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radius.full,
  },
  heroBigNumGroup: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 6,
  },

  // Consistency 7-day strip
  weekRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 6,
    marginVertical: 2,
  },
  weekCol: {
    flex: 1,
    alignItems: "center",
    gap: 5,
  },
  weekTile: {
    width: "100%",
    aspectRatio: 1,
    maxWidth: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },

  // Detox / Emblem centerpiece
  emblemStage: {
    width: 106,
    height: 106,
    alignItems: "center",
    justifyContent: "center",
  },
  emblemOuterRing: {
    position: "absolute",
    width: 104,
    height: 104,
    borderRadius: 52,
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.20)",
  },
  emblemInnerRing: {
    position: "absolute",
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.28)",
  },
  sparkleTop: {
    position: "absolute",
    top: 10,
    left: 6,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: "#FBBF24",
  },
  sparkleBottom: {
    position: "absolute",
    bottom: 10,
    left: 14,
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: "#6EE7B7",
  },
  emblemTile: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    ...softCardShadow,
  },

  // Urge Control Breathing circle
  breatheStage: {
    width: 112,
    height: 112,
    alignItems: "center",
    justifyContent: "center",
  },
  breatheOuterRing: {
    position: "absolute",
    width: 108,
    height: 108,
    borderRadius: 54,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
  },
  breatheMidRing: {
    position: "absolute",
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  breatheCore: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    ...softCardShadow,
  },

  // Badges Grid
  sectionWrap: {
    gap: 12,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 2,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginHorizontal: -5,
    rowGap: 10,
  },
  gridCell: {
    width: "33.3333%",
    paddingHorizontal: 5,
  },
  gridCard: {
    borderRadius: 20,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: "center",
    gap: 6,
    ...softCardShadow,
  },
  gridMedalWrap: {
    height: 60,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  unlockedMedal: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    ...Platform.select({
      ios: {
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.3,
        shadowRadius: 10,
      },
      android: { elevation: 5 },
      default: {},
    }),
  },
  medalShine: {
    position: "absolute",
    top: -12,
    left: -10,
    width: 46,
    height: 36,
    borderRadius: 23,
    backgroundColor: "rgba(255, 255, 255, 0.26)",
  },
  progressInnerCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
  },
  lockedCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: "center",
    justifyContent: "center",
  },
  miniLockBadge: {
    position: "absolute",
    right: -1,
    bottom: -1,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },

  // Next Up Card
  nextUpCard: {
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    gap: 12,
    ...softCardShadow,
  },
  nextUpHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  nextUpIconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  nextUpXpPill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: radius.full,
  },

  // How to Earn
  howCard: {
    borderRadius: 22,
    borderWidth: 1,
    overflow: "hidden",
    ...softCardShadow,
  },
  howRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  howStepBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
});

