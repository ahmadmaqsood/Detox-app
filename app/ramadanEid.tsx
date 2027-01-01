/**
 * Screen 17 — Ramadan 8 · Eid (`app/ramadanEid.tsx`, Light `#F1F3F8`)
 * Exact match to RamadanEid.dc.html:
 * - Emerald Eid Mubarak Hero (#0A6B4D) with verbatim EidBuntingSvg + Arabic Takbeer
 * - Eid Morning 6-item Sunnah checklist (starts 0 of 6)
 * - Your Ramadan real summary stats + privacy-safe "Share without details"
 * - Six fasts of Shawwal interactive 6-slot tracker
 * - Bottom violet CTA: ends Ramadan mode -> Deen Home
 */

import { isSharingAllowed } from "@/lib/sharing";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useMemo, useState } from "react";
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  IconTile,
  SpiritualButton,
  SpiritualCard,
  SpiritualLoadingView,
  SpiritualScreenHeader,
} from "@/components/spiritual/SpiritualPrimitives";
import { EidBuntingSvg } from "@/components/spiritual/figures/EidBuntingHero";
import { addCalendarDays, todayISO } from "@/lib/dateUtils";
import {
  ramadanSeason,
  formatDayMonth,
} from "@/lib/spiritual/prayerMath";
import { computeRamadanSummaryStats } from "@/lib/spiritual/spiritualCalculations";
import {
  EID_MORNING_CHECKLIST,
  EID_TAKBEER,
} from "@/lib/spiritual/spiritualCatalog";
import { rebuildSpiritualNotifications } from "@/lib/spiritual/spiritualNotifications";
import {
  getDeenSettings,
  getQuranState,
  getRamadanState,
  toggleEidChecklistItem,
  toggleShawwalFastSlot,
  updateDeenSettings,
  updateRamadanState,
} from "@/lib/spiritual/spiritualStorage";
import {
  ARABIC_FONT_FAMILY,
  SPIRITUAL_COLORS,
  SPIRITUAL_RADII,
} from "@/lib/spiritual/spiritualTheme";
import type { DeenSettings, QuranState, RamadanState } from "@/lib/spiritual/types";

export default function RamadanEidScreen() {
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
    return ramadanSeason(
      today,
      settings.hijriOffsetDays,
      ramadan.startDateIso ?? settings.ramadanStartIso,
    );
  }, [today, settings, ramadan]);

  if (!settings || !ramadan || !quran || !timing) {
    return <SpiritualLoadingView label="Loading Eid morning..." />;
  }

  const eidDay1 = formatDayMonth(addCalendarDays(timing.expectedStartIso, 29));
  const eidDay2 = formatDayMonth(addCalendarDays(timing.expectedStartIso, 30));
  const eidDoneCount = EID_MORNING_CHECKLIST.filter(
    (_, idx) => ramadan.eidChecklist[idx],
  ).length;
  const summary = computeRamadanSummaryStats(ramadan, quran, timing.expectedStartIso);
  const shawwalSlots =
    ramadan.shawwalFastsDone && ramadan.shawwalFastsDone.length === 6
      ? ramadan.shawwalFastsDone
      : [false, false, false, false, false, false];
  const shawwalDone = shawwalSlots.filter(Boolean).length;

  const handleToggleChecklist = async (idx: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const updated = await toggleEidChecklistItem(idx);
    setRamadan(updated);
  };

  const handleToggleShawwal = async (idx: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const updated = await toggleShawwalFastSlot(idx);
    setRamadan(updated);
  };

  const handleSharePrivately = async () => {
    Haptics.selectionAsync().catch(() => {});
    if (!(await isSharingAllowed())) return;
    // Respects "Keep worship private" — shares warm Eid Mubarak reflection without private worship tallies
    try {
      await Share.share({
        message:
          "Eid Mubarak! TaqabbalAllahu minna wa minkum — may Allah accept our Ramadan and keep its peace and habits alive all year.",
      });
    } catch {
      // cancelled
    }
  };

  const handleFinishRamadan = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    if (timing.isCurrentlyRamadan || settings.ramadanModeEnabled || ramadan.moonConfirmed) {
      await updateDeenSettings({ ramadanModeEnabled: false });
      await updateRamadanState({ moonConfirmed: false, finished: true });
      void rebuildSpiritualNotifications();
    }
    router.replace("/(drawer)/spiritualChallenges" as any);
  };

  return (
    <View style={styles.root}>
      <SpiritualScreenHeader title="Eid" onBack={() => router.back()} />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + 28 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Eid Mubarak Hero Banner (#0A6B4D) */}
        <View style={styles.heroCard}>
          <EidBuntingSvg />
          <Text style={styles.heroTitle}>Eid Mubarak</Text>
          <Text style={styles.heroSub}>
            Around {eidDay1} or {eidDay2}, by the moon
          </Text>
          <Text style={styles.heroArabic}>
            {EID_TAKBEER.line1}
            {"\n"}
            {EID_TAKBEER.line2}
          </Text>
        </View>

        {/* Eid Morning 6-Item Checklist */}
        <SpiritualCard style={styles.checkCard}>
          <View style={styles.cardHeadRow}>
            <Text style={styles.cardHeading}>Eid morning</Text>
            <Text style={styles.cardCount}>
              {eidDoneCount} of {EID_MORNING_CHECKLIST.length}
            </Text>
          </View>

          {EID_MORNING_CHECKLIST.map((item, idx) => {
            const done = Boolean(ramadan.eidChecklist[idx]);
            return (
              <View key={item.title}>
                {idx > 0 ? <View style={styles.divider} /> : null}
                <Pressable
                  onPress={() => void handleToggleChecklist(idx)}
                  style={styles.checkRow}
                >
                  <View
                    style={[
                      styles.checkCircle,
                      done && styles.checkCircleDone,
                    ]}
                  >
                    {done ? (
                      <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                    ) : null}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>{item.title}</Text>
                    <Text style={styles.rowSub}>{item.subtitle}</Text>
                  </View>
                </Pressable>
              </View>
            );
          })}
        </SpiritualCard>

        {/* Your Ramadan Real Summary Card */}
        <SpiritualCard style={styles.summaryCard}>
          <Text style={styles.cardHeading}>Your Ramadan</Text>

          <View style={styles.statsRow}>
            <View style={styles.statCol}>
              <Text style={styles.statNum}>{summary.fastsKept}</Text>
              <Text style={styles.statLabel}>Fasts kept</Text>
            </View>
            <View style={styles.statCol}>
              <Text style={styles.statNum}>{summary.taraweehNights}</Text>
              <Text style={styles.statLabel}>Taraweeh</Text>
            </View>
            <View style={styles.statCol}>
              <Text style={styles.statNum}>{summary.quranCompletions}</Text>
              <Text style={styles.statLabel}>Full Quran</Text>
            </View>
          </View>

          <SpiritualButton
            label="Share without details"
            variant="softViolet"
            icon="share-social-outline"
            onPress={() => void handleSharePrivately()}
          />
        </SpiritualCard>

        {/* Six Fasts of Shawwal Card */}
        <SpiritualCard style={styles.shawwalCard}>
          <View style={styles.shawwalHead}>
            <IconTile
              icon="moon-outline"
              bg={SPIRITUAL_COLORS.blueTint}
              color={SPIRITUAL_COLORS.blueIcon}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Six fasts of Shawwal</Text>
              <Text style={styles.rowSub}>
                Any six days this month, after Eid day ({shawwalDone}/6)
              </Text>
            </View>
          </View>

          <View style={styles.shawwalRow}>
            {shawwalSlots.map((done, idx) => (
              <Pressable
                key={idx}
                onPress={() => void handleToggleShawwal(idx)}
                accessibilityRole="button"
                accessibilityLabel={`Shawwal fast ${idx + 1} of 6`}
                style={[styles.shawwalBox, done && styles.shawwalBoxDone]}
              >
                {done ? (
                  <Ionicons name="checkmark" size={18} color="#FFFFFF" />
                ) : null}
              </Pressable>
            ))}
          </View>
        </SpiritualCard>

        {/* Bottom CTA */}
        <SpiritualButton
          label="Finish Ramadan mode"
          variant="violet"
          onPress={() => void handleFinishRamadan()}
        />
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
    gap: 16,
  },
  heroCard: {
    backgroundColor: SPIRITUAL_COLORS.emeraldHero,
    borderRadius: SPIRITUAL_RADII.hero,
    paddingTop: 64,
    paddingBottom: 24,
    paddingHorizontal: 20,
    alignItems: "center",
    overflow: "hidden",
    gap: 8,
  },
  heroTitle: {
    fontSize: 40,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.white,
    letterSpacing: -1.2,
    textAlign: "center",
  },
  heroSub: {
    fontSize: 13.5,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.emeraldHeroSub,
    textAlign: "center",
  },
  heroArabic: {
    fontSize: 23,
    lineHeight: 40,
    fontFamily: ARABIC_FONT_FAMILY,
    color: SPIRITUAL_COLORS.white,
    textAlign: "center",
    writingDirection: "rtl",
    marginTop: 6,
  },
  checkCard: {
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 6,
  },
  cardHeadRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  cardHeading: {
    fontSize: 17,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  cardCount: {
    fontSize: 13.5,
    fontWeight: "700",
    color: SPIRITUAL_COLORS.lightMuted,
  },
  divider: {
    height: 1,
    backgroundColor: SPIRITUAL_COLORS.lightDivider,
  },
  checkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 13,
  },
  checkCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: SPIRITUAL_COLORS.lightRingIdle,
    alignItems: "center",
    justifyContent: "center",
  },
  checkCircleDone: {
    backgroundColor: SPIRITUAL_COLORS.emerald,
    borderColor: SPIRITUAL_COLORS.emerald,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  rowSub: {
    fontSize: 13,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.lightMuted,
    marginTop: 2,
  },
  summaryCard: {
    gap: 16,
  },
  statsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  statCol: {
    flex: 1,
    alignItems: "center",
    gap: 2,
  },
  statNum: {
    fontSize: 28,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
    letterSpacing: -0.6,
  },
  statLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.lightMuted,
  },
  shawwalCard: {
    gap: 14,
  },
  shawwalHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  shawwalRow: {
    flexDirection: "row",
    gap: 8,
  },
  shawwalBox: {
    flex: 1,
    height: 40,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: SPIRITUAL_COLORS.lightRingDashed,
    alignItems: "center",
    justifyContent: "center",
  },
  shawwalBoxDone: {
    backgroundColor: SPIRITUAL_COLORS.emerald,
    borderColor: SPIRITUAL_COLORS.emerald,
  },
});

