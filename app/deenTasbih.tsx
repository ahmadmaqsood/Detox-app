/**
 * Screen 5 — Deen 5 · Tasbih (`app/deenTasbih.tsx`, Dark `#14123C`)
 * Exact match to DeenTasbih.dc.html:
 * - 3-phase pill bar: SubhanAllah (33), Alhamdulillah (33), Allahu Akbar (34)
 * - Arabic phrase + meaning
 * - Interactive 340px TasbihBeadRing
 * - Reset top-right button + Undo last bottom button
 */

import * as Haptics from "expo-haptics";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  RoundIconBtn,
  SpiritualButton,
  SpiritualLoadingView,
  SpiritualScreenHeader,
} from "@/components/spiritual/SpiritualPrimitives";
import { TasbihBeadRing } from "@/components/spiritual/figures/TasbihBeadRing";
import { todayISO } from "@/lib/dateUtils";
import { computeTasbihView } from "@/lib/spiritual/spiritualCalculations";
import { TASBIH_PHASES } from "@/lib/spiritual/spiritualCatalog";
import { getTasbihState, setTasbihCount } from "@/lib/spiritual/spiritualStorage";
import {
  ARABIC_FONT_FAMILY,
  SPIRITUAL_COLORS,
} from "@/lib/spiritual/spiritualTheme";
import type { TasbihState } from "@/lib/spiritual/types";

export default function DeenTasbihScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [tasbih, setTasbih] = useState<TasbihState | null>(null);

  const today = todayISO();

  const load = useCallback(async () => {
    const data = await getTasbihState(today);
    setTasbih(data);
  }, [today]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (!tasbih) {
    return <SpiritualLoadingView dark label="Loading Tasbih..." />;
  }

  const view = computeTasbihView(tasbih);

  const handleIncrement = async () => {
    const nextVal = tasbih.totalCount >= 100 ? 100 : tasbih.totalCount + 1;
    const updated = await setTasbihCount(nextVal, today);
    setTasbih(updated);
  };

  const handleUndo = async () => {
    if (tasbih.totalCount <= 0) return;
    Haptics.selectionAsync().catch(() => {});
    const updated = await setTasbihCount(tasbih.totalCount - 1, today);
    setTasbih(updated);
  };

  const handleReset = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const updated = await setTasbihCount(0, today);
    setTasbih(updated);
  };

  return (
    <View style={styles.root}>
      <SpiritualScreenHeader
        title="Tasbih"
        onBack={() => router.back()}
        dark
        right={
          <RoundIconBtn
            icon="refresh"
            onPress={() => void handleReset()}
            dark
            accessibilityLabel="Start again"
          />
        }
      />

      <View
        style={[
          styles.body,
          { paddingBottom: Math.max(insets.bottom, 16) + 12 },
        ]}
      >
        {/* 3-Phase Pill Bar */}
        <View style={styles.phaseRow}>
          {TASBIH_PHASES.map((phase) => {
            const active = phase.index === view.phaseIndex;
            const c = view.phaseCounts[phase.index];
            return (
              <Pressable
                key={phase.label}
                onPress={() => {
                  // Allow jumping to start of any phase cleanly
                  Haptics.selectionAsync().catch(() => {});
                  void setTasbihCount(phase.startAt, today).then(setTasbih);
                }}
                style={[styles.phasePill, active && styles.phasePillActive]}
              >
                <Text
                  numberOfLines={1}
                  style={[
                    styles.phaseTitle,
                    active && { color: SPIRITUAL_COLORS.mintInk },
                  ]}
                >
                  {phase.label}
                </Text>
                <Text
                  style={[
                    styles.phaseCount,
                    active && { color: SPIRITUAL_COLORS.mintInk },
                  ]}
                >
                  {c} of {phase.target}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Arabic Phrase + Meaning */}
        <View style={styles.phraseBlock}>
          <Text style={styles.phraseArabic}>{view.arabic}</Text>
          <Text style={styles.phraseMeaning}>{view.meaning}</Text>
        </View>

        {/* Interactive Bead Ring */}
        <TasbihBeadRing
          count={view.phaseCount}
          max={view.phaseMax}
          onTap={() => void handleIncrement()}
          size={316}
        />

        {/* Guidance / Completion line */}
        <Text
          style={[
            styles.hintText,
            view.isComplete && { color: SPIRITUAL_COLORS.mint, fontWeight: "700" },
          ]}
        >
          {view.isComplete
            ? "Complete. May Allah accept it."
            : `Tap anywhere on the circle. ${view.remainingTo100} to go.`}
        </Text>

        {/* Bottom Sticky Undo Button */}
        <SpiritualButton
          label={view.isComplete ? "Start a new round" : "Undo last"}
          variant={view.isComplete ? "mint" : "darkGlass"}
          onPress={() => {
            if (view.isComplete) void handleReset();
            else void handleUndo();
          }}
          disabled={!view.isComplete && tasbih.totalCount === 0}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: SPIRITUAL_COLORS.darkBg,
  },
  body: {
    flex: 1,
    paddingHorizontal: 20,
    justifyContent: "space-between",
    gap: 12,
  },
  phaseRow: {
    flexDirection: "row",
    gap: 8,
  },
  phasePill: {
    flex: 1,
    borderRadius: 18,
    paddingVertical: 12,
    paddingHorizontal: 6,
    backgroundColor: SPIRITUAL_COLORS.darkGlass,
    alignItems: "center",
    gap: 2,
  },
  phasePillActive: {
    backgroundColor: SPIRITUAL_COLORS.mint,
  },
  phaseTitle: {
    fontSize: 12.5,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.darkInk,
  },
  phaseCount: {
    fontSize: 12,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.darkMuted,
  },
  phraseBlock: {
    minHeight: 88,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  phraseArabic: {
    fontSize: 38,
    lineHeight: 54,
    fontFamily: ARABIC_FONT_FAMILY,
    color: SPIRITUAL_COLORS.white,
    textAlign: "center",
    writingDirection: "rtl",
  },
  phraseMeaning: {
    fontSize: 15,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.darkMuted,
  },
  hintText: {
    fontSize: 14,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.darkMuted,
    textAlign: "center",
  },
});

