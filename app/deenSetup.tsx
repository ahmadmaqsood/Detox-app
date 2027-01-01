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
import { FastingSirenCard } from "@/components/spiritual/FastingSirenCard";
import { todayISO } from "@/lib/dateUtils";
import { deenPlaceLabel } from "@/lib/spiritual/deenLocation";
import { scheduleFor } from "@/lib/spiritual/deenDayRules";
import {
  computeRamadanTiming,
  formatDayMonth,
  gregorianToHijri,
} from "@/lib/spiritual/prayerMath";
import { findMethodById } from "@/lib/spiritual/spiritualCatalog";
import { rescheduleSmartNotifications } from "@/lib/smartNotifications";
import { rebuildSpiritualNotifications } from "@/lib/spiritual/spiritualNotifications";
import {
  getDeenSettings,
  getRamadanState,
  setExcusedDays,
  updateDeenSettings,
  updateRamadanState,
} from "@/lib/spiritual/spiritualStorage";
import { updateModulesPrefs } from "@/lib/settings/settingsStorage";
import { SPIRITUAL_COLORS } from "@/lib/spiritual/spiritualTheme";
import type { AsrJuristic, DeenSettings, RamadanState } from "@/lib/spiritual/types";

const OFFSET_CYCLE = [0, 1, 2, -2, -1];

export default function DeenSetupScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [settings, setSettings] = useState<DeenSettings | null>(null);
  const [ramadan, setRamadan] = useState<RamadanState | null>(null);

  const today = todayISO();

  const load = useCallback(async () => {
    const [s, r] = await Promise.all([getDeenSettings(), getRamadanState()]);
    setSettings(s);
    setRamadan(r);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const asrPreview = useMemo(() => {
    if (!settings) return { hanafi: "--:--", standard: "--:--" };
    const hanafiSched = scheduleFor({ ...settings, asrJuristic: "hanafi" }, today);
    const stdSched = scheduleFor({ ...settings, asrJuristic: "standard" }, today);
    return {
      hanafi: hanafiSched.formattedShort.asr,
      standard: stdSched.formattedShort.asr,
    };
  }, [settings, today]);

  if (!settings || !ramadan) {
    return <SpiritualLoadingView label="Loading Deen settings..." />;
  }

  const method = findMethodById(settings.calculationMethod);
  const hijri = gregorianToHijri(today, settings.hijriOffsetDays);

  const patchAndSync = async (patch: Partial<DeenSettings>) => {
    const next = await updateDeenSettings(patch);
    setSettings(next);
    void rebuildSpiritualNotifications();
  };

  const setExcused = async (on: boolean) => {
    setSettings(await setExcusedDays(on));
    void rebuildSpiritualNotifications();
  };

  const ramadanTiming = computeRamadanTiming(
    today,
    settings.hijriOffsetDays,
    ramadan.startDateIso ?? settings.ramadanStartIso,
  );
  const ramadanOn = settings.ramadanModeEnabled || ramadan.moonConfirmed;

  const setRamadanMode = async (on: boolean) => {
    // In Ramadan: keep the calendar's day number. Before it: just be ready, never make today day 1
    const inRamadan = on && ramadanTiming.isCurrentlyRamadan;
    const start = inRamadan ? ramadanTiming.expectedStartIso : null;
    setRamadan(
      await updateRamadanState({ moonConfirmed: inRamadan, startDateIso: start, finished: false }),
    );
    await patchAndSync({ ramadanModeEnabled: on, ramadanStartIso: start });
  };

  const setMuslimMode = async (on: boolean) => {
    setSettings({ ...settings, muslimModeEnabled: on });
    await updateModulesPrefs({ deen: on }); // also shows or hides Deen in the menu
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
            <Text style={styles.rowSub}>Shows Deen in the menu and in quick add</Text>
          </View>
          <SpiritualToggle
            value={settings.muslimModeEnabled}
            onValueChange={(val) => void setMuslimMode(val)}
            accessibilityLabel="Muslim mode"
          />
        </SpiritualCard>

        {/* Prayer times section */}
        <SectionTitleRow title="Prayer times" />
        <SpiritualCard style={styles.groupCard}>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              router.push("/deenCity" as any);
            }}
            style={styles.groupRow}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>City</Text>
              <Text style={styles.rowSub}>
                {deenPlaceLabel(settings)}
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
              router.push("/deenCalc" as any);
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
              <Text style={styles.rowTitle}>Prayer time alerts</Text>
              <Text style={styles.rowSub}>A notification when each prayer begins</Text>
            </View>
            <SpiritualToggle
              value={settings.adhanEnabled}
              onValueChange={(val) => void patchAndSync({ adhanEnabled: val })}
              accessibilityLabel="Prayer time alerts"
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
              <Text style={styles.rowTitle}>Quiet at prayer</Text>
              <Text style={styles.rowSub}>
                This app's other reminders wait {settings.quietPhoneMinutes || 10} minutes at prayer
              </Text>
            </View>
            <SpiritualToggle
              value={settings.quietPhoneEnabled}
              onValueChange={async (val) => {
                await patchAndSync({ quietPhoneEnabled: val });
                void rescheduleSmartNotifications();
              }}
              accessibilityLabel="Quiet at prayer"
            />
          </View>
        </SpiritualCard>

        <SectionTitleRow title="Sehri and iftar siren" />
        <FastingSirenCard
          settings={settings}
          schedule={scheduleFor(settings, today)}
          onChange={setSettings}
        />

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
              <Text style={styles.rowSub}>
                {ramadanOn && !ramadanTiming.isCurrentlyRamadan
                  ? `Ready. Starts by itself around ${formatDayMonth(ramadanTiming.expectedStartIso)}`
                  : "Sehri alarms, and no food or water reminders until iftar"}
              </Text>
            </View>
            <SpiritualToggle
              value={ramadanOn}
              onValueChange={(val) => void setRamadanMode(val)}
              accessibilityLabel="Ramadan mode"
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.groupRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Excused days</Text>
              <Text style={styles.rowSub}>
                Pauses prayer and fasting reminders, and leaves Namaz out of your habit score
              </Text>
            </View>
            <SpiritualToggle
              value={settings.excusedDaysEnabled}
              onValueChange={(val) => void setExcused(val)}
              accessibilityLabel="Excused days"
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.groupRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Keep worship private</Text>
              <Text style={styles.rowSub}>Worship badges are shared without details</Text>
            </View>
            <SpiritualToggle
              value={settings.keepWorshipPrivate}
              onValueChange={(val) => void patchAndSync({ keepWorshipPrivate: val })}
              accessibilityLabel="Keep worship private"
            />
          </View>
        </SpiritualCard>
      </ScrollView>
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

