/**
 * Screen 2 — Quick-Add Animated Bottom Sheet ("What do you want to add?").
 * Opened from the `+` button in the floating tab bar across Home, Challenges, Coach, Profile & Deen.
 */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, SlideInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { addCalendarDays, todayISO } from "@/lib/dateUtils";
import {
  computePrayerSchedule,
  getActivePrayerWindow,
} from "@/lib/spiritual/prayerMath";
import { PRAYER_MAP } from "@/lib/spiritual/spiritualCatalog";
import { getDeenSettings } from "@/lib/spiritual/spiritualStorage";
import { getAppSettings } from "@/lib/settings/settingsStorage";
import type { ModulesPrefs } from "@/lib/settings/types";
import { SPIRITUAL_COLORS } from "@/lib/spiritual/spiritualTheme";
import type { PrayerName } from "@/lib/spiritual/types";

export function QuickAddSheet({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [activePrayer, setActivePrayer] = useState<PrayerName>("asr");
  const [prayerSubtitle, setPrayerSubtitle] = useState("Log a prayer");
  const [modules, setModules] = useState<ModulesPrefs>({
    deen: true,
    diet: true,
    fitness: true,
    focus: true,
    challenges: true,
    coach: true,
  });

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    void (async () => {
      try {
        const [settings, appSet] = await Promise.all([
          getDeenSettings(),
          getAppSettings(),
        ]);
        if (!cancelled) setModules(appSet.modules);
        const today = todayISO();
        const sched = computePrayerSchedule({
          isoDate: today,
          lat: settings.lat,
          lng: settings.lng,
          timezoneOffsetHours: settings.timezoneOffsetHours,
          methodId: settings.calculationMethod,
          asrJuristic: settings.asrJuristic,
        });
        const tomorrow = computePrayerSchedule({
          isoDate: addCalendarDays(today, 1),
          lat: settings.lat,
          lng: settings.lng,
          timezoneOffsetHours: settings.timezoneOffsetHours,
          methodId: settings.calculationMethod,
          asrJuristic: settings.asrJuristic,
        });
        const win = getActivePrayerWindow(sched, tomorrow, new Date());
        if (cancelled) return;
        const target = win.isBetweenSunriseAndDhuhr ? "dhuhr" : win.currentPrayer;
        setActivePrayer(target);
        setPrayerSubtitle(`${PRAYER_MAP[win.nextPrayer].label} is next`);
      } catch {
        // fallback
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [visible]);

  const go = (route: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onClose();
    setTimeout(() => {
      router.push(route as any);
    }, 80);
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Animated.View entering={FadeIn.duration(180)} style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <Animated.View
          entering={SlideInDown.springify().damping(22).stiffness(240)}
          style={[
            styles.sheet,
            { paddingBottom: Math.max(insets.bottom, 16) + 10 },
          ]}
        >
          <View style={styles.handle} />
          <Text style={styles.title}>What do you want to add?</Text>

          {/* Primary Violet CTA: New habit */}
          <Pressable
            onPress={() => go("/addHabit")}
            style={({ pressed }) => [
              styles.violetCard,
              pressed && { opacity: 0.92, transform: [{ scale: 0.985 }] },
            ]}
          >
            <View style={styles.violetIconBox}>
              <Ionicons name="add-circle-outline" size={22} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.violetTitle}>New habit</Text>
              <Text style={styles.violetSub}>Something to do every day</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#FFFFFF" />
          </Pressable>

          {/* 2x2 Quick Action Grid (respects Settings -> Modules toggles!) */}
          <View style={styles.grid}>
            {modules.deen ? (
              <Pressable
                onPress={() => go(`/deenPrayerLog?prayer=${activePrayer}`)}
                style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
              >
                <View style={[styles.tileIcon, { backgroundColor: SPIRITUAL_COLORS.emeraldTint }]}>
                  <Ionicons name="moon-outline" size={20} color={SPIRITUAL_COLORS.emeraldIcon} />
                </View>
                <View>
                  <Text style={styles.tileTitle}>Prayer</Text>
                  <Text style={styles.tileSub}>{prayerSubtitle}</Text>
                </View>
              </Pressable>
            ) : null}

            {modules.diet ? (
              <Pressable
                onPress={() => go("/(drawer)/diet")}
                style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
              >
                <View style={[styles.tileIcon, { backgroundColor: SPIRITUAL_COLORS.goldTint }]}>
                  <Ionicons name="restaurant-outline" size={20} color={SPIRITUAL_COLORS.goldIcon} />
                </View>
                <View>
                  <Text style={styles.tileTitle}>Meal</Text>
                  <Text style={styles.tileSub}>Photo or words</Text>
                </View>
              </Pressable>
            ) : null}

            {modules.fitness ? (
              <Pressable
                onPress={() => go("/fitWorkout")}
                style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
              >
                <View style={[styles.tileIcon, { backgroundColor: SPIRITUAL_COLORS.blueTint }]}>
                  <Ionicons name="barbell-outline" size={20} color={SPIRITUAL_COLORS.blueIcon} />
                </View>
                <View>
                  <Text style={styles.tileTitle}>Workout</Text>
                  <Text style={styles.tileSub}>Sets and weight</Text>
                </View>
              </Pressable>
            ) : null}

            {modules.focus ? (
              <Pressable
                onPress={() => go("/(drawer)/focusMode")}
                style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
              >
                <View style={[styles.tileIcon, { backgroundColor: SPIRITUAL_COLORS.violetTint }]}>
                  <Ionicons name="timer-outline" size={20} color={SPIRITUAL_COLORS.violet} />
                </View>
                <View>
                  <Text style={styles.tileTitle}>Focus session</Text>
                  <Text style={styles.tileSub}>25, 50 or 90 min</Text>
                </View>
              </Pressable>
            ) : null}
          </View>

          {/* Soft Coral Urge Rescue Card */}
          <Pressable
            onPress={() => go("/urgeMode")}
            style={({ pressed }) => [styles.urgeCard, pressed && styles.pressed]}
          >
            <View style={styles.urgeIconBox}>
              <Ionicons name="shield-outline" size={20} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.urgeTitle}>I feel an urge</Text>
              <Text style={styles.urgeSub}>Opens help right away</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#A62D16" />
          </Pressable>

          {/* Close Pill */}
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onClose();
            }}
            style={({ pressed }) => [styles.closePill, pressed && { opacity: 0.85 }]}
          >
            <Text style={styles.closeText}>Close</Text>
          </Pressable>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(18, 24, 38, 0.56)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 14,
  },
  handle: {
    width: 44,
    height: 4.5,
    borderRadius: 3,
    backgroundColor: "#9BA3B7",
    alignSelf: "center",
    marginBottom: 4,
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.5,
    color: SPIRITUAL_COLORS.lightInk,
  },
  violetCard: {
    backgroundColor: SPIRITUAL_COLORS.violet,
    borderRadius: 22,
    paddingVertical: 15,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  violetIconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  violetTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#FFFFFF",
  },
  violetSub: {
    fontSize: 13,
    fontWeight: "500",
    color: "rgba(255,255,255,0.84)",
    marginTop: 1,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  tile: {
    width: "48%",
    flexGrow: 1,
    backgroundColor: "#EEF0F7",
    borderRadius: 22,
    padding: 16,
    gap: 14,
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.98 }],
  },
  tileIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  tileTitle: {
    fontSize: 15.5,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  tileSub: {
    fontSize: 13,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.lightMuted,
    marginTop: 2,
  },
  urgeCard: {
    backgroundColor: "#FDECE7",
    borderRadius: 22,
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  urgeIconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: "#C2381D",
    alignItems: "center",
    justifyContent: "center",
  },
  urgeTitle: {
    fontSize: 15.5,
    fontWeight: "800",
    color: "#9B2611",
  },
  urgeSub: {
    fontSize: 13,
    fontWeight: "600",
    color: "#A8331B",
    marginTop: 1,
  },
  closePill: {
    height: 54,
    borderRadius: 27,
    backgroundColor: "#EEF0F7",
    alignItems: "center",
    justifyContent: "center",
  },
  closeText: {
    fontSize: 15.5,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
});

