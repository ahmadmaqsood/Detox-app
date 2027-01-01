/**
 * Screen 3 — Deen 3 · Two rakat guide (`app/deenSalah.tsx`, Dark `#14123C`)
 * Exact match to DeenSalah.dc.html:
 * - 14-segment progress bar
 * - Animated SalahPostureFigure (900ms quadratic ease-in-out, 3000ms auto-play)
 * - Back / Pause-Play / Next transport controls
 * - "Go quiet for 10 minutes" mint CTA activating quiet/detox mode cleanly
 */

import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { AccessibilityInfo, Alert, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  SpiritualButton,
  SpiritualScreenHeader,
} from "@/components/spiritual/SpiritualPrimitives";
import { SalahPostureFigure } from "@/components/spiritual/figures/SalahPostureFigure";
import { TWO_RAKAT_STEPS } from "@/lib/spiritual/spiritualCatalog";
import { SPIRITUAL_COLORS } from "@/lib/spiritual/spiritualTheme";
import { useDetox } from "@/store/DetoxContext";

export default function DeenSalahGuideScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { quietFor } = useDetox();

  const [stepIndex, setStepIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then((val) => {
        setReducedMotion(val);
        if (val) setPlaying(false);
      })
      .catch(() => {});
  }, []);

  // Verbatim 3000ms auto-advance when playing & reduced motion is off
  useEffect(() => {
    if (!playing || reducedMotion) return;
    const id = setInterval(() => {
      setStepIndex((prev) => (prev + 1) % TWO_RAKAT_STEPS.length);
    }, 3000);
    return () => clearInterval(id);
  }, [playing, reducedMotion]);

  const step = TWO_RAKAT_STEPS[stepIndex];

  const handleBack = () => {
    Haptics.selectionAsync().catch(() => {});
    setStepIndex((prev) => (prev - 1 + TWO_RAKAT_STEPS.length) % TWO_RAKAT_STEPS.length);
  };

  const handleNext = () => {
    Haptics.selectionAsync().catch(() => {});
    setStepIndex((prev) => (prev + 1) % TWO_RAKAT_STEPS.length);
  };

  const handleGoQuiet = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    void quietFor(10);
    Alert.alert(
      "Quiet for 10 minutes",
      "Detox is on and ends by itself in 10 minutes. Put the phone down and pray with peace.",
      [{ text: "Done", onPress: () => router.replace("/(drawer)/spiritualChallenges" as any) }],
    );
  };

  return (
    <View style={styles.root}>
      <SpiritualScreenHeader
        title="Two rakat"
        onBack={() => router.back()}
        dark
        right={
          <View style={styles.rakatPill}>
            <Text style={styles.rakatPillText}>Rakat {step.rakat} of 2</Text>
          </View>
        }
      />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + 20 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* 14-Segment Progress Bar */}
        <View style={styles.progressRow}>
          {TWO_RAKAT_STEPS.map((_, idx) => {
            const bg =
              idx < stepIndex
                ? SPIRITUAL_COLORS.mint
                : idx === stepIndex
                  ? SPIRITUAL_COLORS.darkRingIdle
                  : SPIRITUAL_COLORS.darkGlassTrack;
            return <View key={idx} style={[styles.segBar, { backgroundColor: bg }]} />;
          })}
        </View>

        {/* Animated Posture Figure Stage */}
        <SalahPostureFigure pose={step.pose} />

        {/* Step Copy Block */}
        <View style={styles.copyBlock}>
          <Text style={styles.stepTitle}>{step.title}</Text>
          <Text style={styles.stepDhikr}>{step.dhikr}</Text>
          <Text style={styles.stepTip}>{step.tip}</Text>
        </View>

        {/* Transport Controls: Back / Pause-Play / Next */}
        <View style={styles.controlsRow}>
          <SpiritualButton
            label="Back"
            variant="darkGlass"
            onPress={handleBack}
            style={styles.ctrlBtn}
          />
          <SpiritualButton
            label={playing ? "Pause" : "Play"}
            variant="darkGlass"
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setPlaying((p) => !p);
            }}
            style={styles.ctrlBtn}
          />
          <SpiritualButton
            label="Next"
            variant="darkGlass"
            onPress={handleNext}
            style={styles.ctrlBtn}
          />
        </View>

        {/* Footer Caption + Quiet CTA */}
        <View style={styles.footer}>
          <Text style={styles.footerCaption}>
            Watch first. Then put the phone down and pray.
          </Text>
          <SpiritualButton
            label="Go quiet for 10 minutes"
            variant="mint"
            onPress={handleGoQuiet}
          />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: SPIRITUAL_COLORS.darkBg,
  },
  rakatPill: {
    backgroundColor: SPIRITUAL_COLORS.darkGlass,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
  rakatPillText: {
    fontSize: 13.5,
    fontWeight: "700",
    color: SPIRITUAL_COLORS.darkInk,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 4,
    gap: 18,
    flexGrow: 1,
    justifyContent: "space-between",
  },
  progressRow: {
    flexDirection: "row",
    gap: 5,
  },
  segBar: {
    flex: 1,
    height: 6,
    borderRadius: 3,
  },
  copyBlock: {
    minHeight: 118,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 8,
  },
  stepTitle: {
    fontSize: 28,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.white,
    letterSpacing: -0.6,
    textAlign: "center",
  },
  stepDhikr: {
    fontSize: 16,
    fontWeight: "700",
    color: SPIRITUAL_COLORS.mint,
    textAlign: "center",
  },
  stepTip: {
    fontSize: 14,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.darkMuted,
    textAlign: "center",
    lineHeight: 20,
  },
  controlsRow: {
    flexDirection: "row",
    gap: 10,
  },
  ctrlBtn: {
    flex: 1,
    paddingHorizontal: 10,
  },
  footer: {
    gap: 12,
    marginTop: 8,
  },
  footerCaption: {
    fontSize: 13,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.darkMuted,
    textAlign: "center",
  },
});

