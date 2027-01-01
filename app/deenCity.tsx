/** Deen settings · Your city: the phone's location or a city from the list. Port of `DeenCity.dc.html`. */

import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { FiveTimesCard } from "@/components/spiritual/FiveTimesCard";
import { RadioDot } from "@/components/spiritual/RadioDot";
import {
  IconTile,
  SectionTitleRow,
  SpiritualButton,
  SpiritualCard,
  SpiritualLoadingView,
  SpiritualScreenHeader,
  SpiritualToggle,
} from "@/components/spiritual/SpiritualPrimitives";
import { todayISO } from "@/lib/dateUtils";
import { scheduleFor } from "@/lib/spiritual/deenDayRules";
import {
  deenPlaceLabel,
  findMyPlace,
  placeForCity,
  type DeenPlace,
} from "@/lib/spiritual/deenLocation";
import { CITIES_CATALOG } from "@/lib/spiritual/spiritualCatalog";
import { rebuildSpiritualNotifications } from "@/lib/spiritual/spiritualNotifications";
import { getDeenSettings, updateDeenSettings } from "@/lib/spiritual/spiritualStorage";
import { SPIRITUAL_COLORS } from "@/lib/spiritual/spiritualTheme";
import type { DeenSettings } from "@/lib/spiritual/types";

export default function DeenCityScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [settings, setSettings] = useState<DeenSettings | null>(null);
  // Chosen on this screen, saved with the button
  const [place, setPlace] = useState<DeenPlace | null>(null);
  const [search, setSearch] = useState("");
  const [locating, setLocating] = useState(false);
  const [saving, setSaving] = useState(false);
  const today = todayISO();

  useEffect(() => {
    void getDeenSettings().then(setSettings);
  }, []);

  const shown = useMemo<DeenSettings | null>(
    () => (settings ? { ...settings, ...(place ? { ...place, prayerAdjustMin: {} } : {}) } : null),
    [settings, place],
  );

  const groups = useMemo(() => {
    if (!settings) return [];
    const wanted = search.trim().toLowerCase();
    const rows = CITIES_CATALOG.filter(
      (c) =>
        !wanted ||
        c.name.toLowerCase().includes(wanted) ||
        c.country.toLowerCase().includes(wanted),
    ).map((city) => ({
      city,
      fajr: scheduleFor({ ...settings, ...placeForCity(city), prayerAdjustMin: {} }, today)
        .formattedShort.fajr,
    }));
    return [
      { title: "Pakistan", rows: rows.filter((r) => r.city.country === "Pakistan") },
      { title: "Other countries", rows: rows.filter((r) => r.city.country !== "Pakistan") },
    ].filter((g) => g.rows.length > 0);
  }, [settings, search, today]);

  if (!settings || !shown) return <SpiritualLoadingView label="Loading cities..." />;

  const setMyLocation = async (on: boolean) => {
    if (locating) return;
    if (!on) {
      setPlace({ ...shown, useMyLocation: false });
      return;
    }
    setLocating(true);
    const found = await findMyPlace(shown);
    setLocating(false);
    if ("place" in found) {
      setPlace(found.place);
      setSearch("");
    } else if (found.error === "denied") {
      Alert.alert("Location is off", "Allow location for this app, or pick your city below.", [
        { text: "Pick a city", style: "cancel" },
        { text: "Open settings", onPress: () => void Linking.openSettings() },
      ]);
    } else {
      Alert.alert("Location not found", "Turn on location on your phone, or pick your city below.");
    }
  };

  const save = async () => {
    if (saving) return;
    setSaving(true);
    if (place) {
      const { cityId, customCityName, lat, lng, timezoneOffsetHours, useMyLocation } = place;
      const { calculationMethod, asrJuristic } = place;
      const moved = cityId !== settings.cityId || lat !== settings.lat || lng !== settings.lng;
      await updateDeenSettings({
        cityId,
        customCityName,
        lat,
        lng,
        timezoneOffsetHours,
        useMyLocation,
        // Another city follows its own usual method, and has another masjid
        ...(moved ? { calculationMethod, asrJuristic, prayerAdjustMin: {} } : {}),
      });
      void rebuildSpiritualNotifications();
    }
    router.back();
  };

  const label = deenPlaceLabel(shown);

  return (
    <View style={styles.root}>
      <SpiritualScreenHeader title="Your city" onBack={() => router.back()} />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 16) + 100 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <SpiritualCard style={styles.locationCard}>
          <IconTile
            icon="locate-outline"
            bg={SPIRITUAL_COLORS.violetTint}
            color={SPIRITUAL_COLORS.violet}
          />
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Use my location</Text>
            <Text style={styles.sub}>
              {locating
                ? "Finding you..."
                : shown.useMyLocation
                  ? "Updates when you travel"
                  : "Off. Your city stays fixed"}
            </Text>
          </View>
          <SpiritualToggle
            value={shown.useMyLocation}
            onValueChange={(v) => void setMyLocation(v)}
            accessibilityLabel="Use my location"
          />
        </SpiritualCard>

        <FiveTimesCard title={label} note="Today" schedule={scheduleFor(shown, today)} />

        <SpiritualCard style={styles.searchCard}>
          <Ionicons name="search" size={20} color={SPIRITUAL_COLORS.lightMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search a city"
            placeholderTextColor={SPIRITUAL_COLORS.lightPlaceholder}
            accessibilityLabel="Search a city"
            autoCorrect={false}
            style={styles.searchInput}
          />
        </SpiritualCard>

        {groups.map((group) => (
          <View key={group.title} style={{ gap: 10 }}>
            <SectionTitleRow title={group.title} />
            <SpiritualCard style={styles.list}>
              {group.rows.map(({ city, fajr }, i) => {
                const on = !shown.useMyLocation && shown.cityId === city.id;
                return (
                  <Pressable
                    key={city.id}
                    onPress={() => setPlace(placeForCity(city))}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    style={[styles.cityRow, i > 0 && styles.line]}
                  >
                    <RadioDot on={on} />
                    <Text style={[styles.title, { flex: 1 }]}>{city.name}</Text>
                    <Text style={styles.sub}>Fajr {fajr}</Text>
                  </Pressable>
                );
              })}
            </SpiritualCard>
          </View>
        ))}

        {groups.length === 0 ? (
          <SpiritualCard style={styles.none}>
            <Text style={styles.title}>{`No city called "${search.trim()}"`}</Text>
            <Text style={[styles.sub, { textAlign: "center" }]}>
              Check the spelling, or pick the nearest big city. The times will be very close.
            </Text>
          </SpiritualCard>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <SpiritualButton
          label={shown.useMyLocation ? "Use my location" : `Use ${label.split(",")[0]}`}
          onPress={() => void save()}
          disabled={saving || locating}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: SPIRITUAL_COLORS.lightBg },
  content: { paddingHorizontal: 20, paddingTop: 4, gap: 16 },
  locationCard: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 14 },
  searchCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 4,
    paddingHorizontal: 16,
  },
  searchInput: { flex: 1, height: 48, fontSize: 16, color: SPIRITUAL_COLORS.lightInk },
  list: { paddingVertical: 2, paddingHorizontal: 16 },
  cityRow: { minHeight: 54, flexDirection: "row", alignItems: "center", gap: 14 },
  line: { borderTopWidth: 1, borderTopColor: SPIRITUAL_COLORS.lightDivider },
  none: { alignItems: "center", gap: 4, paddingVertical: 22 },
  title: { fontSize: 15, fontWeight: "700", color: SPIRITUAL_COLORS.lightInk },
  sub: { fontSize: 13, fontWeight: "500", lineHeight: 19, color: SPIRITUAL_COLORS.lightMuted },
  footer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 20,
    paddingTop: 10,
    backgroundColor: SPIRITUAL_COLORS.lightBg,
  },
});
