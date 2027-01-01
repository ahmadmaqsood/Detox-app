/**
 * Screen 11 — Ramadan 2 · Today in Ramadan (`app/ramadanHome.tsx`, Dark `#14123C`)
 * Exact match to RamadanHome.dc.html:
 * - Animated Night Sky & Iftar Countdown Hero (#2B2478, 24 stars, 2 swaying gold lanterns, mosque)
 * - 4 Quick Action Tiles: Meals, Taraweeh, Last ten, Zakat
 * - Today's 6-Item Ramadan Checklist (starts 0 of 6 for new user)
 * - Iftar Dua Card (#FFF1D6)
 * - Fasting Urge Rescue Card (#4A1F2C -> /urgeMode)
 */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LightStatusBar } from "@/components/spiritual/LightStatusBar";
import {
  IconTile,
  RoundIconBtn,
  SpiritualLoadingView,
} from "@/components/spiritual/SpiritualPrimitives";
import { FastingDuaCard } from "@/components/spiritual/FastingDuaCard";
import { RamadanSkyHeroBg } from "@/components/spiritual/figures/RamadanSkyHero";
import { addCalendarDays, todayISO } from "@/lib/dateUtils";
import { scheduleFor } from "@/lib/spiritual/deenDayRules";
import {
  computeRamadanTiming,
  formatReadableDate,
} from "@/lib/spiritual/prayerMath";
import { formatMinutesDuration, isPrayerDone } from "@/lib/spiritual/spiritualCalculations";
import {
  IFTAR_DUA,
  IFTAR_DUA_BEFORE,
  PRAYERS_META,
  RAMADAN_DAILY_CHECKLIST,
  SEHRI_DUA,
} from "@/lib/spiritual/spiritualCatalog";
import {
  getDailyPrayerRecord,
  getDeenSettings,
  getQuranState,
  getRamadanState,
  setRamadanFastDay,
  toggleRamadanChecklistItem,
} from "@/lib/spiritual/spiritualStorage";
import {
  SPIRITUAL_COLORS,
  SPIRITUAL_RADII,
} from "@/lib/spiritual/spiritualTheme";
import type {
  DailyPrayerRecord,
  DeenSettings,
  QuranState,
  RamadanState,
} from "@/lib/spiritual/types";

export default function RamadanHomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [settings, setSettings] = useState<DeenSettings | null>(null);
  const [ramadan, setRamadan] = useState<RamadanState | null>(null);
  const [quran, setQuran] = useState<QuranState | null>(null);
  const [prayers, setPrayers] = useState<DailyPrayerRecord | null>(null);
  const [now, setNow] = useState<Date>(() => new Date());

  const today = todayISO();

  const load = useCallback(async () => {
    const [s, r, q, p] = await Promise.all([
      getDeenSettings(),
      getRamadanState(today),
      getQuranState(),
      getDailyPrayerRecord(today),
    ]);
    setPrayers(p);
    setSettings(s);
    setRamadan(r);
    setQuran(q);
    setNow(new Date());
  }, [today]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  const schedule = useMemo(() => {
    if (!settings) return null;
    return scheduleFor(settings, today);
  }, [settings, today]);

  const tomorrowSchedule = useMemo(() => {
    if (!settings) return null;
    return scheduleFor(settings, addCalendarDays(today, 1));
  }, [settings, today]);

  const timing = useMemo(() => {
    if (!settings || !ramadan) return null;
    return computeRamadanTiming(
      today,
      settings.hijriOffsetDays,
      ramadan.startDateIso ?? settings.ramadanStartIso,
    );
  }, [today, settings, ramadan]);

  if (!settings || !ramadan || !quran || !prayers || !schedule || !tomorrowSchedule || !timing) {
    return <SpiritualLoadingView dark label="Loading Today in Ramadan..." />;
  }

  const dayNum = Math.max(1, Math.min(30, timing.currentRamadanDay || 1));

  // Fasting progress between Fajr (Sehri ends) and Maghrib (Iftar)
  const fajrMs = schedule.times.fajr.getTime();
  const maghribMs = schedule.times.maghrib.getTime();
  const nowMs = now.getTime();
  const isFastingWindow = nowMs >= fajrMs && nowMs < maghribMs;

  let heroLabel = "Iftar in";
  let heroCountdown = "";
  let heroSub = `Maghrib at ${schedule.formatted.maghrib}`;
  let barPct = 0;
  let rightFootLabel = "";

  if (isFastingWindow) {
    const remainingMin = Math.max(1, Math.ceil((maghribMs - nowMs) / 60000));
    const fastedMin = Math.max(0, Math.floor((nowMs - fajrMs) / 60000));
    const totalFastMin = Math.max(1, (maghribMs - fajrMs) / 60000);
    heroLabel = "Iftar in";
    heroCountdown = formatMinutesDuration(remainingMin);
    heroSub = `Maghrib at ${schedule.formatted.maghrib}`;
    barPct = Math.min(100, Math.max(4, Math.round((fastedMin / totalFastMin) * 100)));
    rightFootLabel = `${formatMinutesDuration(fastedMin)} fasted`;
  } else if (nowMs < fajrMs) {
    const minsToSehriEnd = Math.max(1, Math.ceil((fajrMs - nowMs) / 60000));
    heroLabel = "Sehri ends in";
    heroCountdown = formatMinutesDuration(minsToSehriEnd);
    heroSub = `Fajr at ${schedule.formatted.fajr}`;
    barPct = 8;
    rightFootLabel = "Pre-dawn window";
  } else {
    const minsToTomorrowFajr = Math.max(
      1,
      Math.ceil((tomorrowSchedule.times.fajr.getTime() - nowMs) / 60000),
    );
    heroLabel = "Next sehri in";
    heroCountdown = formatMinutesDuration(minsToTomorrowFajr);
    heroSub = `Fajr tomorrow at ${tomorrowSchedule.formatted.fajr}`;
    barPct = 100;
    rightFootLabel = "Fast complete";
  }

  const sirenText =
    settings.sehriSirenEnabled && settings.iftarSirenEnabled
      ? `Rings at ${schedule.formatted.fajr} and ${schedule.formatted.maghrib}`
      : settings.sehriSirenEnabled
        ? `Rings when sehri ends, ${schedule.formatted.fajr}`
        : settings.iftarSirenEnabled
          ? `Rings at iftar, ${schedule.formatted.maghrib}`
          : "Off. Tap to turn it on";

  // The list shows what is really logged; only giving and lights-out are ticked by hand
  const todayChecklist = ramadan.dailyChecklists[today] ?? {};
  const quranTodayPages = quran.pagesByDate[today] ?? 0;
  const begun = PRAYERS_META.filter((p) => schedule.times[p.key].getTime() <= nowMs);
  const prayed = begun.filter((p) => isPrayerDone(prayers, p.key)).length;
  const taraweehRakat = ramadan.taraweehByDate[today] ?? 0;
  const isItemDone = (idx: number) =>
    idx === 0
      ? ramadan.fastDays[dayNum] === 1
      : idx === 1
        ? begun.length > 0 && prayed === begun.length
        : idx === 2
          ? quranTodayPages >= 20
          : idx === 4
            ? taraweehRakat >= ramadan.taraweehTarget
            : Boolean(todayChecklist[idx]);
  const checkedCount = RAMADAN_DAILY_CHECKLIST.filter((_, idx) => isItemDone(idx)).length;

  const quickActions: Array<{
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
    color: string;
    route: string;
  }> = [
    { label: "Meals", icon: "restaurant-outline", color: SPIRITUAL_COLORS.mint, route: "/ramadanMeals" },
    { label: "Taraweeh", icon: "book-outline", color: SPIRITUAL_COLORS.gold, route: "/ramadanTaraweeh" },
    { label: "Last ten", icon: "sparkles-outline", color: SPIRITUAL_COLORS.violetSoft, route: "/ramadanLastTen" },
    { label: "Zakat", icon: "heart-outline", color: SPIRITUAL_COLORS.urgeIconBg, route: "/ramadanZakat" },
  ];

  const handleToggleItem = async (idx: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const screen = { 1: "/deenToday", 2: "/deenQuran", 4: "/ramadanTaraweeh" }[idx];
    if (screen) {
      router.push(screen as any);
      return;
    }
    setRamadan(
      idx === 0
        ? await setRamadanFastDay(dayNum, (prev) => (prev === 1 ? 0 : 1))
        : await toggleRamadanChecklistItem(idx, today),
    );
  };

  return (
    <View style={styles.root}>
      <LightStatusBar />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: Math.max(insets.top, 14) + 10,
            paddingBottom: Math.max(insets.bottom, 16) + 30,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <RoundIconBtn
              icon="chevron-back"
              onPress={() => router.back()}
              dark
              accessibilityLabel="Back to Deen home"
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.dateSub}>{formatReadableDate(today)}</Text>
              <Text style={styles.heroTitle}>Ramadan, day {dayNum}</Text>
            </View>
          </View>
          <RoundIconBtn
            icon="calendar-outline"
            onPress={() => router.push("/ramadanTracker" as any)}
            dark
            accessibilityLabel="My 30 fasts"
          />
        </View>

        {/* Night Sky & Iftar Countdown Hero (#2B2478, 330px) */}
        <View style={styles.skyHero}>
          <RamadanSkyHeroBg />

          <View style={styles.skyCenter}>
            <Text style={styles.skyLabel}>{heroLabel}</Text>
            <Text style={styles.skyBig} numberOfLines={1} adjustsFontSizeToFit>
              {heroCountdown}
            </Text>
            <Text style={styles.skySub}>{heroSub}</Text>
          </View>

          <View style={styles.skyFooter}>
            <View style={styles.skyTrack}>
              <View style={[styles.skyFill, { width: `${barPct}%` }]} />
            </View>
            <View style={styles.skyFootRow}>
              <Text style={styles.skyFootText}>
                Sehri {schedule.formatted.fajr}
              </Text>
              <Text style={styles.skyFootText}>{rightFootLabel}</Text>
            </View>
          </View>
        </View>

        {/* 4 Quick Action Tiles */}
        <View style={styles.quickRow}>
          {quickActions.map((act) => (
            <Pressable
              key={act.label}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                router.push(act.route as any);
              }}
              style={({ pressed }) => [
                styles.quickCol,
                pressed && { opacity: 0.84, transform: [{ scale: 0.96 }] },
              ]}
            >
              <View style={styles.quickTile}>
                <Ionicons name={act.icon} size={24} color={act.color} />
              </View>
              <Text style={styles.quickLabel}>{act.label}</Text>
            </Pressable>
          ))}
        </View>

        {/* Today's Ramadan Checklist Card */}
        <View style={styles.checklistCard}>
          <View style={styles.checklistHead}>
            <Text style={styles.checklistTitle}>Today</Text>
            <Text style={styles.checklistCount}>
              {checkedCount} of {RAMADAN_DAILY_CHECKLIST.length}
            </Text>
          </View>

          {RAMADAN_DAILY_CHECKLIST.map((item, idx) => {
            const done = isItemDone(idx);
            let subtitle = item.subtitle;
            if (idx === 0) {
              subtitle = done ? "Saved in your 30 fasts" : "Tap when you are fasting today";
            } else if (idx === 1) {
              subtitle = begun.length
                ? `${prayed} of ${begun.length} logged`
                : `Fajr is at ${schedule.formatted.fajr}`;
            } else if (idx === 2) {
              const left = Math.max(0, 20 - quranTodayPages);
              subtitle =
                quranTodayPages === 0
                  ? "4 pages after each prayer"
                  : left === 0
                    ? `${quranTodayPages} read — daily juz complete`
                    : `${quranTodayPages} read, ${left} to go`;
            } else if (idx === 4) {
              subtitle = taraweehRakat
                ? `${taraweehRakat} of ${ramadan.taraweehTarget} rakat`
                : `After Isha, ${schedule.formatted.isha}`;
            }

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
                      done && styles.darkCircleDone,
                    ]}
                  >
                    {done ? (
                      <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                    ) : null}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.checkTitle}>{item.title}</Text>
                    <Text style={styles.checkSub}>{subtitle}</Text>
                  </View>
                  {idx === 1 || idx === 2 || idx === 4 ? (
                    <Ionicons name="chevron-forward" size={18} color={SPIRITUAL_COLORS.darkMuted} />
                  ) : null}
                </Pressable>
              </View>
            );
          })}
        </View>

        {/* Duas: the one for the next moment comes first */}
        {(nowMs < fajrMs || nowMs >= maghribMs + 60 * 60_000
          ? [SEHRI_DUA, IFTAR_DUA_BEFORE, IFTAR_DUA]
          : [IFTAR_DUA_BEFORE, IFTAR_DUA, SEHRI_DUA]
        ).map((dua) => (
          <FastingDuaCard key={dua.label} dua={dua} />
        ))}

        {/* Sehri and iftar siren */}
        <Pressable
          onPress={() => router.push("/ramadanMeals" as any)}
          accessibilityRole="button"
          style={({ pressed }) => [styles.sirenCard, pressed && { opacity: 0.9 }]}
        >
          <IconTile icon="volume-high-outline" bg={SPIRITUAL_COLORS.gold} color={SPIRITUAL_COLORS.goldDeepText} />
          <View style={{ flex: 1 }}>
            <Text style={styles.checkTitle}>Sehri and iftar siren</Text>
            <Text style={styles.checkSub}>{sirenText}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={SPIRITUAL_COLORS.darkMuted} />
        </Pressable>

        {/* Fasting Urge Rescue Banner (#4A1F2C -> /urgeMode) */}
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
            router.push("/urgeMode" as any);
          }}
          style={({ pressed }) => [styles.urgeCard, pressed && { opacity: 0.9 }]}
        >
          <IconTile
            icon="shield-outline"
            bg={SPIRITUAL_COLORS.urgeIconBg}
            color={SPIRITUAL_COLORS.urgeIconFg}
          />
          <View style={{ flex: 1 }}>
            <Text style={styles.urgeTitle}>Feeling an urge?</Text>
            <Text style={styles.urgeSub}>
              Fasting plan: wudu, 2 rakat, a slow walk
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={SPIRITUAL_COLORS.urgeSub} />
        </Pressable>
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
    gap: 18,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  dateSub: {
    fontSize: 13,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.darkMuted,
  },
  heroTitle: {
    fontSize: 26,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.white,
    letterSpacing: -0.7,
  },
  skyHero: {
    height: 330,
    borderRadius: SPIRITUAL_RADII.hero,
    backgroundColor: SPIRITUAL_COLORS.darkPanelMid,
    overflow: "hidden",
    justifyContent: "space-between",
    paddingTop: 52,
    paddingBottom: 20,
    paddingHorizontal: 20,
  },
  skyCenter: {
    alignItems: "center",
    gap: 2,
  },
  skyLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: SPIRITUAL_COLORS.darkHeroSub,
  },
  skyBig: {
    alignSelf: "stretch",
    textAlign: "center",
    fontSize: 50,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.white,
    letterSpacing: -1.8,
    lineHeight: 56,
  },
  skySub: {
    fontSize: 14,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.darkHeroSub,
  },
  skyFooter: {
    gap: 10,
  },
  skyTrack: {
    height: 12,
    borderRadius: 6,
    backgroundColor: SPIRITUAL_COLORS.darkGlassTrack,
    overflow: "hidden",
  },
  skyFill: {
    height: "100%",
    borderRadius: 6,
    backgroundColor: SPIRITUAL_COLORS.gold,
  },
  skyFootRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  skyFootText: {
    fontSize: 13,
    fontWeight: "700",
    color: SPIRITUAL_COLORS.white,
  },
  quickRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 10,
  },
  quickCol: {
    flex: 1,
    alignItems: "center",
    gap: 8,
  },
  quickTile: {
    width: 60,
    height: 60,
    borderRadius: SPIRITUAL_RADII.quickTile,
    backgroundColor: SPIRITUAL_COLORS.darkGlass,
    alignItems: "center",
    justifyContent: "center",
  },
  quickLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: SPIRITUAL_COLORS.darkInk,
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
    fontSize: 18,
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
  sirenCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    borderRadius: SPIRITUAL_RADII.card,
    backgroundColor: SPIRITUAL_COLORS.darkGlass,
  },
  urgeCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: SPIRITUAL_COLORS.urgeDarkBg,
    borderRadius: SPIRITUAL_RADII.card,
    padding: 16,
  },
  urgeTitle: {
    fontSize: 15.5,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.white,
  },
  urgeSub: {
    fontSize: 13,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.urgeSub,
    marginTop: 2,
  },
});

