import * as Haptics from "expo-haptics";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  evaluateRecheck,
  getUrgeColor,
  type RecheckDecision,
} from "@/lib/urgeModeEngine";
import type { UrgePalette } from "./urgeTheme";

export function RecheckView({
  afterStepTitle,
  startIntensity,
  prevIntensity,
  initialValue,
  remainingSteps,
  spareCount,
  supportName,
  p,
  onSubmit,
}: {
  afterStepTitle: string;
  startIntensity: number;
  prevIntensity: number;
  initialValue: number;
  remainingSteps: number;
  spareCount: number;
  supportName: string;
  p: UrgePalette;
  onSubmit: (value: number, decision: RecheckDecision) => void;
}) {
  const insets = useSafeAreaInsets();
  const [value, setValue] = useState(
    Math.max(1, Math.min(10, Math.round(initialValue))),
  );

  const decision = evaluateRecheck({
    value,
    startIntensity,
    prevIntensity,
    remainingSteps,
    spareCount,
    supportName,
  });

  const valColor = getUrgeColor(value, p.isDark);
  const deltaColor =
    decision.deltaColorKind === "mint"
      ? p.mint
      : decision.deltaColorKind === "coral"
        ? p.coralText
        : p.textMuted;

  return (
    <Animated.View entering={FadeIn.duration(220)} style={styles.root}>
      {/* Centered Header */}
      <View style={[styles.header, { paddingTop: insets.top + 14 }]}>
        <Text style={[styles.headerTitle, { color: p.textPrimary }]}>
          Quick re-check
        </Text>
      </View>

      <View style={styles.body}>
        <View style={styles.titleBlock}>
          <Text style={[styles.question, { color: p.textPrimary }]}>
            How strong is it now?
          </Text>
          <Text style={[styles.afterLabel, { color: p.textSecondary }]}>
            After: {afterStepTitle}
          </Text>
        </View>

        {/* Giant 104px Number */}
        <View style={styles.numberBlock}>
          <View style={styles.numberRow}>
            <Text style={[styles.giantNum, { color: valColor }]}>{value}</Text>
            <Text style={[styles.outOfTen, { color: p.textMuted }]}> / 10</Text>
          </View>
          <Text style={[styles.deltaText, { color: deltaColor }]}>
            {decision.deltaText}
          </Text>
        </View>

        {/* Interactive 10-bar rating selector */}
        <View style={styles.barsContainer}>
          {Array.from({ length: 10 }).map((_, idx) => {
            const n = idx + 1;
            const barH = 20 + n * 10;
            const active = n <= value;
            const isStart = n === startIntensity;

            return (
              <Pressable
                key={n}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setValue(n);
                }}
                hitSlop={{ top: 20, bottom: 10, left: 2, right: 2 }}
                style={styles.barCol}
              >
                <View style={styles.barTrackAlign}>
                  <View
                    style={[
                      styles.bar,
                      {
                        height: barH,
                        backgroundColor: active
                          ? valColor
                          : p.isDark
                            ? "rgba(255,255,255,0.14)"
                            : "#E2E8F0",
                        borderWidth: isStart ? 2 : 0,
                        borderColor: isStart ? p.coralText : "transparent",
                      },
                    ]}
                  />
                </View>
                <Text
                  style={[
                    styles.barNum,
                    {
                      color:
                        n === value
                          ? valColor
                          : isStart
                            ? p.coralText
                            : p.textMuted,
                      fontWeight: n === value || isStart ? "800" : "600",
                    },
                  ]}
                >
                  {n}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Insight Message Card */}
        <View
          style={[
            styles.messageCard,
            { backgroundColor: p.insightBg, borderColor: p.insightBorder },
          ]}
        >
          <Text style={[styles.messageText, { color: p.textPrimary }]}>
            {decision.message}
          </Text>
        </View>
      </View>

      {/* Bottom CTAs */}
      <View
        style={[
          styles.footer,
          { paddingBottom: Math.max(insets.bottom, 20) + 14 },
        ]}
      >
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            onSubmit(value, decision);
          }}
          style={({ pressed }) => [
            styles.primaryBtn,
            { backgroundColor: p.mintSolid, opacity: pressed ? 0.9 : 1 },
          ]}
        >
          <Text style={[styles.primaryBtnText, { color: p.mintTextOnSolid }]}>
            {decision.primaryLabel}
          </Text>
        </Pressable>

        {decision.secondaryLabel && decision.secondaryAction && (
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              const overrideDecision: RecheckDecision = {
                ...decision,
                primaryAction:
                  decision.secondaryAction === "finish_early"
                    ? "finish"
                    : "next",
                autoAddOneStep: false,
              };
              onSubmit(value, overrideDecision);
            }}
            style={styles.secondaryBtn}
            hitSlop={8}
          >
            <Text style={[styles.secondaryText, { color: p.textSecondary }]}>
              {decision.secondaryLabel}
            </Text>
          </Pressable>
        )}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    alignItems: "center",
    justifyContent: "center",
    paddingBottom: 12,
  },
  headerTitle: {
    fontSize: 16.5,
    fontWeight: "700",
  },
  body: {
    flex: 1,
    paddingHorizontal: 22,
    justifyContent: "center",
    gap: 24,
  },
  titleBlock: {
    alignItems: "center",
    gap: 6,
  },
  question: {
    fontSize: 30,
    fontWeight: "800",
    letterSpacing: -0.5,
    textAlign: "center",
  },
  afterLabel: {
    fontSize: 15.5,
    fontWeight: "500",
  },
  numberBlock: {
    alignItems: "center",
    gap: 4,
  },
  numberRow: {
    flexDirection: "row",
    alignItems: "baseline",
  },
  giantNum: {
    fontSize: 100,
    fontWeight: "800",
    lineHeight: 106,
    letterSpacing: -3,
    fontVariant: ["tabular-nums"],
  },
  outOfTen: {
    fontSize: 22,
    fontWeight: "700",
  },
  deltaText: {
    fontSize: 16,
    fontWeight: "700",
  },
  barsContainer: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 6,
    height: 148,
    paddingHorizontal: 2,
  },
  barCol: {
    flex: 1,
    alignItems: "center",
    gap: 8,
  },
  barTrackAlign: {
    height: 124,
    width: "100%",
    justifyContent: "flex-end",
  },
  bar: {
    width: "100%",
    borderRadius: 7,
  },
  barNum: {
    fontSize: 13,
    fontVariant: ["tabular-nums"],
  },
  messageCard: {
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  messageText: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: "500",
  },
  footer: {
    paddingHorizontal: 22,
    gap: 10,
  },
  primaryBtn: {
    height: 58,
    borderRadius: 29,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: {
    fontSize: 17,
    fontWeight: "800",
  },
  secondaryBtn: {
    alignItems: "center",
    paddingVertical: 10,
  },
  secondaryText: {
    fontSize: 15,
    fontWeight: "600",
  },
});

