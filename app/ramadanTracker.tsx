/**
 * Screen 12 — Ramadan 3 · My 30 fasts (`app/ramadanTracker.tsx`, Light `#F1F3F8`)
 * Exact match to RamadanTracker.dc.html:
 * - 3 KPI cards (Kept, Excused, Missed — all real counts starting at 0)
 * - Interactive 30-day 7-column grid cycling Unmarked -> Kept -> Excused -> Missed -> Kept
 * - Make-up after Eid card, Fidya info modal, Eid plan link
 * - Blue scholarly guidance note
 */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  IconTile,
  SpiritualCard,
  SpiritualLoadingView,
  SpiritualScreenHeader,
} from "@/components/spiritual/SpiritualPrimitives";
import { addCalendarDays, todayISO } from "@/lib/dateUtils";
import {
  ramadanSeason,
  formatDayMonth,
} from "@/lib/spiritual/prayerMath";
import { computeRamadanFastStats } from "@/lib/spiritual/spiritualCalculations";
import {
  cycleRamadanFastDay,
  getDeenSettings,
  getFastingState,
  getRamadanState,
} from "@/lib/spiritual/spiritualStorage";
import {
  SPIRITUAL_COLORS,
  SPIRITUAL_RADII,
} from "@/lib/spiritual/spiritualTheme";
import type { DeenSettings, FastDayStatus, RamadanState } from "@/lib/spiritual/types";

const STATUS_LABEL = ["not marked", "kept", "excused", "missed"];
const WD_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function RamadanTrackerScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [settings, setSettings] = useState<DeenSettings | null>(null);
  const [ramadan, setRamadan] = useState<RamadanState | null>(null);
  // The whole make-up list, older fasts included, as on the Fasting screen
  const [owed, setOwed] = useState(0);

  const today = todayISO();

  const load = useCallback(async () => {
    const [s, r, f] = await Promise.all([
      getDeenSettings(),
      getRamadanState(today),
      getFastingState(),
    ]);
    setOwed(Math.max(0, f.makeupTotal - f.makeupDone));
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
    return <SpiritualLoadingView label="Loading 30 fasts tracker..." />;
  }

  const stats = computeRamadanFastStats(ramadan.fastDays);

  // Build 7 weekday column headers starting on expectedStartIso's actual weekday
  const [sy, sm, sd] = timing.expectedStartIso.split("-").map(Number);
  const startWd = new Date(sy, sm - 1, sd).getDay();
  const colHeaders = Array.from({ length: 7 }, (_, i) => WD_SHORT[(startWd + i) % 7]);

  const eidDay1 = formatDayMonth(addCalendarDays(timing.expectedStartIso, 29));
  const eidDay2 = formatDayMonth(addCalendarDays(timing.expectedStartIso, 30));

  const handleTapDay = async (day: number) => {
    Haptics.selectionAsync().catch(() => {});
    const date = addCalendarDays(timing.expectedStartIso, day - 1);
    if (date > today) {
      Alert.alert(`Day ${day} is not here yet`, `You can mark it from ${formatDayMonth(date)}.`);
      return;
    }
    const updated = await cycleRamadanFastDay(day);
    setRamadan(updated);
    const f = await getFastingState();
    setOwed(Math.max(0, f.makeupTotal - f.makeupDone));
  };

  return (
    <View style={styles.root}>
      <SpiritualScreenHeader title="My 30 fasts" onBack={() => router.back()} />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + 28 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* 3 KPI Cards */}
        <View style={styles.kpiRow}>
          <SpiritualCard style={styles.kpiCard}>
            <Text style={[styles.kpiNum, { color: SPIRITUAL_COLORS.emeraldIcon }]}>
              {stats.kept}
            </Text>
            <Text style={styles.kpiLabel}>Kept</Text>
          </SpiritualCard>
          <SpiritualCard style={styles.kpiCard}>
            <Text style={[styles.kpiNum, { color: SPIRITUAL_COLORS.goldIcon }]}>
              {stats.excused}
            </Text>
            <Text style={styles.kpiLabel}>Excused</Text>
          </SpiritualCard>
          <SpiritualCard style={styles.kpiCard}>
            <Text style={[styles.kpiNum, { color: SPIRITUAL_COLORS.coral }]}>
              {stats.missed}
            </Text>
            <Text style={styles.kpiLabel}>Missed</Text>
          </SpiritualCard>
        </View>

        {/* 30-Day Grid Card */}
        <SpiritualCard style={styles.gridCard}>
          <View style={styles.wdRow}>
            {colHeaders.map((wd) => (
              <Text key={wd} style={styles.wdText}>
                {wd}
              </Text>
            ))}
          </View>

          <View style={styles.daysGrid}>
            {Array.from({ length: 30 }, (_, idx) => {
              const day = idx + 1;
              const status: FastDayStatus = ramadan.fastDays[day] ?? 0;

              return (
                <Pressable
                  key={day}
                  onPress={() => void handleTapDay(day)}
                  accessibilityRole="button"
                  accessibilityLabel={`Ramadan day ${day}, ${STATUS_LABEL[status]}`}
                  style={[
                    styles.dayCell,
                    status === 0 && styles.dayFuture,
                    status === 1 && styles.dayKept,
                    status === 2 && styles.dayExcused,
                    status === 3 && styles.dayMissed,
                  ]}
                >
                  <Text
                    style={[
                      styles.dayText,
                      status === 0 && { color: SPIRITUAL_COLORS.lightMuted },
                      status === 1 && { color: SPIRITUAL_COLORS.white },
                      status === 2 && { color: SPIRITUAL_COLORS.goldExcusedText },
                      status === 3 && { color: SPIRITUAL_COLORS.coral },
                    ]}
                  >
                    {day}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Legend */}
          <View style={styles.legendRow}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: SPIRITUAL_COLORS.emerald }]} />
              <Text style={styles.legendText}>Kept</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: SPIRITUAL_COLORS.goldExcused }]} />
              <Text style={styles.legendText}>Excused</Text>
            </View>
            <View style={styles.legendItem}>
              <View
                style={[
                  styles.legendDot,
                  {
                    backgroundColor: "transparent",
                    borderWidth: 2,
                    borderColor: SPIRITUAL_COLORS.coralBorder,
                  },
                ]}
              />
              <Text style={styles.legendText}>Missed</Text>
            </View>
          </View>
          <Text style={styles.gridHint}>Tap a day: kept, excused, missed, then clear</Text>
        </SpiritualCard>

        {/* Make-up & Post-Ramadan Card */}
        <SpiritualCard style={styles.linksCard}>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              router.push("/deenRamadan" as any);
            }}
            accessibilityRole="button"
            style={styles.linkRow}
          >
            <IconTile
              icon="refresh"
              bg={SPIRITUAL_COLORS.violetTint}
              color={SPIRITUAL_COLORS.violet}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>
                {owed === 0
                  ? "No fasts to make up yet"
                  : `${owed} fast${owed === 1 ? "" : "s"} to make up`}
              </Text>
              <Text style={styles.rowSub}>
                {owed === 0
                  ? "Excused or missed days appear here automatically"
                  : "See your make-up list"}
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={SPIRITUAL_COLORS.lightMuted}
            />
          </Pressable>

          <View style={styles.divider} />

          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              router.push("/ramadanFidya" as any);
            }}
            style={styles.linkRow}
          >
            <IconTile
              icon="heart-outline"
              bg={SPIRITUAL_COLORS.goldTint}
              color={SPIRITUAL_COLORS.goldIcon}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Can't make them up?</Text>
              <Text style={styles.rowSub}>Long illness or old age: see fidya</Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={SPIRITUAL_COLORS.lightMuted}
            />
          </Pressable>

          <View style={styles.divider} />

          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              router.push("/ramadanEid" as any);
            }}
            style={styles.linkRow}
          >
            <IconTile
              icon="sparkles-outline"
              bg={SPIRITUAL_COLORS.emeraldTint}
              color={SPIRITUAL_COLORS.emeraldIcon}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Eid plan</Text>
              <Text style={styles.rowSub}>
                Around {eidDay1} or {eidDay2}
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={SPIRITUAL_COLORS.lightMuted}
            />
          </Pressable>
        </SpiritualCard>

        {/* Blue Scholarly Guidance Banner */}
        <View style={styles.scholarCard}>
          <Text style={styles.scholarText}>
            Broke a fast on purpose? That can need more than one make-up day. Please ask a scholar you trust.
          </Text>
        </View>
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
  kpiRow: {
    flexDirection: "row",
    gap: 10,
  },
  kpiCard: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: "center",
    gap: 2,
  },
  kpiNum: {
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: -0.6,
  },
  kpiLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.lightMuted,
  },
  gridCard: {
    padding: 16,
    gap: 12,
  },
  wdRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  wdText: {
    width: "13.2%",
    textAlign: "center",
    fontSize: 12,
    fontWeight: "700",
    color: SPIRITUAL_COLORS.lightMuted,
  },
  daysGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  dayCell: {
    width: "12.8%",
    height: 42,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  dayFuture: {
    backgroundColor: SPIRITUAL_COLORS.lightChipBg,
  },
  dayKept: {
    backgroundColor: SPIRITUAL_COLORS.emerald,
  },
  dayExcused: {
    backgroundColor: SPIRITUAL_COLORS.goldExcused,
  },
  dayMissed: {
    backgroundColor: "transparent",
    borderWidth: 2,
    borderColor: SPIRITUAL_COLORS.coralBorder,
  },
  dayText: {
    fontSize: 14,
    fontWeight: "800",
  },
  legendRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 18,
    paddingTop: 4,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  legendDot: {
    width: 14,
    height: 14,
    borderRadius: 5,
  },
  legendText: {
    fontSize: 13,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.lightInk,
  },
  gridHint: {
    fontSize: 12.5,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.lightMuted,
    textAlign: "center",
  },
  linksCard: {
    paddingVertical: 4,
    paddingHorizontal: 16,
  },
  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    paddingVertical: 14,
  },
  divider: {
    height: 1,
    backgroundColor: SPIRITUAL_COLORS.lightDivider,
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
  scholarCard: {
    backgroundColor: SPIRITUAL_COLORS.blueTint,
    borderRadius: SPIRITUAL_RADII.callout,
    padding: 16,
  },
  scholarText: {
    fontSize: 13.5,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.blueDeepText,
    lineHeight: 20,
  },
});

