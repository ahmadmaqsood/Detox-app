import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { SleeperFigure } from "@/components/health/figures/SleeperFigure";
import { DarkStageBg } from "@/components/health/HealthPrimitives";
import { GoalStepper } from "@/components/health/GoalStepper";
import { toLocalISO } from "@/lib/dateUtils";
import {
  MAX_VALID_SLEEP_MIN,
  SHORT_SLEEP_THRESHOLD_MIN,
  sleepByNight,
} from "@/lib/health/calculations";
import { rebuildHealthNotifications, wakeTimeOf } from "@/lib/health/healthNotifications";
import {
  deleteSleepLog,
  getActiveSleepLog,
  getAllSleepLogs,
  getGoalsOrDefaults,
  getHealthReminders,
  makeId,
  saveHealthReminders,
  saveSleepLog,
  setSleepGoal,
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
 *   glass card (Now + ±10 min Wake stepper), last night, "Good night" asleep big clock + "I'm awake"
 * - Morning: full-bleed rounded-bottom Sleeper hero, "Good morning. You slept",
 *   editable Slept at / Woke at ±5 min card (#eae6fd buttons), Last 7 nights 3-color bar chart
 *   with dashed 7h goal line, Tired/Okay/Rested (#4f3eef active), "Save my sleep"
 */
export default function FitSleepScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const { awake } = useLocalSearchParams<{ awake?: string }>();

  const [active, setActive] = useState<SleepLog | null>(null);
  const [logs, setLogs] = useState<SleepLog[]>([]);
  const [wakeMin, setWakeMin] = useState(410); // clamped 180..720
  const [bedMin, setBedMin] = useState(1365);
  const [rings, setRings] = useState(true);
  const [goalMin, setGoalMin] = useState(420);
  const [ready, setReady] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  // Morning editor, in real clock times so a night can't end in the future
  const [morningDraft, setMorningDraft] = useState<{
    id: string;
    sleptMs: number;
    wokeMs: number;
    feel: SleepFeel | null;
    stepMin: number;
  } | null>(null);

  const load = useCallback(async () => {
    const [act, all, rem, goals] = await Promise.all([
      getActiveSleepLog(),
      getAllSleepLogs(),
      getHealthReminders(),
      getGoalsOrDefaults(),
    ]);
    setActive(act);
    setLogs(all.filter((s) => s.durationMin > 0));
    setGoalMin(goals.sleepGoalMin);
    setRings(rem.wakeEnabled);
    setBedMin(rem.bedtimeHour * 60 + rem.bedtimeMinute);
    setWakeMin(
      act?.plannedWakeTime
        ? parseHHMMToMin(act.plannedWakeTime)
        : rem.wakeHour * 60 + rem.wakeMinute,
    );
    setReady(true);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
      setNow(Date.now());
      const timer = setInterval(() => setNow(Date.now()), 20_000);
      return () => clearInterval(timer);
    }, [load]),
  );

  const clock = new Date(now);
  const nowMin = clock.getHours() * 60 + clock.getMinutes();
  const expectedMin = (wakeMin - nowMin + 1440) % 1440 || 1440;
  // Until 4 AM the day still belongs to the night before it
  const lastWakeDate = toLocalISO(new Date(now - 4 * 3600_000));
  const lastNight = logs.find((s) => s.wakeDate === lastWakeDate) ?? null;

  const adjustWake = (delta: number) => {
    Haptics.selectionAsync().catch(() => {});
    setWakeMin((v) => Math.max(180, Math.min(720, v + delta)));
  };

  const changeGoal = (direction: -1 | 1) => {
    const next = Math.max(300, Math.min(600, goalMin + direction * 30));
    setGoalMin(next);
    void setSleepGoal(next).then(() => rebuildHealthNotifications());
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

  const handleNotYet = () => {
    if (!active) return;
    const id = active.id;
    Alert.alert("Not sleeping yet?", "This night is taken back.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Take it back",
        onPress: () =>
          void deleteSleepLog(id).then(() => {
            void rebuildHealthNotifications();
            return load();
          }),
      },
    ]);
  };

  const handleWakeUp = () => {
    if (!active) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const sleptMs = new Date(active.sleptAt).getTime();
    const planned = wakeTimeOf(active);
    // Pressed hours after waking up: the planned time is closer to the truth
    const wokeMs = Date.now() - planned > 2 * 3600_000 ? planned : Date.now();
    setMorningDraft({ id: active.id, sleptMs, wokeMs, feel: null, stepMin: 5 });
  };

  /** A night that was never started here, or one that is already saved. */
  const handleLastNight = () => {
    Haptics.selectionAsync().catch(() => {});
    if (lastNight?.wokeAt) {
      setMorningDraft({
        id: lastNight.id,
        sleptMs: new Date(lastNight.sleptAt).getTime(),
        wokeMs: new Date(lastNight.wokeAt).getTime(),
        feel: lastNight.feel ?? null,
        stepMin: 15,
      });
      return;
    }
    const woke = new Date(`${lastWakeDate}T00:00:00`);
    woke.setHours(0, wakeMin, 0, 0);
    const wokeMs = Math.min(woke.getTime(), Date.now());
    const slept = new Date(wokeMs);
    slept.setHours(0, bedMin, 0, 0);
    if (slept.getTime() >= wokeMs) slept.setDate(slept.getDate() - 1);
    setMorningDraft({
      id: makeId("sleep"),
      sleptMs: Math.max(slept.getTime(), wokeMs - MAX_VALID_SLEEP_MIN * 60_000),
      wokeMs,
      feel: null,
      stepMin: 15,
    });
  };

  // From the morning reminder
  useEffect(() => {
    if (!awake || !ready) return;
    router.setParams({ awake: undefined });
    if (active) handleWakeUp();
    else if (!lastNight) handleLastNight();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [awake, ready]);

  /** Moves one end of the night; it stays between 5 minutes and 16 hours and never in the future. */
  const shift = (end: "sleptMs" | "wokeMs", direction: -1 | 1) => {
    Haptics.selectionAsync().catch(() => {});
    setMorningDraft((d) => {
      if (!d) return d;
      const next = { ...d, [end]: d[end] + direction * d.stepMin * 60_000 };
      const min = (next.wokeMs - next.sleptMs) / 60_000;
      if (min < 5 || min > MAX_VALID_SLEEP_MIN || next.wokeMs > Date.now()) return d;
      return next;
    });
  };

  const morningDurationMin = morningDraft
    ? Math.max(
        1,
        Math.min(
          MAX_VALID_SLEEP_MIN,
          Math.round((morningDraft.wokeMs - morningDraft.sleptMs) / 60_000),
        ),
      )
    : 0;

  const handleSaveMorning = async () => {
    if (!morningDraft) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    await saveSleepLog({
      id: morningDraft.id,
      sleptAt: new Date(morningDraft.wokeMs - morningDurationMin * 60_000).toISOString(),
      wokeAt: new Date(morningDraft.wokeMs).toISOString(),
      wakeDate: toLocalISO(new Date(morningDraft.wokeMs)),
      plannedWakeTime: formatClockHHMM(wakeMin),
      durationMin: morningDurationMin,
      feel: morningDraft.feel,
      source: "manual",
    });
    setActive(null);
    setMorningDraft(null);
    void rebuildHealthNotifications();
    router.back();
  };

  const minutesOf = (ms: number) => new Date(ms).getHours() * 60 + new Date(ms).getMinutes();

  // ─── Screen 6: Waking up (`SleepMorning.dc.html`) ───────────
  if (morningDraft) {
    const wakeDate = toLocalISO(new Date(morningDraft.wokeMs));
    const bars = sleepByNight([
      ...logs.filter((s) => s.id !== morningDraft.id),
      { id: "draft", wakeDate, durationMin: morningDurationMin } as SleepLog,
    ]).map((n) => ({
      key: n.date,
      hours: n.min / 60,
      label: weekdayLetter(n.date),
      isToday: n.date === wakeDate,
    }));
    const barScale = 84 / Math.max(8.4, (goalMin / 60) * 1.1);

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
              <Text style={styles.morningEyebrow}>
                {morningDraft.stepMin === 5 ? "Good morning. You slept" : "Last night you slept"}
              </Text>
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
                    onPress={() => shift("sleptMs", -1)}
                    accessibilityLabel="Slept at, earlier"
                    style={styles.lavStepBtn}
                  >
                    <Ionicons name="remove" size={19} color="#3a2fd0" />
                  </Pressable>
                  <Text style={styles.timeVal}>{formatClock12(minutesOf(morningDraft.sleptMs))}</Text>
                  <Pressable
                    onPress={() => shift("sleptMs", 1)}
                    accessibilityLabel="Slept at, later"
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
                    onPress={() => shift("wokeMs", -1)}
                    accessibilityLabel="Woke at, earlier"
                    style={styles.lavStepBtn}
                  >
                    <Ionicons name="remove" size={19} color="#3a2fd0" />
                  </Pressable>
                  <Text style={styles.timeVal}>{formatClock12(minutesOf(morningDraft.wokeMs))}</Text>
                  <Pressable
                    onPress={() => shift("wokeMs", 1)}
                    accessibilityLabel="Woke at, later"
                    style={styles.lavStepBtn}
                  >
                    <Ionicons name="add" size={19} color="#3a2fd0" />
                  </Pressable>
                </View>
              </View>
            </View>

            {/* Last 7 nights 3-color chart w/ dashed goal line */}
            <View style={[styles.whiteCard, { paddingVertical: 15, gap: 12 }]}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
                <Text style={styles.cardHeading}>Last 7 nights</Text>
                <Text style={styles.goalLbl}>Goal {formatSpacedSleep(goalMin)}</Text>
              </View>

              <View style={styles.chartStage}>
                <View
                  pointerEvents="none"
                  style={[styles.goalDashedLine, { top: 92 - (goalMin / 60) * barScale }]}
                />

                <View style={styles.nightsBarRow}>
                  {bars.map((b) => {
                    const barH = b.hours > 0 ? Math.max(8, Math.min(84, b.hours * barScale)) : 4;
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

            <View style={styles.whiteCard}>
              <GoalStepper
                label="Sleep goal"
                value={formatSpacedSleep(goalMin)}
                onStep={changeGoal}
              />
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
            <Pressable onPress={handleNotYet} accessibilityRole="button" style={styles.nightLink}>
              <Text style={styles.nightLinkText}>I&apos;m not sleeping yet</Text>
            </Pressable>
          </>
        ) : (
          /* Awake State ("Ready to sleep?" + glass card w/ ±10m wake stepper) */
          <>
            <View style={{ alignItems: "center", gap: 6 }}>
              <Text style={styles.nightH1}>Ready to sleep?</Text>
              <Text style={styles.nightSub}>
                {expectedMin >= 960
                  ? `Your goal is ${formatSpacedSleep(goalMin)}.`
                  : expectedMin >= goalMin
                    ? `Sleep now and you get ${formatSpacedSleep(expectedMin)}.`
                    : `That's only ${formatSpacedSleep(expectedMin)}. Your goal is ${formatSpacedSleep(goalMin)}.`}
              </Text>
            </View>

            <View style={styles.glassCard}>
              <View style={[styles.glassRow, styles.glassBorder]}>
                <Text style={styles.glassLbl}>Now</Text>
                <Text style={styles.glassVal}>{formatClock12(nowMin)}</Text>
              </View>

              <View style={styles.glassRow}>
                <Text style={styles.glassLbl}>{rings ? "Wake me at" : "Waking up at"}</Text>
                <View style={styles.stepperGroup}>
                  <Pressable
                    onPress={() => adjustWake(-10)}
                    accessibilityLabel="Wake up earlier"
                    style={styles.darkStepBtn}
                  >
                    <Ionicons name="remove" size={20} color="#ffffff" />
                  </Pressable>
                  <Text style={[styles.glassVal, { minWidth: 88, textAlign: "center" }]}>
                    {formatClock12(wakeMin)}
                  </Text>
                  <Pressable
                    onPress={() => adjustWake(10)}
                    accessibilityLabel="Wake up later"
                    style={styles.darkStepBtn}
                  >
                    <Ionicons name="add" size={20} color="#ffffff" />
                  </Pressable>
                </View>
              </View>
            </View>

            <Pressable
              onPress={handleLastNight}
              accessibilityRole="button"
              style={({ pressed }) => [styles.nightLink, pressed && { opacity: 0.8 }]}
            >
              <Text style={styles.nightLinkText}>
                {lastNight
                  ? `Last night: ${formatSpacedSleep(lastNight.durationMin)}. Change it`
                  : "Log last night"}
              </Text>
            </Pressable>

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
  nightLink: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  nightLinkText: { fontSize: 15, fontWeight: "700", color: "#d9d9ee" },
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
