import { isSharingAllowed } from "@/lib/sharing";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  Image,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  View,
} from "react-native";
import Animated, {
  FadeIn,
  FadeInDown,
  FadeInUp,
  ZoomIn,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";

import { HabitLoader } from "@/components/HabitLoader";
import { PlatformSymbol } from "@/components/PlatformSymbol";
import { Body, Caption, Heading } from "@/components/Typography";
import {
  getAchievementCategory,
  getAchievementMeta,
  normalizeMaterialName,
} from "@/components/achievements/achievementTheme";
import { getBadgeAsset } from "@/components/achievements/badgeAssets";
import type { AchievementDefV2 } from "@/lib/firestoreAchievements";
import { getAchievementDefinitions } from "@/lib/firestoreDatabase";
import { getDeenSettings } from "@/lib/spiritual/spiritualStorage";
import { radius, spacing } from "@/theme/spacing";

// Decorative confetti pieces matching the celebration artwork
const CONFETTI: Array<{
  top: string;
  left?: string;
  right?: string;
  w: number;
  h: number;
  r: number;
  color: string;
  rot: string;
}> = [
  { top: "9%", left: "21%", w: 8, h: 16, r: 3, color: "#5EEAD4", rot: "6deg" },
  { top: "10%", left: "26%", w: 6, h: 6, r: 3, color: "#FB7185", rot: "0deg" },
  { top: "19%", left: "14%", w: 6, h: 10, r: 2, color: "#E2E8F0", rot: "12deg" },
  { top: "18%", left: "21%", w: 12, h: 6, r: 2, color: "#6366F1", rot: "-22deg" },
  { top: "18.5%", left: "24%", w: 8, h: 8, r: 4, color: "#5EEAD4", rot: "0deg" },
  { top: "24%", left: "9%", w: 14, h: 6, r: 2, color: "#5EEAD4", rot: "-14deg" },
  { top: "25%", left: "14%", w: 16, h: 7, r: 2, color: "#6EE7B7", rot: "8deg" },
  { top: "26%", left: "11%", w: 14, h: 6, r: 2, color: "#F59E0B", rot: "-6deg" },
  { top: "33%", left: "7%", w: 10, h: 16, r: 3, color: "#E2E8F0", rot: "28deg" },
  { top: "36%", left: "9%", w: 6, h: 6, r: 3, color: "#818CF8", rot: "0deg" },
  { top: "39%", left: "22%", w: 6, h: 10, r: 2, color: "#F59E0B", rot: "22deg" },
  { top: "43%", left: "22%", w: 14, h: 6, r: 2, color: "#F59E0B", rot: "-4deg" },
  { top: "44%", left: "20%", w: 6, h: 12, r: 2, color: "#818CF8", rot: "-12deg" },
  { top: "45%", left: "24%", w: 8, h: 8, r: 4, color: "#818CF8", rot: "0deg" },
  { top: "21%", right: "10%", w: 14, h: 6, r: 2, color: "#F59E0B", rot: "-32deg" },
  { top: "36%", right: "10%", w: 6, h: 6, r: 3, color: "#FB7185", rot: "0deg" },
  { top: "42%", right: "10%", w: 8, h: 8, r: 4, color: "#5EEAD4", rot: "0deg" },
  { top: "67%", left: "40%", w: 7, h: 7, r: 3.5, color: "#E2E8F0", rot: "0deg" },
  { top: "68%", right: "30%", w: 6, h: 10, r: 2, color: "#F97316", rot: "16deg" },
  { top: "73%", right: "24%", w: 10, h: 5, r: 2, color: "#F97316", rot: "-10deg" },
  { top: "74%", left: "28%", w: 8, h: 16, r: 2, color: "#5EEAD4", rot: "18deg" },
  { top: "73%", right: "17%", w: 8, h: 16, r: 2, color: "#FBBF24", rot: "10deg" },
  { top: "74%", right: "19%", w: 10, h: 6, r: 2, color: "#FB7185", rot: "-12deg" },
  { top: "69%", right: "12%", w: 7, h: 7, r: 3.5, color: "#818CF8", rot: "0deg" },
  { top: "72%", right: "10%", w: 6, h: 6, r: 3, color: "#818CF8", rot: "0deg" },
];

export default function AchievementUnlockedScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { id, queue } = useLocalSearchParams<{ id?: string; queue?: string }>();

  const queueIds = useMemo(() => {
    if (queue) {
      return queue
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    }
    return id ? [id] : [];
  }, [id, queue]);

  const [queueIndex, setQueueIndex] = useState(0);
  const activeId = queueIds[queueIndex] ?? id ?? "";

  const [defs, setDefs] = useState<AchievementDefV2[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const catalog = await getAchievementDefinitions();
        if (mounted) setDefs(catalog);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {},
    );
  }, [activeId]);

  const achievement = useMemo(
    () => defs.find((d) => d.id === activeId) ?? null,
    [defs, activeId],
  );

  const meta = useMemo(
    () => (achievement ? getAchievementMeta(achievement.id) : null),
    [achievement],
  );

  // Next achievement in the same category
  const nextAchievement = useMemo(() => {
    if (!achievement) return null;
    const cat = getAchievementCategory(achievement.id);
    const sameGroup = defs.filter(
      (d) => getAchievementCategory(d.id) === cat,
    );
    const idx = sameGroup.findIndex((d) => d.id === achievement.id);
    if (idx >= 0 && idx + 1 < sameGroup.length) {
      return sameGroup[idx + 1];
    }
    return null;
  }, [defs, achievement]);

  const handleClose = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.back();
  };

  const handleContinue = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (queueIndex + 1 < queueIds.length) {
      setQueueIndex((i) => i + 1);
    } else {
      router.back();
    }
  };

  const handleShare = async () => {
    if (!achievement || !meta) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (!(await isSharingAllowed())) return;
    const hideWorship =
      getAchievementCategory(achievement.id) === "spiritual" &&
      (await getDeenSettings()).keepWorshipPrivate;
    try {
      await Share.share({
        message: hideWorship
          ? `I just unlocked a new badge and earned +${meta.xp} XP on Detox App!`
          : `I just unlocked "${achievement.title}" (${achievement.description}) and earned +${meta.xp} XP on Detox App!`,
      });
    } catch {
      // user cancelled
    }
  };

  const iconIos = achievement?.icon?.ios ?? "flame";
  const iconMaterial = normalizeMaterialName(
    achievement?.icon?.android ?? "whatshot",
  );

  return (
    <View style={styles.root}>
      {/* Background radial indigo-purple glow */}
      <Svg
        style={StyleSheet.absoluteFill}
        width="100%"
        height="100%"
        preserveAspectRatio="none"
      >
        <Defs>
          <RadialGradient id="bgGlow" cx="50%" cy="35%" r="55%">
            <Stop offset="0%" stopColor="#312E81" stopOpacity="0.65" />
            <Stop offset="55%" stopColor="#171636" stopOpacity="0.35" />
            <Stop offset="100%" stopColor="#0B0D1C" stopOpacity="1" />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="#0B0D1C" />
        <Rect width="100%" height="100%" fill="url(#bgGlow)" />
      </Svg>

      {/* Subtle Confetti */}
      <Animated.View
        entering={FadeIn.delay(140).duration(450)}
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
      >
        {CONFETTI.map((c, idx) => (
          <View
            key={idx}
            style={{
              position: "absolute",
              top: c.top as any,
              left: c.left as any,
              right: c.right as any,
              width: c.w,
              height: c.h,
              borderRadius: c.r,
              backgroundColor: c.color,
              transform: [{ rotate: c.rot }],
              opacity: 0.9,
            }}
          />
        ))}
      </Animated.View>

      {/* Top Close Button */}
      <View style={[styles.topBar, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable
          onPress={handleClose}
          hitSlop={12}
          style={({ pressed }) => [
            styles.closeBtn,
            { opacity: pressed ? 0.75 : 1 },
          ]}
        >
          <PlatformSymbol
            ios="xmark"
            material="close"
            tintColor="#E2E8F0"
            size={18}
          />
        </Pressable>
        {queueIds.length > 1 && (
          <Caption variant="caption1" color="rgba(255,255,255,0.65)">
            {queueIndex + 1} of {queueIds.length}
          </Caption>
        )}
      </View>

      {loading || !achievement || !meta ? (
        <View style={styles.centerLoading}>
          <HabitLoader size={120} />
        </View>
      ) : (
        <View
          style={[
            styles.body,
            { paddingBottom: Math.max(insets.bottom, 20) + spacing.md },
          ]}
        >
          {/* Main Celebration Content */}
          <View style={styles.centerContent}>
            <Animated.View
              entering={FadeInDown.duration(300)}
              style={styles.unlockedPill}
            >
              <Caption
                variant="caption1"
                color="#6EE7B7"
                style={{ fontWeight: "800", letterSpacing: 1.4 }}
              >
                ACHIEVEMENT UNLOCKED
              </Caption>
            </Animated.View>

            {/* Concentric Rings + Custom 3D Glossy Badge Medal */}
            <Animated.View
              entering={ZoomIn.delay(80).springify().damping(14).stiffness(160)}
              style={styles.medalStage}
            >
              <View style={styles.outerRing} />
              <View style={styles.innerRing} />
              <View style={styles.medalGlow}>
                {getBadgeAsset(achievement.id) ? (
                  <Image
                    source={getBadgeAsset(achievement.id)!.unlocked}
                    style={{ width: 152, height: 152 }}
                    resizeMode="contain"
                  />
                ) : (
                  <View style={styles.medalCircle}>
                    <View style={styles.medalInnerHighlight} />
                    <PlatformSymbol
                      ios={iconIos as any}
                      material={iconMaterial}
                      tintColor="#FFFFFF"
                      size={54}
                    />
                  </View>
                )}
              </View>
            </Animated.View>

            {/* Title & Subtitle */}
            <Animated.View
              entering={FadeInUp.delay(160).duration(320)}
              style={styles.titleBlock}
            >
              <Heading
                variant="largeTitle"
                style={{ color: "#FFFFFF", textAlign: "center", fontSize: 34 }}
              >
                {achievement.title}
              </Heading>
              <Body
                variant="callout"
                color="rgba(255,255,255,0.78)"
                style={{ textAlign: "center" }}
              >
                {meta.tagline || `You completed ${achievement.description.toLowerCase()}`}
              </Body>
            </Animated.View>

            {/* Meta Pills (+25 XP · Challenge #2 · Easy) */}
            <Animated.View
              entering={FadeInUp.delay(220).duration(320)}
              style={styles.metaRow}
            >
              <View style={styles.xpBadge}>
                <Caption
                  variant="footnote"
                  color="#1F2937"
                  style={{ fontWeight: "800" }}
                >
                  +{meta.xp} XP
                </Caption>
              </View>
              {meta.challengeNumber != null && (
                <View style={styles.darkMetaPill}>
                  <Caption
                    variant="footnote"
                    color="#E2E8F0"
                    style={{ fontWeight: "700" }}
                  >
                    Challenge #{meta.challengeNumber}
                  </Caption>
                </View>
              )}
              <View style={styles.darkMetaPill}>
                <Caption
                  variant="footnote"
                  color="#E2E8F0"
                  style={{ fontWeight: "700" }}
                >
                  {meta.difficulty}
                </Caption>
              </View>
            </Animated.View>
          </View>

          {/* Bottom Section: Next Challenge Unlocked + Share / Continue */}
          <Animated.View
            entering={FadeInUp.delay(280).duration(340)}
            style={styles.bottomSection}
          >
            {nextAchievement && (
              <View style={styles.nextCard}>
                <View style={styles.nextIconBox}>
                  <PlatformSymbol
                    ios="lock.open"
                    material="lock-open"
                    tintColor="#6EE7B7"
                    size={20}
                  />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Caption variant="caption1" color="rgba(255,255,255,0.62)">
                    Next challenge unlocked
                  </Caption>
                  <Body
                    variant="callout"
                    color="#FFFFFF"
                    style={{ fontWeight: "700" }}
                    numberOfLines={1}
                  >
                    {nextAchievement.title} · {nextAchievement.description}
                  </Body>
                </View>
              </View>
            )}

            <View style={styles.actionRow}>
              <Pressable
                onPress={handleShare}
                style={({ pressed }) => [
                  styles.shareBtn,
                  { opacity: pressed ? 0.8 : 1 },
                ]}
              >
                <Body
                  variant="callout"
                  color="#FFFFFF"
                  style={{ fontWeight: "700" }}
                >
                  Share
                </Body>
              </Pressable>

              <Pressable
                onPress={handleContinue}
                style={({ pressed }) => [
                  styles.continueBtn,
                  { opacity: pressed ? 0.88 : 1 },
                ]}
              >
                <Body
                  variant="callout"
                  color="#06281E"
                  style={{ fontWeight: "800" }}
                >
                  {queueIndex + 1 < queueIds.length ? "Next reward" : "Continue"}
                </Body>
              </Pressable>
            </View>
          </Animated.View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#0B0D1C",
  },
  topBar: {
    paddingHorizontal: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    zIndex: 2,
  },
  closeBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  centerLoading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  body: {
    flex: 1,
    paddingHorizontal: spacing.xl,
    justifyContent: "space-between",
  },
  centerContent: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 18,
  },
  unlockedPill: {
    backgroundColor: "rgba(110, 231, 183, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(110, 231, 183, 0.22)",
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: radius.full,
  },
  medalStage: {
    width: 240,
    height: 240,
    alignItems: "center",
    justifyContent: "center",
  },
  outerRing: {
    position: "absolute",
    width: 232,
    height: 232,
    borderRadius: 116,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.09)",
  },
  innerRing: {
    position: "absolute",
    width: 182,
    height: 182,
    borderRadius: 91,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.13)",
  },
  medalGlow: {
    width: 144,
    height: 144,
    borderRadius: 72,
    alignItems: "center",
    justifyContent: "center",
    ...Platform.select({
      ios: {
        shadowColor: "#FB923C",
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.55,
        shadowRadius: 26,
      },
      android: { elevation: 14 },
      default: {},
    }),
  },
  medalCircle: {
    width: 136,
    height: 136,
    borderRadius: 68,
    backgroundColor: "#F97316",
    borderWidth: 3,
    borderColor: "#FDBA74",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  medalInnerHighlight: {
    position: "absolute",
    top: -28,
    left: -20,
    width: 120,
    height: 90,
    borderRadius: 60,
    backgroundColor: "rgba(254, 215, 170, 0.32)",
  },
  titleBlock: {
    alignItems: "center",
    gap: 6,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  xpBadge: {
    backgroundColor: "#FBBF24",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.full,
  },
  darkMetaPill: {
    backgroundColor: "rgba(255,255,255,0.12)",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.full,
  },
  bottomSection: {
    gap: 16,
  },
  nextCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: "rgba(255,255,255,0.07)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 20,
    padding: 16,
  },
  nextIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "rgba(110, 231, 183, 0.14)",
    alignItems: "center",
    justifyContent: "center",
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  shareBtn: {
    paddingHorizontal: 28,
    paddingVertical: 16,
    borderRadius: radius.full,
    backgroundColor: "rgba(255,255,255,0.10)",
    alignItems: "center",
    justifyContent: "center",
  },
  continueBtn: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: radius.full,
    backgroundColor: "#6EE7B7",
    alignItems: "center",
    justifyContent: "center",
  },
});

