/**
 * Screen 10 — Ramadan 1 · 6-week plan (`app/ramadanPlan.tsx`, Light `#F1F3F8`)
 * Exact match to RamadanPlan.dc.html:
 * - Indigo Hero (#1B1850) + CrescentMoonSvg + progress bar (0 of 18 initially)
 * - 6 single-open accordion week cards with dynamic calendar date ranges
 * - "Moon sighted?" CTA card confirming Ramadan mode & opening Ramadan Home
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
import { CrescentMoonSvg } from "@/components/spiritual/figures/RamadanSkyHero";
import { addCalendarDays, todayISO } from "@/lib/dateUtils";
import { scheduleFor } from "@/lib/spiritual/deenDayRules";
import {
  computeRamadanTiming,
  formatReadableDate,
  formatShortDayMonth,
} from "@/lib/spiritual/prayerMath";
import { computeRamadanPlanProgress } from "@/lib/spiritual/spiritualCalculations";
import { RAMADAN_6_WEEK_PLAN } from "@/lib/spiritual/spiritualCatalog";
import { rebuildSpiritualNotifications } from "@/lib/spiritual/spiritualNotifications";
import {
  getDeenSettings,
  getRamadanPlanState,
  toggleRamadanPlanStep,
  updateDeenSettings,
  updateRamadanState,
} from "@/lib/spiritual/spiritualStorage";
import {
  SPIRITUAL_COLORS,
  SPIRITUAL_RADII,
} from "@/lib/spiritual/spiritualTheme";
import type { DeenSettings, RamadanPlanState } from "@/lib/spiritual/types";

export default function RamadanPlanScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [settings, setSettings] = useState<DeenSettings | null>(null);
  const [plan, setPlan] = useState<RamadanPlanState | null>(null);
  const [openWeek, setOpenWeek] = useState<number>(0);

  const today = todayISO();

  const load = useCallback(async () => {
    const [s, p] = await Promise.all([
      getDeenSettings(),
      getRamadanPlanState(today),
    ]);
    setSettings(s);
    setPlan(p);
  }, [today]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const timing = useMemo(() => {
    if (!settings) return null;
    return computeRamadanTiming(
      today,
      settings.hijriOffsetDays,
      settings.ramadanStartIso,
    );
  }, [today, settings]);

  if (!settings || !plan || !timing) {
    return <SpiritualLoadingView label="Loading 6-week Ramadan plan..." />;
  }

  const progress = computeRamadanPlanProgress(plan.completedStepKeys);

  const handleToggleStep = async (weekIdx: number, stepIdx: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const next = await toggleRamadanPlanStep(weekIdx, stepIdx);
    setPlan(next);
  };

  const handleMoonSighted = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    if (timing.daysUntilRamadan > 3) {
      Alert.alert(
        "Not yet",
        `Ramadan is about ${timing.daysUntilRamadan} days away. Come back here when the moon is sighted.`,
      );
      return;
    }
    Alert.alert(
      "Start Ramadan mode?",
      "Confirming the moon switches your Deen hub into Ramadan mode with Iftar countdown, 30 fasts, Taraweeh, and Sehri schedule.",
      [
        { text: "Not yet", style: "cancel" },
        {
          text: "Start Ramadan mode",
          onPress: async () => {
            // The moon is seen after Maghrib, and the first fast is the next day
            const afterMaghrib = new Date() >= scheduleFor(settings, today).times.maghrib;
            const firstFast = afterMaghrib ? addCalendarDays(today, 1) : today;
            await updateDeenSettings({
              ramadanModeEnabled: true,
              ramadanStartIso: firstFast,
            });
            await updateRamadanState({
              moonConfirmed: true,
              finished: false,
              startDateIso: firstFast,
            });
            void rebuildSpiritualNotifications();
            router.push("/ramadanHome" as any);
          },
        },
      ],
    );
  };

  return (
    <View style={styles.root}>
      <SpiritualScreenHeader title="Ready for Ramadan" onBack={() => router.back()} />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + 28 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Progress Hero Card (#1B1850) */}
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={styles.heroBig}>
                {timing.isCurrentlyRamadan
                  ? `Day ${timing.currentRamadanDay}`
                  : `${timing.daysUntilRamadan} days`}
              </Text>
              <Text style={styles.heroSub}>
                {timing.isCurrentlyRamadan
                  ? "Ramadan has begun — keep going strong"
                  : `First fast around ${formatReadableDate(timing.expectedStartIso)}`}
              </Text>
            </View>
            <CrescentMoonSvg width={66} height={74} compact />
          </View>

          <View style={styles.heroTrack}>
            <View
              style={[
                styles.heroFill,
                { width: `${Math.max(progress.done > 0 ? 6 : 0, progress.pct)}%` },
              ]}
            />
          </View>
          <Text style={styles.heroProgressLabel}>
            {progress.done} of {progress.total} steps done
          </Text>
        </View>

        {/* 6 Expandable Accordion Week Cards */}
        <View style={styles.weeksList}>
          {RAMADAN_6_WEEK_PLAN.map((week, wIdx) => {
            const isOpen = openWeek === wIdx;
            const weekDone = week.steps.filter(
              (_, sIdx) => plan.completedStepKeys[`${wIdx}-${sIdx}`],
            ).length;
            const allDone = weekDone === week.steps.length;

            // Compute dynamic date window working 6 weeks back from expectedStartIso
            const weekStartIso = addCalendarDays(
              timing.expectedStartIso,
              -(6 - wIdx) * 7,
            );
            const weekEndIso = addCalendarDays(weekStartIso, 6);
            const rangeText = `${formatShortDayMonth(weekStartIso)} to ${formatShortDayMonth(weekEndIso)}`;

            const badgeBg = allDone
              ? SPIRITUAL_COLORS.emerald
              : isOpen
                ? SPIRITUAL_COLORS.violet
                : SPIRITUAL_COLORS.violetTint;
            const badgeFg =
              allDone || isOpen ? SPIRITUAL_COLORS.white : SPIRITUAL_COLORS.violet;

            return (
              <SpiritualCard key={week.weekNumber} style={styles.weekCard}>
                <Pressable
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setOpenWeek(isOpen ? -1 : wIdx);
                  }}
                  style={styles.weekHead}
                >
                  <View style={[styles.weekBadge, { backgroundColor: badgeBg }]}>
                    {allDone ? (
                      <Ionicons name="checkmark" size={20} color="#FFFFFF" />
                    ) : (
                      <Text style={[styles.weekBadgeText, { color: badgeFg }]}>
                        {week.weekNumber}
                      </Text>
                    )}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.weekTitle}>{week.title}</Text>
                    <Text style={styles.weekRange}>{rangeText}</Text>
                  </View>
                  <Text style={styles.weekCount}>
                    {weekDone}/{week.steps.length}
                  </Text>
                </Pressable>

                {isOpen ? (
                  <View style={styles.stepsWrap}>
                    {week.steps.map((step, sIdx) => {
                      const checked = Boolean(
                        plan.completedStepKeys[`${wIdx}-${sIdx}`],
                      );
                      return (
                        <View key={step.title}>
                          <View style={styles.divider} />
                          <Pressable
                            onPress={() => void handleToggleStep(wIdx, sIdx)}
                            style={styles.stepRow}
                          >
                            <View
                              style={[
                                styles.checkCircle,
                                checked && styles.checkCircleDone,
                              ]}
                            >
                              {checked ? (
                                <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                              ) : null}
                            </View>
                            <View style={{ flex: 1 }}>
                              <Text style={styles.stepTitle}>{step.title}</Text>
                              <Text style={styles.stepSub}>{step.subtitle}</Text>
                            </View>
                            {step.route ? (
                              <Pressable
                                onPress={() => router.push(step.route as any)}
                                hitSlop={12}
                                accessibilityRole="button"
                                accessibilityLabel={`Open: ${step.title}`}
                              >
                                <Ionicons name="chevron-forward" size={20} color={SPIRITUAL_COLORS.violet} />
                              </Pressable>
                            ) : null}
                          </Pressable>
                        </View>
                      );
                    })}
                  </View>
                ) : null}
              </SpiritualCard>
            );
          })}
        </View>

        {/* Moon Sighting CTA Card (#EAE7FF) */}
        <Pressable
          onPress={handleMoonSighted}
          style={({ pressed }) => [styles.moonCard, pressed && { opacity: 0.9 }]}
        >
          <IconTile
            icon="moon"
            bg={SPIRITUAL_COLORS.violet}
            color="#FFFFFF"
          />
          <View style={{ flex: 1 }}>
            <Text style={styles.moonTitle}>Moon sighted?</Text>
            <Text style={styles.moonSub}>
              Tap on the night to start Ramadan mode
            </Text>
          </View>
          <Ionicons
            name="chevron-forward"
            size={18}
            color={SPIRITUAL_COLORS.violetDeepText}
          />
        </Pressable>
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
    backgroundColor: SPIRITUAL_COLORS.indigoBanner,
    borderRadius: SPIRITUAL_RADII.hero,
    paddingVertical: 20,
    paddingHorizontal: 22,
    gap: 12,
  },
  heroTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  heroBig: {
    fontSize: 44,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.white,
    letterSpacing: -1.6,
    lineHeight: 48,
  },
  heroSub: {
    fontSize: 13.5,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.indigoBannerSub,
  },
  heroTrack: {
    height: 10,
    borderRadius: 5,
    backgroundColor: "rgba(255,255,255,0.20)",
    overflow: "hidden",
  },
  heroFill: {
    height: "100%",
    borderRadius: 5,
    backgroundColor: SPIRITUAL_COLORS.mint,
  },
  heroProgressLabel: {
    fontSize: 13.5,
    fontWeight: "700",
    color: SPIRITUAL_COLORS.white,
  },
  weeksList: {
    gap: 12,
  },
  weekCard: {
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  weekHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
  },
  weekBadge: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  weekBadgeText: {
    fontSize: 16,
    fontWeight: "800",
  },
  weekTitle: {
    fontSize: 15.5,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  weekRange: {
    fontSize: 13,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.lightMuted,
    marginTop: 1,
  },
  weekCount: {
    fontSize: 14,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightMuted,
  },
  stepsWrap: {
    marginTop: 12,
  },
  divider: {
    height: 1,
    backgroundColor: SPIRITUAL_COLORS.lightDivider,
  },
  stepRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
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
  stepTitle: {
    fontSize: 14.5,
    fontWeight: "700",
    color: SPIRITUAL_COLORS.lightInk,
  },
  stepSub: {
    fontSize: 12.5,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.lightMuted,
    marginTop: 2,
  },
  moonCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: SPIRITUAL_COLORS.violetTint,
    borderRadius: SPIRITUAL_RADII.card,
    padding: 16,
  },
  moonTitle: {
    fontSize: 15.5,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.violetDeepText,
  },
  moonSub: {
    fontSize: 13,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.violetDeepText,
    opacity: 0.85,
    marginTop: 2,
  },
});

