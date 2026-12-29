/**
 * Screen 9 — Deen 9 · Settings (`app/deenSetup.tsx`, Light `#F1F3F8`)
 * Exact match to DeenSetup.dc.html:
 * - Muslim mode master switch
 * - Prayer times: City picker, Calculation method picker, Asr time (Hanafi vs Standard with live times)
 * - Reminders: Adhan, Before time runs out (30 min), Quiet the phone (10 min)
 * - Made for you: Islamic date shift (-2..+2 days), Ramadan mode, Excused days, Keep worship private
 */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  SectionTitleRow,
  SpiritualCard,
  SpiritualLoadingView,
  SpiritualScreenHeader,
  SpiritualSegmentedControl,
  SpiritualToggle,
} from "@/components/spiritual/SpiritualPrimitives";
import { CityPickerModal } from "@/components/spiritual/modals/CityPickerModal";
import { todayISO } from "@/lib/dateUtils";
import {
  computePrayerSchedule,
  gregorianToHijri,
} from "@/lib/spiritual/prayerMath";
import {
  findCityById,
  findMethodById,
} from "@/lib/spiritual/spiritualCatalog";
import { rebuildSpiritualNotifications } from "@/lib/spiritual/spiritualNotifications";
import {
  getDeenSettings,
  selectDeenCity,
  updateDeenSettings,
} from "@/lib/spiritual/spiritualStorage";
import { SPIRITUAL_COLORS } from "@/lib/spiritual/spiritualTheme";
import type { AsrJuristic, DeenSettings } from "@/lib/spiritual/types";

const OFFSET_CYCLE = [0, 1, 2, -2, -1];

export default function DeenSetupScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [settings, setSettings] = useState<DeenSettings | null>(null);
  const [pickerMode, setPickerMode] = useState<"city" | "method" | null>(null);

  const today = todayISO();

  const load = useCallback(async () => {
    const s = await getDeenSettings();
    setSettings(s);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const asrPreview = useMemo(() => {
    if (!settings) return { hanafi: "--:--", standard: "--:--" };
    const hanafiSched = computePrayerSchedule({
      isoDate: today,
      lat: settings.lat,
      lng: settings.lng,
      timezoneOffsetHours: settings.timezoneOffsetHours,
      methodId: settings.calculationMethod,
      asrJuristic: "hanafi",
    });
    const stdSched = computePrayerSchedule({
      isoDate: today,
      lat: settings.lat,
      lng: settings.lng,
      timezoneOffsetHours: settings.timezoneOffsetHours,
      methodId: settings.calculationMethod,
      asrJuristic: "standard",
    });
    return {
      hanafi: hanafiSched.formattedShort.asr,
      standard: stdSched.formattedShort.asr,
    };
  }, [settings, today]);

  if (!settings) {
    return <SpiritualLoadingView label="Loading Deen settings..." />;
  }

  const city = findCityById(settings.cityId);
  const method = findMethodById(settings.calculationMethod);
  const hijri = gregorianToHijri(today, settings.hijriOffsetDays);

  const patchAndSync = async (patch: Partial<DeenSettings>) => {
    const next = await updateDeenSettings(patch);
    setSettings(next);
    void rebuildSpiritualNotifications();
  };

  const cycleHijriOffset = () => {
    Haptics.selectionAsync().catch(() => {});
    const idx = OFFSET_CYCLE.indexOf(settings.hijriOffsetDays);
    const nextOffset = OFFSET_CYCLE[(idx + 1) % OFFSET_CYCLE.length];
    void patchAndSync({ hijriOffsetDays: nextOffset });
  };

  const offsetLabel =
    settings.hijriOffsetDays === 0
      ? "0 days"
      : settings.hijriOffsetDays > 0
        ? `+${settings.hijriOffsetDays} day${settings.hijriOffsetDays === 1 ? "" : "s"}`
        : `${settings.hijriOffsetDays} day${settings.hijriOffsetDays === -1 ? "" : "s"}`;

  return (
    <View style={styles.root}>
      <SpiritualScreenHeader title="Deen settings" onBack={() => router.back()} />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + 30 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Master Muslim Mode Card */}
        <SpiritualCard style={styles.rowCard}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Muslim mode</Text>
            <Text style={styles.rowSub}>Adds Deen to your home and tab bar</Text>
          </View>
          <SpiritualToggle
            value={settings.muslimModeEnabled}
            onValueChange={(val) => void patchAndSync({ muslimModeEnabled: val })}
            accessibilityLabel="Muslim mode"
          />
        </SpiritualCard>

        {/* Prayer times section */}
        <SectionTitleRow title="Prayer times" />
        <SpiritualCard style={styles.groupCard}>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setPickerMode("city");
            }}
            style={styles.groupRow}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>City</Text>
              <Text style={styles.rowSub}>
                {settings.customCityName ?? city.name}, {city.country}
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={SPIRITUAL_COLORS.lightMuted}
            />
          </Pressable>

          <View style={styles.divider} />

          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setPickerMode("method");
            }}
            style={styles.groupRow}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Calculation</Text>
              <Text style={styles.rowSub}>{method.name}</Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={SPIRITUAL_COLORS.lightMuted}
            />
          </Pressable>

          <View style={styles.divider} />

          <View style={styles.asrSection}>
            <Text style={styles.rowTitle}>Asr time</Text>
            <SpiritualSegmentedControl<AsrJuristic>
              value={settings.asrJuristic}
              onChange={(val) => void patchAndSync({ asrJuristic: val })}
              options={[
                { value: "hanafi", label: `Hanafi, ${asrPreview.hanafi}` },
                { value: "standard", label: `Standard, ${asrPreview.standard}` },
              ]}
            />
          </View>
        </SpiritualCard>

        {/* Reminders section */}
        <SectionTitleRow title="Reminders" />
        <SpiritualCard style={styles.groupCard}>
          <View style={styles.groupRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Adhan</Text>
              <Text style={styles.rowSub}>
                Full adhan at Fajr, soft tone for the rest
              </Text>
            </View>
            <SpiritualToggle
              value={settings.adhanEnabled}
              onValueChange={(val) => void patchAndSync({ adhanEnabled: val })}
              accessibilityLabel="Adhan alerts"
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.groupRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Before time runs out</Text>
              <Text style={styles.rowSub}>
                {settings.beforeEndMinutes || 30} minutes before each prayer ends
              </Text>
            </View>
            <SpiritualToggle
              value={settings.beforeEndReminderEnabled}
              onValueChange={(val) =>
                void patchAndSync({ beforeEndReminderEnabled: val })
              }
              accessibilityLabel="Reminder before prayer time ends"
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.groupRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Quiet the phone</Text>
              <Text style={styles.rowSub}>
                Silences apps for {settings.quietPhoneMinutes || 10} minutes at prayer
              </Text>
            </View>
            <SpiritualToggle
              value={settings.quietPhoneEnabled}
              onValueChange={(val) => void patchAndSync({ quietPhoneEnabled: val })}
              accessibilityLabel="Quiet the phone at prayer"
            />
          </View>
        </SpiritualCard>

        {/* Made for you section */}
        <SectionTitleRow title="Made for you" />
        <SpiritualCard style={styles.groupCard}>
          <View style={styles.groupRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Islamic date</Text>
              <Text style={styles.rowSub}>
                {hijri.shortFormatted}. Shift a day to match your moon
              </Text>
            </View>
            <Pressable onPress={cycleHijriOffset} style={styles.offsetChip}>
              <Text style={styles.offsetChipText}>{offsetLabel}</Text>
            </Pressable>
          </View>

          <View style={styles.divider} />

          <View style={styles.groupRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Ramadan mode</Text>
              <Text style={styles.rowSub}>Turns on when you confirm the moon</Text>
            </View>
            <SpiritualToggle
              value={settings.ramadanModeEnabled}
              onValueChange={(val) =>
                void patchAndSync({
                  ramadanModeEnabled: val,
                  ramadanStartIso: val ? settings.ramadanStartIso ?? today : null,
                })
              }
              accessibilityLabel="Ramadan mode"
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.groupRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Excused days</Text>
              <Text style={styles.rowSub}>Pauses prayers and fasts, keeps streaks</Text>
            </View>
            <SpiritualToggle
              value={settings.excusedDaysEnabled}
              onValueChange={(val) => void patchAndSync({ excusedDaysEnabled: val })}
              accessibilityLabel="Excused days"
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.groupRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Keep worship private</Text>
              <Text style={styles.rowSub}>Never in shared cards or leaderboards</Text>
            </View>
            <SpiritualToggle
              value={settings.keepWorshipPrivate}
              onValueChange={(val) => void patchAndSync({ keepWorshipPrivate: val })}
              accessibilityLabel="Keep worship private"
            />
          </View>
        </SpiritualCard>
      </ScrollView>

      <CityPickerModal
        visible={pickerMode !== null}
        mode={pickerMode ?? "city"}
        selectedCityId={settings.cityId}
        selectedMethodId={settings.calculationMethod}
        onSelectCity={async (cityId) => {
          const next = await selectDeenCity(cityId);
          setSettings(next);
          void rebuildSpiritualNotifications();
        }}
        onSelectMethod={async (methodId) => {
          await patchAndSync({ calculationMethod: methodId });
        }}
        onClose={() => setPickerMode(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: SPIRITUAL_COLORS.lightBg,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 4,
    gap: 14,
  },
  rowCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  groupCard: {
    paddingVertical: 4,
    paddingHorizontal: 18,
  },
  groupRow: {
    minHeight: 66,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 11,
  },
  asrSection: {
    paddingVertical: 14,
    gap: 10,
  },
  divider: {
    height: 1,
    backgroundColor: SPIRITUAL_COLORS.lightDivider,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  rowSub: {
    fontSize: 13,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.lightMuted,
    marginTop: 2,
    lineHeight: 18,
  },
  offsetChip: {
    backgroundColor: SPIRITUAL_COLORS.lightChipBg,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
  offsetChipText: {
    fontSize: 13.5,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightChipText,
  },
});

