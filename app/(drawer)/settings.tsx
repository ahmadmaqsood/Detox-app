/**
 * Screen 1 — Redesigned Settings Hub (`app/(drawer)/settings.tsx`) + Log Out Bottom Sheet.
 * Exact match to the Settings design:
 * - Look segmented selector (Light | Dark | Auto)
 * - App card (Modules, Notifications, Places, Vibration)
 * - Safety and privacy card (Support contact, Privacy and lock)
 * - Your data card (Backup pill, Export, Start over)
 * - About card (Help and feedback, Privacy policy and terms)
 * - Log out pill (opens exact "Log out?" bottom sheet), Delete account link, Version 1.0.0
 */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, { FadeIn, SlideInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  IconTile,
  SectionTitleRow,
  SpiritualButton,
  SpiritualCard,
  SpiritualLoadingView,
  SpiritualScreenHeader,
  SpiritualToggle,
} from "@/components/spiritual/SpiritualPrimitives";
import { signOutUser } from "@/lib/firebase";
import {
  getPlacesPrefs,
  getSupportContactPrefs,
  resolvePlaceLabel,
} from "@/lib/profile/profileStorage";
import {
  formatBackupTimeLabel,
  formatEnabledModulesSummary,
  getAppSettings,
  updateAppSettings,
} from "@/lib/settings/settingsStorage";
import type { AppSettingsState } from "@/lib/settings/types";
import {
  SPIRITUAL_BTN_SHADOW,
  SPIRITUAL_COLORS,
} from "@/lib/spiritual/spiritualTheme";
import {
  useAppearance,
  type ThemePreference,
} from "@/store/AppearanceContext";
import { useMode } from "@/store/ModeContext";

const LOOK_OPTIONS: Array<{
  value: ThemePreference;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}> = [
  { value: "light", label: "Light", icon: "sunny-outline" },
  { value: "dark", label: "Dark", icon: "moon-outline" },
  { value: "auto", label: "Auto", icon: "phone-portrait-outline" },
];

export default function SettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { preference, setPreference } = useAppearance();
  const { mode } = useMode();

  const [settings, setSettings] = useState<AppSettingsState | null>(null);
  const [placeLabel, setPlaceLabel] = useState("Hostel");
  const [supportName, setSupportName] = useState("Add someone");
  const [logoutSheetOpen, setLogoutSheetOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const load = useCallback(async () => {
    const [appSet, places, support] = await Promise.all([
      getAppSettings(),
      getPlacesPrefs(mode),
      getSupportContactPrefs(),
    ]);
    setSettings(appSet);
    setPlaceLabel(resolvePlaceLabel(places, mode));
    setSupportName(support.primaryName.trim() || "Add someone");
  }, [mode]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (!settings) {
    return <SpiritualLoadingView label="Loading settings..." />;
  }

  const backupLabel = formatBackupTimeLabel(settings.lastBackupAt);
  const notifSub = !settings.notifications.allowNotifications
    ? "Paused"
    : settings.notifications.quietHoursEnabled
      ? "Quiet from 11 PM to 5:30 AM"
      : "On";
  const privacySub = settings.privacy.lockWithFingerprint
    ? "Fingerprint on"
    : settings.privacy.discreetNotifications
      ? "Discreet lock screen"
      : "Manage lock & AI coach access";

  const handleConfirmLogout = async () => {
    if (signingOut) return;
    setSigningOut(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    try {
      await signOutUser();
      setLogoutSheetOpen(false);
      router.replace("/login" as any);
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <View style={styles.root}>
      <SpiritualScreenHeader title="Settings" onBack={() => router.back()} />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + 32 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Look (Light | Dark | Auto) */}
        <SectionTitleRow title="Look" />
        <View style={styles.lookBar}>
          {LOOK_OPTIONS.map((opt) => {
            const active = preference === opt.value;
            return (
              <Pressable
                key={opt.value}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setPreference(opt.value);
                }}
                style={[styles.lookItem, active && styles.lookItemActive]}
              >
                <Ionicons
                  name={opt.icon}
                  size={17}
                  color={
                    active
                      ? SPIRITUAL_COLORS.lightInk
                      : SPIRITUAL_COLORS.lightMuted
                  }
                />
                <Text
                  style={[
                    styles.lookText,
                    active && { color: SPIRITUAL_COLORS.lightInk },
                  ]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* App Section */}
        <SectionTitleRow title="App" />
        <SpiritualCard style={styles.groupCard}>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              router.push("/settingsModules" as any);
            }}
            style={styles.row}
          >
            <IconTile
              icon="grid-outline"
              bg={SPIRITUAL_COLORS.violetTint}
              color={SPIRITUAL_COLORS.violet}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Modules</Text>
              <Text style={styles.rowSub}>
                {formatEnabledModulesSummary(settings.modules)}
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
              router.push("/settingsNotifications" as any);
            }}
            style={styles.row}
          >
            <IconTile
              icon="notifications-outline"
              bg={SPIRITUAL_COLORS.goldTint}
              color={SPIRITUAL_COLORS.goldIcon}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Notifications</Text>
              <Text style={styles.rowSub}>{notifSub}</Text>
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
              router.push("/places" as any);
            }}
            style={styles.row}
          >
            <IconTile
              icon="location-outline"
              bg={SPIRITUAL_COLORS.blueTint}
              color={SPIRITUAL_COLORS.blueIcon}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Places</Text>
              <Text style={styles.rowSub}>{placeLabel} is your default</Text>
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
              icon="phone-portrait-outline"
              bg="#EEF0F7"
              color={SPIRITUAL_COLORS.lightInk}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Vibration</Text>
              <Text style={styles.rowSub}>
                A soft tap when you tick something
              </Text>
            </View>
            <SpiritualToggle
              value={settings.vibrationEnabled}
              onValueChange={async (val) => {
                const next = await updateAppSettings({ vibrationEnabled: val });
                setSettings(next);
              }}
              accessibilityLabel="Vibration feedback"
            />
          </View>
        </SpiritualCard>

        {/* Safety and privacy */}
        <SectionTitleRow title="Safety and privacy" />
        <SpiritualCard style={styles.groupCard}>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              router.push("/supportContact" as any);
            }}
            style={styles.row}
          >
            <IconTile
              icon="call-outline"
              bg={SPIRITUAL_COLORS.emeraldTint}
              color={SPIRITUAL_COLORS.emeraldIcon}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Support contact</Text>
              <Text style={styles.rowSub}>{supportName}</Text>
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
              router.push("/settingsPrivacy" as any);
            }}
            style={styles.row}
          >
            <IconTile
              icon="lock-closed-outline"
              bg="#EEF0F7"
              color={SPIRITUAL_COLORS.lightInk}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Privacy and lock</Text>
              <Text style={styles.rowSub}>{privacySub}</Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={SPIRITUAL_COLORS.lightMuted}
            />
          </Pressable>
        </SpiritualCard>

        {/* Your data */}
        <SectionTitleRow title="Your data" />
        <SpiritualCard style={styles.groupCard}>
          <Pressable
            onPress={async () => {
              Haptics.selectionAsync().catch(() => {});
              const next = await updateAppSettings({
                backupEnabled: !settings.backupEnabled,
              });
              setSettings(next);
            }}
            style={styles.row}
          >
            <IconTile
              icon="cloud-done-outline"
              bg={SPIRITUAL_COLORS.emeraldTint}
              color={SPIRITUAL_COLORS.emeraldIcon}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Backup</Text>
              <Text style={styles.rowSub}>
                {settings.backupEnabled ? backupLabel : "Off — stored on this phone only"}
              </Text>
            </View>
            <View
              style={[
                styles.statusBadge,
                settings.backupEnabled
                  ? styles.statusBadgeOn
                  : styles.statusBadgeOff,
              ]}
            >
              <Text
                style={[
                  styles.statusBadgeText,
                  settings.backupEnabled
                    ? { color: SPIRITUAL_COLORS.emeraldIcon }
                    : { color: SPIRITUAL_COLORS.lightMuted },
                ]}
              >
                {settings.backupEnabled ? "On" : "Off"}
              </Text>
            </View>
          </Pressable>

          <View style={styles.divider} />

          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              router.push("/settingsExport" as any);
            }}
            style={styles.row}
          >
            <IconTile
              icon="download-outline"
              bg="#EEF0F7"
              color={SPIRITUAL_COLORS.lightInk}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Export</Text>
              <Text style={styles.rowSub}>PDF or spreadsheet</Text>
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
              bg={SPIRITUAL_COLORS.goldTint}
              color={SPIRITUAL_COLORS.goldIcon}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Start over</Text>
              <Text style={styles.rowSub}>Streaks only, or everything</Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={SPIRITUAL_COLORS.lightMuted}
            />
          </Pressable>
        </SpiritualCard>

        {/* About */}
        <SectionTitleRow title="About" />
        <SpiritualCard style={styles.groupCard}>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              router.push("/settingsHelp" as any);
            }}
            style={styles.row}
          >
            <IconTile
              icon="help-buoy-outline"
              bg="#EEF0F7"
              color={SPIRITUAL_COLORS.lightInk}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Help and feedback</Text>
              <Text style={styles.rowSub}>Ask us, or report a problem</Text>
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
              router.push("/settingsHelp?section=legal" as any);
            }}
            style={styles.row}
          >
            <IconTile
              icon="document-text-outline"
              bg="#EEF0F7"
              color={SPIRITUAL_COLORS.lightInk}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Privacy policy and terms</Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={SPIRITUAL_COLORS.lightMuted}
            />
          </Pressable>
        </SpiritualCard>

        {/* Log out Pill */}
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            setLogoutSheetOpen(true);
          }}
          style={({ pressed }) => [styles.logoutPill, pressed && { opacity: 0.86 }]}
        >
          <Ionicons
            name="log-out-outline"
            size={19}
            color={SPIRITUAL_COLORS.lightInk}
          />
          <Text style={styles.logoutText}>Log out</Text>
        </Pressable>

        {/* Delete account link */}
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            router.push("/settingsDeleteAccount" as any);
          }}
          hitSlop={10}
          style={styles.deleteLinkWrap}
        >
          <Text style={styles.deleteLinkText}>Delete account</Text>
        </Pressable>

        <Text style={styles.versionText}>Version 1.0.0</Text>
      </ScrollView>

      {/* Exact "Log out?" Bottom Sheet */}
      <Modal
        visible={logoutSheetOpen}
        transparent
        animationType="none"
        statusBarTranslucent
        onRequestClose={() => setLogoutSheetOpen(false)}
      >
        <Animated.View entering={FadeIn.duration(160)} style={styles.backdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setLogoutSheetOpen(false)}
          />
          <Animated.View
            entering={SlideInDown.springify().damping(22).stiffness(240)}
            style={[
              styles.logoutSheet,
              { paddingBottom: Math.max(insets.bottom, 16) + 12 },
            ]}
          >
            <View style={styles.handle} />
            <Text style={styles.sheetTitle}>Log out?</Text>
            <Text style={styles.sheetBody}>
              Everything is backed up, {backupLabel.toLowerCase()}. Reminders and app limits stop until you log in again.
            </Text>
            <SpiritualButton
              label="Stay logged in"
              variant="violet"
              onPress={() => setLogoutSheetOpen(false)}
            />
            <Pressable
              onPress={() => void handleConfirmLogout()}
              disabled={signingOut}
              style={({ pressed }) => [
                styles.confirmLogoutBtn,
                pressed && { opacity: 0.85 },
              ]}
            >
              <Text style={styles.confirmLogoutText}>
                {signingOut ? "Logging out..." : "Log out"}
              </Text>
            </Pressable>
          </Animated.View>
        </Animated.View>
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
  lookBar: {
    flexDirection: "row",
    backgroundColor: SPIRITUAL_COLORS.lightTrack,
    borderRadius: 24,
    padding: 4,
    gap: 4,
  },
  lookItem: {
    flex: 1,
    height: 44,
    borderRadius: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  lookItemActive: {
    backgroundColor: "#FFFFFF",
    ...SPIRITUAL_BTN_SHADOW,
  },
  lookText: {
    fontSize: 14,
    fontWeight: "700",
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
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  statusBadgeOn: {
    backgroundColor: SPIRITUAL_COLORS.emeraldTint,
  },
  statusBadgeOff: {
    backgroundColor: "#EEF0F7",
  },
  statusBadgeText: {
    fontSize: 12.5,
    fontWeight: "800",
  },
  logoutPill: {
    height: 54,
    borderRadius: 27,
    backgroundColor: "#E7EAF2",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 6,
  },
  logoutText: {
    fontSize: 15.5,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  deleteLinkWrap: {
    alignItems: "center",
    paddingVertical: 8,
  },
  deleteLinkText: {
    fontSize: 14.5,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.coral,
  },
  versionText: {
    textAlign: "center",
    fontSize: 12.5,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.lightMuted,
    marginBottom: 8,
  },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(18, 24, 38, 0.56)",
    justifyContent: "flex-end",
  },
  logoutSheet: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingHorizontal: 22,
    paddingTop: 12,
    gap: 14,
  },
  handle: {
    width: 44,
    height: 4.5,
    borderRadius: 3,
    backgroundColor: "#9BA3B7",
    alignSelf: "center",
  },
  sheetTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
    letterSpacing: -0.4,
  },
  sheetBody: {
    fontSize: 14,
    lineHeight: 21,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.lightMuted,
    marginBottom: 4,
  },
  confirmLogoutBtn: {
    height: 54,
    borderRadius: 27,
    backgroundColor: "#EEF0F7",
    alignItems: "center",
    justifyContent: "center",
  },
  confirmLogoutText: {
    fontSize: 15.5,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
});
