/**
 * Applies the device-level switches from Settings:
 * - "Lock with fingerprint": covers the app until the user unlocks it
 * - "Hide in recent apps"
 * - "Vibration"
 */

import { Ionicons } from "@expo/vector-icons";
import * as LocalAuthentication from "expo-local-authentication";
import * as ScreenCapture from "expo-screen-capture";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  AppState,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { FullWindowOverlay } from "react-native-screens";

import { signOutUser } from "@/lib/firebase";
import { setHapticsEnabled } from "@/lib/haptics";
import { SPIRITUAL_COLORS } from "@/lib/spiritual/spiritualTheme";
import { useAppSettings } from "@/store/AppSettingsContext";
import { useAuth } from "@/store/AuthContext";

const CAPTURE_KEY = "hide-in-recents";

export function PrivacyGate() {
  const { user } = useAuth();
  const settings = useAppSettings();
  const uid = user?.uid ?? null;
  const lockEnabled = settings?.privacy.lockWithFingerprint ?? false;
  const hideInRecents = settings?.privacy.hideInRecentApps ?? false;

  const [unlockedUid, setUnlockedUid] = useState<string | null>(null);
  const prompting = useRef(false);

  useEffect(() => {
    setHapticsEnabled(settings?.vibrationEnabled ?? true);
  }, [settings?.vibrationEnabled]);

  useEffect(() => {
    if (Platform.OS === "web" || !hideInRecents) return;
    if (Platform.OS === "ios") {
      void ScreenCapture.enableAppSwitcherProtectionAsync(1).catch(() => {});
      return () => {
        void ScreenCapture.disableAppSwitcherProtectionAsync().catch(() => {});
      };
    }
    void ScreenCapture.preventScreenCaptureAsync(CAPTURE_KEY).catch(() => {});
    return () => {
      void ScreenCapture.allowScreenCaptureAsync(CAPTURE_KEY).catch(() => {});
    };
  }, [hideInRecents]);

  // Turning the lock on mid-session, or having it off, counts as unlocked.
  useEffect(() => {
    if (settings && !lockEnabled) setUnlockedUid(uid);
  }, [settings, lockEnabled, uid]);

  const locked = lockEnabled && uid !== null && unlockedUid !== uid;

  const unlock = useCallback(async () => {
    if (prompting.current) return;
    prompting.current = true;
    try {
      const level = await LocalAuthentication.getEnrolledLevelAsync();
      if (level === LocalAuthentication.SecurityLevel.NONE) {
        // The phone's own screen lock was removed, so there is nothing left to check.
        setUnlockedUid(uid);
        return;
      }
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: "Unlock the app",
      });
      if (result.success) setUnlockedUid(uid);
    } catch {
      // Stay locked; the button lets the user try again.
    } finally {
      prompting.current = false;
    }
  }, [uid]);

  useEffect(() => {
    if (locked && AppState.currentState === "active") void unlock();
  }, [locked, unlock]);

  useEffect(() => {
    if (!lockEnabled) return;
    const sub = AppState.addEventListener("change", (next) => {
      // The unlock prompt itself can send the app to the background.
      if (prompting.current) return;
      if (next === "background") setUnlockedUid(null);
      if (next === "active" && locked) void unlock();
    });
    return () => sub.remove();
  }, [lockEnabled, locked, unlock]);

  if (!locked) {
    // Until the settings are read the lock may be on. No native window for this moment: on a
    // slow Android phone it can stay in front of the app after it was closed.
    return uid !== null && settings === null ? <View style={styles.cover} /> : null;
  }

  return (
    <Cover>
      <Ionicons name="lock-closed-outline" size={44} color={SPIRITUAL_COLORS.violet} />
      <Text style={styles.title}>Locked</Text>
      <Pressable
        onPress={() => void unlock()}
        style={styles.unlockBtn}
        accessibilityRole="button"
      >
        <Text style={styles.unlockText}>Unlock</Text>
      </Pressable>
      <Pressable onPress={() => void signOutUser()} hitSlop={10}>
        <Text style={styles.logout}>Log out</Text>
      </Pressable>
    </Cover>
  );
}

/** Sits above native modals, which a normal view can't cover. */
function Cover({ children }: { children: ReactNode }) {
  const body = <View style={styles.cover}>{children}</View>;
  if (Platform.OS === "ios") return <FullWindowOverlay>{body}</FullWindowOverlay>;
  if (Platform.OS === "web") return body;
  return (
    <Modal
      visible
      transparent={false}
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={() => {}}
    >
      {body}
    </Modal>
  );
}

const styles = StyleSheet.create({
  cover: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    gap: 18,
    backgroundColor: "#F1F3F8",
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: SPIRITUAL_COLORS.lightInk,
  },
  unlockBtn: {
    paddingVertical: 14,
    paddingHorizontal: 44,
    borderRadius: 999,
    backgroundColor: SPIRITUAL_COLORS.mint,
  },
  unlockText: {
    fontSize: 16,
    fontWeight: "700",
    color: SPIRITUAL_COLORS.mintInk,
  },
  logout: { fontSize: 14, color: SPIRITUAL_COLORS.lightMuted },
});
