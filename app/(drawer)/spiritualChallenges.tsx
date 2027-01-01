/**
 * Screen 1 — Deen Home (`app/(drawer)/spiritualChallenges.tsx`)
 * Exact redesign replacing legacy spiritualChallenges screen.
 * Connects to all 9 Deen screens & Ramadan mode while starting 100% clean (zero dummy data).
 */

import { Ionicons } from "@expo/vector-icons";
import { type DrawerNavigationProp } from "@react-navigation/drawer";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useNavigation, useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DeenBottomNav } from "@/components/spiritual/DeenBottomNav";
import {
  IconTile,
  RoundIconBtn,
  SectionTitleRow,
  SpiritualButton,
  SpiritualCard,
  SpiritualLoadingView,
} from "@/components/spiritual/SpiritualPrimitives";
import {
  getPrayerHeroTheme,
  PrayerTimeSceneBg,
} from "@/components/spiritual/figures/PrayerTimeSceneHero";
import { useLiveSync } from "@/lib/liveSync";
import { addCalendarDays, todayISO } from "@/lib/dateUtils";
import { scheduleFor } from "@/lib/spiritual/deenDayRules";
import { followMyLocation } from "@/lib/spiritual/deenLocation";
import {
  computeRamadanTiming,
  formatReadableDate,
  formatTime12h,
  getActivePrayerWindow,
  gregorianToHijri,
  prayerDayIso,
} from "@/lib/spiritual/prayerMath";
import {
  computeAdhkarSummary,
  computeMakeupFastsSummary,
  computeTasbihView,
  countPrayersDone,
  formatMinutesDuration,
  isPrayerDone,
} from "@/lib/spiritual/spiritualCalculations";
import {
  getDailyAyahForDate,
  PRAYER_MAP,
  PRAYERS_META,
} from "@/lib/spiritual/spiritualCatalog";
import { rebuildSpiritualNotifications } from "@/lib/spiritual/spiritualNotifications";
import {
  getDailyPrayerRecord,
  hydrateSpiritualFromCloudIfEmpty,
  loadSpiritualBundle,
  removePrayerLogEntry,
  savePrayerLogEntry,
} from "@/lib/spiritual/spiritualStorage";
import {
  ARABIC_FONT_FAMILY,
  SPIRITUAL_CARD_SHADOW,
  SPIRITUAL_COLORS,
  SPIRITUAL_RADII,
} from "@/lib/spiritual/spiritualTheme";
import type { PrayerName, SpiritualBundle } from "@/lib/spiritual/types";

export default function DeenHomeScreen() {
  const router = useRouter();
  const navigation = useNavigation<DrawerNavigationProp<any>>();
  const insets = useSafeAreaInsets();

  const [bundle, setBundle] = useState<SpiritualBundle | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [now, setNow] = useState<Date>(() => new Date());

  const today = todayISO();

  const load = useCallback(async () => {
    await hydrateSpiritualFromCloudIfEmpty();
    const data = await loadSpiritualBundle(today);
    setBundle(data);
    setNow(new Date());
    // Prayer times follow the phone when "Use my location" is on
    if (await followMyLocation()) {
      setBundle(await loadSpiritualBundle(today));
      void rebuildSpiritualNotifications();
    }
  }, [today]);

  useLiveSync("deen", load);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  // Refresh live countdown every 30s
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const schedule = useMemo(() => {
    if (!bundle) return null;
    const s = bundle.settings;
    return scheduleFor(s, today);
  }, [bundle, today]);

  const tomorrowSchedule = useMemo(() => {
    if (!bundle) return null;
    const s = bundle.settings;
    return scheduleFor(s, addCalendarDays(today, 1));
  }, [bundle, today]);

  // Between midnight and Fajr the open prayers are still yesterday's, so Isha is logged there
  const prayerDay = schedule ? prayerDayIso(schedule, now) : today;
  const loadedPrayerDay = bundle?.todayPrayers.date;
  useEffect(() => {
    if (!loadedPrayerDay || loadedPrayerDay === prayerDay) return;
    let active = true;
    void getDailyPrayerRecord(prayerDay).then((todayPrayers) => {
      if (active) setBundle((prev) => (prev ? { ...prev, todayPrayers } : prev));
    });
    return () => {
      active = false;
    };
  }, [prayerDay, loadedPrayerDay]);

  const activeWindow = useMemo(() => {
    if (!schedule || !tomorrowSchedule) return null;
    return getActivePrayerWindow(schedule, tomorrowSchedule, now);
  }, [schedule, tomorrowSchedule, now]);

  const hijri = useMemo(
    () => gregorianToHijri(today, bundle?.settings.hijriOffsetDays ?? 0),
    [today, bundle?.settings.hijriOffsetDays],
  );

  const ramadanTiming = useMemo(
    () =>
      computeRamadanTiming(
        today,
        bundle?.settings.hijriOffsetDays ?? 0,
        bundle?.ramadan.startDateIso ?? bundle?.settings.ramadanStartIso ?? null,
      ),
    [
      today,
      bundle?.settings.hijriOffsetDays,
      bundle?.ramadan.startDateIso,
      bundle?.settings.ramadanStartIso,
    ],
  );

  const dailyAyah = useMemo(() => getDailyAyahForDate(today), [today]);

  if (!bundle || !schedule || !activeWindow || loadedPrayerDay !== prayerDay) {
    return <SpiritualLoadingView label="Preparing today's prayer times..." />;
  }

  const currentPrayerKey = activeWindow.currentPrayer;
  const scenePrayer = activeWindow.scenePrayer;
  const heroTheme = getPrayerHeroTheme(scenePrayer);
  const currentPrayerMeta = PRAYER_MAP[currentPrayerKey];
  const nextPrayerMeta = PRAYER_MAP[activeWindow.nextPrayer];
  const currentLogged = isPrayerDone(bundle.todayPrayers, currentPrayerKey);
  const prayersDone = countPrayersDone(bundle.todayPrayers);

  const windowEndFormatted = formatTime12h(activeWindow.windowEndTime);

  const heroTopLabel = activeWindow.isBetweenSunriseAndDhuhr
    ? `${nextPrayerMeta.label} in`
    : currentLogged
      ? `${nextPrayerMeta.label} in`
      : `${currentPrayerMeta.label} ends in`;

  const heroSubLabel = activeWindow.isBetweenSunriseAndDhuhr
    ? `Dhuhr is at ${schedule.formatted.dhuhr}`
    : currentLogged
      ? `${currentPrayerMeta.label} is logged. Next adhan ${windowEndFormatted}`
      : `${activeWindow.endLabel} is at ${windowEndFormatted}`;

  const quickTogglePrayer = async (prayer: PrayerName) => {
    const alreadyDone = isPrayerDone(bundle.todayPrayers, prayer);
    Haptics.impactAsync(
      alreadyDone
        ? Haptics.ImpactFeedbackStyle.Light
        : Haptics.ImpactFeedbackStyle.Medium,
    ).catch(() => { });

    let updatedRecord;
    if (alreadyDone) {
      updatedRecord = await removePrayerLogEntry(prayerDay, prayer);
    } else {
      const meta = PRAYER_MAP[prayer];
      const isQasr = bundle.settings.travelModeEnabled && meta.canShorten;
      updatedRecord = await savePrayerLogEntry(prayerDay, {
        prayer,
        status: "on_time",
        sunnahBefore: false,
        sunnahBeforeRakat: 0,
        fardRakat: isQasr ? meta.qasrRakat : meta.fardRakat,
        isQasr,
        loggedAt: Date.now(),
      });
    }
    setBundle((prev) => (prev ? { ...prev, todayPrayers: updatedRecord } : prev));
    void rebuildSpiritualNotifications();
  };

  // Worship 2x2 metrics (real user data, zero fake defaults)
  const quranToday = bundle.quran.pagesByDate[today] ?? 0;
  const quranGoal = Math.max(1, bundle.quran.dailyPageGoal || 9);
  const quranPct = Math.min(100, Math.round((quranToday / quranGoal) * 100));

  const adhkarHour = now.getHours();
  const adhkarPeriod =
    adhkarHour >= 4 && adhkarHour < 13
      ? "morning"
      : adhkarHour >= 13 && adhkarHour < 21
        ? "evening"
        : "sleep";
  const adhkarTitle =
    adhkarPeriod === "morning"
      ? "Morning adhkar"
      : adhkarPeriod === "evening"
        ? "Evening adhkar"
        : "Sleep adhkar";
  const adhkarSummary = computeAdhkarSummary(bundle.adhkarToday, adhkarPeriod);

  const tasbihView = computeTasbihView(bundle.tasbih);
  const makeupSummary = computeMakeupFastsSummary(bundle.fasting);

  const inRamadan = ramadanTiming.isCurrentlyRamadan && !bundle.ramadan.finished;

  const currentIdx = PRAYERS_META.findIndex((p) => p.key === currentPrayerKey);

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: Math.max(insets.top, 14) + 10 },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={SPIRITUAL_COLORS.violet}
          />
        }
      >
        {/* Top Header */}
        <Animated.View entering={FadeIn.duration(260)} style={styles.topHeader}>
          <View style={styles.headerLeft}>
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { });
                navigation.openDrawer();
              }}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Open navigation menu"
              style={styles.menuChip}
            >
              <Ionicons name="menu" size={20} color={SPIRITUAL_COLORS.lightInk} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={styles.dateSub}>
                {formatReadableDate(today)} · {hijri.formatted}
              </Text>
              <Text style={styles.heroTitle}>Deen</Text>
            </View>
          </View>

          <View style={styles.headerActions}>
            <RoundIconBtn
              icon="compass-outline"
              onPress={() => router.push("/deenQibla" as any)}
              accessibilityLabel="Open Qibla compass"
            />
            <RoundIconBtn
              icon="options-outline"
              onPress={() => router.push("/deenSetup" as any)}
              accessibilityLabel="Open Deen settings"
            />
          </View>
        </Animated.View>

        {/* Excused day gentle notice (if toggled ON in Settings) */}
        {bundle.settings.excusedDaysEnabled ? (
          <Pressable
            onPress={() => router.push("/deenSetup" as any)}
            style={styles.excusedBanner}
          >
            <Ionicons
              name="heart-outline"
              size={18}
              color={SPIRITUAL_COLORS.goldText}
            />
            <Text style={styles.excusedBannerText}>
              Excused days are on. Reminders are paused and Namaz is out of your habit score.
            </Text>
          </Pressable>
        ) : null}

        {/* Dynamic Prayer-Time Mosque Hero Card (Fajr / Dhuhr / Asr / Maghrib / Isha) */}
        <Animated.View
          entering={FadeInDown.duration(300)}
          style={[styles.solarHero, { backgroundColor: heroTheme.fallbackBg }]}
        >
          <PrayerTimeSceneBg prayer={scenePrayer} />

          <View style={styles.solarCenter}>
            <Text style={[styles.solarLabel, { color: heroTheme.labelColor }]}>
              {heroTopLabel}
            </Text>
            <Text style={[styles.solarBig, { color: heroTheme.bigColor }]}>
              {formatMinutesDuration(activeWindow.minutesRemaining)}
            </Text>
            <Text style={[styles.solarSub, { color: heroTheme.subColor }]}>
              {heroSubLabel}
            </Text>
          </View>

          <View style={styles.solarCtaWrap}>
            <SpiritualButton
              label={
                currentLogged
                  ? `${currentPrayerMeta.label} prayed. Tap to undo`
                  : `I prayed ${currentPrayerMeta.label}`
              }
              variant={heroTheme.ctaVariant}
              onPress={() => void quickTogglePrayer(currentPrayerKey)}
            />
          </View>
        </Animated.View>

        {/* Today's Prayers 5-Dot Card */}
        <Animated.View entering={FadeInDown.delay(50).duration(300)}>
          <SpiritualCard style={styles.prayersCard}>
            <View style={styles.prayersHeader}>
              <Text style={styles.prayersTitle}>{prayerDay === today ? "Today's prayers" : "Last night's prayers"}</Text>
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => { });
                  router.push("/deenToday" as any);
                }}
                hitSlop={8}
                style={styles.detailsLink}
              >
                <Text style={styles.detailsText}>{prayersDone} of 5, details</Text>
                <Ionicons
                  name="chevron-forward"
                  size={15}
                  color={SPIRITUAL_COLORS.lightMuted}
                />
              </Pressable>
            </View>

            <View style={styles.prayerRow}>
              {PRAYERS_META.map((meta, idx) => {
                const done = isPrayerDone(bundle.todayPrayers, meta.key);
                const missed = bundle.todayPrayers.prayers[meta.key]?.status === "missed";
                const prayerTime = schedule.times[meta.key];
                const isFuture =
                  prayerDay === today && prayerTime.getTime() > now.getTime() && !done;
                const isCurrent = meta.key === currentPrayerKey && !isFuture;

                return (
                  <Pressable
                    key={meta.key}
                    onPress={() => {
                      if (isFuture) {
                        Haptics.selectionAsync().catch(() => { });
                        return;
                      }
                      void quickTogglePrayer(meta.key);
                    }}
                    onLongPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { });
                      router.push(`/deenPrayerLog?prayer=${meta.key}` as any);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`${meta.label} at ${schedule.formatted[meta.key]}${done ? ", prayed" : ""}`}
                    style={styles.prayerCol}
                  >
                    <View
                      style={[
                        styles.prayerDot,
                        done && styles.prayerDotDone,
                        !done && missed && styles.prayerDotMissed,
                        !done && !missed && isCurrent && styles.prayerDotCurrent,
                        !done && !missed && !isCurrent && !isFuture && styles.prayerDotPastPending,
                        !done && isFuture && styles.prayerDotFuture,
                      ]}
                    >
                      {done ? (
                        <Ionicons name="checkmark" size={20} color="#FFFFFF" />
                      ) : missed ? (
                        <Ionicons name="close" size={18} color={SPIRITUAL_COLORS.coral} />
                      ) : null}
                    </View>
                    <Text
                      style={[
                        styles.prayerName,
                        idx === currentIdx && { color: SPIRITUAL_COLORS.lightInk },
                      ]}
                    >
                      {meta.label}
                    </Text>
                    <Text style={styles.prayerTime}>
                      {schedule.formattedShort[meta.key]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </SpiritualCard>
        </Animated.View>

        {/* Your worship today — 2x2 Grid */}
        <Animated.View entering={FadeInDown.delay(100).duration(300)} style={styles.sectionGap}>
          <SectionTitleRow title="Your worship today" />

          <View style={styles.grid}>
            {/* 1. Quran */}
            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => { });
                router.push("/deenQuran" as any);
              }}
              style={({ pressed }) => [styles.gridCard, pressed && styles.cardPressed]}
            >
              <IconTile
                icon="book-outline"
                bg={SPIRITUAL_COLORS.emeraldTint}
                color={SPIRITUAL_COLORS.emeraldIcon}
              />
              <View style={styles.gridCopy}>
                <Text style={styles.gridTitle}>Quran</Text>
                <Text style={styles.gridSub}>
                  {quranToday === 0
                    ? `0 of ${quranGoal} pages`
                    : `${quranToday} of ${quranGoal} pages`}
                </Text>
              </View>
              <View style={styles.miniTrack}>
                <View
                  style={[
                    styles.miniFill,
                    {
                      width: `${quranPct}%`,
                      backgroundColor: SPIRITUAL_COLORS.emerald,
                    },
                  ]}
                />
              </View>
            </Pressable>

            {/* 2. Adhkar */}
            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => { });
                router.push(`/deenAdhkar?period=${adhkarPeriod}` as any);
              }}
              style={({ pressed }) => [styles.gridCard, pressed && styles.cardPressed]}
            >
              <IconTile
                icon={
                  adhkarPeriod === "morning"
                    ? "sunny-outline"
                    : adhkarPeriod === "evening"
                      ? "partly-sunny-outline"
                      : "moon-outline"
                }
                bg={SPIRITUAL_COLORS.goldTint}
                color={SPIRITUAL_COLORS.goldIcon}
              />
              <View style={styles.gridCopy}>
                <Text numberOfLines={1} style={styles.gridTitle}>
                  {adhkarTitle}
                </Text>
                <Text style={styles.gridSub}>
                  {adhkarSummary.doneCount} of {adhkarSummary.totalCount} done
                </Text>
              </View>
              <View style={styles.miniTrack}>
                <View
                  style={[
                    styles.miniFill,
                    {
                      width: `${adhkarSummary.pct}%`,
                      backgroundColor: SPIRITUAL_COLORS.goldDark,
                    },
                  ]}
                />
              </View>
            </Pressable>

            {/* 3. Tasbih */}
            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => { });
                router.push("/deenTasbih" as any);
              }}
              style={({ pressed }) => [styles.gridCard, pressed && styles.cardPressed]}
            >
              <IconTile
                icon="radio-button-on-outline"
                bg={SPIRITUAL_COLORS.violetTint}
                color={SPIRITUAL_COLORS.violet}
              />
              <View style={styles.gridCopy}>
                <Text style={styles.gridTitle}>Tasbih</Text>
                <Text style={styles.gridSub}>{tasbihView.total} of 100</Text>
              </View>
              <View style={styles.miniTrack}>
                <View
                  style={[
                    styles.miniFill,
                    {
                      width: `${Math.min(100, tasbihView.total)}%`,
                      backgroundColor: SPIRITUAL_COLORS.violet,
                    },
                  ]}
                />
              </View>
            </Pressable>

            {/* 4. Fasting */}
            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => { });
                router.push("/deenRamadan" as any);
              }}
              style={({ pressed }) => [styles.gridCard, pressed && styles.cardPressed]}
            >
              <IconTile
                icon="moon-outline"
                bg={SPIRITUAL_COLORS.blueTint}
                color={SPIRITUAL_COLORS.blueIcon}
              />
              <View style={styles.gridCopy}>
                <Text style={styles.gridTitle}>Fasting</Text>
                <Text numberOfLines={1} style={styles.gridSub}>
                  {makeupSummary.remaining > 0
                    ? `${makeupSummary.remaining} fast${makeupSummary.remaining === 1 ? "" : "s"} to make up`
                    : inRamadan
                      ? `Ramadan day ${Math.max(1, ramadanTiming.currentRamadanDay)}`
                      : "Plan & track fasts"}
                </Text>
              </View>
              <View style={styles.miniTrack}>
                <View
                  style={[
                    styles.miniFill,
                    {
                      width: `${makeupSummary.total > 0 ? makeupSummary.pct : 0}%`,
                      backgroundColor: SPIRITUAL_COLORS.blue,
                    },
                  ]}
                />
              </View>
            </Pressable>
          </View>
        </Animated.View>

        {/* Ramadan Countdown / Active Mode Banner (#1B1850) */}
        <Animated.View entering={FadeInDown.delay(140).duration(300)}>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => { });
              router.push((inRamadan ? "/ramadanHome" : "/ramadanPlan") as any);
            }}
            style={({ pressed }) => [styles.ramadanBanner, pressed && styles.cardPressed]}
          >
            <IconTile
              icon="moon"
              bg={SPIRITUAL_COLORS.gold}
              color={SPIRITUAL_COLORS.goldText}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.ramadanTitle}>
                {inRamadan
                  ? `Ramadan, day ${Math.max(1, ramadanTiming.currentRamadanDay)}`
                  : `${ramadanTiming.daysUntilRamadan} day${ramadanTiming.daysUntilRamadan === 1 ? "" : "s"} to Ramadan`}
              </Text>
              <Text style={styles.ramadanSub}>
                {inRamadan
                  ? "Open today's fast, taraweeh & checklist"
                  : "Your 6-week plan is ready"}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={SPIRITUAL_COLORS.indigoBannerSub} />
          </Pressable>
        </Animated.View>

        {/* Daily Ayah Card (#E1F6EC) */}
        <Animated.View entering={FadeInDown.delay(180).duration(300)} style={styles.ayahCard}>
          <Text style={styles.ayahArabic}>{dailyAyah.arabic}</Text>
          <Text style={styles.ayahEnglish}>{dailyAyah.english}</Text>
          <Text style={styles.ayahRef}>{dailyAyah.ref}</Text>
        </Animated.View>
      </ScrollView>

      <DeenBottomNav />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: SPIRITUAL_COLORS.lightBg,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 120,
    gap: 16,
  },
  topHeader: {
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
  menuChip: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: SPIRITUAL_COLORS.white,
    alignItems: "center",
    justifyContent: "center",
    ...SPIRITUAL_CARD_SHADOW,
  },
  dateSub: {
    fontSize: 12.5,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.lightMuted,
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: -0.8,
    color: SPIRITUAL_COLORS.lightInk,
    marginTop: 1,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  excusedBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: SPIRITUAL_COLORS.goldTint,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  excusedBannerText: {
    flex: 1,
    fontSize: 13,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.goldText,
    lineHeight: 18,
  },
  solarHero: {
    height: 356,
    borderRadius: SPIRITUAL_RADII.hero,
    backgroundColor: SPIRITUAL_COLORS.solarSky,
    overflow: "hidden",
    justifyContent: "space-between",
    paddingTop: 28,
    paddingBottom: 18,
    paddingHorizontal: 18,
  },
  solarCenter: {
    alignItems: "center",
    gap: 1,
  },
  solarLabel: {
    fontSize: 13.5,
    fontWeight: "700",
    color: SPIRITUAL_COLORS.darkHeroSub,
  },
  solarBig: {
    fontSize: 42,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.white,
    letterSpacing: -1.5,
    lineHeight: 48,
  },
  solarSub: {
    fontSize: 13,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.darkHeroSub,
    textAlign: "center",
  },
  solarCtaWrap: {
    width: "100%",
  },
  prayersCard: {
    paddingHorizontal: 14,
    paddingTop: 16,
    paddingBottom: 14,
    gap: 14,
  },
  prayersHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 4,
  },
  prayersTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  detailsLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  detailsText: {
    fontSize: 13,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.lightMuted,
  },
  prayerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  prayerCol: {
    flex: 1,
    alignItems: "center",
    gap: 6,
  },
  prayerDot: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  prayerDotDone: {
    backgroundColor: SPIRITUAL_COLORS.emerald,
  },
  prayerDotCurrent: {
    borderWidth: 3,
    borderColor: SPIRITUAL_COLORS.violet,
    backgroundColor: SPIRITUAL_COLORS.white,
  },
  prayerDotPastPending: {
    borderWidth: 2,
    borderColor: SPIRITUAL_COLORS.lightRingIdle,
    backgroundColor: SPIRITUAL_COLORS.white,
  },
  prayerDotMissed: {
    borderWidth: 2,
    borderColor: SPIRITUAL_COLORS.coralBorder,
    backgroundColor: SPIRITUAL_COLORS.coralTint,
  },
  prayerDotFuture: {
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: SPIRITUAL_COLORS.lightRingDashed,
    backgroundColor: "transparent",
  },
  prayerName: {
    fontSize: 13,
    fontWeight: "700",
    color: SPIRITUAL_COLORS.lightInk,
  },
  prayerTime: {
    fontSize: 12,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.lightMuted,
    marginTop: -3,
  },
  sectionGap: {
    gap: 12,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  gridCard: {
    width: "48%",
    flexGrow: 1,
    backgroundColor: SPIRITUAL_COLORS.white,
    borderRadius: SPIRITUAL_RADII.card,
    padding: 14,
    gap: 12,
    ...SPIRITUAL_CARD_SHADOW,
  },
  cardPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
  gridCopy: {
    gap: 2,
  },
  gridTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  gridSub: {
    fontSize: 12.5,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.lightMuted,
  },
  miniTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: SPIRITUAL_COLORS.lightTrack,
    overflow: "hidden",
  },
  miniFill: {
    height: "100%",
    borderRadius: 4,
  },
  ramadanBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: SPIRITUAL_COLORS.indigoBanner,
    borderRadius: SPIRITUAL_RADII.card,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  ramadanTitle: {
    fontSize: 15.5,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.white,
  },
  ramadanSub: {
    fontSize: 13,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.indigoBannerSub,
    marginTop: 2,
  },
  ayahCard: {
    backgroundColor: SPIRITUAL_COLORS.emeraldTint,
    borderRadius: SPIRITUAL_RADII.card,
    paddingVertical: 20,
    paddingHorizontal: 20,
    alignItems: "center",
    gap: 8,
  },
  ayahArabic: {
    fontSize: 25,
    lineHeight: 42,
    fontFamily: ARABIC_FONT_FAMILY,
    color: SPIRITUAL_COLORS.emeraldDeepText,
    textAlign: "center",
    writingDirection: "rtl",
  },
  ayahEnglish: {
    fontSize: 14,
    fontWeight: "700",
    color: SPIRITUAL_COLORS.emeraldDeepText,
    textAlign: "center",
    lineHeight: 20,
  },
  ayahRef: {
    fontSize: 12,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.emeraldRefText,
  },
});
