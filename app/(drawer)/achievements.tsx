import { DrawerActions, useNavigation } from "@react-navigation/native";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, View } from "react-native";
import Animated, {
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle } from "react-native-svg";

import { HabitLoader } from "@/components/HabitLoader";
import { PlatformSymbol } from "@/components/PlatformSymbol";
import { Body, Caption, Heading } from "@/components/Typography";
import {
  ACHIEVEMENT_CATEGORIES,
  brandHeroShadow,
  CATEGORY_CONFIGS,
  computeTotalEarnedXp,
  formatShortSubtitle,
  getAchievementCategory,
  getAchievementMeta,
  getCategoryLabel,
  normalizeMaterialName,
  parseTargetFromId,
  selectVisibleWindow,
  softCardShadow,
  useAchievementPalette,
  type AchievementCategoryKey,
  type AchievementPalette,
  type AchievementTabKey,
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

// ─── Screen ────────────────────────────────────────────────────

export default function AchievementsScreen() {
  const p = useAchievementPalette();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const router = useRouter();

  const [unlocked, setUnlocked] = useState<Set<string>>(new Set());
  const [defs, setDefs] = useState<AchievementDefV2[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  const [progressMap, setProgressMap] = useState<AchievementProgressMap>({});
  const [activeTab, setActiveTab] = useState<AchievementTabKey>("all");
  const shownCelebrationRef = useRef<Set<string>>(new Set());

  const load = useCallback(async () => {
    setLoading((prev) => prev && defs.length === 0);
    setSyncing(true);
    try {
      const [catalog, computed] = await Promise.all([
        getAchievementDefinitions(),
        computeAllAchievementProgress(),
      ]);
      setDefs(catalog);
      setProgressMap(computed.progressMap);

      const newlyUnlocked = await syncFirestoreAchievements(
        computed.progressMap,
      );
      const unlockedRows = await getUnlockedAchievementIds();
      setUnlocked(new Set(unlockedRows.map((r) => r.achievementId)));

      // Automatically present celebration screen for newly unlocked achievements
      const freshToShow = newlyUnlocked.filter(
        (id) => !shownCelebrationRef.current.has(id),
      );
      if (freshToShow.length > 0) {
        freshToShow.forEach((id) => shownCelebrationRef.current.add(id));
        router.push({
          pathname: "/achievementUnlocked",
          params: {
            id: freshToShow[0],
            queue: freshToShow.join(","),
          },
        } as any);
      }
    } finally {
      setLoading(false);
      setSyncing(false);
    }
  }, [defs.length, router]);

  useFocusEffect(
    useCallback(() => {
      load();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  // Totals for header & hero
  const unlockedCount = useMemo(
    () => defs.filter((d) => unlocked.has(d.id)).length,
    [defs, unlocked],
  );
  const totalCount = defs.length;
  const remainingCount = Math.max(0, totalCount - unlockedCount);
  const overallPct =
    totalCount > 0 ? Math.round((unlockedCount / totalCount) * 100) : 0;
  const totalEarnedXp = useMemo(
    () => computeTotalEarnedXp(defs, unlocked),
    [defs, unlocked],
  );

  // Available category tabs that have items
  const availableCategories = useMemo(
    () =>
      ACHIEVEMENT_CATEGORIES.filter((cat) =>
        defs.some((d) => getAchievementCategory(d.id) === cat.key),
      ),
    [defs],
  );

  // Primary category displayed in the 6-card sliding window grid
  const featuredCategory: AchievementCategoryKey =
    activeTab === "all" ? "discipline" : activeTab;

  const categoryItems = useMemo(
    () => defs.filter((d) => getAchievementCategory(d.id) === featuredCategory),
    [defs, featuredCategory],
  );

  // Sliding 6-item window: shows max 6 at a time and rolls forward as items unlock
  const visibleSix = useMemo(
    () => selectVisibleWindow(categoryItems, unlocked, 6),
    [categoryItems, unlocked],
  );

  const unlockedInWindow = useMemo(
    () => visibleSix.filter((d) => unlocked.has(d.id)).length,
    [visibleSix, unlocked],
  );

  // First locked achievement in the featured category = current "In progress" + "Next up"
  const nextUpItem = useMemo(
    () => categoryItems.find((d) => !unlocked.has(d.id)) ?? null,
    [categoryItems, unlocked],
  );

  const nextUpMeta = nextUpItem ? getAchievementMeta(nextUpItem.id) : null;
  const nextUpProg = nextUpItem ? progressMap[nextUpItem.id] : undefined;
  const nextUpTarget = nextUpProg?.target ?? (nextUpItem ? parseTargetFromId(nextUpItem.id) : null);
  const nextUpCurrent = nextUpProg?.current ?? 0;
  const nextUpPct = nextUpProg?.pct ?? 0;
  const nextUpRemaining =
    nextUpTarget != null ? Math.max(0, nextUpTarget - nextUpCurrent) : null;

  const openUnlockedCelebration = useCallback(
    (def: AchievementDefV2) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      router.push({
        pathname: "/achievementUnlocked",
        params: { id: def.id },
      } as any);
    },
    [router],
  );

  const openCategoryScreen = useCallback(
    (key: AchievementCategoryKey) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      router.push({
        pathname: "/achievementCategory",
        params: { category: key },
      } as any);
    },
    [router],
  );

  // All other categories that exist in catalog (Mental, Spiritual, Physical, Gym, Diet)
  const moreCategories = useMemo(
    () =>
      availableCategories
        .filter((cat) => cat.key !== "discipline")
        .map((cat) => {
          const items = defs.filter(
            (d) => getAchievementCategory(d.id) === cat.key,
          );
          const done = items.filter((d) => unlocked.has(d.id)).length;
          return {
            key: cat.key,
            label: cat.label,
            ios: cat.iconIos,
            material: cat.iconMaterial,
            bg: p.isDark ? cat.softBgDark : cat.softBgLight,
            color: cat.accent,
            done,
            total: items.length,
          };
        }),
    [availableCategories, defs, unlocked, p.isDark],
  );

  const heroBarPct = useSharedValue(0);
  const nextBarPct = useSharedValue(0);

  useEffect(() => {
    heroBarPct.value = withSpring(
      Math.max(overallPct, unlockedCount > 0 ? 4 : 0),
      { damping: 18, stiffness: 110 },
    );
  }, [overallPct, unlockedCount, heroBarPct]);

  useEffect(() => {
    nextBarPct.value = withSpring(nextUpPct, { damping: 18, stiffness: 110 });
  }, [nextUpPct, nextBarPct]);

  const heroBarStyle = useAnimatedStyle(() => ({
    width: `${heroBarPct.value}%` as any,
  }));

  const nextBarStyle = useAnimatedStyle(() => ({
    width: `${nextBarPct.value}%` as any,
  }));

  return (
    <View style={{ flex: 1, backgroundColor: p.screenBg }}>
      {/* ─── Header ─────────────────────────────── */}
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            navigation.dispatch(DrawerActions.openDrawer());
          }}
          hitSlop={12}
          style={[
            styles.menuBtn,
            { backgroundColor: p.surface, borderColor: p.surfaceBorder },
          ]}
        >
          <PlatformSymbol
            ios="line.3.horizontal"
            material="menu"
            tintColor={p.textPrimary}
            size={20}
          />
        </Pressable>

        <Heading
          variant="title2"
          style={[styles.headerTitle, { color: p.textPrimary }]}
        >
          Achievements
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
            {totalEarnedXp} XP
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
          {/* ─── Vibrant Indigo Hero Card ("Your wins") ─── */}
          <Animated.View entering={FadeIn.duration(280)}>
            <View style={[styles.heroCard, { backgroundColor: p.brand }]}>
              <View style={{ gap: 4 }}>
                <Heading variant="title2" style={{ color: "#FFFFFF" }}>
                  Your wins
                </Heading>
                <Caption
                  variant="footnote"
                  color="rgba(255,255,255,0.82)"
                  style={{ lineHeight: 18 }}
                >
                  Unlock achievements across discipline, mental, spiritual,
                  physical, gym, and diet.
                </Caption>
              </View>

              <View style={styles.heroCountRow}>
                <View style={styles.heroBigNumGroup}>
                  <Heading
                    variant="largeTitle"
                    style={{ color: "#FFFFFF", fontSize: 38, lineHeight: 42 }}
                  >
                    {unlockedCount}
                  </Heading>
                  <Body
                    variant="callout"
                    color="rgba(255,255,255,0.82)"
                    style={{ fontWeight: "600", marginBottom: 4 }}
                  >
                    / {totalCount} unlocked
                  </Body>
                </View>
                <Body
                  variant="callout"
                  color="#FFFFFF"
                  style={{ fontWeight: "800" }}
                >
                  {overallPct}%
                </Body>
              </View>

              {/* Progress Bar */}
              <View style={styles.heroTrack}>
                <Animated.View
                  style={[
                    styles.heroFill,
                    { backgroundColor: p.mintBright },
                    heroBarStyle,
                  ]}
                />
              </View>

              {/* Synced Pill + Remaining */}
              <View style={styles.heroFooterRow}>
                <View style={styles.syncedPill}>
                  <View
                    style={[
                      styles.syncedDot,
                      { backgroundColor: p.mintBright },
                    ]}
                  />
                  <Caption
                    variant="caption1"
                    color="#FFFFFF"
                    style={{ fontWeight: "700" }}
                  >
                    {syncing ? "Syncing" : "Synced"}
                  </Caption>
                </View>
                <Caption
                  variant="caption1"
                  color="rgba(255,255,255,0.82)"
                  style={{ fontWeight: "500" }}
                >
                  {remainingCount} still to earn
                </Caption>
              </View>
            </View>
          </Animated.View>

          {/* ─── Filter Pills ──────────────────────── */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
            style={{ marginHorizontal: -spacing.lg }}
          >
            <Pressable
              onPress={() => {
                Haptics.selectionAsync();
                setActiveTab("all");
              }}
              style={[
                styles.chip,
                {
                  backgroundColor:
                    activeTab === "all" ? p.chipActiveBg : p.chipBg,
                  borderColor:
                    activeTab === "all" ? p.chipActiveBg : p.surfaceBorder,
                },
              ]}
            >
              <Caption
                variant="footnote"
                color={activeTab === "all" ? p.chipActiveText : p.chipText}
                style={{ fontWeight: "700" }}
              >
                All
              </Caption>
            </Pressable>

            {availableCategories.map((cat) => {
              const on = activeTab === cat.key;
              return (
                <Pressable
                  key={cat.key}
                  onPress={() => {
                    Haptics.selectionAsync();
                    if (cat.key === "discipline") {
                      setActiveTab("discipline");
                    } else {
                      openCategoryScreen(cat.key);
                    }
                  }}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: on ? p.chipActiveBg : p.chipBg,
                      borderColor: on ? p.chipActiveBg : p.surfaceBorder,
                    },
                  ]}
                >
                  <Caption
                    variant="footnote"
                    color={on ? p.chipActiveText : p.chipText}
                    style={{ fontWeight: "700" }}
                  >
                    {cat.label}
                  </Caption>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* ─── 6-Card Sliding Window Grid (3×2) ──── */}
          <View style={styles.sectionWrap}>
            <View style={styles.sectionHeaderRow}>
              <Heading
                variant="title3"
                style={{ color: p.textPrimary, fontSize: 18 }}
              >
                {getCategoryLabel(featuredCategory)}
              </Heading>
              <Caption variant="footnote" color={p.textSecondary}>
                {unlockedInWindow} of {visibleSix.length}
              </Caption>
            </View>

            <View style={styles.grid}>
              {visibleSix.map((item, idx) => {
                const isUnlocked = unlocked.has(item.id);
                const isInProgress = !isUnlocked && nextUpItem?.id === item.id;
                const prog = progressMap[item.id];
                const target = prog?.target ?? parseTargetFromId(item.id);
                const currentVal = prog?.current ?? 0;
                const itemPct = isInProgress ? (prog?.pct ?? 0) : 0;

                return (
                  <Animated.View
                    key={item.id}
                    entering={FadeInDown.delay(idx * 35).duration(220)}
                    style={styles.gridCell}
                  >
                    <AchievementGridCard
                      p={p}
                      def={item}
                      state={
                        isUnlocked
                          ? "unlocked"
                          : isInProgress
                            ? "progress"
                            : "locked"
                      }
                      progressPct={itemPct}
                      currentValue={currentVal}
                      targetValue={target}
                      unit={prog?.unit ?? "days"}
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

          {/* ─── Next Up Card ──────────────────────── */}
          {nextUpItem && nextUpMeta && (
            <Animated.View entering={FadeInDown.delay(140).duration(240)}>
              <View
                style={[
                  styles.nextUpCard,
                  { backgroundColor: p.surface, borderColor: p.surfaceBorder },
                ]}
              >
                <View style={styles.nextUpHeader}>
                  <View
                    style={[
                      styles.nextUpIconBox,
                      { backgroundColor: p.brandSoft },
                    ]}
                  >
                    {getBadgeAsset(nextUpItem.id) ? (
                      <Image
                        source={getBadgeAsset(nextUpItem.id)!.unlocked}
                        style={{ width: 38, height: 38 }}
                        resizeMode="contain"
                      />
                    ) : (
                      <PlatformSymbol
                        ios={(nextUpItem.icon?.ios ?? "flame") as any}
                        material={normalizeMaterialName(nextUpItem.icon?.android)}
                        tintColor={p.brandText}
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

                <View
                  style={[
                    styles.nextUpTrack,
                    { backgroundColor: p.progressTrack },
                  ]}
                >
                  <Animated.View
                    style={[
                      styles.nextUpFill,
                      { backgroundColor: p.brand },
                      nextBarStyle,
                    ]}
                  />
                </View>

                <Caption
                  variant="footnote"
                  color={p.textSecondary}
                  style={{ lineHeight: 19 }}
                >
                  {nextUpRemaining != null && nextUpRemaining > 0
                    ? `${nextUpRemaining} more ${nextUpMeta.unit} to go — ${nextUpItem.description}.`
                    : nextUpRemaining === 0
                      ? "Ready to unlock! Keep your momentum going."
                      : `${nextUpItem.description} to earn +${nextUpMeta.xp} XP.`}
                </Caption>
              </View>
            </Animated.View>
          )}

          {/* ─── More Categories (Separate Dedicated Screens) ─── */}
          {(activeTab === "all" || activeTab === "discipline") &&
            moreCategories.length > 0 && (
              <Animated.View
                entering={FadeInDown.delay(180).duration(240)}
                style={styles.sectionWrap}
              >
                <Heading
                  variant="title3"
                  style={{ color: p.textPrimary, fontSize: 18 }}
                >
                  More categories
                </Heading>

                <View
                  style={[
                    styles.moreCard,
                    { backgroundColor: p.surface, borderColor: p.surfaceBorder },
                  ]}
                >
                  {moreCategories.map((cat, idx) => (
                    <Pressable
                      key={cat.key}
                      onPress={() => openCategoryScreen(cat.key)}
                      style={({ pressed }) => [
                        styles.moreRow,
                        idx < moreCategories.length - 1 && {
                          borderBottomWidth: StyleSheet.hairlineWidth,
                          borderBottomColor: p.divider,
                        },
                        { opacity: pressed ? 0.72 : 1 },
                      ]}
                    >
                      <View
                        style={[styles.moreIconBox, { backgroundColor: cat.bg }]}
                      >
                        <PlatformSymbol
                          ios={cat.ios as any}
                          material={cat.material}
                          tintColor={cat.color}
                          size={19}
                        />
                      </View>
                      <Body
                        variant="callout"
                        color={p.textPrimary}
                        style={{ flex: 1, fontWeight: "700" }}
                      >
                        {cat.label}
                      </Body>
                      <Caption
                        variant="caption1"
                        color={p.textMuted}
                        style={{ fontWeight: "600" }}
                      >
                        {cat.done}/{cat.total}
                      </Caption>
                      <PlatformSymbol
                        ios="chevron.right"
                        material="chevron-right"
                        tintColor={p.textMuted}
                        size={16}
                      />
                    </Pressable>
                  ))}
                </View>
              </Animated.View>
            )}
        </ScrollView>
      )}
    </View>
  );
}

// ─── 3×2 Grid Card (Unlocked / In-Progress / Locked) ───────────

function AchievementGridCard({
  p,
  def,
  state,
  progressPct,
  currentValue,
  targetValue,
  unit,
  onPress,
}: {
  p: AchievementPalette;
  def: AchievementDefV2;
  state: "unlocked" | "progress" | "locked";
  progressPct: number;
  currentValue: number | null;
  targetValue: number | null;
  unit: string;
  onPress?: () => void;
}) {
  const isUnlocked = state === "unlocked";
  const isProgress = state === "progress";
  const isLocked = state === "locked";

  const iconIos = def.icon?.ios ?? "flame";
  const iconMaterial = normalizeMaterialName(def.icon?.android);
  const badge = getBadgeAsset(def.id);
  const catConfig = CATEGORY_CONFIGS[getAchievementCategory(def.id)];

  const ringSize = 62;
  const stroke = 3.5;
  const r = (ringSize - stroke) / 2;
  const c = 2 * Math.PI * r;
  const dashOffset = c * (1 - Math.max(progressPct, 5) / 100);

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [
        styles.gridCard,
        {
          backgroundColor: p.surface,
          borderColor: isProgress ? catConfig.accent : p.surfaceBorder,
          borderWidth: isProgress ? 1.8 : 1,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      {/* Custom 3D Badge PNG (Unlocked / In-Progress Ring / Locked) */}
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
                { backgroundColor: catConfig.accent },
              ]}
            >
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
                stroke={catConfig.accent}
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
              <PlatformSymbol
                ios={iconIos as any}
                material={iconMaterial}
                tintColor={catConfig.accent}
                size={21}
              />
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

      {/* Title */}
      <Caption
        variant="footnote"
        color={p.textPrimary}
        style={{ fontWeight: "700", textAlign: "center" }}
        numberOfLines={1}
      >
        {def.title}
      </Caption>

      {/* Subtitle or live progress */}
      {isProgress && targetValue != null && currentValue != null ? (
        <Caption
          variant="caption2"
          color={catConfig.accent}
          style={{ fontWeight: "700", textAlign: "center" }}
          numberOfLines={1}
        >
          {Math.min(currentValue, targetValue)} / {targetValue} {unit}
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
  menuBtn: {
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
    ...brandHeroShadow,
  },
  heroCountRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    marginTop: 2,
  },
  heroBigNumGroup: {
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
  heroFooterRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  syncedPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(255,255,255,0.18)",
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: radius.full,
  },
  syncedDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },

  // Category Chips
  chipRow: {
    paddingHorizontal: spacing.lg,
    gap: 8,
  },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: radius.full,
    borderWidth: 1,
    ...softCardShadow,
  },

  // Grid Section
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
  },
  unlockedMedalShine: {
    position: "absolute",
    top: -12,
    left: -10,
    width: 46,
    height: 36,
    borderRadius: 23,
    backgroundColor: "rgba(254, 215, 170, 0.32)",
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
  nextUpTrack: {
    height: 7,
    borderRadius: 4,
    overflow: "hidden",
  },
  nextUpFill: {
    height: 7,
    borderRadius: 4,
  },

  // More Categories Card
  moreCard: {
    borderRadius: 22,
    borderWidth: 1,
    overflow: "hidden",
    ...softCardShadow,
  },
  moreRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  moreIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
});
