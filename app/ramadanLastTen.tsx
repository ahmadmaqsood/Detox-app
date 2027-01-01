/**
 * Screen 15 — Ramadan 6 · Last ten nights (`app/ramadanLastTen.tsx`, Dark `#14123C`)
 * Exact match to RamadanLastTen.dc.html:
 * - 5 Odd Night selector buttons (21, 23, 25, 27, 29) with dynamically calculated calendar dates
 * - Warm Gold Laylat al-Qadr Dua Hero Card (#FFC76B)
 * - Per-night 5-item checklist (persisted per night)
 * - I'tikaf mode toggle card wired to DetoxContext
 */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  IconTile,
  SpiritualLoadingView,
  SpiritualScreenHeader,
  SpiritualToggle,
} from "@/components/spiritual/SpiritualPrimitives";
import { addCalendarDays, todayISO } from "@/lib/dateUtils";
import {
  ramadanSeason,
  formatReadableDate,
  formatShortDayMonth,
} from "@/lib/spiritual/prayerMath";
import {
  LAST_TEN_CHECKLIST,
  LAYLATUL_QADR_DUA,
} from "@/lib/spiritual/spiritualCatalog";
import {
  getDeenSettings,
  getRamadanState,
  toggleLastTenItem,
  updateRamadanState,
} from "@/lib/spiritual/spiritualStorage";
import {
  ARABIC_FONT_FAMILY,
  SPIRITUAL_COLORS,
  SPIRITUAL_RADII,
} from "@/lib/spiritual/spiritualTheme";
import type {
  DeenSettings,
  OddNightNumber,
  RamadanState,
} from "@/lib/spiritual/types";
import { useDetox } from "@/store/DetoxContext";

const ODD_NIGHTS: OddNightNumber[] = [21, 23, 25, 27, 29];

export default function RamadanLastTenScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { detox, setDetox } = useDetox();

  const [settings, setSettings] = useState<DeenSettings | null>(null);
  const [ramadan, setRamadan] = useState<RamadanState | null>(null);
  const [selectedNight, setSelectedNight] = useState<OddNightNumber>(21);

  const today = todayISO();

  const load = useCallback(async () => {
    const [s, r] = await Promise.all([
      getDeenSettings(),
      getRamadanState(today),
    ]);
    setSettings(s);
    setRamadan(r);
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

  if (!settings || !ramadan || !timing) {
    return <SpiritualLoadingView dark label="Loading last ten nights..." />;
  }

  // Islamic night N begins at Maghrib on day N - 1 of Ramadan (offset = N - 2 from day 1)
  const nightDates = ODD_NIGHTS.map((n) => {
    const iso = addCalendarDays(timing.expectedStartIso, n - 2);
    return {
      night: n,
      shortDate: formatShortDayMonth(iso),
      fullDate: formatReadableDate(iso),
    };
  });

  const activeNightMeta =
    nightDates.find((x) => x.night === selectedNight) ?? nightDates[0];

  const doneCount = LAST_TEN_CHECKLIST.filter(
    (_, idx) => ramadan.lastTenChecklists[`${selectedNight}-${idx}`],
  ).length;

  const handleToggleItem = async (idx: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const updated = await toggleLastTenItem(selectedNight, idx);
    setRamadan(updated);
  };

  const handleToggleItikaf = async (val: boolean) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const updated = await updateRamadanState({
      itikafModeEnabled: val,
      itikafStartedDetox: val && !detox,
    });
    setRamadan(updated);
    if (val) void setDetox(true);
    else if (ramadan.itikafStartedDetox) void setDetox(false);
  };

  return (
    <View style={styles.root}>
      <SpiritualScreenHeader title="Last ten nights" onBack={() => router.back()} dark />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + 28 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* 5 Odd Night Selector Buttons */}
        <View style={styles.nightsRow}>
          {nightDates.map((item) => {
            const active = item.night === selectedNight;
            return (
              <Pressable
                key={item.night}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setSelectedNight(item.night);
                }}
                style={[styles.nightBtn, active && styles.nightBtnActive]}
              >
                <Text
                  style={[
                    styles.nightNum,
                    active && { color: SPIRITUAL_COLORS.mintInk },
                  ]}
                >
                  {item.night}
                </Text>
                <Text
                  numberOfLines={1}
                  style={[
                    styles.nightDate,
                    active && { color: SPIRITUAL_COLORS.mintInk },
                  ]}
                >
                  {item.shortDate}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Dynamic Context Line */}
        <Text style={styles.contextLine}>
          Look for Laylat al-Qadr in the odd nights. Night {activeNightMeta.night} starts at Maghrib on {activeNightMeta.fullDate}.
        </Text>

        {/* Gold Laylat al-Qadr Dua Hero Card (#FFC76B) */}
        <View style={styles.duaHero}>
          <Text style={styles.duaLabel}>{LAYLATUL_QADR_DUA.label}</Text>
          <Text style={styles.duaArabic}>{LAYLATUL_QADR_DUA.arabic}</Text>
          <Text style={styles.duaTrans}>{LAYLATUL_QADR_DUA.english}</Text>
          <Text style={styles.duaRef}>{LAYLATUL_QADR_DUA.ref}</Text>
        </View>

        {/* Per-Night Checklist Card */}
        <View style={styles.checklistCard}>
          <View style={styles.checklistHead}>
            <Text style={styles.checklistTitle}>
              Plan for night {selectedNight}
            </Text>
            <Text style={styles.checklistCount}>
              {doneCount} of {LAST_TEN_CHECKLIST.length}
            </Text>
          </View>

          {LAST_TEN_CHECKLIST.map((item, idx) => {
            const checked = Boolean(
              ramadan.lastTenChecklists[`${selectedNight}-${idx}`],
            );
            return (
              <View key={item.title}>
                {idx > 0 ? <View style={styles.darkDivider} /> : null}
                <Pressable
                  onPress={() => void handleToggleItem(idx)}
                  style={styles.checkRow}
                >
                  <View
                    style={[
                      styles.darkCircle,
                      checked && styles.darkCircleDone,
                    ]}
                  >
                    {checked ? (
                      <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                    ) : null}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.checkTitle}>{item.title}</Text>
                    <Text style={styles.checkSub}>{item.subtitle}</Text>
                  </View>
                  {item.route ? (
                    <Pressable
                      onPress={() => router.push(item.route as any)}
                      hitSlop={12}
                      accessibilityRole="button"
                      accessibilityLabel={`Open: ${item.title}`}
                    >
                      <Ionicons name="chevron-forward" size={20} color={SPIRITUAL_COLORS.darkInk} />
                    </Pressable>
                  ) : null}
                </Pressable>
              </View>
            );
          })}
        </View>

        {/* I'tikaf Mode Card */}
        <View style={styles.itikafCard}>
          <IconTile
            icon="moon-outline"
            bg={SPIRITUAL_COLORS.mint}
            color={SPIRITUAL_COLORS.mintInk}
          />
          <View style={{ flex: 1 }}>
            <Text style={styles.checkTitle}>I'tikaf mode</Text>
            <Text style={styles.checkSub}>
              Keeps Detox on until you turn this off
            </Text>
          </View>
          <SpiritualToggle
            value={ramadan.itikafModeEnabled}
            onValueChange={(val) => void handleToggleItikaf(val)}
            accessibilityLabel="I'tikaf mode"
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
  content: {
    paddingHorizontal: 20,
    paddingTop: 4,
    gap: 16,
  },
  nightsRow: {
    flexDirection: "row",
    gap: 8,
  },
  nightBtn: {
    flex: 1,
    height: 70,
    borderRadius: 20,
    backgroundColor: SPIRITUAL_COLORS.darkGlass,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    paddingHorizontal: 4,
  },
  nightBtnActive: {
    backgroundColor: SPIRITUAL_COLORS.mint,
  },
  nightNum: {
    fontSize: 20,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.white,
  },
  nightDate: {
    fontSize: 11.5,
    fontWeight: "700",
    color: SPIRITUAL_COLORS.darkMuted,
  },
  contextLine: {
    fontSize: 13.5,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.darkMuted,
    lineHeight: 20,
  },
  duaHero: {
    backgroundColor: SPIRITUAL_COLORS.gold,
    borderRadius: SPIRITUAL_RADII.hero,
    paddingVertical: 22,
    paddingHorizontal: 20,
    alignItems: "center",
    gap: 10,
  },
  duaLabel: {
    fontSize: 13.5,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.goldDeepText,
  },
  duaArabic: {
    fontSize: 30,
    lineHeight: 50,
    fontFamily: ARABIC_FONT_FAMILY,
    color: SPIRITUAL_COLORS.goldDeepText,
    textAlign: "center",
    writingDirection: "rtl",
  },
  duaTrans: {
    fontSize: 14.5,
    lineHeight: 21,
    fontWeight: "700",
    color: SPIRITUAL_COLORS.goldDeepText,
    textAlign: "center",
  },
  duaRef: {
    fontSize: 12.5,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.goldDeepText,
    opacity: 0.85,
  },
  checklistCard: {
    backgroundColor: SPIRITUAL_COLORS.darkGlassSoft,
    borderRadius: SPIRITUAL_RADII.cardLg,
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 6,
  },
  checklistHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  checklistTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.white,
  },
  checklistCount: {
    fontSize: 13.5,
    fontWeight: "700",
    color: SPIRITUAL_COLORS.darkMuted,
  },
  darkDivider: {
    height: 1,
    backgroundColor: SPIRITUAL_COLORS.darkDivider,
  },
  checkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 13,
  },
  darkCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: SPIRITUAL_COLORS.darkRingIdle,
    alignItems: "center",
    justifyContent: "center",
  },
  darkCircleDone: {
    backgroundColor: SPIRITUAL_COLORS.emerald,
    borderColor: SPIRITUAL_COLORS.emerald,
  },
  checkTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.white,
  },
  checkSub: {
    fontSize: 13,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.darkMuted,
    marginTop: 2,
  },
  itikafCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: SPIRITUAL_COLORS.darkGlass,
    borderRadius: SPIRITUAL_RADII.card,
    padding: 16,
  },
});

