import { useRouter } from "expo-router";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";

import { Ionicons } from "@expo/vector-icons";
import { SpiritualCard, SpiritualToggle } from "@/components/spiritual/SpiritualPrimitives";
import { openExactAlarmSettings } from "@/lib/spiritual/siren";
import { rebuildSpiritualNotifications } from "@/lib/spiritual/spiritualNotifications";
import { updateDeenSettings } from "@/lib/spiritual/spiritualStorage";
import { SPIRITUAL_COLORS } from "@/lib/spiritual/spiritualTheme";
import type { DeenSettings, PrayerSchedule } from "@/lib/spiritual/types";

/** Switches for the sehri and iftar siren, and a way to hear it now. */
export function FastingSirenCard({
  settings,
  schedule,
  onChange,
}: {
  settings: DeenSettings;
  schedule: PrayerSchedule;
  onChange: (next: DeenSettings) => void;
}) {
  const router = useRouter();

  const save = async (patch: Partial<DeenSettings>) => {
    // Saves wait for each other, so a second quick tap is kept too
    onChange(await updateDeenSettings(patch));
    void rebuildSpiritualNotifications();
  };

  return (
    <SpiritualCard style={styles.card}>
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Siren when sehri ends</Text>
          <Text style={styles.sub}>
            About 30 seconds at Fajr, {schedule.formatted.fajr}, on days you fast
          </Text>
        </View>
        <SpiritualToggle
          value={settings.sehriSirenEnabled}
          onValueChange={(v) => void save({ sehriSirenEnabled: v })}
          accessibilityLabel="Siren when sehri ends"
        />
      </View>
      <View style={styles.divider} />
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Siren at iftar</Text>
          <Text style={styles.sub}>
            About 30 seconds at Maghrib, {schedule.formatted.maghrib}, with the dua
          </Text>
        </View>
        <SpiritualToggle
          value={settings.iftarSirenEnabled}
          onValueChange={(v) => void save({ iftarSirenEnabled: v })}
          accessibilityLabel="Siren at iftar"
        />
      </View>
      <View style={styles.divider} />
      <Pressable
        style={styles.row}
        accessibilityRole="button"
        onPress={() => router.push("/fastingSiren?kind=iftar&ring=1&test=1" as any)}
      >
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Hear the siren</Text>
          <Text style={styles.sub}>See what it looks and sounds like</Text>
        </View>
        <Ionicons name="volume-high-outline" size={22} color={SPIRITUAL_COLORS.violet} />
      </Pressable>
      {Platform.OS === "android" && Number(Platform.Version) >= 31 ? (
        <>
          <View style={styles.divider} />
          <Pressable
            style={styles.row}
            accessibilityRole="button"
            onPress={() => void openExactAlarmSettings()}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Ring on the exact minute</Text>
              <Text style={styles.sub}>
                {"Allow \"Alarms & reminders\" for this app. Without it Android can be late"}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={SPIRITUAL_COLORS.lightMuted} />
          </Pressable>
        </>
      ) : null}
    </SpiritualCard>
  );
}

const styles = StyleSheet.create({
  card: { paddingVertical: 4, paddingHorizontal: 18 },
  row: {
    minHeight: 66,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 11,
  },
  divider: { height: 1, backgroundColor: SPIRITUAL_COLORS.lightDivider },
  title: { fontSize: 15, fontWeight: "800", color: SPIRITUAL_COLORS.lightInk },
  sub: {
    fontSize: 13,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.lightMuted,
    marginTop: 2,
    lineHeight: 18,
  },
});
