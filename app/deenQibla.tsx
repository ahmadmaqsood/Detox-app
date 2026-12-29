/**
 * Screen 7 — Deen 7 · Qibla (`app/deenQibla.tsx`, Dark `#14123C`)
 * Exact match to DeenQibla.dc.html:
 * - Real spherical-trigonometry Qibla bearing & Haversine distance from user's selected city
 * - Live Magnetometer compass via `expo-sensors` with haptic buzz on ±5° Qibla alignment
 * - Graceful ambient sway fallback on simulators/devices without magnetometer
 */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useRouter } from "expo-router";
import { Magnetometer } from "expo-sensors";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  SpiritualLoadingView,
  SpiritualScreenHeader,
} from "@/components/spiritual/SpiritualPrimitives";
import { QiblaCompassSvg } from "@/components/spiritual/figures/QiblaCompassSvg";
import { CityPickerModal } from "@/components/spiritual/modals/CityPickerModal";
import { computeQiblaInfo } from "@/lib/spiritual/prayerMath";
import { findCityById } from "@/lib/spiritual/spiritualCatalog";
import {
  getDeenSettings,
  selectDeenCity,
} from "@/lib/spiritual/spiritualStorage";
import { SPIRITUAL_COLORS } from "@/lib/spiritual/spiritualTheme";
import type { DeenSettings } from "@/lib/spiritual/types";

export default function DeenQiblaScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [settings, setSettings] = useState<DeenSettings | null>(null);
  const [heading, setHeading] = useState<number>(240);
  const [hasLiveSensor, setHasLiveSensor] = useState(false);
  const [cityModalOpen, setCityModalOpen] = useState(false);

  const wasAlignedRef = useRef(false);
  const smoothedRef = useRef<number | null>(null);

  const load = useCallback(async () => {
    const s = await getDeenSettings();
    setSettings(s);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  // Subscribe to real device Magnetometer when available
  useEffect(() => {
    if (Platform.OS === "web") return;
    let active = true;
    let subscription: { remove: () => void } | null = null;

    void (async () => {
      try {
        const available = await Magnetometer.isAvailableAsync();
        if (!available || !active) return;
        Magnetometer.setUpdateInterval(100);
        subscription = Magnetometer.addListener((data) => {
          const { x, y } = data;
          if (Math.abs(x) < 0.001 && Math.abs(y) < 0.001) return;
          let angle = Math.atan2(y, x) * (180 / Math.PI);
          angle = (angle - 90 + 360) % 360;
          const compassHeading = (360 - angle) % 360;

          // Smooth circular interpolation
          if (smoothedRef.current === null) {
            smoothedRef.current = compassHeading;
          } else {
            const diff = ((compassHeading - smoothedRef.current + 540) % 360) - 180;
            smoothedRef.current = (smoothedRef.current + diff * 0.22 + 360) % 360;
          }
          setHasLiveSensor(true);
          setHeading(Math.round(smoothedRef.current));
        });
      } catch {
        // graceful fallback to ambient compass preview
      }
    })();

    return () => {
      active = false;
      subscription?.remove();
    };
  }, []);

  const qibla = useMemo(() => {
    if (!settings) return null;
    return computeQiblaInfo(settings.lat, settings.lng);
  }, [settings]);

  // Trigger gentle haptic buzz when facing Qibla (±5°)
  useEffect(() => {
    if (!qibla || !hasLiveSensor) return;
    const relDelta = ((qibla.bearingDeg - heading + 540) % 360) - 180;
    const alignedNow = Math.abs(relDelta) <= 5;
    if (alignedNow && !wasAlignedRef.current) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    wasAlignedRef.current = alignedNow;
  }, [heading, qibla, hasLiveSensor]);

  if (!settings || !qibla) {
    return <SpiritualLoadingView dark label="Finding Qibla direction..." />;
  }

  const city = findCityById(settings.cityId);
  const effectiveHeading = hasLiveSensor ? heading : (qibla.bearingDeg - 28 + 360) % 360;
  const relDelta = ((qibla.bearingDeg - effectiveHeading + 540) % 360) - 180;
  const absDelta = Math.round(Math.abs(relDelta));
  const isAligned = hasLiveSensor && absDelta <= 5;

  const guidanceHeadline = isAligned
    ? "Facing Qibla"
    : !hasLiveSensor
      ? `Face ${qibla.bearingDeg}° ${qibla.cardinal}`
      : relDelta > 0
        ? `Turn right ${absDelta}°`
        : `Turn left ${absDelta}°`;

  return (
    <View style={styles.root}>
      <SpiritualScreenHeader
        title="Qibla"
        onBack={() => router.back()}
        dark
        right={
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setCityModalOpen(true);
            }}
            style={styles.cityPill}
          >
            <Text style={styles.cityPillText}>
              {settings.customCityName ?? city.name}
            </Text>
          </Pressable>
        }
      />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Guidance Headline */}
        <View style={styles.guidanceBlock}>
          <Text
            style={[
              styles.guidanceTitle,
              isAligned && { color: SPIRITUAL_COLORS.mint },
            ]}
          >
            {guidanceHeadline}
          </Text>
          <Text style={styles.guidanceSub}>
            {hasLiveSensor
              ? "The phone buzzes softly when you face it"
              : "Live compass activates automatically on a device with a magnetometer"}
          </Text>
        </View>

        {/* Animated Compass Dial */}
        <QiblaCompassSvg
          headingDeg={effectiveHeading}
          qiblaBearingDeg={qibla.bearingDeg}
          hasLiveSensor={hasLiveSensor}
          size={316}
        />

        {/* 2 Metric Tiles */}
        <View style={styles.metricsRow}>
          <View style={styles.metricTile}>
            <Text style={styles.metricLabel}>Direction</Text>
            <Text style={styles.metricVal}>
              {qibla.bearingDeg}° {qibla.cardinal}
            </Text>
          </View>
          <View style={styles.metricTile}>
            <Text style={styles.metricLabel}>To the Kaaba</Text>
            <Text style={styles.metricVal}>
              {qibla.distanceKm.toLocaleString("en-US")} km
            </Text>
          </View>
        </View>

        {/* Calibration Tip */}
        <View style={styles.tipRow}>
          <Ionicons name="magnet-outline" size={20} color={SPIRITUAL_COLORS.darkMuted} />
          <Text style={styles.tipText}>
            If the needle jumps, move away from metal and wave the phone in a figure 8.
          </Text>
        </View>
      </ScrollView>

      <CityPickerModal
        visible={cityModalOpen}
        mode="city"
        selectedCityId={settings.cityId}
        selectedMethodId={settings.calculationMethod}
        onSelectCity={async (cityId) => {
          const next = await selectDeenCity(cityId);
          setSettings(next);
        }}
        onSelectMethod={() => {}}
        onClose={() => setCityModalOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: SPIRITUAL_COLORS.darkBg,
  },
  cityPill: {
    backgroundColor: SPIRITUAL_COLORS.darkGlass,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
  cityPillText: {
    fontSize: 13.5,
    fontWeight: "700",
    color: SPIRITUAL_COLORS.darkInk,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 6,
    gap: 18,
    flexGrow: 1,
    justifyContent: "space-between",
  },
  guidanceBlock: {
    alignItems: "center",
    gap: 6,
  },
  guidanceTitle: {
    fontSize: 36,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.white,
    letterSpacing: -1.1,
    textAlign: "center",
  },
  guidanceSub: {
    fontSize: 14.5,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.darkMuted,
    textAlign: "center",
    paddingHorizontal: 10,
  },
  metricsRow: {
    flexDirection: "row",
    gap: 12,
  },
  metricTile: {
    flex: 1,
    backgroundColor: SPIRITUAL_COLORS.darkGlass,
    borderRadius: 22,
    paddingVertical: 14,
    paddingHorizontal: 16,
    gap: 4,
  },
  metricLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.darkMuted,
  },
  metricVal: {
    fontSize: 21,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.white,
    letterSpacing: -0.4,
  },
  tipRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingHorizontal: 4,
  },
  tipText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.darkMuted,
    lineHeight: 20,
  },
});

