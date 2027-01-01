/** Ramadan · Can't make them up?: when fidya applies, how much, and marking it given. Port of `RamadanFidya.dc.html`. */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { RadioDot } from "@/components/spiritual/RadioDot";
import {
  IconTile,
  SectionTitleRow,
  SpiritualButton,
  SpiritualCard,
  SpiritualLoadingView,
  SpiritualScreenHeader,
  SpiritualSegmentedControl,
} from "@/components/spiritual/SpiritualPrimitives";
import { todayISO } from "@/lib/dateUtils";
import { gregorianToHijri } from "@/lib/spiritual/prayerMath";
import { computeMakeupFastsSummary } from "@/lib/spiritual/spiritualCalculations";
import {
  getDeenSettings,
  getFastingState,
  getZakatState,
  giveFidya,
  undoFidya,
} from "@/lib/spiritual/spiritualStorage";
import { SPIRITUAL_COLORS } from "@/lib/spiritual/spiritualTheme";
import type { FidyaReason, FidyaRecord } from "@/lib/spiritual/types";

const REASONS: { key: FidyaReason; title: string; sub: string }[] = [
  { key: "ill", title: "Long illness", sub: "A doctor says I will not be able to fast again" },
  { key: "old", title: "Old age", sub: "Fasting is too hard for me now" },
  {
    key: "heal",
    title: "I am ill now, but I will get better",
    sub: "Or I was travelling, or had my period",
  },
  { key: "nurse", title: "Pregnant or nursing", sub: "I was worried for myself or the baby" },
];

export default function RamadanFidyaScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [form, setForm] = useState<FidyaRecord | null>(null);
  const [owed, setOwed] = useState(0);
  const [currency, setCurrency] = useState("Rs");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void (async () => {
      const [settings, fasting, zakat] = await Promise.all([
        getDeenSettings(),
        getFastingState(),
        getZakatState(),
      ]);
      const year = gregorianToHijri(todayISO(), settings.hijriOffsetDays).year;
      const remaining = computeMakeupFastsSummary(fasting).remaining;
      setOwed(remaining);
      setCurrency(zakat.currencySymbol || "Rs");
      setForm(
        fasting.fidya?.given && fasting.fidya.year === year
          ? fasting.fidya
          : {
              year,
              reason: "ill",
              days: Math.max(1, Math.min(30, remaining)),
              way: "cash",
              rate: zakat.fitranaAmountPerPerson,
              given: false,
              lowered: 0,
            },
      );
    })();
  }, []);

  if (!form) return <SpiritualLoadingView label="Loading..." />;

  const { given } = form;
  const pays = form.reason === "ill" || form.reason === "old";
  const rate = Number(form.rate) || 0;
  const ready = form.way === "meal" || rate > 0;
  const total =
    form.way === "meal"
      ? `${form.days * 2} meals`
      : rate
        ? `${currency} ${(rate * form.days).toLocaleString("en-US")}`
        : "Add the amount";
  // What was given stays as it was given; undo it first to change it
  const change = (patch: Partial<FidyaRecord>) => {
    if (!given) setForm({ ...form, ...patch });
  };

  const stepDays = (by: number) =>
    change({ days: Math.max(1, Math.min(60, form.days + by)) });

  const toggleGiven = async () => {
    if (saving || !ready) return;
    setSaving(true);
    try {
      const next = given ? await undoFidya() : await giveFidya(form);
      setForm(given ? { ...form, given: false, lowered: 0 } : (next.fidya ?? form));
      setOwed(computeMakeupFastsSummary(next).remaining);
      if (!given) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.root}>
      <SpiritualScreenHeader title="Can't make them up?" onBack={() => router.back()} />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + (pays ? 100 : 24) },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <SectionTitleRow title="Why can't you fast later?" />
        <View style={{ gap: 10 }}>
          {REASONS.map((r) => {
            const on = r.key === form.reason;
            return (
              <Pressable
                key={r.key}
                onPress={() => change({ reason: r.key })}
                disabled={given}
                accessibilityRole="radio"
                accessibilityState={{ checked: on, disabled: given }}
                style={[styles.reason, on && styles.reasonOn]}
              >
                <RadioDot on={on} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>{r.title}</Text>
                  <Text style={styles.sub}>{r.sub}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        {pays ? (
          <>
            <SectionTitleRow title="Your fidya" />
            <SpiritualCard style={{ gap: 14 }}>
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>Days missed</Text>
                  <Text style={styles.sub}>
                    {owed === 1 ? "1 fast on your make-up list" : `${owed} fasts on your make-up list`}
                  </Text>
                </View>
                <StepButton by={-1} disabled={given} onPress={stepDays} />
                <Text style={styles.days}>{form.days}</Text>
                <StepButton by={1} disabled={given} onPress={stepDays} />
              </View>

              <SpiritualSegmentedControl<"cash" | "meal">
                value={form.way}
                onChange={(way) => change({ way })}
                options={[
                  { value: "cash", label: "Give money" },
                  { value: "meal", label: "Give meals" },
                ]}
              />

              {form.way === "cash" ? (
                <View style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.title}>Amount for one day</Text>
                    <Text style={styles.sub}>{"Same as this year's fitrana"}</Text>
                  </View>
                  <TextInput
                    value={form.rate}
                    onChangeText={(v) => change({ rate: v.replace(/\D/g, "").slice(0, 6) })}
                    editable={!given}
                    keyboardType="number-pad"
                    placeholder={currency}
                    placeholderTextColor={SPIRITUAL_COLORS.lightPlaceholder}
                    accessibilityLabel="Amount for one day"
                    style={styles.input}
                  />
                </View>
              ) : (
                <View style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.title}>For each day</Text>
                    <Text style={styles.sub}>Two full meals for one person in need</Text>
                  </View>
                  <Text style={styles.days}>2 meals</Text>
                </View>
              )}

              <View style={[styles.row, styles.totalRow]}>
                <Text style={[styles.title, { flex: 1 }]}>Total to give</Text>
                <Text style={styles.days}>{total}</Text>
              </View>
            </SpiritualCard>

            <View style={styles.gold}>
              <Text style={styles.goldText}>
                Fidya for one day is about 1.6 to 2 kg of wheat, or its price. Amounts differ a little
                between scholars, so ask your local masjid. If you get better later, you make up the
                fasts.
              </Text>
            </View>
            {given && form.lowered > 0 ? (
              <Text style={styles.sub}>
                {`${form.lowered} ${form.lowered === 1 ? "fast" : "fasts"} came off your make-up list. Tap the button again to undo.`}
              </Text>
            ) : null}
          </>
        ) : (
          <>
            <View style={styles.green}>
              <Text style={styles.greenTitle}>{"You don't need fidya"}</Text>
              <Text style={styles.greenText}>
                {form.reason === "nurse"
                  ? "Make up the same number of days when you and the baby are ready. There is no rush."
                  : "Make up the same number of days when you are well. There is no rush."}
              </Text>
            </View>
            <Pressable onPress={() => router.push("/deenRamadan" as any)} accessibilityRole="button">
              <SpiritualCard style={styles.row}>
                <IconTile
                  icon="calendar-outline"
                  bg={SPIRITUAL_COLORS.violetTint}
                  color={SPIRITUAL_COLORS.violet}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>Plan my make-up fasts</Text>
                  <Text style={styles.sub}>One or two a week, on days that suit you</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={SPIRITUAL_COLORS.lightMuted} />
              </SpiritualCard>
            </Pressable>
            {form.reason === "nurse" ? (
              <View style={styles.blue}>
                <Text style={styles.blueText}>
                  This is the Hanafi view. Some other schools add feeding a person too. Please ask a
                  scholar you trust.
                </Text>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>

      {pays ? (
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <SpiritualButton
            label={given ? "Given. May Allah accept it" : "I have given it"}
            variant={given ? "softViolet" : "violet"}
            disabled={saving || !ready}
            onPress={() => void toggleGiven()}
          />
        </View>
      ) : null}
    </View>
  );
}

function StepButton({
  by,
  disabled,
  onPress,
}: {
  by: 1 | -1;
  disabled: boolean;
  onPress: (by: number) => void;
}) {
  return (
    <Pressable
      onPress={() => onPress(by)}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={by < 0 ? "One day less" : "One day more"}
      style={[styles.stepBtn, disabled && { opacity: 0.4 }]}
    >
      <Ionicons name={by < 0 ? "remove" : "add"} size={22} color={SPIRITUAL_COLORS.violet} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: SPIRITUAL_COLORS.lightBg },
  content: { paddingHorizontal: 20, paddingTop: 4, gap: 16 },
  reason: {
    minHeight: 66,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 11,
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: SPIRITUAL_COLORS.white,
    backgroundColor: SPIRITUAL_COLORS.white,
  },
  reasonOn: {
    borderColor: SPIRITUAL_COLORS.violet,
    backgroundColor: SPIRITUAL_COLORS.violetTint,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  totalRow: { borderTopWidth: 1, borderTopColor: SPIRITUAL_COLORS.lightDivider, paddingTop: 14 },
  title: { fontSize: 15, fontWeight: "700", color: SPIRITUAL_COLORS.lightInk },
  sub: { fontSize: 13, fontWeight: "500", lineHeight: 19, color: SPIRITUAL_COLORS.lightMuted },
  days: { fontSize: 19, fontWeight: "800", color: SPIRITUAL_COLORS.lightInk },
  stepBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: SPIRITUAL_COLORS.violetTint,
  },
  input: {
    width: 112,
    height: 48,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: SPIRITUAL_COLORS.lightInputBorder,
    backgroundColor: SPIRITUAL_COLORS.lightInputBg,
    paddingHorizontal: 12,
    textAlign: "right",
    fontSize: 17,
    fontWeight: "700",
    color: SPIRITUAL_COLORS.lightInk,
  },
  gold: { backgroundColor: SPIRITUAL_COLORS.goldTint, borderRadius: 22, padding: 16 },
  goldText: { fontSize: 14, fontWeight: "600", lineHeight: 21, color: SPIRITUAL_COLORS.goldTintSub },
  green: { backgroundColor: SPIRITUAL_COLORS.emeraldHero, borderRadius: 28, padding: 20, gap: 7 },
  greenTitle: { fontSize: 23, fontWeight: "800", color: SPIRITUAL_COLORS.white },
  greenText: {
    fontSize: 15,
    fontWeight: "600",
    lineHeight: 22,
    color: SPIRITUAL_COLORS.emeraldHeroSub,
  },
  blue: { backgroundColor: SPIRITUAL_COLORS.blueTint, borderRadius: 22, padding: 16 },
  blueText: { fontSize: 14, fontWeight: "600", lineHeight: 21, color: SPIRITUAL_COLORS.blueDeepText },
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
