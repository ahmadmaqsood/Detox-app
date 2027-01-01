/**
 * Screen 6 — Settings > Privacy and lock (`app/settingsPrivacy.tsx`)
 * Exact match to the Privacy and lock design:
 * - Lock with fingerprint, Hide in recent apps, Discreet notifications
 * - What the coach can read (Habits and streaks, Urges and triggers, Prayers and fasts, Meals and weight)
 * - Sharing (Allow share cards) + Mint urge-notes privacy assurance
 */

import * as LocalAuthentication from "expo-local-authentication";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import {
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  IconTile,
  SectionTitleRow,
  SpiritualCard,
  SpiritualLoadingView,
  SpiritualScreenHeader,
  SpiritualToggle,
} from "@/components/spiritual/SpiritualPrimitives";
import {
  getAppSettings,
  updatePrivacyPrefs,
} from "@/lib/settings/settingsStorage";
import type { PrivacyPrefs } from "@/lib/settings/types";
import {
  SPIRITUAL_COLORS,
  SPIRITUAL_RADII,
} from "@/lib/spiritual/spiritualTheme";

export default function SettingsPrivacyScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [prefs, setPrefs] = useState<PrivacyPrefs | null>(null);

  const load = useCallback(async () => {
    const appSet = await getAppSettings();
    setPrefs(appSet.privacy);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (!prefs) {
    return <SpiritualLoadingView label="Loading privacy controls..." />;
  }

  const toggle = async (key: keyof PrivacyPrefs, val: boolean) => {
    if (key === "lockWithFingerprint" && val) {
      const level = await LocalAuthentication.getEnrolledLevelAsync();
      if (level === LocalAuthentication.SecurityLevel.NONE) {
        Alert.alert(
          "Set up a screen lock first",
          "Add a fingerprint, face or PIN in your phone's settings, then turn this on.",
        );
        return;
      }
      // Prove it works before the app starts depending on it.
      const check = await LocalAuthentication.authenticateAsync({
        promptMessage: "Turn on app lock",
      });
      if (!check.success) return;
    }
    setPrefs((prev) => (prev ? { ...prev, [key]: val } : prev));
    const next = await updatePrivacyPrefs({ [key]: val });
    setPrefs(next.privacy);
  };

  return (
    <View style={styles.root}>
      <SpiritualScreenHeader title="Privacy and lock" onBack={() => router.back()} />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + 28 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* App Lock & Screen Privacy */}
        <SpiritualCard style={styles.groupCard}>
          <View style={styles.row}>
            <IconTile
              icon="finger-print-outline"
              bg={SPIRITUAL_COLORS.violetTint}
              color={SPIRITUAL_COLORS.violet}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Lock with fingerprint</Text>
              <Text style={styles.rowSub}>
                Asked every time you open the app
              </Text>
            </View>
            <SpiritualToggle
              value={prefs.lockWithFingerprint}
              onValueChange={(v) => void toggle("lockWithFingerprint", v)}
              accessibilityLabel="Lock with fingerprint"
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.row}>
            <IconTile
              icon="eye-off-outline"
              bg="#EEF0F7"
              color={SPIRITUAL_COLORS.lightInk}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Hide in recent apps</Text>
              <Text style={styles.rowSub}>
                {Platform.OS === "android"
                  ? "Shows a plain screen and blocks screenshots"
                  : "Shows a plain screen instead"}
              </Text>
            </View>
            <SpiritualToggle
              value={prefs.hideInRecentApps}
              onValueChange={(v) => void toggle("hideInRecentApps", v)}
              accessibilityLabel="Hide in recent apps"
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.row}>
            <IconTile
              icon="notifications-outline"
              bg={SPIRITUAL_COLORS.goldTint}
              color={SPIRITUAL_COLORS.goldIcon}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Discreet notifications</Text>
              <Text style={styles.rowSub}>
                No private words on the lock screen
              </Text>
            </View>
            <SpiritualToggle
              value={prefs.discreetNotifications}
              onValueChange={(v) => void toggle("discreetNotifications", v)}
              accessibilityLabel="Discreet notifications"
            />
          </View>
        </SpiritualCard>

        {/* What the coach can read */}
        <SectionTitleRow title="What the coach can read" />
        <SpiritualCard style={styles.groupCard}>
          <View style={styles.row}>
            <IconTile
              icon="list-outline"
              bg={SPIRITUAL_COLORS.emeraldTint}
              color={SPIRITUAL_COLORS.emeraldIcon}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Habits and streaks</Text>
              <Text style={styles.rowSub}>For daily tips</Text>
            </View>
            <SpiritualToggle
              value={prefs.coachReadHabits}
              onValueChange={(v) => void toggle("coachReadHabits", v)}
              accessibilityLabel="Coach can read habits and streaks"
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.row}>
            <IconTile
              icon="shield-outline"
              bg={SPIRITUAL_COLORS.coralTint}
              color={SPIRITUAL_COLORS.coral}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Urges and triggers</Text>
              <Text style={styles.rowSub}>For better urge plans</Text>
            </View>
            <SpiritualToggle
              value={prefs.coachReadUrges}
              onValueChange={(v) => void toggle("coachReadUrges", v)}
              accessibilityLabel="Coach can read urges and triggers"
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.row}>
            <IconTile
              icon="moon-outline"
              bg={SPIRITUAL_COLORS.blueTint}
              color={SPIRITUAL_COLORS.blueIcon}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Prayers and fasts</Text>
              <Text style={styles.rowSub}>Off unless you turn it on</Text>
            </View>
            <SpiritualToggle
              value={prefs.coachReadPrayers}
              onValueChange={(v) => void toggle("coachReadPrayers", v)}
              accessibilityLabel="Coach can read prayers and fasts"
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.row}>
            <IconTile
              icon="restaurant-outline"
              bg={SPIRITUAL_COLORS.goldTint}
              color={SPIRITUAL_COLORS.goldIcon}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Meals and weight</Text>
              <Text style={styles.rowSub}>For diet advice</Text>
            </View>
            <SpiritualToggle
              value={prefs.coachReadMeals}
              onValueChange={(v) => void toggle("coachReadMeals", v)}
              accessibilityLabel="Coach can read meals and weight"
            />
          </View>
        </SpiritualCard>

        {/* Sharing */}
        <SectionTitleRow title="Sharing" />
        <SpiritualCard style={styles.singleCard}>
          <IconTile
            icon="share-social-outline"
            bg="#EEF0F7"
            color={SPIRITUAL_COLORS.lightInk}
          />
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Allow share cards</Text>
            <Text style={styles.rowSub}>You choose what shows each time</Text>
          </View>
          <SpiritualToggle
            value={prefs.allowShareCards}
            onValueChange={(v) => void toggle("allowShareCards", v)}
            accessibilityLabel="Allow share cards"
          />
        </SpiritualCard>

        {/* Mint privacy guarantee */}
        <View style={styles.privacyBanner}>
          <Text style={styles.privacyText}>
            Your urge notes are never used in shared cards or leaderboards.
          </Text>
        </View>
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
  singleCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    paddingVertical: 15,
    paddingHorizontal: 16,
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
  privacyBanner: {
    backgroundColor: SPIRITUAL_COLORS.emeraldTint,
    borderRadius: SPIRITUAL_RADII.callout,
    padding: 16,
  },
  privacyText: {
    fontSize: 13.5,
    lineHeight: 20,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.emeraldDeepText,
  },
});

