/**
 * Screen 8 — Deen 8 · Fasting and Ramadan (`app/deenRamadan.tsx`, Light `#F1F3F8`)
 * Exact match to DeenRamadan.dc.html:
 * - Indigo Ramadan countdown banner (#1B1850) + CrescentMoonSvg
 * - Violet CTA to 6-week plan (or Ramadan Home if active)
 * - Make-up fasts tracker card (zero fake owed fasts for new users; interactive slots once set)
 * - Fast this Thursday card with live computed Sehri, Fajr, and Iftar times
 * - Cross-module Diet & Fitness sync callout
 * - Can't fast that day? Excuse card
 */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  IconTile,
  RoundIconBtn,
  SpiritualButton,
  SpiritualCard,
  SpiritualLoadingView,
  SpiritualScreenHeader,
  SpiritualToggle,
} from "@/components/spiritual/SpiritualPrimitives";
import { CrescentMoonSvg } from "@/components/spiritual/figures/RamadanSkyHero";
import { MakeupFastModal } from "@/components/spiritual/modals/MakeupFastModal";
import { addCalendarDays, todayISO } from "@/lib/dateUtils";
import { scheduleFor } from "@/lib/spiritual/deenDayRules";
import {
  computeRamadanTiming,
  formatDayMonth,
  formatTime12h,
  getNextWeekdayIso,
} from "@/lib/spiritual/prayerMath";
import { computeMakeupFastsSummary } from "@/lib/spiritual/spiritualCalculations";
import { rebuildHealthNotifications } from "@/lib/health/healthNotifications";
import { rebuildSpiritualNotifications } from "@/lib/spiritual/spiritualNotifications";
import {
  getDeenSettings,
  getFastingState,
  getRamadanState,
  toggleCompletedFastDate,
  toggleExcusedFastDate,
  togglePlannedFastDate,
  updateFastingState,
} from "@/lib/spiritual/spiritualStorage";
import {
  SPIRITUAL_COLORS,
  SPIRITUAL_RADII,
} from "@/lib/spiritual/spiritualTheme";
import type { DeenSettings, FastingState, RamadanState } from "@/lib/spiritual/types";

function rebuildReminders(): void {
  void rebuildSpiritualNotifications();
  void rebuildHealthNotifications();
}

export default function DeenRamadanFastingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [settings, setSettings] = useState<DeenSettings | null>(null);
  const [fasting, setFasting] = useState<FastingState | null>(null);
  const [ramadan, setRamadan] = useState<RamadanState | null>(null);
  const [makeupOpen, setMakeupOpen] = useState(false);

  const today = todayISO();
  const nextThursdayIso = useMemo(() => getNextWeekdayIso(today, 4), [today]);

  const load = useCallback(async () => {
    const [s, f, r] = await Promise.all([
      getDeenSettings(),
      getFastingState(),
      getRamadanState(today),
    ]);
    setSettings(s);
    setFasting(f);
    setRamadan(r);
  }, [today]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const thursdaySchedule = useMemo(() => {
    if (!settings) return null;
    return scheduleFor(settings, nextThursdayIso);
  }, [settings, nextThursdayIso]);

  const ramadanTiming = useMemo(() => {
    if (!settings || !ramadan) return null;
    return computeRamadanTiming(
      today,
      settings.hijriOffsetDays,
      ramadan.startDateIso ?? settings.ramadanStartIso,
    );
  }, [today, settings, ramadan]);

  if (!settings || !fasting || !ramadan || !thursdaySchedule || !ramadanTiming) {
    return <SpiritualLoadingView label="Loading fasting schedule..." />;
  }

  const makeup = computeMakeupFastsSummary(fasting);
  const isThursdayPlanned = fasting.plannedSunnahDates.includes(nextThursdayIso);
  const isThursdayExcused = fasting.excusedFastDates.includes(nextThursdayIso);
  const sehriTime = new Date(thursdaySchedule.times.fajr.getTime() - 45 * 60_000);
  const finishThursdaysIso =
    makeup.remaining > 0 ? addCalendarDays(nextThursdayIso, (makeup.remaining - 1) * 7) : null;

  const inRamadan = ramadanTiming.isCurrentlyRamadan && !ramadan.finished;
  const plannedToday = !inRamadan && fasting.plannedSunnahDates.includes(today);
  const keptToday = fasting.completedFastDates.includes(today);

  const handleToggleSlot = async (idx: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const nextDone = idx < makeup.done ? idx : idx + 1;
    const updated = await updateFastingState({
      makeupDone: Math.min(makeup.total, Math.max(0, nextDone)),
    });
    setFasting(updated);
  };

  return (
    <View style={styles.root}>
      <SpiritualScreenHeader
        title="Fasting"
        onBack={() => router.back()}
        right={
          <RoundIconBtn
            icon="calendar-outline"
            onPress={() => router.push("/ramadanTracker" as any)}
            accessibilityLabel="Open 30 fasts calendar"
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
        {/* Ramadan Countdown Banner (#1B1850) */}
        <View style={styles.heroBanner}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.heroEyebrow}>
              {inRamadan
                ? `Ramadan ${ramadanTiming.targetHijriYear} is here`
                : `Ramadan ${ramadanTiming.targetHijriYear} begins in about`}
            </Text>
            <Text style={styles.heroBig}>
              {inRamadan
                ? `Day ${Math.max(1, ramadanTiming.currentRamadanDay)}`
                : `${ramadanTiming.daysUntilRamadan} days`}
            </Text>
            <Text style={styles.heroSub}>
              {inRamadan
                ? `Eid expected around ${formatDayMonth(ramadanTiming.expectedEidIso, true)}`
                : `Around ${formatDayMonth(ramadanTiming.expectedStartIso, true)}, once the moon is sighted`}
            </Text>
          </View>
          <CrescentMoonSvg width={102} height={116} />
        </View>

        {/* Primary CTA */}
        <SpiritualButton
          label={inRamadan ? "Open Today in Ramadan" : "See my 6-week plan"}
          variant="violet"
          onPress={() =>
            router.push((inRamadan ? "/ramadanHome" : "/ramadanPlan") as any)
          }
        />

        {plannedToday ? (
          <SpiritualCard style={styles.excuseCard}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>You planned to fast today</Text>
              <Text style={styles.rowSub}>
                {keptToday ? "Kept. May Allah accept it." : "Tap when you have kept it"}
              </Text>
            </View>
            <Pressable
              onPress={async () => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
                setFasting(await toggleCompletedFastDate(today));
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: keptToday }}
              style={[
                styles.excuseChip,
                keptToday && { backgroundColor: SPIRITUAL_COLORS.emeraldTint },
              ]}
            >
              <Text
                style={[
                  styles.excuseChipText,
                  keptToday && { color: SPIRITUAL_COLORS.emeraldDeepText },
                ]}
              >
                {keptToday ? "Kept" : "I kept it"}
              </Text>
            </Pressable>
          </SpiritualCard>
        ) : null}

        {/* Fasts to Make Up Card */}
        <SpiritualCard style={styles.cardGap}>
          <View style={styles.rowBetween}>
            <Text style={styles.cardHeading}>Fasts to make up</Text>
            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setMakeupOpen(true);
              }}
              hitSlop={8}
            >
              <Text style={styles.linkMuted}>
                {makeup.total > 0 ? `${makeup.done} of ${makeup.total} done · Edit` : "Add count"}
              </Text>
            </Pressable>
          </View>

          {makeup.total === 0 ? (
            <View style={styles.emptyMakeup}>
              <Text style={styles.emptyMakeupText}>
                No make-up fasts owed right now. If you have missed fasts from a previous Ramadan, tap "Add count" to build a gentle weekly plan.
              </Text>
            </View>
          ) : (
            <>
              <View style={styles.slotsGrid}>
                {Array.from({ length: makeup.total }, (_, idx) => {
                  const done = idx < makeup.done;
                  return (
                    <Pressable
                      key={idx}
                      onPress={() => void handleToggleSlot(idx)}
                      style={[styles.slotBox, done && styles.slotBoxDone]}
                    >
                      {done ? (
                        <Ionicons name="checkmark" size={20} color="#FFFFFF" />
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
              <Text style={styles.slotNote}>
                {makeup.remaining === 0
                  ? "All make-up fasts cleared. Alhamdulillah."
                  : finishThursdaysIso
                    ? `One each Thursday finishes them by ${formatDayMonth(finishThursdaysIso)}.`
                    : "Tap any box as you complete a make-up fast."}
              </Text>
            </>
          )}
        </SpiritualCard>

        {/* Upcoming Sunnah Fast Card (Next Thursday) */}
        <SpiritualCard style={styles.thursdayCard}>
          <View style={styles.thursdayHead}>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardHeading}>Fast this Thursday</Text>
              <Text style={styles.rowSub}>
                {formatDayMonth(nextThursdayIso)}, a sunnah day too
                {isThursdayExcused ? " · Excused" : ""}
              </Text>
            </View>
            <SpiritualToggle
              value={isThursdayPlanned}
              onValueChange={async () => {
                const updated = await togglePlannedFastDate(nextThursdayIso);
                setFasting(updated);
                rebuildReminders();
              }}
              accessibilityLabel="Fast this Thursday"
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.schedRow}>
            <IconTile
              icon="restaurant-outline"
              bg={SPIRITUAL_COLORS.violetTint}
              color={SPIRITUAL_COLORS.violet}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Sehri</Text>
              <Text style={styles.rowSub}>
                {fasting.sehriMealNote || "Oats, eggs, water — slow-release energy"}
              </Text>
            </View>
            <Text style={styles.timeVal}>{formatTime12h(sehriTime)}</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.schedRow}>
            <IconTile
              icon="sunny-outline"
              bg={SPIRITUAL_COLORS.goldTint}
              color={SPIRITUAL_COLORS.goldIcon}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Fast begins</Text>
              <Text style={styles.rowSub}>At Fajr</Text>
            </View>
            <Text style={styles.timeVal}>{thursdaySchedule.formatted.fajr}</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.schedRow}>
            <IconTile
              icon="partly-sunny-outline"
              bg={SPIRITUAL_COLORS.coralTint}
              color={SPIRITUAL_COLORS.coral}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Iftar</Text>
              <Text style={styles.rowSub}>
                {fasting.iftarMealNote || "Dates and water, then dinner"}
              </Text>
            </View>
            <Text style={styles.timeVal}>{thursdaySchedule.formatted.maghrib}</Text>
          </View>
        </SpiritualCard>

        {/* Cross-Module Sync Callout (#E1F6EC) */}
        <View style={styles.syncCallout}>
          <Ionicons
            name="link-outline"
            size={20}
            color={SPIRITUAL_COLORS.emeraldDeepText}
          />
          <Text style={styles.syncText}>
            On fasting days, food and water reminders stay quiet until iftar, and your sehri reminder rings before Fajr.
          </Text>
        </View>

        {/* Excuse Card */}
        <SpiritualCard style={styles.excuseCard}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Can't fast that day?</Text>
            <Text style={styles.rowSub}>
              Illness, travel or period. No reminder that day
            </Text>
          </View>
          <Pressable
            onPress={async () => {
              Haptics.selectionAsync().catch(() => {});
              const updated = await toggleExcusedFastDate(nextThursdayIso);
              setFasting(updated);
              rebuildReminders();
              const nowExcused = updated.excusedFastDates.includes(nextThursdayIso);
              Alert.alert(
                nowExcused ? "Day marked excused" : "Excuse removed",
                nowExcused
                  ? `${formatDayMonth(nextThursdayIso)} will have no sehri reminder.`
                  : `${formatDayMonth(nextThursdayIso)} excuse cleared.`,
              );
            }}
            style={[
              styles.excuseChip,
              isThursdayExcused && { backgroundColor: SPIRITUAL_COLORS.goldTint },
            ]}
          >
            <Text
              style={[
                styles.excuseChipText,
                isThursdayExcused && { color: SPIRITUAL_COLORS.goldText },
              ]}
            >
              {isThursdayExcused ? "Excused" : "Excuse"}
            </Text>
          </Pressable>
        </SpiritualCard>
      </ScrollView>

      <MakeupFastModal
        visible={makeupOpen}
        currentTotal={fasting.makeupTotal}
        currentDone={fasting.makeupDone}
        onSaveMakeup={async (total, done) => {
          const updated = await updateFastingState({
            makeupTotal: total,
            makeupDone: done,
          });
          setFasting(updated);
        }}
        onClose={() => setMakeupOpen(false)}
      />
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
  heroBanner: {
    backgroundColor: SPIRITUAL_COLORS.indigoBanner,
    borderRadius: SPIRITUAL_RADII.hero,
    padding: 22,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  heroEyebrow: {
    fontSize: 13.5,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.indigoBannerSub,
  },
  heroBig: {
    fontSize: 48,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.white,
    letterSpacing: -1.8,
    lineHeight: 54,
  },
  heroSub: {
    fontSize: 13.5,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.indigoBannerSub,
    lineHeight: 19,
  },
  cardGap: {
    gap: 14,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cardHeading: {
    fontSize: 17,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
    letterSpacing: -0.3,
  },
  linkMuted: {
    fontSize: 13.5,
    fontWeight: "700",
    color: SPIRITUAL_COLORS.violet,
  },
  emptyMakeup: {
    backgroundColor: SPIRITUAL_COLORS.lightInputBg,
    borderRadius: 16,
    padding: 14,
  },
  emptyMakeupText: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.lightMuted,
  },
  slotsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  slotBox: {
    flexBasis: "14%",
    flexGrow: 1,
    minWidth: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: SPIRITUAL_COLORS.lightRingDashed,
    alignItems: "center",
    justifyContent: "center",
  },
  slotBoxDone: {
    backgroundColor: SPIRITUAL_COLORS.emerald,
    borderColor: SPIRITUAL_COLORS.emerald,
  },
  slotNote: {
    fontSize: 13,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.lightMuted,
  },
  thursdayCard: {
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 6,
  },
  thursdayHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingBottom: 14,
  },
  divider: {
    height: 1,
    backgroundColor: SPIRITUAL_COLORS.lightDivider,
  },
  schedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 13,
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
  timeVal: {
    fontSize: 14.5,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  syncCallout: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    backgroundColor: SPIRITUAL_COLORS.emeraldTint,
    borderRadius: SPIRITUAL_RADII.callout,
    padding: 16,
  },
  syncText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.emeraldDeepText,
    lineHeight: 20,
  },
  excuseCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 15,
  },
  excuseChip: {
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 22,
    backgroundColor: SPIRITUAL_COLORS.lightChipBg,
    alignItems: "center",
    justifyContent: "center",
  },
  excuseChipText: {
    fontSize: 14,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightChipText,
  },
});

