/**
 * Screen 9 — Settings > Help and about (`app/settingsHelp.tsx`)
 * Exact match to the Help and about design:
 * - Centered Detox brand card (mint shield-check, "Detox", "Take control. Version 1.0.0")
 * - Help card: Common questions (interactive FAQ modal), Write to us, Report a problem
 * - Legal card: Privacy policy, Terms of use, Health note
 */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  IconTile,
  SectionTitleRow,
  SpiritualButton,
  SpiritualCard,
  SpiritualScreenHeader,
} from "@/components/spiritual/SpiritualPrimitives";
import { SPIRITUAL_COLORS } from "@/lib/spiritual/spiritualTheme";

const SUPPORT_EMAIL = "support@detoxapp.co";

const FAQ_ITEMS = [
  {
    q: "How do streaks work across places?",
    a: "Each place (Hostel, Home, Travel) keeps its own tailored habits. Completing at least half of your active habits for the day counts as a green tick toward your streak.",
  },
  {
    q: "How are prayer times calculated?",
    a: "Prayer times are computed offline using astronomical formulas for your chosen city, calculation method, and Hanafi or Standard Asr setting. You can shift the Hijri date by ±2 days to match your local moon sighting.",
  },
  {
    q: "Is my Urge Mode data private?",
    a: "Yes. Your urge logs, triggers, and notes stay private on your device and personal backup. Support contacts only receive calls or messages when you explicitly press Call or Send.",
  },
  {
    q: "What happens if I turn off a module?",
    a: "Turning off a module in Settings → Modules hides it from the menu, add sheet, and notifications without deleting any of your saved history.",
  },
];

type LegalSheetMode = "faq" | "privacy" | "terms" | null;

export default function SettingsHelpScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [sheet, setSheet] = useState<LegalSheetMode>(null);

  const openMail = async (subject: string, body: string) => {
    Haptics.selectionAsync().catch(() => {});
    const url = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    try {
      const can = await Linking.canOpenURL(url);
      if (can) {
        await Linking.openURL(url);
      } else {
        Alert.alert("Write to us", `Email us anytime at ${SUPPORT_EMAIL}`);
      }
    } catch {
      Alert.alert("Write to us", `Email us anytime at ${SUPPORT_EMAIL}`);
    }
  };

  return (
    <View style={styles.root}>
      <SpiritualScreenHeader title="Help and about" onBack={() => router.back()} />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + 28 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Brand Card */}
        <SpiritualCard style={styles.brandCard}>
          <View style={styles.brandBadge}>
            <Ionicons
              name="shield-checkmark-outline"
              size={30}
              color={SPIRITUAL_COLORS.emeraldIcon}
            />
          </View>
          <Text style={styles.brandTitle}>Detox</Text>
          <Text style={styles.brandSub}>Take control. Version 1.0.0</Text>
        </SpiritualCard>

        {/* Help Card */}
        <SectionTitleRow title="Help" />
        <SpiritualCard style={styles.groupCard}>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setSheet("faq");
            }}
            style={styles.row}
          >
            <IconTile
              icon="help-circle-outline"
              bg={SPIRITUAL_COLORS.violetTint}
              color={SPIRITUAL_COLORS.violet}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Common questions</Text>
              <Text style={styles.rowSub}>Streaks, prayers, app limits</Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={SPIRITUAL_COLORS.lightMuted}
            />
          </Pressable>

          <View style={styles.divider} />

          <Pressable
            onPress={() =>
              void openMail("Detox App — Feedback", "Hi Detox team,\n\n")
            }
            style={styles.row}
          >
            <IconTile
              icon="mail-outline"
              bg={SPIRITUAL_COLORS.blueTint}
              color={SPIRITUAL_COLORS.blueIcon}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Write to us</Text>
              <Text style={styles.rowSub}>{SUPPORT_EMAIL}</Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={SPIRITUAL_COLORS.lightMuted}
            />
          </Pressable>

          <View style={styles.divider} />

          <Pressable
            onPress={() =>
              void openMail(
                "Detox App — Problem Report",
                `Describe what happened:\n\n---\nApp: Detox 1.0.0\nPlatform: ${Platform.OS} ${Platform.Version}\n(No private habit or urge data attached)`,
              )
            }
            style={styles.row}
          >
            <IconTile
              icon="bug-outline"
              bg={SPIRITUAL_COLORS.coralTint}
              color={SPIRITUAL_COLORS.coral}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Report a problem</Text>
              <Text style={styles.rowSub}>
                Adds your phone model, nothing private
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={SPIRITUAL_COLORS.lightMuted}
            />
          </Pressable>
        </SpiritualCard>

        {/* Legal Card */}
        <SectionTitleRow title="Legal" />
        <SpiritualCard style={styles.groupCard}>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setSheet("privacy");
            }}
            style={styles.row}
          >
            <IconTile
              icon="document-text-outline"
              bg="#EEF0F7"
              color={SPIRITUAL_COLORS.lightInk}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Privacy policy</Text>
              <Text style={styles.rowSub}>How your data is protected</Text>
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
              setSheet("terms");
            }}
            style={styles.row}
          >
            <IconTile
              icon="reader-outline"
              bg="#EEF0F7"
              color={SPIRITUAL_COLORS.lightInk}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Terms of use</Text>
              <Text style={styles.rowSub}>App usage guidelines</Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={SPIRITUAL_COLORS.lightMuted}
            />
          </Pressable>

          <View style={styles.divider} />

          <View style={styles.row}>
            <IconTile
              icon="heart-outline"
              bg="#EEF0F7"
              color={SPIRITUAL_COLORS.lightInk}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Health note</Text>
              <Text style={styles.rowSub}>
                This app supports you, it does not replace a doctor
              </Text>
            </View>
          </View>
        </SpiritualCard>
      </ScrollView>

      {/* FAQ / Legal Info Sheet */}
      <Modal
        visible={sheet !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setSheet(null)}
      >
        <View style={styles.backdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.handle} />
            <Text style={styles.modalTitle}>
              {sheet === "faq"
                ? "Common questions"
                : sheet === "privacy"
                  ? "Privacy policy"
                  : "Terms of use"}
            </Text>

            <ScrollView
              style={styles.modalScroll}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ gap: 14 }}
            >
              {sheet === "faq" ? (
                FAQ_ITEMS.map((item) => (
                  <View key={item.q} style={styles.faqItem}>
                    <Text style={styles.faqQ}>{item.q}</Text>
                    <Text style={styles.faqA}>{item.a}</Text>
                  </View>
                ))
              ) : sheet === "privacy" ? (
                <Text style={styles.legalBody}>
                  Detox stores your habits, prayers, meals, workouts, and urge sessions offline-first on your phone and syncs privately to your personal cloud account when Backup is enabled.{"\n\n"}
                  • Meal photos analyzed by AI are deleted immediately after reading.{"\n"}
                  • Urge notes and worship records are never posted publicly or shared with leaderboards.{"\n"}
                  • You control what the AI Coach can read in Settings → Privacy and lock.{"\n"}
                  • You can export or deactivate your account anytime.
                </Text>
              ) : (
                <Text style={styles.legalBody}>
                  Detox is a personal discipline, habit, wellness, and spiritual companion designed to help you build steady daily routines.{"\n\n"}
                  • Nutrition, fitness, and fasting tools provide general wellness guidance and do not replace medical or scholarly advice.{"\n"}
                  • If you experience a medical or mental health emergency, contact local emergency services immediately.
                </Text>
              )}
            </ScrollView>

            <SpiritualButton
              label="Close"
              variant="violet"
              onPress={() => setSheet(null)}
            />
          </View>
        </View>
      </Modal>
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
  brandCard: {
    alignItems: "center",
    paddingVertical: 24,
    gap: 6,
  },
  brandBadge: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: SPIRITUAL_COLORS.emeraldTint,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  brandTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
    letterSpacing: -0.4,
  },
  brandSub: {
    fontSize: 13.5,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.lightMuted,
  },
  groupCard: {
    paddingVertical: 4,
    paddingHorizontal: 16,
  },
  row: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    paddingVertical: 11,
  },
  divider: {
    height: 1,
    backgroundColor: SPIRITUAL_COLORS.lightDivider,
  },
  rowTitle: {
    fontSize: 15.5,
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
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(18,24,38,0.52)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    paddingBottom: 34,
    maxHeight: "76%",
    gap: 14,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: SPIRITUAL_COLORS.lightToggleOff,
    alignSelf: "center",
  },
  modalTitle: {
    fontSize: 19,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  modalScroll: {
    maxHeight: 380,
  },
  faqItem: {
    backgroundColor: SPIRITUAL_COLORS.lightInputBg,
    borderRadius: 16,
    padding: 14,
    gap: 4,
  },
  faqQ: {
    fontSize: 14.5,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  faqA: {
    fontSize: 13.5,
    lineHeight: 20,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.lightMuted,
  },
  legalBody: {
    fontSize: 14,
    lineHeight: 22,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.lightMuted,
  },
});

