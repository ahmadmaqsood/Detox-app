/**
 * Screen 7b — Settings > Start over (`app/settingsStartOver.tsx`)
 * Exact match to the Start over design:
 * - 3 radio scopes: Streaks only | History | Everything
 * - Mint reassurance note: "A slip does not need a reset. Your best streak is kept either way."
 * - "Export a copy first" button -> /settingsExport
 * - "Type RESET to continue" confirmation input + gated Start over CTA
 */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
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
  SpiritualCard,
  SpiritualScreenHeader,
} from "@/components/spiritual/SpiritualPrimitives";
import { performStartOverReset } from "@/lib/settings/settingsStorage";
import type { StartOverScope } from "@/lib/settings/types";
import {
  SPIRITUAL_COLORS,
  SPIRITUAL_RADII,
} from "@/lib/spiritual/spiritualTheme";

const SCOPE_OPTIONS: Array<{
  value: StartOverScope;
  title: string;
  subtitle: string;
}> = [
  {
    value: "streaks",
    title: "Streaks only",
    subtitle: "Counts go to 0. History and badges stay",
  },
  {
    value: "history",
    title: "History",
    subtitle: "Habits stay, all ticks are erased",
  },
  {
    value: "everything",
    title: "Everything",
    subtitle: "Like the first day. Your account stays",
  },
];

export default function SettingsStartOverScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [scope, setScope] = useState<StartOverScope>("streaks");
  const [confirmText, setConfirmText] = useState("");
  const [running, setRunning] = useState(false);

  const canConfirm = confirmText.trim().toUpperCase() === "RESET" && !running;

  const handleReset = async () => {
    if (!canConfirm) return;
    setRunning(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    try {
      await performStartOverReset(scope);
      setConfirmText("");
      Alert.alert(
        "Fresh start ready",
        scope === "streaks"
          ? "Your current streaks have been reset while your history and badges stay intact."
          : scope === "history"
            ? "Your daily logs have been cleared while your habits and account stay intact."
            : "Your progress has been erased for a clean first day. Your account stays active.",
        [{ text: "Done", onPress: () => router.back() }],
      );
    } catch {
      Alert.alert(
        "Couldn't finish",
        "Starting over needs an internet connection. Some items may already be cleared. Check your connection and try again.",
      );
    } finally {
      setRunning(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <SpiritualScreenHeader title="Start over" onBack={() => router.back()} />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + 28 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* 3 Radio Options Card */}
        <SpiritualCard style={styles.listCard}>
          {SCOPE_OPTIONS.map((opt, idx) => {
            const selected = scope === opt.value;
            return (
              <View key={opt.value}>
                {idx > 0 ? <View style={styles.divider} /> : null}
                <Pressable
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setScope(opt.value);
                  }}
                  style={styles.row}
                >
                  <View
                    style={[
                      styles.radioRing,
                      selected && styles.radioRingSelected,
                    ]}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>{opt.title}</Text>
                    <Text style={styles.rowSub}>{opt.subtitle}</Text>
                  </View>
                </Pressable>
              </View>
            );
          })}
        </SpiritualCard>

        {/* Mint Reassurance Card */}
        <View style={styles.mintNote}>
          <Text style={styles.mintNoteText}>
            A slip does not need a reset. Your best streak is kept either way.
          </Text>
        </View>

        {/* Export a copy first Pill */}
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            router.push("/settingsExport" as any);
          }}
          style={({ pressed }) => [styles.exportPill, pressed && { opacity: 0.86 }]}
        >
          <Ionicons
            name="download-outline"
            size={19}
            color={SPIRITUAL_COLORS.lightInk}
          />
          <Text style={styles.exportPillText}>Export a copy first</Text>
        </Pressable>

        {/* Type RESET Confirmation */}
        <View style={styles.confirmBlock}>
          <Text style={styles.confirmLabel}>Type RESET to continue</Text>
          <TextInput
            value={confirmText}
            onChangeText={setConfirmText}
            autoCapitalize="characters"
            placeholder="RESET"
            placeholderTextColor={SPIRITUAL_COLORS.lightPlaceholder}
            style={styles.input}
          />
        </View>

        <Pressable
          onPress={() => void handleReset()}
          disabled={!canConfirm}
          style={({ pressed }) => [
            styles.dangerBtn,
            !canConfirm && styles.dangerBtnDisabled,
            pressed && canConfirm && { opacity: 0.88 },
          ]}
        >
          <Text style={styles.dangerBtnText}>
            {running ? "Resetting..." : "Start over"}
          </Text>
        </Pressable>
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
  listCard: {
    paddingVertical: 4,
    paddingHorizontal: 16,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 15,
  },
  divider: {
    height: 1,
    backgroundColor: SPIRITUAL_COLORS.lightDivider,
  },
  radioRing: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: SPIRITUAL_COLORS.lightRingIdle,
    backgroundColor: "#FFFFFF",
  },
  radioRingSelected: {
    borderWidth: 7,
    borderColor: SPIRITUAL_COLORS.violet,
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
  },
  mintNote: {
    backgroundColor: SPIRITUAL_COLORS.emeraldTint,
    borderRadius: SPIRITUAL_RADII.callout,
    padding: 16,
  },
  mintNoteText: {
    fontSize: 13.5,
    lineHeight: 20,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.emeraldDeepText,
  },
  exportPill: {
    height: 54,
    borderRadius: 27,
    backgroundColor: "#E7EAF2",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  exportPillText: {
    fontSize: 15,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  confirmBlock: {
    gap: 8,
  },
  confirmLabel: {
    fontSize: 13.5,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  input: {
    height: 52,
    borderRadius: 18,
    backgroundColor: "#FFFFFF",
    borderWidth: 1.5,
    borderColor: SPIRITUAL_COLORS.lightInputBorder,
    paddingHorizontal: 16,
    fontSize: 15.5,
    fontWeight: "700",
    color: SPIRITUAL_COLORS.lightInk,
  },
  dangerBtn: {
    height: 54,
    borderRadius: 27,
    backgroundColor: "#C2381D",
    alignItems: "center",
    justifyContent: "center",
  },
  dangerBtnDisabled: {
    backgroundColor: "#D99F95",
  },
  dangerBtnText: {
    fontSize: 15.5,
    fontWeight: "800",
    color: "#FFFFFF",
  },
});

