/**
 * Final Onboarding Screen: "Your first day is ready".
 * Displays the sunrise mosque banner, the starter habits for their place,
 * quiet reminder + urge starter tiles, and "Save my plan" mint CTA.
 */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { FirstDaySunriseBanner } from "@/components/onboarding/OnboardingScenes";
import type { BuiltFirstDayPlan } from "@/lib/onboarding/types";
import {
  SPIRITUAL_CARD_SHADOW,
  SPIRITUAL_COLORS,
} from "@/lib/spiritual/spiritualTheme";

const VIOLET = "#4F3FF0";
const VIOLET_SOFT_BG = "#EAE7FF";
const MINT = "#7CF2C8";
const MINT_INK = "#06261B";

export interface FirstDayReadyViewProps {
  plan: BuiltFirstDayPlan;
  saving: boolean;
  onBack: () => void;
  onSave: () => void;
  topInset: number;
  bottomInset: number;
}

export function FirstDayReadyView({
  plan,
  saving,
  onBack,
  onSave,
  topInset,
  bottomInset,
}: FirstDayReadyViewProps) {
  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <View style={styles.bannerWrap}>
          <FirstDaySunriseBanner />
          <Pressable
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
                () => {},
              );
              onBack();
            }}
            style={[
              styles.backBtn,
              { top: Math.max(topInset, 14) + 6 },
            ]}
            hitSlop={10}
          >
            <Ionicons name="chevron-back" size={20} color="#FFFFFF" />
          </Pressable>
        </View>

        <View style={styles.body}>
          <Text style={styles.title}>Your first day is ready</Text>
          <Text style={styles.subtitle}>
            {plan.habits.length} habits, made for {plan.roleLabel}.
          </Text>

          <View style={styles.habitsCard}>
            {plan.habits.map((h, idx) => (
              <View
                key={`${h.name}-${idx}`}
                style={[
                  styles.habitRow,
                  idx < plan.habits.length - 1 && styles.habitRowBorder,
                ]}
              >
                <View style={styles.habitIconBox}>
                  <Ionicons name={h.icon} size={20} color={VIOLET} />
                </View>
                <View style={styles.habitTextCol}>
                  <Text style={styles.habitName}>{h.name}</Text>
                  <Text style={styles.habitSub}>{h.subtitle}</Text>
                </View>
              </View>
            ))}
          </View>

          <View style={styles.tilesRow}>
            <View style={[styles.summaryTile, styles.tileBlue]}>
              <Ionicons name="notifications-outline" size={21} color="#1D4ED8" />
              <Text style={styles.tileTitle}>{plan.quietReminderLabel}</Text>
              <Text style={styles.tileSub}>A quiet message</Text>
            </View>

            <View style={[styles.summaryTile, styles.tilePeach]}>
              <Ionicons name="shield-outline" size={21} color="#B42318" />
              <Text style={[styles.tileTitle, { color: "#912018" }]}>
                I feel an urge
              </Text>
              <Text style={[styles.tileSub, { color: "#B42318" }]}>
                {plan.urgeStarterLabel}
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>

      <View
        style={[
          styles.footer,
          { paddingBottom: Math.max(bottomInset, 16) + 8 },
        ]}
      >
        <Pressable
          disabled={saving}
          onPress={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(
              () => {},
            );
            onSave();
          }}
          style={({ pressed }) => [
            styles.mintBtn,
            pressed && !saving && { opacity: 0.9, transform: [{ scale: 0.99 }] },
            saving && { opacity: 0.75 },
          ]}
        >
          {saving ? (
            <ActivityIndicator color={MINT_INK} />
          ) : (
            <Text style={styles.mintBtnText}>Save my plan</Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: SPIRITUAL_COLORS.lightBg,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  bannerWrap: {
    width: "100%",
    height: 205,
    position: "relative",
    overflow: "hidden",
  },
  backBtn: {
    position: "absolute",
    left: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.22)",
    alignItems: "center",
    justifyContent: "center",
  },
  body: {
    paddingHorizontal: 20,
    marginTop: 4,
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    color: "#0F172A",
    textAlign: "center",
    letterSpacing: -0.6,
  },
  subtitle: {
    marginTop: 6,
    marginBottom: 20,
    fontSize: 14.5,
    color: "#475569",
    fontWeight: "500",
    textAlign: "center",
  },
  habitsCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 6,
    ...SPIRITUAL_CARD_SHADOW,
  },
  habitRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 15,
    gap: 14,
  },
  habitRowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#E2E8F0",
  },
  habitIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: VIOLET_SOFT_BG,
    alignItems: "center",
    justifyContent: "center",
  },
  habitTextCol: {
    flex: 1,
  },
  habitName: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0F172A",
  },
  habitSub: {
    marginTop: 2,
    fontSize: 13.5,
    color: "#64748B",
  },
  tilesRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 14,
  },
  summaryTile: {
    flex: 1,
    borderRadius: 20,
    padding: 16,
    gap: 4,
  },
  tileBlue: {
    backgroundColor: "#E0EEFF",
  },
  tilePeach: {
    backgroundColor: "#FFE8E2",
  },
  tileTitle: {
    marginTop: 6,
    fontSize: 15,
    fontWeight: "800",
    color: "#0F172A",
  },
  tileSub: {
    fontSize: 13,
    fontWeight: "500",
    color: "#334155",
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 10,
    backgroundColor: SPIRITUAL_COLORS.lightBg,
  },
  mintBtn: {
    height: 56,
    borderRadius: 28,
    backgroundColor: MINT,
    alignItems: "center",
    justifyContent: "center",
  },
  mintBtnText: {
    fontSize: 16,
    fontWeight: "800",
    color: MINT_INK,
  },
});

