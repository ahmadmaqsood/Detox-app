import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useEffect, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import Animated, { FadeIn, FadeInDown, ZoomIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";

import {
  HELPED_MOST_OPTIONS,
  type UrgeInsightResult,
} from "@/lib/urgeModeEngine";
import type { UrgeStepLogEntry } from "@/lib/types";
import type { UrgePalette } from "./urgeTheme";

const CONFETTI: Array<{
  top: number;
  left?: string;
  right?: string;
  w: number;
  h: number;
  r: number;
  color: string;
  rot: string;
}> = [
  { top: 18, left: "12%", w: 7, h: 7, r: 3.5, color: "#7af1c7", rot: "0deg" },
  { top: 32, left: "26%", w: 6, h: 6, r: 3, color: "#ffc061", rot: "0deg" },
  { top: 56, left: "9%", w: 6, h: 12, r: 2, color: "#a79dfe", rot: "18deg" },
  { top: 82, left: "17%", w: 12, h: 5, r: 2, color: "#fd896f", rot: "-24deg" },
  { top: 102, left: "6%", w: 13, h: 5, r: 2, color: "#7af1c7", rot: "-10deg" },
  { top: 118, left: "22%", w: 9, h: 9, r: 3, color: "#f5f5ff", rot: "16deg" },
  { top: 142, left: "12%", w: 10, h: 5, r: 2, color: "#ffc061", rot: "30deg" },
  { top: 24, right: "18%", w: 7, h: 7, r: 3.5, color: "#ffc061", rot: "0deg" },
  { top: 48, right: "10%", w: 7, h: 7, r: 3.5, color: "#a79dfe", rot: "0deg" },
  { top: 72, right: "19%", w: 10, h: 5, r: 2, color: "#ffc061", rot: "-22deg" },
  { top: 96, right: "7%", w: 6, h: 12, r: 2, color: "#7af1c7", rot: "14deg" },
  { top: 122, right: "15%", w: 11, h: 5, r: 2, color: "#a79dfe", rot: "28deg" },
  { top: 142, right: "24%", w: 6, h: 6, r: 3, color: "#fd896f", rot: "0deg" },
  { top: 148, right: "8%", w: 6, h: 6, r: 3, color: "#f5f5ff", rot: "0deg" },
];

export function UrgeResistedView({
  elapsedSeconds,
  completedStepsCount,
  totalSteps,
  xpEarned,
  startIntensity,
  endIntensity,
  stepLogs,
  insight,
  reminderEnabled,
  helpedMost,
  p,
  onToggleReminder,
  onToggleHelpedMost,
  onOpenHistory,
  onShare,
  onDone,
}: {
  elapsedSeconds: number;
  completedStepsCount: number;
  totalSteps: number;
  xpEarned: number;
  startIntensity: number;
  endIntensity: number;
  stepLogs: UrgeStepLogEntry[];
  insight: UrgeInsightResult;
  reminderEnabled: boolean;
  helpedMost: string[];
  p: UrgePalette;
  onToggleReminder: (next: boolean) => void;
  onToggleHelpedMost: (key: string) => void;
  onOpenHistory: () => void;
  onShare: () => void;
  onDone: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [showSteps, setShowSteps] = useState(false);

  const dropped = Math.max(0, startIntensity - endIntensity);
  const minutes = Math.max(1, Math.round(elapsedSeconds / 60));
  const doneSteps = stepLogs.filter((s) => s.status === "done");

  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }, []);

  return (
    <View style={styles.root}>
      {/* Top Header: X | Urge resisted | History clock button */}
      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <Pressable
          onPress={onDone}
          hitSlop={12}
          style={[
            styles.circleBtn,
            { backgroundColor: p.iconBtnBg, borderColor: p.iconBtnBorder },
          ]}
        >
          <Ionicons name="close" size={20} color={p.textPrimary} />
        </Pressable>

        <Text style={[styles.topTitle, { color: p.textPrimary }]}>
          Urge resisted
        </Text>

        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            onOpenHistory();
          }}
          hitSlop={12}
          accessibilityLabel="Open history"
          style={[
            styles.circleBtn,
            { backgroundColor: p.iconBtnBg, borderColor: p.iconBtnBorder },
          ]}
        >
          <Ionicons name="time-outline" size={20} color={p.textPrimary} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 16) + 14 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Confetti anchored strictly inside scroll canvas below header */}
        <Animated.View
          entering={FadeIn.delay(100).duration(420)}
          pointerEvents="none"
          style={styles.confettiLayer}
        >
          {CONFETTI.map((c, idx) => (
            <View
              key={idx}
              style={{
                position: "absolute",
                top: c.top,
                left: c.left as any,
                right: c.right as any,
                width: c.w,
                height: c.h,
                borderRadius: c.r,
                backgroundColor:
                  !p.isDark && c.color === "#f5f5ff" ? "#CBD5E1" : c.color,
                transform: [{ rotate: c.rot }],
                opacity: p.isDark ? 0.92 : 0.78,
              }}
            />
          ))}
        </Animated.View>

        {/* 116px Glowing Mint Shield */}
        <Animated.View
          entering={ZoomIn.delay(50).springify().damping(14).stiffness(160)}
          style={styles.emblemWrap}
        >
          <View style={styles.emblemCircle}>
            <Svg width={116} height={116} viewBox="0 0 116 116" style={StyleSheet.absoluteFill}>
              <Defs>
                <RadialGradient id="shieldGrad" cx="38%" cy="30%" r="72%">
                  <Stop offset="0%" stopColor="#b4f8e0" stopOpacity="1" />
                  <Stop offset="100%" stopColor="#35bd92" stopOpacity="1" />
                </RadialGradient>
              </Defs>
              <Circle
                cx={58}
                cy={58}
                r={52}
                fill="url(#shieldGrad)"
                stroke="#8ff0cd"
                strokeWidth={6}
              />
            </Svg>
            <Ionicons name="shield-checkmark-outline" size={44} color="#0c1f1a" />
          </View>
        </Animated.View>

        {/* Headline */}
        <Animated.View
          entering={FadeInDown.delay(110).duration(260)}
          style={styles.headlineWrap}
        >
          <Text style={[styles.bigTitle, { color: p.textPrimary }]}>
            Urge resisted
          </Text>
          <Text style={[styles.subtitle, { color: p.textSecondary }]}>
            You rode it out in {minutes} {minutes === 1 ? "minute" : "minutes"}.
            The urge is gone and you're still in control.
          </Text>
        </Animated.View>

        {/* 3 Stat Tiles */}
        <Animated.View
          entering={FadeInDown.delay(150).duration(260)}
          style={styles.statsRow}
        >
          <View
            style={[
              styles.statTile,
              { backgroundColor: p.card, borderColor: p.cardBorder },
            ]}
          >
            <Text style={[styles.statValue, { color: p.textPrimary }]}>
              {minutes} min
            </Text>
            <Text style={[styles.statLabel, { color: p.textMuted }]}>Time</Text>
          </View>

          <View
            style={[
              styles.statTile,
              { backgroundColor: p.card, borderColor: p.cardBorder },
            ]}
          >
            <Text style={[styles.statValue, { color: p.textPrimary }]}>
              {completedStepsCount} / {totalSteps}
            </Text>
            <Text style={[styles.statLabel, { color: p.textMuted }]}>Steps</Text>
          </View>

          <View
            style={[
              styles.statTile,
              { backgroundColor: p.card, borderColor: p.cardBorder },
            ]}
          >
            <Text style={[styles.statValue, { color: p.amber }]}>
              +{xpEarned} XP
            </Text>
            <Text style={[styles.statLabel, { color: p.textMuted }]}>
              Earned
            </Text>
          </View>
        </Animated.View>

        {/* Start -> End Strength Card */}
        <Animated.View
          entering={FadeInDown.delay(190).duration(260)}
          style={[
            styles.card,
            { backgroundColor: p.card, borderColor: p.cardBorder },
          ]}
        >
          <View style={styles.cardHeader}>
            <Text style={[styles.cardTitle, { color: p.textPrimary }]}>
              Urge strength
            </Text>
            <Text style={[styles.cardHighlight, { color: p.mint }]}>
              Down {dropped} {dropped === 1 ? "point" : "points"}
            </Text>
          </View>

          <View style={styles.barRow}>
            <Text style={[styles.barLabel, { color: p.textSecondary }]}>
              Start
            </Text>
            <View style={[styles.barTrack, { backgroundColor: p.track }]}>
              <View
                style={[
                  styles.barFill,
                  {
                    width: `${Math.max(10, startIntensity * 10)}%`,
                    backgroundColor: p.coral,
                  },
                ]}
              />
            </View>
            <Text style={[styles.barNum, { color: p.textPrimary }]}>
              {startIntensity}
            </Text>
          </View>

          <View style={styles.barRow}>
            <Text style={[styles.barLabel, { color: p.textSecondary }]}>
              End
            </Text>
            <View style={[styles.barTrack, { backgroundColor: p.track }]}>
              <View
                style={[
                  styles.barFill,
                  {
                    width: `${Math.max(10, endIntensity * 10)}%`,
                    backgroundColor: p.mint,
                  },
                ]}
              />
            </View>
            <Text style={[styles.barNum, { color: p.textPrimary }]}>
              {endIntensity}
            </Text>
          </View>
        </Animated.View>

        {/* Collapsible "What you did" Card */}
        {doneSteps.length > 0 && (
          <Animated.View
            entering={FadeInDown.delay(220).duration(260)}
            style={[
              styles.collapsibleCard,
              { backgroundColor: p.card, borderColor: p.cardBorder },
            ]}
          >
            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setShowSteps((v) => !v);
              }}
              style={styles.collapsibleHeader}
            >
              <Text style={[styles.cardTitle, { color: p.textPrimary }]}>
                What you did
              </Text>
              <View style={styles.showToggle}>
                <Text style={[styles.showText, { color: p.textSecondary }]}>
                  {showSteps ? "Hide" : "Show"}
                </Text>
                <Ionicons
                  name={showSteps ? "chevron-up" : "chevron-down"}
                  size={16}
                  color={p.textSecondary}
                />
              </View>
            </Pressable>

            {showSteps && (
              <View style={styles.doneStepsList}>
                {doneSteps.map((st, idx) => (
                  <View key={`${st.stepId}-${idx}`} style={styles.doneStepRow}>
                    <Ionicons
                      name="checkmark-circle"
                      size={17}
                      color={p.mintDoneCheck}
                    />
                    <Text
                      style={[styles.doneStepTitle, { color: p.textPrimary }]}
                    >
                      {st.title}
                    </Text>
                    <Text style={[styles.doneStepDur, { color: p.textMuted }]}>
                      {st.durationLabel}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </Animated.View>
        )}

        {/* Pattern Insight + Gentle Reminder Switch */}
        <Animated.View
          entering={FadeInDown.delay(250).duration(260)}
          style={[
            styles.insightCard,
            { backgroundColor: p.insightBg, borderColor: p.insightBorder },
          ]}
        >
          <Text style={[styles.insightTitle, { color: p.textPrimary }]}>
            {insight.headline}
          </Text>
          <View style={styles.reminderRow}>
            <Text style={[styles.reminderLabel, { color: p.textSecondary }]}>
              Remind me gently at {insight.reminderLabel}
            </Text>
            <Switch
              value={reminderEnabled}
              onValueChange={(v) => {
                Haptics.selectionAsync().catch(() => {});
                onToggleReminder(v);
              }}
              trackColor={{ false: p.switchTrackOff, true: p.switchTrackOn }}
              thumbColor={p.switchThumb}
            />
          </View>
        </Animated.View>

        {/* Reflection: 6 Pills */}
        <Animated.View
          entering={FadeInDown.delay(280).duration(260)}
          style={styles.reflectionBlock}
        >
          <Text style={[styles.reflectionTitle, { color: p.textPrimary }]}>
            What helped most?
          </Text>
          <View style={styles.chipWrap}>
            {HELPED_MOST_OPTIONS.map((opt) => {
              const selected = helpedMost.includes(opt.key);
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    onToggleHelpedMost(opt.key);
                  }}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: selected ? p.mintSolid : p.card,
                      borderColor: selected ? p.mintSolid : p.cardBorder,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      {
                        color: selected ? p.mintTextOnSolid : p.textPrimary,
                      },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Animated.View>

        {/* Footer CTAs: Done, see my history + Share my win */}
        <Animated.View
          entering={FadeInDown.delay(310).duration(260)}
          style={styles.footerStack}
        >
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              onDone();
            }}
            style={({ pressed }) => [
              styles.doneBtn,
              { backgroundColor: p.mintSolid, opacity: pressed ? 0.9 : 1 },
            ]}
          >
            <Text style={[styles.doneBtnText, { color: p.mintTextOnSolid }]}>
              Done, see my history
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              onShare();
            }}
            style={({ pressed }) => [
              styles.shareFullBtn,
              {
                backgroundColor: p.card,
                borderColor: p.cardBorder,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <Ionicons name="share-outline" size={18} color={p.textPrimary} />
            <Text style={[styles.secondaryHalfText, { color: p.textPrimary }]}>
              Share my win
            </Text>
          </Pressable>
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: {
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 6,
    zIndex: 5,
  },
  circleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  topTitle: {
    fontSize: 16.5,
    fontWeight: "700",
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 10,
    gap: 13,
  },
  confettiLayer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 170,
  },
  emblemWrap: {
    alignItems: "center",
    marginTop: 6,
  },
  emblemCircle: {
    width: 116,
    height: 116,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#7af1c7",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 22,
    elevation: 10,
  },
  headlineWrap: {
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 8,
  },
  bigTitle: {
    fontSize: 32,
    fontWeight: "800",
    letterSpacing: -0.6,
  },
  subtitle: {
    fontSize: 14.5,
    lineHeight: 20,
    textAlign: "center",
  },
  statsRow: {
    flexDirection: "row",
    gap: 10,
  },
  statTile: {
    flex: 1,
    borderRadius: 18,
    borderWidth: 1,
    paddingVertical: 13,
    paddingHorizontal: 8,
    alignItems: "center",
    gap: 2,
  },
  statValue: {
    fontSize: 19,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  statLabel: {
    fontSize: 12,
    fontWeight: "500",
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 11,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cardTitle: {
    fontSize: 15.5,
    fontWeight: "700",
  },
  cardHighlight: {
    fontSize: 13.5,
    fontWeight: "700",
  },
  barRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  barLabel: {
    width: 38,
    fontSize: 13.5,
    fontWeight: "600",
  },
  barTrack: {
    flex: 1,
    height: 10,
    borderRadius: 5,
    overflow: "hidden",
  },
  barFill: {
    height: 10,
    borderRadius: 5,
  },
  barNum: {
    width: 24,
    textAlign: "right",
    fontSize: 15.5,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  collapsibleCard: {
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  collapsibleHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  showToggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  showText: {
    fontSize: 14,
    fontWeight: "600",
  },
  doneStepsList: {
    gap: 9,
  },
  doneStepRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  doneStepTitle: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: "600",
  },
  doneStepDur: {
    fontSize: 13,
    fontWeight: "600",
  },
  insightCard: {
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 10,
  },
  insightTitle: {
    fontSize: 15,
    fontWeight: "700",
    lineHeight: 21,
  },
  reminderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  reminderLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: "600",
  },
  reflectionBlock: {
    gap: 10,
  },
  reflectionTitle: {
    fontSize: 16,
    fontWeight: "800",
  },
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 14,
    fontWeight: "700",
  },
  footerStack: {
    gap: 10,
    marginTop: 4,
  },
  doneBtn: {
    height: 58,
    borderRadius: 29,
    alignItems: "center",
    justifyContent: "center",
  },
  doneBtnText: {
    fontSize: 16.5,
    fontWeight: "800",
  },
  shareFullBtn: {
    height: 54,
    borderRadius: 27,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  secondaryHalfText: {
    fontSize: 15.5,
    fontWeight: "700",
  },
});
