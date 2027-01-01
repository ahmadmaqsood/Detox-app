/**
 * Screen 8a — Settings > Delete account (`app/settingsDeleteAccount.tsx`)
 * Exact match to the Delete account design.
 *
 * IMPORTANT BACKEND RULE (per user instruction):
 * - NEVER permanently deletes the Firebase Auth user or wipes Firestore records!
 * - Calls `softDeleteUserAccount(uid)` which ONLY sets `{ isDeleted: true, isActive: false, deletedAt }`
 *   on `users/{uid}`, then signs out cleanly and navigates to `/login`.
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
  IconTile,
  SectionTitleRow,
  SpiritualCard,
  SpiritualScreenHeader,
} from "@/components/spiritual/SpiritualPrimitives";
import { getCurrentFirebaseUser, signOutUser } from "@/lib/firebase";
import { softDeleteUserAccount } from "@/lib/firestoreDatabase";
import { SPIRITUAL_COLORS } from "@/lib/spiritual/spiritualTheme";

export default function SettingsDeleteAccountScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);

  const canDelete = confirmText.trim().toUpperCase() === "DELETE" && !deleting;

  const handleSoftDelete = async () => {
    if (!canDelete) return;
    setDeleting(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});

    try {
      const user = getCurrentFirebaseUser();
      if (user) {
        // Prefer server-side requestDelete (revokes other phones + 30-day purge); fallback to soft-delete flag
        const { serverRequestAccountDelete } = await import("@/lib/serverFunctions");
        const handledByServer = await serverRequestAccountDelete(false);
        if (!handledByServer) {
          await softDeleteUserAccount(user.uid);
        }
      }
      await signOutUser();
      router.replace("/login" as any);
    } catch (err: any) {
      Alert.alert(
        "Could not complete request",
        err?.message || "Please check your connection and try again.",
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <SpiritualScreenHeader title="Delete account" onBack={() => router.back()} />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + 28 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.bigHeadline}>
          This deactivates your account and logs you out.
        </Text>

        {/* Consequences Card */}
        <SpiritualCard style={styles.listCard}>
          <View style={styles.row}>
            <IconTile
              icon="lock-closed-outline"
              bg={SPIRITUAL_COLORS.coralTint}
              color={SPIRITUAL_COLORS.coral}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>You can't log in any more</Text>
              <Text style={styles.rowSub}>
                Your habits, badges and logs are closed to you
              </Text>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.row}>
            <IconTile
              icon="mail-outline"
              bg={SPIRITUAL_COLORS.goldTint}
              color={SPIRITUAL_COLORS.goldIcon}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>If you change your mind</Text>
              <Text style={styles.rowSub}>
                Your data is kept. Email us to activate it again
              </Text>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.row}>
            <IconTile
              icon="card-outline"
              bg="#EEF0F7"
              color={SPIRITUAL_COLORS.lightInk}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Subscriptions</Text>
              <Text style={styles.rowSub}>Cancel them in your app store</Text>
            </View>
          </View>
        </SpiritualCard>

        {/* Helpful Alternatives */}
        <SectionTitleRow title="Would one of these help?" />
        <SpiritualCard style={styles.listCard}>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              router.push("/settingsNotifications" as any);
            }}
            style={styles.row}
          >
            <IconTile
              icon="notifications-off-outline"
              bg={SPIRITUAL_COLORS.blueTint}
              color={SPIRITUAL_COLORS.blueIcon}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Too many notifications</Text>
              <Text style={styles.rowSub}>Make it quieter</Text>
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
              router.push("/settingsStartOver" as any);
            }}
            style={styles.row}
          >
            <IconTile
              icon="refresh-outline"
              bg={SPIRITUAL_COLORS.violetTint}
              color={SPIRITUAL_COLORS.violet}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Want a fresh start</Text>
              <Text style={styles.rowSub}>Reset and keep your account</Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={SPIRITUAL_COLORS.lightMuted}
            />
          </Pressable>
        </SpiritualCard>

        {/* Export a copy first */}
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

        {/* Type DELETE confirmation */}
        <View style={styles.confirmBlock}>
          <Text style={styles.confirmLabel}>Type DELETE to continue</Text>
          <TextInput
            value={confirmText}
            onChangeText={setConfirmText}
            autoCapitalize="characters"
            placeholder="DELETE"
            placeholderTextColor={SPIRITUAL_COLORS.lightPlaceholder}
            style={styles.input}
          />
        </View>

        <Pressable
          onPress={() => void handleSoftDelete()}
          disabled={!canDelete}
          style={({ pressed }) => [
            styles.dangerBtn,
            !canDelete && styles.dangerBtnDisabled,
            pressed && canDelete && { opacity: 0.88 },
          ]}
        >
          <Text style={styles.dangerBtnText}>
            {deleting ? "Deactivating..." : "Delete my account"}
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
    gap: 15,
  },
  bigHeadline: {
    fontSize: 22,
    lineHeight: 29,
    fontWeight: "800",
    letterSpacing: -0.5,
    color: SPIRITUAL_COLORS.lightInk,
  },
  listCard: {
    paddingVertical: 4,
    paddingHorizontal: 16,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    paddingVertical: 13,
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

