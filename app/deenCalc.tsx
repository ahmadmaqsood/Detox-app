/** Deen settings · Calculation: whose method, and minutes to match the masjid. Port of `DeenCalc.dc.html`. */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { FiveTimesCard } from "@/components/spiritual/FiveTimesCard";
import { RadioDot } from "@/components/spiritual/RadioDot";
import {
  SectionTitleRow,
  SpiritualButton,
  SpiritualCard,
  SpiritualLoadingView,
  SpiritualScreenHeader,
  SpiritualSegmentedControl,
} from "@/components/spiritual/SpiritualPrimitives";
import { todayISO } from "@/lib/dateUtils";
import { scheduleFor } from "@/lib/spiritual/deenDayRules";
import { deenPlaceLabel } from "@/lib/spiritual/deenLocation";
import {
  CALCULATION_METHODS,
  findCityById,
  findMethodById,
  PRAYER_MAP,
  PRAYERS_META,
} from "@/lib/spiritual/spiritualCatalog";
import { rebuildSpiritualNotifications } from "@/lib/spiritual/spiritualNotifications";
import { getDeenSettings, updateDeenSettings } from "@/lib/spiritual/spiritualStorage";
import { SPIRITUAL_COLORS } from "@/lib/spiritual/spiritualTheme";
import type { DeenSettings, PrayerName } from "@/lib/spiritual/types";

const MAX_ADJUST = 15;

export default function DeenCalcScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  // Changed on this screen, saved with the button
  const [draft, setDraft] = useState<DeenSettings | null>(null);
  const [prayer, setPrayer] = useState<PrayerName>("fajr");
  const [saving, setSaving] = useState(false);
  const today = todayISO();

  useEffect(() => {
    void getDeenSettings().then(setDraft);
  }, []);

  if (!draft) return <SpiritualLoadingView label="Loading prayer times..." />;

  const usualMethod = findCityById(draft.cityId).defaultMethod;
  const usual = scheduleFor(
    { ...draft, calculationMethod: usualMethod, prayerAdjustMin: {} },
    today,
  );
  const schedule = scheduleFor(draft, today);
  const changed = PRAYERS_META.map((p) => p.key).filter(
    (p) => schedule.formatted[p] !== usual.formatted[p],
  );
  const adjust = draft.prayerAdjustMin[prayer] ?? 0;

  const step = (by: number) => {
    Haptics.selectionAsync().catch(() => {});
    const next = Math.max(-MAX_ADJUST, Math.min(MAX_ADJUST, adjust + by));
    setDraft({ ...draft, prayerAdjustMin: { ...draft.prayerAdjustMin, [prayer]: next } });
  };

  const save = async () => {
    if (saving) return;
    setSaving(true);
    await updateDeenSettings({
      calculationMethod: draft.calculationMethod,
      prayerAdjustMin: draft.prayerAdjustMin,
    });
    void rebuildSpiritualNotifications();
    router.back();
  };

  return (
    <View style={styles.root}>
      <SpiritualScreenHeader title="Calculation" onBack={() => router.back()} />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 16) + 100 }]}
        showsVerticalScrollIndicator={false}
      >
        <FiveTimesCard
          title={`${deenPlaceLabel(draft).split(",")[0]}, today`}
          note={
            changed.length
              ? `${changed.length} ${changed.length === 1 ? "time" : "times"} changed`
              : "Usual times"
          }
          schedule={schedule}
          changed={changed}
        />

        <SectionTitleRow title="Who do you follow?" />
        <SpiritualCard style={styles.list}>
          {CALCULATION_METHODS.map((method, i) => {
            const on = method.id === draft.calculationMethod;
            const times = scheduleFor(
              { ...draft, calculationMethod: method.id, prayerAdjustMin: {} },
              today,
            ).formattedShort;
            return (
              <Pressable
                key={method.id}
                onPress={() => setDraft({ ...draft, calculationMethod: method.id })}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                style={[styles.methodRow, i > 0 && styles.line]}
              >
                <RadioDot on={on} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>{method.name}</Text>
                  <Text style={styles.sub}>{method.usedIn}</Text>
                </View>
                <View>
                  <Text style={[styles.sub, { textAlign: "right" }]}>Fajr {times.fajr}</Text>
                  <Text style={[styles.sub, { textAlign: "right" }]}>Isha {times.isha}</Text>
                </View>
              </Pressable>
            );
          })}
        </SpiritualCard>

        <SectionTitleRow title="Match your masjid" />
        <SpiritualCard style={{ gap: 14, paddingHorizontal: 14 }}>
          <SpiritualSegmentedControl<PrayerName>
            value={prayer}
            onChange={setPrayer}
            options={PRAYERS_META.map((p) => ({ value: p.key, label: p.label }))}
          />
          <View style={styles.adjustRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>
                {PRAYER_MAP[prayer].label} at {schedule.formatted[prayer]}
              </Text>
              <Text style={styles.sub}>
                {adjust
                  ? `${Math.abs(adjust)} min ${adjust > 0 ? "later" : "earlier"} than calculated`
                  : "As calculated"}
              </Text>
            </View>
            <Pressable
              onPress={() => step(-1)}
              accessibilityRole="button"
              accessibilityLabel="One minute earlier"
              style={styles.stepBtn}
            >
              <Ionicons name="remove" size={22} color={SPIRITUAL_COLORS.violet} />
            </Pressable>
            <Pressable
              onPress={() => step(1)}
              accessibilityRole="button"
              accessibilityLabel="One minute later"
              style={styles.stepBtn}
            >
              <Ionicons name="add" size={22} color={SPIRITUAL_COLORS.violet} />
            </Pressable>
          </View>
        </SpiritualCard>

        <View style={styles.tip}>
          <Text style={styles.tipText}>
            {`Not sure? Keep "${findMethodById(usualMethod).name}". It is the usual choice where you are. Then compare with your masjid's timetable. Fajr and Maghrib also set when sehri ends and iftar begins.`}
          </Text>
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <SpiritualButton label="Save" onPress={() => void save()} disabled={saving} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: SPIRITUAL_COLORS.lightBg },
  content: { paddingHorizontal: 20, paddingTop: 4, gap: 16 },
  list: { paddingVertical: 2, paddingHorizontal: 16 },
  methodRow: {
    minHeight: 74,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 9,
  },
  line: { borderTopWidth: 1, borderTopColor: SPIRITUAL_COLORS.lightDivider },
  title: { fontSize: 15, fontWeight: "700", lineHeight: 20, color: SPIRITUAL_COLORS.lightInk },
  sub: { fontSize: 13, fontWeight: "500", lineHeight: 19, color: SPIRITUAL_COLORS.lightMuted },
  adjustRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 4 },
  stepBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: SPIRITUAL_COLORS.violetTint,
  },
  tip: { backgroundColor: SPIRITUAL_COLORS.blueTint, borderRadius: 22, padding: 16 },
  tipText: { fontSize: 14, fontWeight: "600", lineHeight: 21, color: SPIRITUAL_COLORS.blueDeepText },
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
