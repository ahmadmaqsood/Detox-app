/**
 * Screen 6 — Deen 6 · Adhkar (`app/deenAdhkar.tsx`, Light `#F1F3F8`)
 * Exact match to DeenAdhkar.dc.html:
 * - Morning / Evening / Sleep segmented control
 * - Progress header (`X of 5 done` | `About Y min left`)
 * - Completed cards (green check), Expanded active Focus Card (#FFF1D6 gold tint w/ Arabic + "Said it"), Pending cards
 */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import React, { useCallback, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  RoundIconBtn,
  SpiritualLoadingView,
  SpiritualScreenHeader,
  SpiritualSegmentedControl,
} from "@/components/spiritual/SpiritualPrimitives";
import { todayISO } from "@/lib/dateUtils";
import {
  computeAdhkarSummary,
  getDefaultAdhkarPeriod,
} from "@/lib/spiritual/spiritualCalculations";
import { ADHKAR_CATALOG } from "@/lib/spiritual/spiritualCatalog";
import {
  getAdhkarForDate,
  incrementAdhkarItem,
  toggleAdhkarItemComplete,
} from "@/lib/spiritual/spiritualStorage";
import {
  ARABIC_FONT_FAMILY,
  SPIRITUAL_CARD_SHADOW,
  SPIRITUAL_COLORS,
  SPIRITUAL_RADII,
} from "@/lib/spiritual/spiritualTheme";
import type { AdhkarDayRecord, AdhkarPeriod } from "@/lib/spiritual/types";

function parsePeriod(raw?: string): AdhkarPeriod {
  if (raw === "morning" || raw === "evening" || raw === "sleep") return raw;
  return getDefaultAdhkarPeriod();
}

export default function DeenAdhkarScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ period?: string }>();

  const [period, setPeriod] = useState<AdhkarPeriod>(() => parsePeriod(params.period));
  const [record, setRecord] = useState<AdhkarDayRecord | null>(null);
  const [manualFocusId, setManualFocusId] = useState<string | null>(null);

  const today = todayISO();

  const load = useCallback(async () => {
    const data = await getAdhkarForDate(today);
    setRecord(data);
  }, [today]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const summary = useMemo(() => {
    if (!record) return null;
    return computeAdhkarSummary(record, period);
  }, [record, period]);

  if (!record || !summary) {
    return <SpiritualLoadingView label="Loading adhkar..." />;
  }

  const items = ADHKAR_CATALOG[period];
  const expandedId =
    manualFocusId && items.some((i) => i.id === manualFocusId)
      ? manualFocusId
      : summary.activeItemId;

  const handleSaidIt = async (itemId: string, target: number) => {
    const key = `${period}:${itemId}`;
    const prev = record.counts[key] ?? 0;
    const willComplete = prev + 1 >= target;
    Haptics.impactAsync(
      willComplete
        ? Haptics.ImpactFeedbackStyle.Medium
        : Haptics.ImpactFeedbackStyle.Light,
    ).catch(() => {});

    const updated = await incrementAdhkarItem(period, itemId, target, today);
    setRecord(updated);
    if (willComplete) {
      // Auto-advance focus to next unfinished item
      setManualFocusId(null);
    }
  };

  const handleToggleDone = async (itemId: string, target: number) => {
    Haptics.selectionAsync().catch(() => {});
    const updated = await toggleAdhkarItemComplete(period, itemId, target, today);
    setRecord(updated);
    setManualFocusId(null);
  };

  return (
    <View style={styles.root}>
      <SpiritualScreenHeader
        title="Adhkar"
        onBack={() => router.back()}
        right={
          <RoundIconBtn
            icon="headset-outline"
            onPress={() => {
              void WebBrowser.openBrowserAsync("https://hisnulmuslim.com").catch(() => {});
            }}
            accessibilityLabel="Listen to adhkar"
          />
        }
      />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + 28 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <SpiritualSegmentedControl<AdhkarPeriod>
          value={period}
          onChange={(next) => {
            setPeriod(next);
            setManualFocusId(null);
          }}
          options={[
            { value: "morning", label: "Morning" },
            { value: "evening", label: "Evening" },
            { value: "sleep", label: "Sleep" },
          ]}
        />

        {/* Progress Sub-header */}
        <View style={styles.subHeaderRow}>
          <Text style={styles.doneHeading}>
            {summary.doneCount} of {summary.totalCount} done
          </Text>
          <Text style={styles.timeLeft}>
            {summary.minutesLeft === 0
              ? "Complete for now"
              : `About ${summary.minutesLeft} min left`}
          </Text>
        </View>

        {/* Adhkar Cards */}
        <View style={styles.list}>
          {items.map((item) => {
            const key = `${period}:${item.id}`;
            const current = record.counts[key] ?? 0;
            const isDone = current >= item.target;
            const isExpanded = expandedId === item.id;

            if (isExpanded) {
              const displayStep = Math.min(item.target, current + 1);
              return (
                <View key={item.id} style={styles.focusCard}>
                  <View style={styles.focusTopRow}>
                    <Text style={styles.focusLabel}>{item.focusLabel}</Text>
                    <Text style={styles.focusCounter}>
                      {isDone ? `${item.target} of ${item.target}` : `${displayStep} of ${item.target}`}
                    </Text>
                  </View>

                  <Text style={styles.focusArabic}>{item.arabic}</Text>
                  <Text style={styles.focusTrans}>{item.translation}</Text>
                  <Text style={styles.focusSource}>{item.source}</Text>

                  <Pressable
                    onPress={() => void handleSaidIt(item.id, item.target)}
                    style={({ pressed }) => [
                      styles.saidBtn,
                      pressed && { opacity: 0.88, transform: [{ scale: 0.985 }] },
                    ]}
                  >
                    <Text style={styles.saidBtnText}>
                      {isDone
                        ? "Completed"
                        : item.target > 1
                          ? `Said it (${current}/${item.target})`
                          : "Said it"}
                    </Text>
                  </Pressable>
                </View>
              );
            }

            return (
              <Pressable
                key={item.id}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setManualFocusId(item.id);
                }}
                style={({ pressed }) => [styles.itemCard, pressed && { opacity: 0.9 }]}
              >
                <Pressable
                  onPress={() => void handleToggleDone(item.id, item.target)}
                  hitSlop={10}
                  style={[styles.checkDot, isDone && styles.checkDotDone]}
                >
                  {isDone ? (
                    <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                  ) : null}
                </Pressable>

                <View style={{ flex: 1 }}>
                  <Text style={styles.itemTitle}>{item.title}</Text>
                  <Text style={styles.itemSub}>{item.subtitle}</Text>
                </View>

                <View style={styles.repChip}>
                  <Text style={styles.repChipText}>{item.target}×</Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        {summary.doneCount === summary.totalCount ? (
          <View style={styles.completeBanner}>
            <Ionicons
              name="checkmark-circle"
              size={22}
              color={SPIRITUAL_COLORS.emerald}
            />
            <Text style={styles.completeText}>
              All {period} adhkar complete. May Allah protect your heart and home.
            </Text>
          </View>
        ) : null}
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
    paddingTop: 4,
    gap: 14,
  },
  subHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
  },
  doneHeading: {
    fontSize: 18,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
    letterSpacing: -0.3,
  },
  timeLeft: {
    fontSize: 13.5,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.lightMuted,
  },
  list: {
    gap: 12,
  },
  itemCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: SPIRITUAL_COLORS.white,
    borderRadius: SPIRITUAL_RADII.card,
    paddingHorizontal: 16,
    paddingVertical: 15,
    ...SPIRITUAL_CARD_SHADOW,
  },
  checkDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: SPIRITUAL_COLORS.lightRingIdle,
    alignItems: "center",
    justifyContent: "center",
  },
  checkDotDone: {
    backgroundColor: SPIRITUAL_COLORS.emerald,
    borderColor: SPIRITUAL_COLORS.emerald,
  },
  itemTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  itemSub: {
    fontSize: 13,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.lightMuted,
    marginTop: 2,
  },
  repChip: {
    backgroundColor: SPIRITUAL_COLORS.lightChipBg,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  repChipText: {
    fontSize: 13,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightChipText,
  },
  focusCard: {
    backgroundColor: SPIRITUAL_COLORS.goldTint,
    borderRadius: SPIRITUAL_RADII.cardLg,
    padding: 20,
    gap: 14,
  },
  focusTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  focusLabel: {
    fontSize: 13.5,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.goldTintRef,
  },
  focusCounter: {
    fontSize: 13.5,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.goldTintRef,
  },
  focusArabic: {
    fontSize: 25,
    lineHeight: 46,
    fontFamily: ARABIC_FONT_FAMILY,
    color: SPIRITUAL_COLORS.goldText,
    textAlign: "center",
    writingDirection: "rtl",
  },
  focusTrans: {
    fontSize: 14,
    lineHeight: 21,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.goldText,
    textAlign: "center",
  },
  focusSource: {
    fontSize: 12.5,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.goldTintRef,
    textAlign: "center",
  },
  saidBtn: {
    height: 54,
    borderRadius: 27,
    backgroundColor: SPIRITUAL_COLORS.lightInk,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  saidBtnText: {
    fontSize: 15,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.white,
  },
  completeBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: SPIRITUAL_COLORS.emeraldTint,
    borderRadius: SPIRITUAL_RADII.callout,
    padding: 16,
  },
  completeText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: "700",
    color: SPIRITUAL_COLORS.emeraldDeepText,
    lineHeight: 19,
  },
});

