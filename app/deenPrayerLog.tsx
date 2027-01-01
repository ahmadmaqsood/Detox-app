/**
 * Screen 2 — Deen 2 · Log a prayer (`app/deenPrayerLog.tsx`)
 * Exact match to DeenPrayerLog.dc.html:
 * - 4 radio cards (In jamaat, On time alone, Made up later, Missed it)
 * - Rakat card (Sunnah before toggle, Fard / Qasr shortened for travel, I'm travelling toggle)
 * - Two rakat step-by-step guide card
 * - Dynamic Qaza make-up banner
 * - Sticky violet Save button
 */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  IconTile,
  SectionTitleRow,
  SpiritualButton,
  SpiritualCard,
  SpiritualLoadingView,
  SpiritualScreenHeader,
  SpiritualToggle,
} from "@/components/spiritual/SpiritualPrimitives";
import { addCalendarDays, todayISO } from "@/lib/dateUtils";
import { scheduleFor } from "@/lib/spiritual/deenDayRules";
import { getActivePrayerWindow, prayerDayIso } from "@/lib/spiritual/prayerMath";
import {
  computeTotalRakat,
  countQazaBacklog,
} from "@/lib/spiritual/spiritualCalculations";
import { PRAYER_MAP, PRAYERS_META } from "@/lib/spiritual/spiritualCatalog";
import { rebuildSpiritualNotifications } from "@/lib/spiritual/spiritualNotifications";
import {
  getDailyPrayerRecord,
  getDeenSettings,
  getRecentPrayerRecords,
  makeUpOldestPrayer,
  savePrayerLogEntry,
  updateDeenSettings,
} from "@/lib/spiritual/spiritualStorage";
import {
  SPIRITUAL_BTN_SHADOW,
  SPIRITUAL_CARD_SHADOW,
  SPIRITUAL_COLORS,
  SPIRITUAL_RADII,
} from "@/lib/spiritual/spiritualTheme";
import type {
  DailyPrayerRecord,
  DeenSettings,
  PrayerName,
  PrayerStatus,
} from "@/lib/spiritual/types";

const STATUS_OPTIONS: Array<{
  value: PrayerStatus;
  title: string;
  subtitle: string;
}> = [
  {
    value: "jamaat",
    title: "In jamaat",
    subtitle: "At the masjid or with others",
  },
  {
    value: "on_time",
    title: "On time, alone",
    subtitle: "Within the prayer time",
  },
  {
    value: "qaza",
    title: "Made up later",
    subtitle: "Counts as qaza, and still counts",
  },
  {
    value: "missed",
    title: "Missed it",
    subtitle: "No judgement. It joins your make-up list",
  },
];

/** Missed prayers stay on the make-up list however old they are. */
const ALL_DAYS = 36500;

function isValidPrayer(val: unknown): val is PrayerName {
  return (
    val === "fajr" ||
    val === "dhuhr" ||
    val === "asr" ||
    val === "maghrib" ||
    val === "isha"
  );
}

export default function DeenPrayerLogScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ prayer?: string; day?: string }>();
  const [selectedPrayer, setSelectedPrayer] = useState<PrayerName>(
    isValidPrayer(params.prayer) ? params.prayer : "asr",
  );
  const [settings, setSettings] = useState<DeenSettings | null>(null);
  const [todayRec, setTodayRec] = useState<DailyPrayerRecord | null>(null);
  const [recentRecords, setRecentRecords] = useState<DailyPrayerRecord[]>([]);

  const [status, setStatus] = useState<PrayerStatus>("jamaat");
  const [sunnahBefore, setSunnahBefore] = useState(false);
  const [isTravelling, setIsTravelling] = useState(false);
  const [saving, setSaving] = useState(false);

  // The day being logged. Until Fajr that is still yesterday, so a late Isha lands on its own day.
  const [day, setDay] = useState(() => todayISO());

  const load = useCallback(async () => {
    const s = await getDeenSettings();
    const now = new Date();
    const calendarDay = todayISO();
    const sched = scheduleFor(s, calendarDay);
    const openDay = prayerDayIso(sched, now);
    const logDay = params.day && params.day <= openDay ? params.day : openDay;
    const [rec, recent] = await Promise.all([
      getDailyPrayerRecord(logDay),
      getRecentPrayerRecords(ALL_DAYS, calendarDay),
    ]);
    const open = isValidPrayer(params.prayer)
      ? params.prayer
      : getActivePrayerWindow(sched, scheduleFor(s, addCalendarDays(calendarDay, 1)), now)
          .currentPrayer;
    setSettings(s);
    setDay(logDay);
    setTodayRec(rec);
    setRecentRecords(recent);
    setSelectedPrayer(open);
    const existing = rec.prayers[open];
    if (existing) {
      setStatus(existing.status);
      setSunnahBefore(existing.sunnahBefore);
    }
    setIsTravelling(Boolean(existing?.isQasr) || s.travelModeEnabled);
  }, [params.prayer, params.day]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSelectPrayerTab = (p: PrayerName) => {
    Haptics.selectionAsync().catch(() => {});
    setSelectedPrayer(p);
    const existing = todayRec?.prayers[p];
    if (existing) {
      setStatus(existing.status);
      setSunnahBefore(existing.sunnahBefore);
    } else {
      setStatus("jamaat");
      setSunnahBefore(false);
    }
  };

  const schedule = useMemo(
    () => (settings ? scheduleFor(settings, day) : null),
    [settings, day],
  );

  if (!settings || !schedule || !todayRec) {
    return <SpiritualLoadingView label="Loading prayer log..." />;
  }

  const meta = PRAYER_MAP[selectedPrayer];
  const rakat = computeTotalRakat({
    prayer: selectedPrayer,
    sunnahBefore,
    isTravelling,
  });

  // Live make-up prayer backlog calculation
  const existingBacklog = countQazaBacklog(recentRecords);
  const wasAlreadyMissed = todayRec.prayers[selectedPrayer]?.status === "missed";
  const projectedBacklog = Math.max(
    0,
    existingBacklog +
      (status === "missed" && !wasAlreadyMissed ? 1 : 0) -
      (status !== "missed" && wasAlreadyMissed ? 1 : 0),
  );

  // A traveller may join Asr with Dhuhr, and Isha with Maghrib
  const canBeJoined = isTravelling && (selectedPrayer === "asr" || selectedPrayer === "isha");
  const notYet = !canBeJoined && schedule.times[selectedPrayer].getTime() > Date.now();

  const handleMadeUp = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    const done = await makeUpOldestPrayer();
    if (!done) return;
    setRecentRecords(await getRecentPrayerRecords(ALL_DAYS, todayISO()));
    if (done.date === day) {
      setTodayRec(await getDailyPrayerRecord(day));
      if (done.prayer === selectedPrayer) setStatus("qaza");
    }
  };

  const onSave = async () => {
    if (saving || notYet) return;
    setSaving(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    await savePrayerLogEntry(day, {
      prayer: selectedPrayer,
      status,
      sunnahBefore,
      sunnahBeforeRakat: rakat.sunnah,
      fardRakat: rakat.fard,
      isQasr: isTravelling && meta.canShorten,
      loggedAt: Date.now(),
    });
    if (isTravelling !== settings.travelModeEnabled) {
      await updateDeenSettings({ travelModeEnabled: isTravelling });
    }
    void rebuildSpiritualNotifications();
    setSaving(false);
    router.back();
  };

  return (
    <View style={styles.root}>
      <SpiritualScreenHeader
        title={`Log ${meta.label}`}
        onBack={() => router.back()}
        right={
          <View style={styles.timePill}>
            <Text style={styles.timePillText}>{schedule.formatted[selectedPrayer]}</Text>
          </View>
        }
      />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + 104 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Quick prayer switcher pills so user can log any of the 5 prayers cleanly */}
        <View style={styles.prayerTabs}>
          {PRAYERS_META.map((p) => {
            const active = p.key === selectedPrayer;
            const logged = Boolean(todayRec.prayers[p.key]);
            return (
              <Pressable
                key={p.key}
                onPress={() => handleSelectPrayerTab(p.key)}
                style={[styles.prayerTab, active && styles.prayerTabActive]}
              >
                <Text
                  style={[
                    styles.prayerTabText,
                    active && styles.prayerTabTextActive,
                  ]}
                >
                  {p.label}
                </Text>
                {logged && !active ? <View style={styles.loggedDot} /> : null}
              </Pressable>
            );
          })}
        </View>

        <SectionTitleRow title="How did you pray?" />

        <View style={styles.radioList}>
          {STATUS_OPTIONS.map((opt) => {
            const selected = status === opt.value;
            return (
              <Pressable
                key={opt.value}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setStatus(opt.value);
                }}
                style={[styles.radioCard, selected && styles.radioCardSelected]}
              >
                <View style={[styles.radioRing, selected && styles.radioRingSelected]} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.radioTitle}>{opt.title}</Text>
                  <Text style={styles.radioSub}>{opt.subtitle}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        <SectionTitleRow
          title="Rakat"
          right={<Text style={styles.rakatTotal}>{rakat.total} in total</Text>}
        />

        <SpiritualCard style={styles.rakatCard}>
          {/* Sunnah before */}
          <View style={styles.rakatRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Sunnah before</Text>
              <Text style={styles.rowSub}>{meta.sunnahLabel}</Text>
            </View>
            <Text style={styles.rakatNum}>{meta.sunnahBeforeRakat}</Text>
            <SpiritualToggle
              value={sunnahBefore}
              onValueChange={setSunnahBefore}
              accessibilityLabel="Sunnah before prayer"
            />
          </View>

          <View style={styles.divider} />

          {/* Fard */}
          <View style={styles.rakatRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Fard</Text>
              <Text style={styles.rowSub}>
                {isTravelling && meta.canShorten
                  ? "Shortened for travel (qasr)"
                  : "Obligatory"}
              </Text>
            </View>
            <Text style={styles.rakatNum}>{rakat.fard}</Text>
            <View style={styles.fardCheckWrap}>
              <Ionicons
                name="checkmark-circle-outline"
                size={26}
                color={SPIRITUAL_COLORS.emerald}
              />
            </View>
          </View>

          <View style={styles.divider} />

          {/* Travel mode */}
          <View style={styles.rakatRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>I'm travelling</Text>
              <Text style={styles.rowSub}>Turns on with your Travel mode</Text>
            </View>
            <SpiritualToggle
              value={isTravelling}
              onValueChange={setIsTravelling}
              accessibilityLabel="Travelling Qasr mode"
            />
          </View>
        </SpiritualCard>

        {/* Two rakat guide card */}
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            router.push("/deenSalah" as any);
          }}
          style={({ pressed }) => [styles.guideCard, pressed && { opacity: 0.88 }]}
        >
          <IconTile
            icon="play-outline"
            bg={SPIRITUAL_COLORS.violetTint}
            color={SPIRITUAL_COLORS.violet}
          />
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>See each position</Text>
            <Text style={styles.rowSub}>Two rakat, step by step</Text>
          </View>
          <Ionicons
            name="chevron-forward"
            size={18}
            color={SPIRITUAL_COLORS.lightMuted}
          />
        </Pressable>

        {/* Qaza make-up banner */}
        <View style={styles.qazaBanner}>
          <Ionicons name="refresh" size={19} color={SPIRITUAL_COLORS.goldTintSub} />
          <Text style={styles.qazaText}>
            {projectedBacklog === 0
              ? "No prayers waiting to be made up. Every prayer logged builds steadiness."
              : status === "missed" && !wasAlreadyMissed
                ? `You now have ${projectedBacklog} prayer${projectedBacklog === 1 ? "" : "s"} to make up. One after each Isha clears ${projectedBacklog === 1 ? "it in 1 day" : `them in ${projectedBacklog} days`}.`
                : `You have ${projectedBacklog} prayer${projectedBacklog === 1 ? "" : "s"} to make up. One after each Isha clears ${projectedBacklog === 1 ? "it in 1 day" : `them in ${projectedBacklog} days`}.`}
          </Text>
        </View>
        {existingBacklog > 0 ? (
          <SpiritualButton
            label="I made one up"
            variant="softViolet"
            onPress={() => void handleMadeUp()}
          />
        ) : null}
      </ScrollView>

      {/* Sticky Bottom Save Button */}
      <View
        style={[
          styles.stickyFooter,
          { paddingBottom: Math.max(insets.bottom, 16) + 8 },
        ]}
      >
        <SpiritualButton
          label={
            saving
              ? "Saving..."
              : notYet
                ? `${meta.label} starts at ${schedule.formatted[selectedPrayer]}`
                : `Save ${meta.label}`
          }
          variant="violet"
          onPress={() => void onSave()}
          disabled={saving || notYet}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: SPIRITUAL_COLORS.lightBg,
  },
  timePill: {
    backgroundColor: SPIRITUAL_COLORS.white,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    ...SPIRITUAL_BTN_SHADOW,
  },
  timePillText: {
    fontSize: 13.5,
    fontWeight: "700",
    color: SPIRITUAL_COLORS.lightInk,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 6,
    gap: 14,
  },
  prayerTabs: {
    flexDirection: "row",
    gap: 6,
  },
  prayerTab: {
    flex: 1,
    height: 36,
    borderRadius: 18,
    backgroundColor: SPIRITUAL_COLORS.white,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 4,
  },
  prayerTabActive: {
    backgroundColor: SPIRITUAL_COLORS.lightInk,
  },
  prayerTabText: {
    fontSize: 12,
    fontWeight: "700",
    color: SPIRITUAL_COLORS.lightMuted,
  },
  prayerTabTextActive: {
    color: SPIRITUAL_COLORS.white,
  },
  loggedDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: SPIRITUAL_COLORS.emerald,
  },
  radioList: {
    gap: 10,
  },
  radioCard: {
    minHeight: 66,
    borderRadius: SPIRITUAL_RADII.radio,
    backgroundColor: SPIRITUAL_COLORS.white,
    paddingHorizontal: 16,
    paddingVertical: 13,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    borderWidth: 2,
    borderColor: "transparent",
    ...SPIRITUAL_CARD_SHADOW,
  },
  radioCardSelected: {
    backgroundColor: SPIRITUAL_COLORS.violetTint,
    borderColor: SPIRITUAL_COLORS.violet,
  },
  radioRing: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: SPIRITUAL_COLORS.lightRingIdle,
    backgroundColor: SPIRITUAL_COLORS.white,
  },
  radioRingSelected: {
    borderWidth: 7,
    borderColor: SPIRITUAL_COLORS.violet,
  },
  radioTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  radioSub: {
    fontSize: 13,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.lightMuted,
    marginTop: 2,
  },
  rakatTotal: {
    fontSize: 13.5,
    fontWeight: "700",
    color: SPIRITUAL_COLORS.lightMuted,
  },
  rakatCard: {
    paddingVertical: 4,
    paddingHorizontal: 16,
  },
  rakatRow: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
  },
  divider: {
    height: 1,
    backgroundColor: SPIRITUAL_COLORS.lightDivider,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: SPIRITUAL_COLORS.lightInk,
  },
  rowSub: {
    fontSize: 13,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.lightMuted,
    marginTop: 2,
  },
  rakatNum: {
    fontSize: 20,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
    minWidth: 22,
    textAlign: "right",
  },
  fardCheckWrap: {
    width: 50,
    alignItems: "center",
    justifyContent: "center",
  },
  guideCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: SPIRITUAL_COLORS.white,
    borderRadius: SPIRITUAL_RADII.card,
    padding: 16,
    ...SPIRITUAL_CARD_SHADOW,
  },
  qazaBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    backgroundColor: SPIRITUAL_COLORS.goldTint,
    borderRadius: SPIRITUAL_RADII.radio,
    padding: 16,
  },
  qazaText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.goldTintSub,
    lineHeight: 20,
  },
  stickyFooter: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: SPIRITUAL_COLORS.lightBg,
  },
});

