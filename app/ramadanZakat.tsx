/**
 * Screen 16 — Ramadan 7 · Zakat and fitrana (`app/ramadanZakat.tsx`, Light `#F1F3F8`)
 * Exact match to RamadanZakat.dc.html:
 * - Emerald Live Zakat Summary Hero (#0A6B4D)
 * - Exact formula: net = max(0, cash + gold + biz - debt), nisab = silver * 612.36, zakat = net * 0.025
 * - Clean empty-state start for brand-new users (zero fake cash/debt!)
 * - Fitrana household stepper + per-person amount + live total + Day 27 reminder banner
 */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  SectionTitleRow,
  SpiritualCard,
  SpiritualLoadingView,
  SpiritualScreenHeader,
} from "@/components/spiritual/SpiritualPrimitives";
import { calculateZakatAndFitrana } from "@/lib/spiritual/spiritualCalculations";
import {
  getZakatState,
  updateZakatState,
} from "@/lib/spiritual/spiritualStorage";
import {
  SPIRITUAL_COLORS,
  SPIRITUAL_RADII,
} from "@/lib/spiritual/spiritualTheme";
import type { ZakatState } from "@/lib/spiritual/types";

export default function RamadanZakatScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [zakat, setZakat] = useState<ZakatState | null>(null);

  const load = useCallback(async () => {
    const z = await getZakatState();
    setZakat(z);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const result = useMemo(() => {
    if (!zakat) return null;
    return calculateZakatAndFitrana(zakat);
  }, [zakat]);

  if (!zakat || !result) {
    return <SpiritualLoadingView label="Loading zakat calculator..." />;
  }

  const updateField = (patch: Partial<ZakatState>) => {
    const optimistic: ZakatState = { ...zakat, ...patch, updatedAt: Date.now() };
    setZakat(optimistic);
    void updateZakatState(patch);
  };

  const cleanNumeric = (txt: string) => txt.replace(/[^0-9.]/g, "");

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <SpiritualScreenHeader title="Zakat and fitrana" onBack={() => router.back()} />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + 32 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Emerald Live Zakat Hero (#0A6B4D) */}
        <View style={styles.heroCard}>
          <Text style={styles.heroEyebrow}>{result.headline}</Text>
          <Text style={styles.heroBig}>{result.amountLabel}</Text>
          <Text style={styles.heroNote}>{result.note}</Text>
        </View>

        {/* Assets & Debts Input Card */}
        <SpiritualCard style={styles.groupCard}>
          <View style={styles.inputRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Cash and bank</Text>
              <Text style={styles.rowSub}>Rupees, all accounts</Text>
            </View>
            <TextInput
              value={zakat.cashAndBank}
              onChangeText={(t) => updateField({ cashAndBank: cleanNumeric(t) })}
              keyboardType="numeric"
              placeholder="0"
              placeholderTextColor={SPIRITUAL_COLORS.lightPlaceholder}
              style={styles.numInput}
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.inputRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Gold and silver</Text>
              <Text style={styles.rowSub}>Value today</Text>
            </View>
            <TextInput
              value={zakat.goldAndSilver}
              onChangeText={(t) => updateField({ goldAndSilver: cleanNumeric(t) })}
              keyboardType="numeric"
              placeholder="0"
              placeholderTextColor={SPIRITUAL_COLORS.lightPlaceholder}
              style={styles.numInput}
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.inputRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Business stock</Text>
              <Text style={styles.rowSub}>Value today</Text>
            </View>
            <TextInput
              value={zakat.businessStock}
              onChangeText={(t) => updateField({ businessStock: cleanNumeric(t) })}
              keyboardType="numeric"
              placeholder="0"
              placeholderTextColor={SPIRITUAL_COLORS.lightPlaceholder}
              style={styles.numInput}
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.inputRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Debts you owe now</Text>
              <Text style={styles.rowSub}>Taken away from the total</Text>
            </View>
            <TextInput
              value={zakat.debtsOwed}
              onChangeText={(t) => updateField({ debtsOwed: cleanNumeric(t) })}
              keyboardType="numeric"
              placeholder="0"
              placeholderTextColor={SPIRITUAL_COLORS.lightPlaceholder}
              style={styles.numInput}
            />
          </View>
        </SpiritualCard>

        {/* Nisab Card */}
        <SpiritualCard style={styles.groupCard}>
          <View style={styles.inputRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Silver price per gram</Text>
              <Text style={styles.rowSub}>Check today's rate</Text>
            </View>
            <TextInput
              value={zakat.silverPricePerGram}
              onChangeText={(t) =>
                updateField({ silverPricePerGram: cleanNumeric(t) })
              }
              keyboardType="numeric"
              placeholder="0"
              placeholderTextColor={SPIRITUAL_COLORS.lightPlaceholder}
              style={styles.numInput}
            />
          </View>

          <View style={styles.divider} />

          <Text style={styles.nisabFoot}>
            Nisab is the value of 612.36 g of silver. Zakat is 2.5% once you have held that much for a lunar year.
          </Text>
        </SpiritualCard>

        {/* Fitrana Section */}
        <SectionTitleRow title="Fitrana" />
        <SpiritualCard style={styles.groupCard}>
          <View style={styles.inputRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>People at home</Text>
              <Text style={styles.rowSub}>Children count too</Text>
            </View>
            <View style={styles.stepper}>
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  updateField({
                    fitranaPeople: Math.max(1, (zakat.fitranaPeople || 1) - 1),
                  });
                }}
                style={styles.stepBtnLight}
                accessibilityLabel="Decrease people"
              >
                <Ionicons name="remove" size={18} color={SPIRITUAL_COLORS.lightInk} />
              </Pressable>
              <Text style={styles.stepVal}>{zakat.fitranaPeople || 1}</Text>
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  updateField({
                    fitranaPeople: Math.min(30, (zakat.fitranaPeople || 1) + 1),
                  });
                }}
                style={styles.stepBtnDark}
                accessibilityLabel="Increase people"
              >
                <Ionicons name="add" size={18} color="#FFFFFF" />
              </Pressable>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.inputRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Amount per person</Text>
              <Text style={styles.rowSub}>As announced this year</Text>
            </View>
            <TextInput
              value={zakat.fitranaAmountPerPerson}
              onChangeText={(t) =>
                updateField({ fitranaAmountPerPerson: cleanNumeric(t) })
              }
              keyboardType="numeric"
              placeholder="0"
              placeholderTextColor={SPIRITUAL_COLORS.lightPlaceholder}
              style={styles.numInput}
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.totalRow}>
            <Text style={styles.rowTitle}>Total to give</Text>
            <Text style={styles.totalValue}>{result.fitranaLabel}</Text>
          </View>
        </SpiritualCard>

        {/* Reminder Banner (#FFF1D6) */}
        <View style={styles.reminderBanner}>
          <Ionicons
            name="time-outline"
            size={20}
            color={SPIRITUAL_COLORS.goldTintSub}
          />
          <Text style={styles.reminderText}>
            Give fitrana before the Eid prayer. We'll remind you on day 27.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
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
    gap: 16,
  },
  heroCard: {
    backgroundColor: SPIRITUAL_COLORS.emeraldHero,
    borderRadius: SPIRITUAL_RADII.hero,
    paddingVertical: 20,
    paddingHorizontal: 22,
    gap: 6,
  },
  heroEyebrow: {
    fontSize: 13.5,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.emeraldHeroSub,
  },
  heroBig: {
    fontSize: 44,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.white,
    letterSpacing: -1.6,
    lineHeight: 50,
  },
  heroNote: {
    fontSize: 13.5,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.emeraldHeroSub,
    lineHeight: 19,
  },
  groupCard: {
    paddingVertical: 4,
    paddingHorizontal: 18,
  },
  inputRow: {
    minHeight: 68,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 10,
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
  },
  numInput: {
    width: 112,
    height: 46,
    borderRadius: SPIRITUAL_RADII.input,
    borderWidth: 2,
    borderColor: SPIRITUAL_COLORS.lightInputBorder,
    backgroundColor: SPIRITUAL_COLORS.lightInputBg,
    paddingHorizontal: 12,
    textAlign: "right",
    fontSize: 16,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  nisabFoot: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.lightMuted,
    paddingVertical: 14,
  },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  stepBtnLight: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: SPIRITUAL_COLORS.lightChipBg,
    alignItems: "center",
    justifyContent: "center",
  },
  stepBtnDark: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: SPIRITUAL_COLORS.lightInk,
    alignItems: "center",
    justifyContent: "center",
  },
  stepVal: {
    minWidth: 24,
    textAlign: "center",
    fontSize: 18,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  totalRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 16,
  },
  totalValue: {
    fontSize: 20,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
    letterSpacing: -0.4,
  },
  reminderBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    backgroundColor: SPIRITUAL_COLORS.goldTint,
    borderRadius: SPIRITUAL_RADII.callout,
    padding: 16,
  },
  reminderText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.goldTintSub,
    lineHeight: 20,
  },
});

