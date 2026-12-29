import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { SleeperFigure } from "@/components/health/figures/SleeperFigure";
import { DarkStageBg } from "@/components/health/HealthPrimitives";
import { todayISO } from "@/lib/dateUtils";
import { SHORT_SLEEP_THRESHOLD_MIN } from "@/lib/health/calculations";
import { rebuildHealthNotifications } from "@/lib/health/healthNotifications";
import {
  getActiveSleepLog,
  getAllSleepLogs,
  getHealthReminders,
  makeId,
  saveHealthReminders,
  saveSleepLog,
  startSleepLog,
} from "@/lib/health/healthStorage";
import type { SleepFeel, SleepLog } from "@/lib/health/types";

function formatClock12(totalMinutesFromMidnight: number): string {
  const m = ((totalMinutesFromMidnight % 1440) + 1440) % 1440;
  const h24 = Math.floor(m / 60);
  const mm = m % 60;
  const suffix = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(mm).padStart(2, "0")} ${suffix}`;
}

function formatClockHHMM(totalMinutesFromMidnight: number): string {
  const m = ((totalMinutesFromMidnight % 1440) + 1440) % 1440;
  const h24 = Math.floor(m / 60);
  const mm = m % 60;
  return `${String(h24).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

function formatSpacedSleep(totalMin: number): string {
  const m = Math.max(0, Math.round(totalMin));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h === 0) return `${rem} min`;
  if (rem === 0) return `${h} h`;
  return `${h} h ${rem} min`;
}

function parseHHMMToMin(hhmm?: string): number {
  if (!hhmm) return 410; // 6:50 AM default
  const [h, m] = hhmm.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 410;
  return h * 60 + m;
}

function weekdayLetter(isoDate: string): string {
  const d = new Date(isoDate + "T12:00:00");
  return ["S", "M", "T", "W", "T", "F", "S"][d.getDay()] ?? "T";
}

/**
 * 1:1 port of prototype `SleepNight.dc.html` & `SleepMorning.dc.html`:
 * - Night: full-width Sleeper hero w/ bottom fade, "Ready to sleep?" + live duration check,
 *   glass card (Now + ±10 min Wake stepper), "Good night" asleep big clock + "I'm awake"
 * - Morning: full-bleed rounded-bottom Sleeper hero, "Good morning. You slept",
 *   editable Slept at / Woke at ±5 min card (#eae6fd buttons), Last 7 nights 3-color bar chart
 *   with dashed 7h goal line, Tired/Okay/Rested (#4f3eef active), "Save my sleep"
 */
export default function FitSleepScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [active, setActive] = useState<SleepLog | null>(null);
  const [recent, setRecent] = useState<SleepLog[]>([]);
  const [wakeMin, setWakeMin] = useState(410); // 6:50 AM default (clamped 180..720)

  // Morning editor state (populated when tapping "I'm awake")
  const [morningDraft, setMorningDraft] = useState<{
    id: string;
    bedMin: number; // minutes from midnight (can be >= 720 for previous night)
    upMin: number;
    feel: SleepFeel;
  } | null>(null);

  const load = useCallback(async () => {
    const [act, all, rem] = await Promise.all([
      getActiveSleepLog(),
      getAllSleepLogs(),
      getHealthReminders(),
    ]);
    setActive(act);
    setRecent(all.filter((s) => s.durationMin > 0).slice(0, 6).reverse());
    if (act?.plannedWakeTime) {
      setWakeMin(parseHHMMToMin(act.plannedWakeTime));
    } else {
      setWakeMin(rem.wakeHour * 60 + rem.wakeMinute);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  // Compute expected sleep length from current clock time until `wakeMin`
  const nowDate = new Date();
  const nowMin = nowDate.getHours() * 60 + nowDate.getMinutes();
  const expectedMin = useMemo(() => {
    let diff = wakeMin - nowMin;
    if (diff <= 0) diff += 1440;
    return diff;
  }, [wakeMin, nowMin]);

  const adjustWake = (delta: number) => {
    Haptics.selectionAsync().catch(() => {});
    setWakeMin((v) => Math.max(180, Math.min(720, v + delta)));
  };

  const handleGoToSleep = async () => {
    const hhmm = formatClockHHMM(wakeMin);
    const entry = await startSleepLog(hhmm);
    setActive(entry);
    const rem = await getHealthReminders();
    await saveHealthReminders({
      ...rem,
      wakeHour: Math.floor(wakeMin / 60),
      wakeMinute: wakeMin % 60,
    });
    void rebuildHealthNotifications();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  };

  const handleWakeUp = () => {
    if (!active) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const sleptD = new Date(active.sleptAt);
    const wokeD = new Date();
    const sleptM = sleptD.getHours() * 60 + sleptD.getMinutes();
    const wokeM = wokeD.getHours() * 60 + wokeD.getMinutes();
    setMorningDraft({
      id: active.id,
      bedMin: sleptM,
      upMin: wokeM,
      feel: "rested",
    });
  };

  const morningDurationMin = useMemo(() => {
    if (!morningDraft) return 0;
    let diff = morningDraft.upMin - morningDraft.bedMin;
    if (diff <= 0) diff += 1440;
    if (diff > 960) diff = 960;
    return diff;
  }, [morningDraft]);

  const handleSaveMorning = async () => {
    if (!morningDraft) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    const now = new Date();
    const wokeDate = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      Math.floor((((morningDraft.upMin % 1440) + 1440) % 1440) / 60),
      (((morningDraft.upMin % 1440) + 1440) % 1440) % 60,
    );
    const sleptDate = new Date(wokeDate.getTime() - morningDurationMin * 60_000);
    const wakeLocalIso = `${wokeDate.getFullYear()}-${String(wokeDate.getMonth() + 1).padStart(2, "0")}-${String(wokeDate.getDate()).padStart(2, "0")}`;
    const entry: SleepLog = {
      id: morningDraft.id || makeId("sleep"),
      sleptAt: sleptDate.toISOString(),
      wokeAt: wokeDate.toISOString(),
      wakeDate: wakeLocalIso,
      plannedWakeTime: formatClockHHMM(wakeMin),
      durationMin: morningDurationMin,
      feel: morningDraft.feel,
      source: "manual",
    };
    await saveSleepLog(entry);
    setActive(null);
    setMorningDraft(null);
    void rebuildHealthNotifications();
    router.back();
  };

  // ─── Screen 6: Waking up (`SleepMorning.dc.html`) ───────────
  if (morningDraft) {
    const todayHours = morningDurationMin / 60;
    const todayLetter = weekdayLetter(todayISO());
    const bars = [
      ...recent.map((s) => ({
        key: s.id,
        hours: s.durationMin / 60,
        label: s.wakeDate ? weekdayLetter(s.wakeDate) : "·",
        isToday: false,
      })),
      {
        key: "today",
        hours: todayHours,
        label: todayLetter,
        isToday: true,
      },
    ];
    // Pad left if fewer than 7 nights exist
    while (bars.length < 7) {
      bars.unshift({
        key: `empty_${bars.length}`,
        hours: 0,
        label: "·",
        isToday: false,
      });
    }

    return (
      <View style={styles.lightRoot}>
        <ScrollView
          contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 22) + 16 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Rounded-bottom Morning Sleeper Hero (safe below camera cutout) */}
          <View style={[styles.morningHero, { paddingTop: insets.top }]}>
            <SleeperFigure mode="morning" width="100%" height={286} />
            <Pressable
              onPress={() => setMorningDraft(null)}
              style={[styles.floatClose, { top: insets.top + 10, backgroundColor: "rgba(255,255,255,0.85)" }]}
            >
              <Ionicons name="chevron-back" size={20} color="#111827" />
            </Pressable>
          </View>

          <View style={styles.morningBody}>
            <View style={{ alignItems: "center", gap: 2 }}>
              <Text style={styles.morningEyebrow}>Good morning. You slept</Text>
              <Text style={styles.morningBig}>
                {formatSpacedSleep(morningDurationMin)}
              </Text>
            </View>

            {/* Editable Slept at / Woke at ±5 min card */}
            <View style={styles.whiteCard}>
              <View style={[styles.timeRow, styles.rowBorder]}>
                <Text style={styles.timeRowLbl}>Slept at</Text>
                <View style={styles.stepperGroup}>
                  <Pressable
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setMorningDraft((d) =>
                        d ? { ...d, bedMin: (d.bedMin - 5 + 1440) % 1440 } : d,
                      );
                    }}
                    style={styles.lavStepBtn}
                  >
                    <Ionicons name="remove" size={19} color="#3a2fd0" />
                  </Pressable>
                  <Text style={styles.timeVal}>{formatClock12(morningDraft.bedMin)}</Text>
                  <Pressable
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setMorningDraft((d) =>
                        d ? { ...d, bedMin: (d.bedMin + 5) % 1440 } : d,
                      );
                    }}
                    style={styles.lavStepBtn}
                  >
                    <Ionicons name="add" size={19} color="#3a2fd0" />
                  </Pressable>
                </View>
              </View>

              <View style={styles.timeRow}>
                <Text style={styles.timeRowLbl}>Woke at</Text>
                <View style={styles.stepperGroup}>
                  <Pressable
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setMorningDraft((d) =>
                        d ? { ...d, upMin: (d.upMin - 5 + 1440) % 1440 } : d,
                      );
                    }}
                    style={styles.lavStepBtn}
                  >
                    <Ionicons name="remove" size={19} color="#3a2fd0" />
                  </Pressable>
                  <Text style={styles.timeVal}>{formatClock12(morningDraft.upMin)}</Text>
                  <Pressable
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setMorningDraft((d) =>
                        d ? { ...d, upMin: (d.upMin + 5) % 1440 } : d,
                      );
                    }}
                    style={styles.lavStepBtn}
                  >
                    <Ionicons name="add" size={19} color="#3a2fd0" />
                  </Pressable>
                </View>
              </View>
            </View>

            {/* Last 7 nights 3-color chart w/ dashed 7h goal line */}
            <View style={[styles.whiteCard, { paddingVertical: 15, gap: 12 }]}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
                <Text style={styles.cardHeading}>Last 7 nights</Text>
                <Text style={styles.goalLbl}>Goal 7 h</Text>
              </View>

              <View style={styles.chartStage}>
                {/* Dashed 7h goal line at bottom: 70px */}
                <View pointerEvents="none" style={styles.goalDashedLine} />

                <View style={styles.nightsBarRow}>
                  {bars.map((b) => {
                    const barH = b.hours > 0 ? Math.max(8, Math.min(84, b.hours * 10)) : 4;
                    const bg =
                      b.hours === 0
                        ? "#e3e7f0"
                        : b.hours * 60 < SHORT_SLEEP_THRESHOLD_MIN
                          ? "#f0a020"
                          : b.isToday
                            ? "#4f3eef"
                            : "#b7affa";
                    return (
                      <View key={b.key} style={styles.nightCol}>
                        <View style={styles.nightTrack}>
                          <View style={[styles.nightBar, { height: barH, backgroundColor: bg }]} />
                        </View>
                        <Text
                          style={[
                            styles.nightDayLbl,
                            b.isToday && { color: "#4f3eef", fontWeight: "800" },
                          ]}
                        >
                          {b.label}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </View>
            </View>

            {/* How do you feel? (#4f3eef active) */}
            <View style={{ gap: 10 }}>
              <Text style={styles.cardHeading}>How do you feel?</Text>
              <View style={styles.feelRow}>
                {(["tired", "okay", "rested"] as SleepFeel[]).map((f) => {
                  const sel = morningDraft.feel === f;
                  return (
                    <Pressable
                      key={f}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setMorningDraft((d) => (d ? { ...d, feel: f } : d));
                      }}
                      style={[styles.feelPill, sel && styles.feelPillActive]}
                    >
                      <Text style={[styles.feelText, sel && { color: "#ffffff" }]}>
                        {f.charAt(0).toUpperCase() + f.slice(1)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <Pressable
              onPress={handleSaveMorning}
              style={({ pressed }) => [styles.mintCta, pressed && { opacity: 0.88 }]}
            >
              <Text style={styles.mintCtaText}>Save my sleep</Text>
            </Pressable>
          </View>
        </ScrollView>
      </View>
    );
  }

  // ─── Screen 5: Going to sleep (`SleepNight.dc.html`) ────────
  const startedClock = active
    ? new Date(active.sleptAt).toLocaleTimeString([], {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      }).replace(/\s?[AP]M/i, "")
    : "";

  return (
    <View style={styles.darkRoot}>
      <DarkStageBg idPrefix="sleepDark" />

      {/* Full-width Night Sleeper Hero w/ Bottom Fade (safe below status bar) */}
      <View style={[styles.nightHero, { paddingTop: insets.top }]}>
        <SleeperFigure mode="night" width="100%" height={290} />
        <Svg
          width="100%"
          height={90}
          style={styles.heroFade}
          preserveAspectRatio="none"
        >
          <Defs>
            <LinearGradient id="sleepFade" x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset="0%" stopColor="#14152e" stopOpacity="0" />
              <Stop offset="100%" stopColor="#14152e" stopOpacity="1" />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#sleepFade)" />
        </Svg>

        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          style={[styles.floatClose, { top: insets.top + 10 }]}
          accessibilityLabel="Close sleep"
        >
          <Ionicons name="close" size={21} color="#f5f5ff" />
        </Pressable>
      </View>

      <View
        style={[
          styles.nightContent,
          { paddingBottom: Math.max(insets.bottom, 20) + 10 },
        ]}
      >
        {active ? (
          /* Asleep State ("Good night" + big clock + "I'm awake") */
          <>
            <View style={{ alignItems: "center", gap: 6 }}>
              <Text style={styles.nightH1}>Good night</Text>
              <Text style={styles.nightSub}>I&apos;ll count from here.</Text>
            </View>

            <Text style={styles.bigAsleepClock}>{startedClock}</Text>

            <Text style={styles.quietNote}>
              Meal and water alerts are paused until {formatClock12(wakeMin)}. Put the phone face down.
            </Text>

            <Pressable
              onPress={handleWakeUp}
              style={({ pressed }) => [styles.mintCta, pressed && { opacity: 0.88 }]}
            >
              <Text style={styles.mintCtaText}>I&apos;m awake</Text>
            </Pressable>
          </>
        ) : (
          /* Awake State ("Ready to sleep?" + glass card w/ ±10m wake stepper) */
          <>
            <View style={{ alignItems: "center", gap: 6 }}>
              <Text style={styles.nightH1}>Ready to sleep?</Text>
              <Text style={styles.nightSub}>
                {expectedMin >= 420
                  ? `Sleep now and you get ${formatSpacedSleep(expectedMin)}.`
                  : `That's only ${formatSpacedSleep(expectedMin)}. Aim for at least 7 hours.`}
              </Text>
            </View>

            <View style={styles.glassCard}>
              <View style={[styles.glassRow, styles.glassBorder]}>
                <Text style={styles.glassLbl}>Now</Text>
                <Text style={styles.glassVal}>{formatClock12(nowMin)}</Text>
              </View>

              <View style={styles.glassRow}>
                <Text style={styles.glassLbl}>Wake me at</Text>
                <View style={styles.stepperGroup}>
                  <Pressable
                    onPress={() => adjustWake(-10)}
                    style={styles.darkStepBtn}
                  >
                    <Ionicons name="remove" size={20} color="#ffffff" />
                  </Pressable>
                  <Text style={[styles.glassVal, { minWidth: 88, textAlign: "center" }]}>
                    {formatClock12(wakeMin)}
                  </Text>
                  <Pressable
                    onPress={() => adjustWake(10)}
                    style={styles.darkStepBtn}
                  >
                    <Ionicons name="add" size={20} color="#ffffff" />
                  </Pressable>
                </View>
              </View>
            </View>

            <Text style={styles.quietNote}>
              Meal and water alerts stay quiet until you wake up.
            </Text>

            <Pressable
              onPress={handleGoToSleep}
              style={({ pressed }) => [styles.mintCta, pressed && { opacity: 0.88 }]}
            >
              <Text style={styles.mintCtaText}>I&apos;m going to sleep</Text>
            </Pressable>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  darkRoot: { flex: 1, backgroundColor: "#0b0e1d" },
  nightHero: { width: "100%", backgroundColor: "#24215a", position: "relative" },
  heroFade: { position: "absolute", left: 0, right: 0, bottom: 0 },
  floatClose: {
    position: "absolute",
    left: 20,
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  nightContent: {
    flex: 1,
    paddingHorizontal: 20,
    justifyContent: "space-between",
    paddingTop: 12,
  },
  nightH1: {
    fontSize: 34,
    lineHeight: 39,
    fontWeight: "800",
    letterSpacing: -1.3,
    color: "#f5f5ff",
    textAlign: "center",
  },
  nightSub: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: "500",
    color: "#d9d9ee",
    textAlign: "center",
    maxWidth: 310,
  },
  bigAsleepClock: {
    fontSize: 64,
    lineHeight: 68,
    fontWeight: "800",
    letterSpacing: -2.6,
    color: "#ffffff",
    textAlign: "center",
    fontVariant: ["tabular-nums"],
  },
  glassCard: {
    backgroundColor: "rgba(255,255,255,0.07)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 26,
    paddingHorizontal: 18,
    paddingVertical: 4,
  },
  glassRow: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  glassBorder: {
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.1)",
  },
  glassLbl: { fontSize: 15.5, fontWeight: "600", color: "#d9d9ee" },
  glassVal: { fontSize: 19, fontWeight: "800", color: "#ffffff", fontVariant: ["tabular-nums"] },
  darkStepBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.14)",
    alignItems: "center",
    justifyContent: "center",
  },
  quietNote: {
    fontSize: 14,
    lineHeight: 21,
    fontWeight: "600",
    color: "#c6c6e0",
    textAlign: "center",
    paddingHorizontal: 10,
  },

  // Morning Screen
  lightRoot: { flex: 1, backgroundColor: "#f1f2f7" },
  morningHero: {
    width: "100%",
    backgroundColor: "#ffeeda",
    borderBottomLeftRadius: 36,
    borderBottomRightRadius: 36,
    overflow: "hidden",
    position: "relative",
  },
  morningBody: {
    paddingHorizontal: 20,
    paddingTop: 18,
    gap: 16,
  },
  morningEyebrow: { fontSize: 15, fontWeight: "700", color: "#5c6475" },
  morningBig: {
    fontSize: 44,
    lineHeight: 50,
    fontWeight: "800",
    letterSpacing: -1.8,
    color: "#111827",
  },
  whiteCard: {
    backgroundColor: "#ffffff",
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingVertical: 4,
  },
  timeRow: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: "#e9eaf2",
  },
  timeRowLbl: { fontSize: 15.5, fontWeight: "700", color: "#111827" },
  stepperGroup: { flexDirection: "row", alignItems: "center", gap: 8 },
  lavStepBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#eae6fd",
    alignItems: "center",
    justifyContent: "center",
  },
  timeVal: {
    fontSize: 16,
    fontWeight: "800",
    color: "#111827",
    minWidth: 80,
    textAlign: "center",
    fontVariant: ["tabular-nums"],
  },
  cardHeading: { fontSize: 15.5, fontWeight: "700", color: "#111827" },
  goalLbl: { fontSize: 13.5, fontWeight: "600", color: "#5c6475" },
  chartStage: { position: "relative", paddingTop: 6 },
  goalDashedLine: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 22,
    borderTopWidth: 2,
    borderStyle: "dashed",
    borderColor: "#b4bac9",
  },
  nightsBarRow: {
    flexDirection: "row",
    gap: 8,
    alignItems: "flex-end",
  },
  nightCol: { flex: 1, alignItems: "center", gap: 6 },
  nightTrack: { height: 86, width: "100%", justifyContent: "flex-end" },
  nightBar: { width: "100%", borderTopLeftRadius: 8, borderTopRightRadius: 8 },
  nightDayLbl: { fontSize: 12.5, fontWeight: "600", color: "#5c6475" },

  feelRow: { flexDirection: "row", gap: 8 },
  feelPill: {
    flex: 1,
    height: 50,
    borderRadius: 999,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
  },
  feelPillActive: { backgroundColor: "#4f3eef" },
  feelText: { fontSize: 15, fontWeight: "700", color: "#3c4257" },

  mintCta: {
    height: 60,
    borderRadius: 999,
    backgroundColor: "#7af1c7",
    alignItems: "center",
    justifyContent: "center",
  },
  mintCtaText: { fontSize: 17, fontWeight: "700", color: "#0c1f1a" },
});
