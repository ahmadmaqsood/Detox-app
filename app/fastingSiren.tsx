/**
 * The siren at the end of sehri (Fajr) and at iftar (Maghrib): it opens by itself when the app
 * is in front, or from the notification. The duas are on it, above the timer.
 */

import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { Ionicons } from "@expo/vector-icons";
import { LightStatusBar } from "@/components/spiritual/LightStatusBar";
import { FastingDuaCard } from "@/components/spiritual/FastingDuaCard";
import { useLoopPhase } from "@/components/urge/figures/useLoopPhase";
import { todayISO } from "@/lib/dateUtils";
import { ramadanDayOn, scheduleFor } from "@/lib/spiritual/deenDayRules";
import { playSiren, SIREN_SECONDS } from "@/lib/spiritual/siren";
import { IFTAR_DUA, IFTAR_DUA_BEFORE, SEHRI_DUA } from "@/lib/spiritual/spiritualCatalog";
import {
  getDeenSettings,
  getFastingState,
  getRamadanState,
  setRamadanFastDay,
  updateFastingState,
} from "@/lib/spiritual/spiritualStorage";
import { SPIRITUAL_COLORS } from "@/lib/spiritual/spiritualTheme";

export default function FastingSirenScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    kind?: string;
    day?: string;
    ring?: string;
    test?: string;
  }>();
  const isIftar = params.kind !== "sehri";
  const isTest = params.test === "1";
  const day = params.day ?? todayISO();

  const [clock, setClock] = useState("");
  const [ramadanDay, setRamadanDay] = useState<number | null>(null);
  const [kept, setKept] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [noSound, setNoSound] = useState(false);
  const stopRef = useRef<(() => void) | null>(null);
  const openRef = useRef(true);
  const phase = useLoopPhase(2220, false, 30);
  const ringing = secondsLeft > 0;

  const stop = useCallback(() => {
    stopRef.current?.();
    stopRef.current = null;
    setSecondsLeft(0);
  }, []);

  const ring = useCallback(async () => {
    stopRef.current?.();
    const stopSound = await playSiren();
    // Closed while the sound was loading
    if (!openRef.current) {
      stopSound?.();
      return;
    }
    stopRef.current = stopSound;
    setNoSound(!stopSound);
    if (stopSound) setSecondsLeft(SIREN_SECONDS);
  }, []);

  useEffect(() => {
    openRef.current = true;
    if (params.ring === "1") void ring();
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "background") stop();
    });
    return () => {
      openRef.current = false;
      sub.remove();
      stopRef.current?.();
      stopRef.current = null;
    };
  }, [params.ring, ring, stop]);

  useEffect(() => {
    if (!ringing) return;
    const id = setTimeout(() => {
      if (secondsLeft <= 1) stop();
      else setSecondsLeft(secondsLeft - 1);
    }, 1000);
    return () => clearTimeout(id);
  }, [ringing, secondsLeft, stop]);

  useEffect(() => {
    void (async () => {
      const [settings, ramadan, fasting] = await Promise.all([
        getDeenSettings(),
        getRamadanState(),
        getFastingState(),
      ]);
      const { formatted } = scheduleFor(settings, day);
      const dayNumber = ramadanDayOn(settings, ramadan, day);
      setClock(isIftar ? formatted.maghrib : formatted.fajr);
      setRamadanDay(dayNumber);
      setKept(
        dayNumber > 0
          ? ramadan.fastDays[dayNumber] === 1
          : fasting.completedFastDates.includes(day),
      );
    })();
  }, [day, isIftar]);

  const close = () => {
    stop();
    if (router.canGoBack()) router.back();
    else router.replace("/(drawer)/spiritualChallenges" as any);
  };

  const keepFast = async () => {
    if (ramadanDay === null) return;
    stop();
    if (ramadanDay > 0) await setRamadanFastDay(ramadanDay, () => 1);
    else {
      await updateFastingState((f) => ({
        completedFastDates: Array.from(new Set([...f.completedFastDates, day])),
      }));
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setKept(true);
  };

  return (
    <View
      style={[
        styles.root,
        { paddingTop: insets.top + 22, paddingBottom: Math.max(insets.bottom, 16) + 12 },
      ]}
    >
      <LightStatusBar />
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg width="100%" height="100%" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="sirenSky" x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset="0%" stopColor={isIftar ? "#5B2A4E" : "#2B2478"} />
              <Stop offset="45%" stopColor={isIftar ? "#33225C" : "#1B1850"} />
              <Stop offset="100%" stopColor="#14123C" />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#sirenSky)" />
        </Svg>
      </View>

      <View style={styles.head}>
        <Text style={styles.eyebrow}>
          {isTest ? "This is a test" : isIftar ? "Maghrib has begun" : "Fajr has begun"}
        </Text>
        <Text style={styles.clock}>{clock || " "}</Text>
        <Text style={styles.title}>
          {isIftar ? "Time to break your fast" : "Sehri time is over"}
        </Text>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.duas}
        showsVerticalScrollIndicator={false}
      >
        {isIftar ? (
          <>
            <FastingDuaCard dua={IFTAR_DUA_BEFORE} />
            <FastingDuaCard dua={IFTAR_DUA} />
          </>
        ) : ramadanDay === 0 ? (
          <View style={styles.note}>
            <Text style={styles.noteText}>
              {"Make the intention for today's fast in your heart. No special words are needed."}
            </Text>
          </View>
        ) : (
          <FastingDuaCard dua={SEHRI_DUA} />
        )}
      </ScrollView>

      <View style={styles.sirenRow}>
        <View style={styles.sirenStage}>
          <Svg width={96} height={96} viewBox="-48 -48 96 96" style={StyleSheet.absoluteFill}>
            {ringing
              ? [0, 1, 2].map((k) => {
                  const u = (phase + k / 3) % 1;
                  return (
                    <Circle
                      key={k}
                      r={26 + u * 21}
                      fill="none"
                      stroke={SPIRITUAL_COLORS.gold}
                      strokeWidth={2.5}
                      opacity={0.8 * (1 - u)}
                    />
                  );
                })
              : null}
            <Circle r={26} fill={SPIRITUAL_COLORS.gold} />
          </Svg>
          <Ionicons
            name={ringing ? "volume-high" : "volume-mute-outline"}
            size={26}
            color={SPIRITUAL_COLORS.goldDeepText}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.sirenTitle}>
            {ringing ? `Siren, ${secondsLeft} s left` : "Siren is quiet"}
          </Text>
          <Text style={styles.sirenSub}>
            {noSound
              ? "The sound works after you install the newest app version"
              : ringing
                ? "It stops by itself"
                : "Tap play to hear it"}
          </Text>
        </View>
        <Pressable
          onPress={() => (ringing ? stop() : void ring())}
          accessibilityRole="button"
          accessibilityLabel={ringing ? "Stop the siren" : "Play the siren"}
          style={styles.smallPill}
        >
          <Text style={styles.smallPillText}>{ringing ? "Stop" : "Play"}</Text>
        </Pressable>
      </View>

      <View style={{ gap: 10 }}>
        {isIftar && !isTest ? (
          <Pressable
            onPress={() => void keepFast()}
            disabled={kept}
            accessibilityRole="button"
            style={[styles.mainBtn, kept && styles.mainBtnDone]}
          >
            <Text style={[styles.mainBtnText, kept && { color: SPIRITUAL_COLORS.mint }]}>
              {kept ? "Fast saved" : "I kept my fast"}
            </Text>
          </Pressable>
        ) : null}
        <Pressable onPress={close} accessibilityRole="button" style={styles.closeBtn}>
          <Text style={styles.closeText}>Close</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    paddingHorizontal: 22,
    gap: 16,
    backgroundColor: SPIRITUAL_COLORS.darkBg,
  },
  head: { alignItems: "center", gap: 2 },
  eyebrow: { fontSize: 14, fontWeight: "700", color: SPIRITUAL_COLORS.gold },
  clock: {
    fontSize: 56,
    lineHeight: 64,
    fontWeight: "800",
    letterSpacing: -1.5,
    color: SPIRITUAL_COLORS.white,
    fontVariant: ["tabular-nums"],
  },
  title: { fontSize: 21, fontWeight: "800", color: SPIRITUAL_COLORS.white },
  duas: { gap: 12, flexGrow: 1, justifyContent: "center" },
  note: { borderRadius: 24, padding: 20, backgroundColor: SPIRITUAL_COLORS.darkGlass },
  noteText: { fontSize: 16, lineHeight: 24, color: SPIRITUAL_COLORS.darkInk },
  sirenRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  sirenStage: { width: 96, height: 96, alignItems: "center", justifyContent: "center" },
  sirenTitle: { fontSize: 16, fontWeight: "800", color: SPIRITUAL_COLORS.white },
  sirenSub: { fontSize: 13, lineHeight: 18, color: SPIRITUAL_COLORS.darkMuted },
  smallPill: {
    minHeight: 48,
    paddingHorizontal: 22,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: SPIRITUAL_COLORS.darkGlassMid,
  },
  smallPillText: { fontSize: 15, fontWeight: "800", color: SPIRITUAL_COLORS.white },
  mainBtn: {
    height: 58,
    borderRadius: 29,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: SPIRITUAL_COLORS.mint,
  },
  mainBtnDone: { backgroundColor: SPIRITUAL_COLORS.darkGlass },
  mainBtnText: { fontSize: 17, fontWeight: "800", color: SPIRITUAL_COLORS.mintInk },
  closeBtn: { height: 48, alignItems: "center", justifyContent: "center" },
  closeText: { fontSize: 15, fontWeight: "700", color: SPIRITUAL_COLORS.darkMuted },
});
