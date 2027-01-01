/**
 * Deen · Today's prayers: the five with their windows, the last 7 days and the make-up list.
 * Port of `DeenToday.dc.html`. Any past square can be tapped to put it right.
 */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";

import { RadioDot } from "@/components/spiritual/RadioDot";
import {
  IconTile,
  SpiritualButton,
  SpiritualCard,
  SpiritualLoadingView,
  SpiritualScreenHeader,
} from "@/components/spiritual/SpiritualPrimitives";
import { addCalendarDays, todayISO } from "@/lib/dateUtils";
import { scheduleFor } from "@/lib/spiritual/deenDayRules";
import { getActivePrayerWindow, prayerDayIso } from "@/lib/spiritual/prayerMath";
import {
  computeTotalRakat,
  countPrayersDone,
  countQazaBacklog,
  formatMinutesDuration,
  isPrayerDone,
} from "@/lib/spiritual/spiritualCalculations";
import { PRAYER_MAP, PRAYERS_META } from "@/lib/spiritual/spiritualCatalog";
import { rebuildSpiritualNotifications } from "@/lib/spiritual/spiritualNotifications";
import {
  getAllPrayerRecordsMap,
  getDeenSettings,
  isExcusedDay,
  makeUpOldestPrayer,
  removePrayerLogEntry,
  savePrayerLogEntry,
} from "@/lib/spiritual/spiritualStorage";
import { SPIRITUAL_COLORS } from "@/lib/spiritual/spiritualTheme";
import type {
  DailyPrayerRecord,
  DeenSettings,
  PrayerName,
  PrayerStatus,
} from "@/lib/spiritual/types";

const HOW: { status: PrayerStatus; title: string; sub: string }[] = [
  { status: "jamaat", title: "In jamaat", sub: "At the masjid or with others" },
  { status: "on_time", title: "On time, alone", sub: "Within the prayer time" },
  { status: "qaza", title: "Made up later", sub: "Counts as qaza, and still counts" },
  { status: "missed", title: "Missed it", sub: "No judgement. It joins your make-up list" },
];

const STATUS_LABEL: Record<PrayerStatus, string> = {
  jamaat: "In jamaat",
  on_time: "On time",
  qaza: "Made up",
  missed: "To make up",
};

const WEEKDAY = ["S", "M", "T", "W", "T", "F", "S"];
const WEEKDAY_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const weekdayOf = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).getDay();
};

/** One fifth of the ring around "3/5". */
function ringArc(i: number): string {
  const at = (u: number) =>
    `${(38 * Math.sin(u * 2 * Math.PI)).toFixed(1)} ${(-38 * Math.cos(u * 2 * Math.PI)).toFixed(1)}`;
  return `M${at(i / 5 + 0.03)}A38 38 0 0 1 ${at((i + 1) / 5 - 0.03)}`;
}

export default function DeenTodayScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [settings, setSettings] = useState<DeenSettings | null>(null);
  const [records, setRecords] = useState<Record<string, DailyPrayerRecord>>({});
  const [now, setNow] = useState(() => new Date());
  const [open, setOpen] = useState<{ day: string; prayer: PrayerName } | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const [s, map] = await Promise.all([getDeenSettings(), getAllPrayerRecordsMap()]);
    setSettings(s);
    setRecords(map);
    setNow(new Date());
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 20_000);
    return () => clearInterval(id);
  }, []);

  const calendarDay = todayISO();
  const today = useMemo(
    () => settings && scheduleFor(settings, calendarDay),
    [settings, calendarDay],
  );
  // Until Fajr the open prayers are still yesterday's
  const day = today ? prayerDayIso(today, now) : calendarDay;
  const schedule = useMemo(() => settings && scheduleFor(settings, day), [settings, day]);
  const tomorrow = useMemo(
    () => settings && scheduleFor(settings, addCalendarDays(calendarDay, 1)),
    [settings, calendarDay],
  );

  if (!settings || !today || !schedule || !tomorrow) {
    return <SpiritualLoadingView label="Loading today's prayers..." />;
  }

  const recordOf = (iso: string): DailyPrayerRecord =>
    records[iso] ?? { date: iso, prayers: {}, updatedAt: 0 };
  const record = recordOf(day);
  const done = countPrayersDone(record);
  const active = getActivePrayerWindow(today, tomorrow, now);
  const current = active.isBetweenSunriseAndDhuhr ? null : active.currentPrayer;
  const next = PRAYER_MAP[active.nextPrayer];
  const nextIsLater = done === 5 || current === null || isPrayerDone(record, current);
  const excused = isExcusedDay(settings, day);

  const headline = excused
    ? "Excused today"
    : done === 5
      ? "All five prayed"
      : nextIsLater
        ? `${next.label} is next`
        : `${PRAYER_MAP[current!].label} is open now`;
  const nextAt = active.nextPrayerTime.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
  const subline = excused
    ? "Rest. Nothing is counted against you"
    : done === 5
      ? "Alhamdulillah. Rest well tonight"
      : nextIsLater
        ? `Starts at ${nextAt}`
        : `${formatMinutesDuration(active.minutesRemaining)} left. Tap it when you have prayed`;

  const hasBegun = (iso: string, prayer: PrayerName) =>
    iso < day || schedule.times[prayer].getTime() <= now.getTime();
  const windowOf = (i: number) => {
    const from = schedule.formatted[PRAYERS_META[i].key];
    if (i === 0) return `${from} to ${schedule.sunriseFormatted}`;
    if (i === 4) return `${from} to Fajr`;
    return `${from} to ${schedule.formatted[PRAYERS_META[i + 1].key]}`;
  };

  const week = Array.from({ length: 7 }, (_, i) => addCalendarDays(day, i - 6));
  const logged = week.flatMap((iso) =>
    PRAYERS_META.map((p) => recordOf(iso).prayers[p.key]?.status).filter(Boolean),
  );
  const onTime = logged.filter((s) => s === "jamaat" || s === "on_time").length;
  const owed = countQazaBacklog(Object.values(records));

  const openStatus = open ? recordOf(open.day).prayers[open.prayer]?.status : undefined;

  const afterChange = async () => {
    await load();
    void rebuildSpiritualNotifications();
  };

  const choose = async (status: PrayerStatus) => {
    if (!open || saving) return;
    setSaving(true);
    try {
      Haptics.selectionAsync().catch(() => {});
      const before = recordOf(open.day).prayers[open.prayer];
      const isTravelling = before?.isQasr ?? settings.travelModeEnabled;
      const rakat = computeTotalRakat({
        prayer: open.prayer,
        sunnahBefore: before?.sunnahBefore ?? false,
        isTravelling,
      });
      await savePrayerLogEntry(open.day, {
        prayer: open.prayer,
        status,
        sunnahBefore: before?.sunnahBefore ?? false,
        sunnahBeforeRakat: rakat.sunnah,
        fardRakat: rakat.fard,
        isQasr: isTravelling && PRAYER_MAP[open.prayer].canShorten,
        loggedAt: Date.now(),
      });
      await afterChange();
    } finally {
      setOpen(null);
      setSaving(false);
    }
  };

  const clear = async () => {
    if (!open || saving) return;
    setSaving(true);
    try {
      await removePrayerLogEntry(open.day, open.prayer);
      await afterChange();
    } finally {
      setOpen(null);
      setSaving(false);
    }
  };

  const madeOne = async () => {
    if (saving) return;
    setSaving(true);
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      await makeUpOldestPrayer();
      await afterChange();
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.root}>
      <SpiritualScreenHeader title="Today's prayers" onBack={() => router.back()} />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 16) + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.hero}>
          <View style={styles.ring}>
            <Svg width={92} height={92} viewBox="-46 -46 92 92" style={StyleSheet.absoluteFill}>
              {PRAYERS_META.map((p, i) => (
                <Path
                  key={p.key}
                  d={ringArc(i)}
                  fill="none"
                  strokeWidth={8}
                  strokeLinecap="round"
                  stroke={
                    isPrayerDone(record, p.key) ? SPIRITUAL_COLORS.mint : "rgba(255,255,255,0.24)"
                  }
                />
              ))}
            </Svg>
            <Text style={styles.ringText}>{done}/5</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroTitle}>{headline}</Text>
            <Text style={styles.heroSub}>{subline}</Text>
          </View>
        </View>

        <SpiritualCard style={styles.list}>
          {PRAYERS_META.map((p, i) => {
            const status = record.prayers[p.key]?.status;
            const begun = hasBegun(day, p.key);
            const isNow = current === p.key;
            const ok = isPrayerDone(record, p.key);
            return (
              <Pressable
                key={p.key}
                disabled={!begun}
                onPress={() => setOpen({ day, prayer: p.key })}
                accessibilityRole="button"
                accessibilityLabel={`${p.label}, ${
                  status ? STATUS_LABEL[status] : begun ? "not logged" : "not started yet"
                }`}
                style={[styles.prayerRow, i > 0 && styles.line]}
              >
                <View
                  style={[
                    styles.dot,
                    ok
                      ? {
                          backgroundColor:
                            status === "qaza"
                              ? SPIRITUAL_COLORS.goldExcused
                              : SPIRITUAL_COLORS.emerald,
                          borderWidth: 0,
                        }
                      : status === "missed"
                        ? { borderColor: SPIRITUAL_COLORS.coralBorder }
                        : isNow
                          ? { borderColor: SPIRITUAL_COLORS.violet, borderWidth: 3 }
                          : { borderStyle: "dashed" },
                  ]}
                >
                  {ok ? (
                    <Ionicons
                      name="checkmark"
                      size={20}
                      color={
                        status === "qaza" ? SPIRITUAL_COLORS.goldExcusedText : SPIRITUAL_COLORS.white
                      }
                    />
                  ) : null}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>{p.label}</Text>
                  <Text style={styles.sub}>{windowOf(i)}</Text>
                </View>
                <Text
                  style={[
                    styles.status,
                    ok
                      ? { color: SPIRITUAL_COLORS.emeraldIcon }
                      : status === "missed"
                        ? { color: SPIRITUAL_COLORS.coral }
                        : isNow && !excused
                          ? { color: SPIRITUAL_COLORS.violet }
                          : null,
                  ]}
                >
                  {status
                    ? STATUS_LABEL[status]
                    : !begun
                      ? `At ${schedule.formatted[p.key]}`
                      : excused
                        ? "Excused"
                        : isNow
                          ? "Log it"
                          : "Not logged"}
                </Text>
              </Pressable>
            );
          })}
        </SpiritualCard>

        <SpiritualCard style={{ gap: 13 }}>
          <View style={styles.weekHead}>
            <Text style={styles.cardTitle}>Last 7 days</Text>
            <Text style={styles.sub}>
              {logged.length ? `${onTime} of ${logged.length} on time` : "Nothing logged yet"}
            </Text>
          </View>
          <View style={{ gap: 7 }}>
            <View style={styles.gridRow}>
              <View style={styles.gridName} />
              {week.map((iso) => (
                <Text
                  key={iso}
                  style={[styles.gridDay, iso === day && { color: SPIRITUAL_COLORS.violet }]}
                >
                  {WEEKDAY[weekdayOf(iso)]}
                </Text>
              ))}
            </View>
            {PRAYERS_META.map((p) => (
              <View key={p.key} style={styles.gridRow}>
                <Text style={[styles.gridName, styles.gridNameText]}>{p.label}</Text>
                {week.map((iso) => {
                  const status = recordOf(iso).prayers[p.key]?.status;
                  return (
                    <Pressable
                      key={iso}
                      disabled={!hasBegun(iso, p.key)}
                      onPress={() => setOpen({ day: iso, prayer: p.key })}
                      hitSlop={{ top: 4, bottom: 4, left: 2, right: 2 }}
                      accessibilityRole="button"
                      accessibilityLabel={`${p.label}, ${WEEKDAY_LONG[weekdayOf(iso)]}, ${
                        status ? STATUS_LABEL[status] : "not logged"
                      }`}
                      style={[
                        styles.cell,
                        status === "missed"
                          ? styles.cellMissed
                          : status === "qaza"
                            ? { backgroundColor: SPIRITUAL_COLORS.goldExcused }
                            : status
                              ? { backgroundColor: SPIRITUAL_COLORS.emerald }
                              : null,
                      ]}
                    />
                  );
                })}
              </View>
            ))}
          </View>
          <View style={styles.legend}>
            <View style={styles.legendItem}>
              <View style={[styles.legendBox, { backgroundColor: SPIRITUAL_COLORS.emerald }]} />
              <Text style={styles.gridNameText}>On time</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendBox, { backgroundColor: SPIRITUAL_COLORS.goldExcused }]} />
              <Text style={styles.gridNameText}>Made up</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendBox, styles.cellMissed]} />
              <Text style={styles.gridNameText}>To make up</Text>
            </View>
          </View>
        </SpiritualCard>

        <SpiritualCard style={styles.owedCard}>
          <IconTile
            icon="refresh"
            bg={SPIRITUAL_COLORS.goldTint}
            color={SPIRITUAL_COLORS.goldTintSub}
          />
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>
              {owed ? `${owed} ${owed === 1 ? "prayer" : "prayers"} to make up` : "Nothing to make up"}
            </Text>
            <Text style={styles.sub}>{owed ? "One after each Isha" : "You are all caught up"}</Text>
          </View>
          {owed ? (
            <Pressable
              onPress={() => void madeOne()}
              disabled={saving}
              accessibilityRole="button"
              style={styles.madeBtn}
            >
              <Text style={styles.madeText}>Made one</Text>
            </Pressable>
          ) : null}
        </SpiritualCard>
      </ScrollView>

      <Modal
        visible={open !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(null)}
      >
        <View style={styles.backdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setOpen(null)}
            accessibilityLabel="Close"
          />
          {open ? (
            <View style={styles.sheet}>
              <Text style={styles.sheetTitle}>
                {`How did you pray ${PRAYER_MAP[open.prayer].label}${
                  open.day === day ? "" : ` on ${WEEKDAY_LONG[weekdayOf(open.day)]}`
                }?`}
              </Text>
              {HOW.map((h) => (
                <Pressable
                  key={h.status}
                  onPress={() => void choose(h.status)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: openStatus === h.status }}
                  style={[
                    styles.option,
                    openStatus === h.status && { backgroundColor: SPIRITUAL_COLORS.violetTint },
                  ]}
                >
                  <RadioDot on={openStatus === h.status} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.title}>{h.title}</Text>
                    <Text style={styles.sub}>{h.sub}</Text>
                  </View>
                </Pressable>
              ))}
              <View style={styles.sheetActions}>
                <SpiritualButton
                  label={openStatus ? "Clear" : "Close"}
                  variant="softViolet"
                  onPress={() => (openStatus ? void clear() : setOpen(null))}
                  style={{ flex: 1 }}
                />
                <SpiritualButton
                  label="Add rakat"
                  variant="softViolet"
                  onPress={() => {
                    const { day: d, prayer } = open;
                    setOpen(null);
                    router.push(`/deenPrayerLog?prayer=${prayer}&day=${d}` as any);
                  }}
                  style={{ flex: 1 }}
                />
              </View>
            </View>
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: SPIRITUAL_COLORS.lightBg },
  content: { paddingHorizontal: 20, paddingTop: 4, gap: 16 },
  hero: {
    flexDirection: "row",
    alignItems: "center",
    gap: 18,
    paddingVertical: 18,
    paddingHorizontal: 20,
    borderRadius: 28,
    backgroundColor: SPIRITUAL_COLORS.emeraldHero,
  },
  ring: { width: 92, height: 92, alignItems: "center", justifyContent: "center" },
  ringText: { fontSize: 22, fontWeight: "800", color: SPIRITUAL_COLORS.white },
  heroTitle: { fontSize: 21, fontWeight: "800", letterSpacing: -0.5, color: SPIRITUAL_COLORS.white },
  heroSub: {
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20,
    marginTop: 4,
    color: SPIRITUAL_COLORS.emeraldHeroSub,
  },
  list: { paddingVertical: 2, paddingHorizontal: 16 },
  prayerRow: { minHeight: 72, flexDirection: "row", alignItems: "center", gap: 14 },
  line: { borderTopWidth: 1, borderTopColor: SPIRITUAL_COLORS.lightDivider },
  dot: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 2,
    borderColor: SPIRITUAL_COLORS.lightRingIdle,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: 15.5, fontWeight: "700", color: SPIRITUAL_COLORS.lightInk },
  sub: { fontSize: 13, fontWeight: "500", lineHeight: 19, color: SPIRITUAL_COLORS.lightMuted },
  status: { fontSize: 14, fontWeight: "700", color: SPIRITUAL_COLORS.lightMuted },
  cardTitle: { fontSize: 18, fontWeight: "800", color: SPIRITUAL_COLORS.lightInk },
  weekHead: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" },
  gridRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  gridName: { width: 62 },
  gridNameText: { fontSize: 13, fontWeight: "600", color: SPIRITUAL_COLORS.lightChipText },
  gridDay: {
    flex: 1,
    textAlign: "center",
    fontSize: 13,
    fontWeight: "700",
    color: SPIRITUAL_COLORS.lightMuted,
  },
  cell: { flex: 1, height: 26, borderRadius: 8, backgroundColor: SPIRITUAL_COLORS.lightDivider },
  cellMissed: {
    backgroundColor: SPIRITUAL_COLORS.white,
    borderWidth: 2,
    borderColor: SPIRITUAL_COLORS.coralBorder,
  },
  legend: { flexDirection: "row", flexWrap: "wrap", gap: 16 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 7 },
  legendBox: { width: 14, height: 14, borderRadius: 5 },
  owedCard: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 14 },
  madeBtn: {
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: SPIRITUAL_COLORS.violetTint,
  },
  madeText: { fontSize: 14, fontWeight: "700", color: SPIRITUAL_COLORS.violet },
  backdrop: {
    flex: 1,
    justifyContent: "center",
    padding: 12,
    backgroundColor: "rgba(8,10,24,0.55)",
  },
  sheet: { backgroundColor: SPIRITUAL_COLORS.white, borderRadius: 32, padding: 16, gap: 8 },
  sheetTitle: {
    fontSize: 21,
    fontWeight: "800",
    letterSpacing: -0.4,
    padding: 6,
    color: SPIRITUAL_COLORS.lightInk,
  },
  option: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: SPIRITUAL_COLORS.lightBg,
  },
  sheetActions: { flexDirection: "row", gap: 10, marginTop: 4 },
});
