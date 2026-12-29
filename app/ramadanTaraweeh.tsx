/**
 * Screen 14 — Ramadan 5 · Taraweeh and Quran (`app/ramadanTaraweeh.tsx`, Dark `#14123C`)
 * Exact match to RamadanTaraweeh.dc.html:
 * - 20 rakat / 8 rakat segmented control
 * - Giant counter (88px) + 2-rakat pill grid + rest/witr dynamic hints
 * - Undo (-2) and I prayed 2 more (+2) buttons
 * - White "One full Quran this month" card with 5 interactive 4-page prayer boxes
 * - Masjid phone-away tip
 */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  IconTile,
  SpiritualButton,
  SpiritualLoadingView,
  SpiritualScreenHeader,
  SpiritualSegmentedControl,
} from "@/components/spiritual/SpiritualPrimitives";
import { todayISO } from "@/lib/dateUtils";
import { computeRamadanTiming } from "@/lib/spiritual/prayerMath";
import { PRAYERS_META } from "@/lib/spiritual/spiritualCatalog";
import {
  getDeenSettings,
  getQuranState,
  getRamadanState,
  logQuranPages,
  setRamadanTaraweeh,
  toggleRamadanJuzSlot,
  updateRamadanState,
} from "@/lib/spiritual/spiritualStorage";
import {
  SPIRITUAL_COLORS,
  SPIRITUAL_RADII,
} from "@/lib/spiritual/spiritualTheme";
import type { DeenSettings, QuranState, RamadanState } from "@/lib/spiritual/types";

export default function RamadanTaraweehScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [settings, setSettings] = useState<DeenSettings | null>(null);
  const [ramadan, setRamadan] = useState<RamadanState | null>(null);
  const [quran, setQuran] = useState<QuranState | null>(null);

  const today = todayISO();

  const load = useCallback(async () => {
    const [s, r, q] = await Promise.all([
      getDeenSettings(),
      getRamadanState(today),
      getQuranState(),
    ]);
    setSettings(s);
    setRamadan(r);
    setQuran(q);
  }, [today]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const timing = useMemo(() => {
    if (!settings || !ramadan) return null;
    return computeRamadanTiming(
      today,
      settings.hijriOffsetDays,
      ramadan.startDateIso ?? settings.ramadanStartIso,
    );
  }, [today, settings, ramadan]);

  if (!settings || !ramadan || !quran || !timing) {
    return <SpiritualLoadingView dark label="Loading Taraweeh tracker..." />;
  }

  const target: 20 | 8 = ramadan.taraweehTarget === 8 ? 8 : 20;
  const rakat = Math.min(target, ramadan.taraweehByDate[today] ?? 0);
  const pillCount = target / 2; // 10 or 4
  const filledPills = Math.floor(rakat / 2);
  const isComplete = rakat >= target;

  const hintText = isComplete
    ? "Now witr, 3 rakat. May Allah accept it."
    : rakat > 0 && rakat % 4 === 0
      ? "Short rest. Say some dhikr, then continue."
      : "Prayed two at a time";

  const juzSlots = ramadan.juzSlotsByDate[today] ?? [false, false, false, false, false];
  const dayNum = Math.max(1, Math.min(30, timing.currentRamadanDay || 1));
  const totalSlotsCompletedAcrossMonth = Object.values(ramadan.juzSlotsByDate).reduce(
    (sum, arr) => sum + (Array.isArray(arr) ? arr.filter(Boolean).length : 0),
    0,
  );
  const monthPct = Math.min(
    100,
    Math.round((totalSlotsCompletedAcrossMonth / 150) * 100), // 30 days * 5 slots = 150
  );

  const handleSwitchTarget = async (nextStr: "20" | "8") => {
    const nextTarget: 20 | 8 = nextStr === "8" ? 8 : 20;
    const clampedRakat = Math.min(rakat, nextTarget);
    const updated = await updateRamadanState({
      taraweehTarget: nextTarget,
      taraweehByDate: { ...ramadan.taraweehByDate, [today]: clampedRakat },
    });
    setRamadan(updated);
  };

  const handleAddTwo = async () => {
    if (isComplete) return;
    Haptics.impactAsync(
      rakat + 2 >= target
        ? Haptics.ImpactFeedbackStyle.Heavy
        : Haptics.ImpactFeedbackStyle.Medium,
    ).catch(() => {});
    const updated = await setRamadanTaraweeh(rakat + 2, today);
    setRamadan(updated);
  };

  const handleUndoTwo = async () => {
    if (rakat <= 0) return;
    Haptics.selectionAsync().catch(() => {});
    const updated = await setRamadanTaraweeh(Math.max(0, rakat - 2), today);
    setRamadan(updated);
  };

  const handleToggleJuzSlot = async (idx: number) => {
    const wasDone = Boolean(juzSlots[idx]);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const updated = await toggleRamadanJuzSlot(idx, today);
    setRamadan(updated);
    // Sync 4 pages with main Quran state cleanly
    const nextQ = await logQuranPages(wasDone ? -4 : 4, today);
    setQuran(nextQ);
  };

  return (
    <View style={styles.root}>
      <SpiritualScreenHeader title="Taraweeh" onBack={() => router.back()} dark />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + 28 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <SpiritualSegmentedControl<"20" | "8">
          dark
          value={String(target) as "20" | "8"}
          onChange={(val) => void handleSwitchTarget(val)}
          options={[
            { value: "20", label: "20 rakat" },
            { value: "8", label: "8 rakat" },
          ]}
        />

        {/* Giant Counter */}
        <View style={styles.counterBlock}>
          <Text style={styles.bigNum}>{rakat}</Text>
          <Text style={styles.ofText}>of {target} rakat</Text>
        </View>

        {/* 2-Rakat Pill Grid */}
        <View style={styles.pillsGrid}>
          {Array.from({ length: pillCount }, (_, idx) => {
            const done = idx < filledPills;
            return (
              <Pressable
                key={idx}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  const targetRakat = done ? idx * 2 : (idx + 1) * 2;
                  void setRamadanTaraweeh(targetRakat, today).then(setRamadan);
                }}
                style={[
                  styles.pill,
                  target === 8 ? styles.pillWide : styles.pillStandard,
                  {
                    backgroundColor: done
                      ? SPIRITUAL_COLORS.mint
                      : SPIRITUAL_COLORS.darkGlassMid,
                  },
                ]}
              />
            );
          })}
        </View>

        {/* Dynamic Rest / Witr Hint */}
        <Text
          style={[
            styles.hintText,
            isComplete && { color: SPIRITUAL_COLORS.mint, fontWeight: "700" },
          ]}
        >
          {hintText}
        </Text>

        {/* Undo & +2 CTA Row */}
        <View style={styles.actionRow}>
          <SpiritualButton
            label="Undo"
            variant="darkGlass"
            onPress={() => void handleUndoTwo()}
            disabled={rakat === 0}
            style={{ flex: 1 }}
          />
          <SpiritualButton
            label={isComplete ? "Taraweeh complete" : "I prayed 2 more"}
            variant="mint"
            onPress={() => void handleAddTwo()}
            disabled={isComplete}
            style={{ flex: 2 }}
          />
        </View>

        {/* One Full Quran This Month Card (White Card on Dark Screen) */}
        <View style={styles.quranCard}>
          <View style={styles.quranTop}>
            <IconTile
              icon="book-outline"
              bg={SPIRITUAL_COLORS.emeraldTint}
              color={SPIRITUAL_COLORS.emeraldIcon}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.quranTitle}>One full Quran this month</Text>
              <Text style={styles.quranSub}>Juz {dayNum} today, 20 pages</Text>
            </View>
            <Text style={styles.quranPct}>{monthPct}%</Text>
          </View>

          <View style={styles.slotsRow}>
            {PRAYERS_META.map((p, idx) => {
              const done = Boolean(juzSlots[idx]);
              return (
                <Pressable
                  key={p.key}
                  onPress={() => void handleToggleJuzSlot(idx)}
                  style={styles.slotCol}
                >
                  <View
                    style={[
                      styles.slotBox,
                      done ? styles.slotBoxDone : styles.slotBoxTodo,
                    ]}
                  >
                    <Text
                      style={[
                        styles.slotNum,
                        { color: done ? "#FFFFFF" : SPIRITUAL_COLORS.lightChipText },
                      ]}
                    >
                      4
                    </Text>
                  </View>
                  <Text style={styles.slotLabel}>{p.label}</Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.quranFoot}>
            4 pages after each prayer finishes a juz a day.
          </Text>
        </View>

        {/* Masjid Tip Banner */}
        <View style={styles.tipBanner}>
          <Ionicons
            name="people-outline"
            size={20}
            color={SPIRITUAL_COLORS.darkInk}
          />
          <Text style={styles.tipText}>
            At the masjid? Just mark it done. Keep the phone away while you pray.
          </Text>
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
  content: {
    paddingHorizontal: 20,
    paddingTop: 4,
    gap: 18,
  },
  counterBlock: {
    alignItems: "center",
    marginTop: 4,
  },
  bigNum: {
    fontSize: 86,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.white,
    letterSpacing: -4,
    lineHeight: 90,
  },
  ofText: {
    fontSize: 15,
    fontWeight: "700",
    color: SPIRITUAL_COLORS.darkMuted,
  },
  pillsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 6,
  },
  pill: {
    height: 38,
    borderRadius: 19,
  },
  pillStandard: {
    width: "17.4%",
    minWidth: 52,
  },
  pillWide: {
    width: "22%",
    minWidth: 68,
  },
  hintText: {
    fontSize: 14.5,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.darkMuted,
    textAlign: "center",
  },
  actionRow: {
    flexDirection: "row",
    gap: 10,
  },
  quranCard: {
    backgroundColor: SPIRITUAL_COLORS.white,
    borderRadius: SPIRITUAL_RADII.cardLg,
    padding: 18,
    gap: 14,
  },
  quranTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  quranTitle: {
    fontSize: 15.5,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  quranSub: {
    fontSize: 13,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.lightMuted,
    marginTop: 2,
  },
  quranPct: {
    fontSize: 20,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  slotsRow: {
    flexDirection: "row",
    gap: 8,
  },
  slotCol: {
    flex: 1,
    alignItems: "center",
    gap: 6,
  },
  slotBox: {
    width: "100%",
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  slotBoxDone: {
    backgroundColor: SPIRITUAL_COLORS.emerald,
  },
  slotBoxTodo: {
    backgroundColor: SPIRITUAL_COLORS.lightChipBg,
  },
  slotNum: {
    fontSize: 14.5,
    fontWeight: "800",
  },
  slotLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.lightMuted,
  },
  quranFoot: {
    fontSize: 13,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.lightMuted,
  },
  tipBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    backgroundColor: SPIRITUAL_COLORS.darkGlass,
    borderRadius: SPIRITUAL_RADII.callout,
    padding: 16,
  },
  tipText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.darkInk,
    lineHeight: 20,
  },
});

