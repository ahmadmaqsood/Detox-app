/**
 * Screen 3 — Settings > Notifications (`app/settingsNotifications.tsx`)
 * Exact match to the Notifications design:
 * - Master "Allow notifications (At most 6 a day)" toggle
 * - Habits: Morning plan, Evening check, Streak at risk
 * - Support: Before your risky time (12:45 AM), Coach tip
 * - Modules: Prayer and adhan (-> /deenSetup), Meals and water, Workout, Badges and challenges
 * - Quiet hours: 11:00 PM to 5:30 AM + Lock-screen privacy note
 */

import { formatClock, parseClock } from "@/lib/notificationRules";
import { getUrgeReminderPref } from "@/lib/urgeSupportService";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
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
  updateNotificationPrefs,
} from "@/lib/settings/settingsStorage";
import type { NotificationSettingsPrefs } from "@/lib/settings/types";
import {
  SPIRITUAL_COLORS,
  SPIRITUAL_RADII,
} from "@/lib/spiritual/spiritualTheme";

export default function SettingsNotificationsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [prefs, setPrefs] = useState<NotificationSettingsPrefs | null>(null);
  const [riskyLabel, setRiskyLabel] = useState("12:45 AM");

  const load = useCallback(async () => {
    const appSet = await getAppSettings();
    setPrefs(appSet.notifications);
    const urge = (await getUrgeReminderPref()) ?? parseClock(appSet.notifications.riskyTime);
    setRiskyLabel(formatClock(urge.hour, urge.minute));
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (!prefs) {
    return <SpiritualLoadingView label="Loading notifications..." />;
  }

  const toggle = async (key: keyof NotificationSettingsPrefs, val: boolean) => {
    setPrefs((prev) => (prev ? { ...prev, [key]: val } : prev));
    const next = await updateNotificationPrefs({ [key]: val });
    setPrefs(next.notifications);
  };

  return (
    <View style={styles.root}>
      <SpiritualScreenHeader title="Notifications" onBack={() => router.back()} />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + 30 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Master Allow Card */}
        <SpiritualCard style={styles.singleCard}>
          <IconTile
            icon="notifications-outline"
            bg={SPIRITUAL_COLORS.violetTint}
            color={SPIRITUAL_COLORS.violet}
          />
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Allow notifications</Text>
            <Text style={styles.rowSub}>At most 6 a day</Text>
          </View>
          <SpiritualToggle
            value={prefs.allowNotifications}
            onValueChange={(v) => void toggle("allowNotifications", v)}
            accessibilityLabel="Allow notifications"
          />
        </SpiritualCard>

        {/* Habits */}
        <SectionTitleRow title="Habits" />
        <SpiritualCard
          style={[
            styles.groupCard,
            !prefs.allowNotifications && styles.dimmed,
          ]}
        >
          <View style={styles.row}>
            <IconTile
              icon="sunny-outline"
              bg={SPIRITUAL_COLORS.goldTint}
              color={SPIRITUAL_COLORS.goldIcon}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Morning plan</Text>
              <Text style={styles.rowSub}>7:30 AM</Text>
            </View>
            <SpiritualToggle
              value={prefs.morningPlan}
              onValueChange={(v) => void toggle("morningPlan", v)}
              accessibilityLabel="Morning plan notification"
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
              <Text style={styles.rowTitle}>Evening check</Text>
              <Text style={styles.rowSub}>9:00 PM, only if habits are left</Text>
            </View>
            <SpiritualToggle
              value={prefs.eveningCheck}
              onValueChange={(v) => void toggle("eveningCheck", v)}
              accessibilityLabel="Evening check notification"
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.row}>
            <IconTile
              icon="flame-outline"
              bg={SPIRITUAL_COLORS.coralTint}
              color={SPIRITUAL_COLORS.coral}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Streak at risk</Text>
              <Text style={styles.rowSub}>8:00 PM, when you are under half</Text>
            </View>
            <SpiritualToggle
              value={prefs.streakAtRisk}
              onValueChange={(v) => void toggle("streakAtRisk", v)}
              accessibilityLabel="Streak at risk alert"
            />
          </View>
        </SpiritualCard>

        {/* Support */}
        <SectionTitleRow title="Support" />
        <SpiritualCard
          style={[
            styles.groupCard,
            !prefs.allowNotifications && styles.dimmed,
          ]}
        >
          <View style={styles.row}>
            <IconTile
              icon="shield-outline"
              bg={SPIRITUAL_COLORS.coralTint}
              color={SPIRITUAL_COLORS.coral}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Before your risky time</Text>
              <Text style={styles.rowSub}>{riskyLabel}, a quiet message</Text>
            </View>
            <SpiritualToggle
              value={prefs.beforeRiskyTime}
              onValueChange={(v) => void toggle("beforeRiskyTime", v)}
              accessibilityLabel="Before risky time check-in"
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.row}>
            <IconTile
              icon="chatbubble-outline"
              bg={SPIRITUAL_COLORS.violetTint}
              color={SPIRITUAL_COLORS.violet}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Coach tip</Text>
              <Text style={styles.rowSub}>One a day, at noon</Text>
            </View>
            <SpiritualToggle
              value={prefs.coachTip}
              onValueChange={(v) => void toggle("coachTip", v)}
              accessibilityLabel="Daily coach tip"
            />
          </View>
        </SpiritualCard>

        {/* Modules */}
        <SectionTitleRow title="Modules" />
        <SpiritualCard
          style={[
            styles.groupCard,
            !prefs.allowNotifications && styles.dimmed,
          ]}
        >
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              router.push("/deenSetup" as any);
            }}
            style={styles.row}
          >
            <IconTile
              icon="moon-outline"
              bg={SPIRITUAL_COLORS.emeraldTint}
              color={SPIRITUAL_COLORS.emeraldIcon}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Prayer and adhan</Text>
              <Text style={styles.rowSub}>Set in Deen</Text>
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
              icon="restaurant-outline"
              bg={SPIRITUAL_COLORS.goldTint}
              color={SPIRITUAL_COLORS.goldIcon}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Meals and water</Text>
              <Text style={styles.rowSub}>At your meal times</Text>
            </View>
            <SpiritualToggle
              value={prefs.mealsAndWater}
              onValueChange={(v) => void toggle("mealsAndWater", v)}
              accessibilityLabel="Meals and water reminders"
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.row}>
            <IconTile
              icon="barbell-outline"
              bg={SPIRITUAL_COLORS.blueTint}
              color={SPIRITUAL_COLORS.blueIcon}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Workout</Text>
              <Text style={styles.rowSub}>30 minutes before</Text>
            </View>
            <SpiritualToggle
              value={prefs.workoutReminder}
              onValueChange={(v) => void toggle("workoutReminder", v)}
              accessibilityLabel="Workout reminder"
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.row}>
            <IconTile
              icon="trophy-outline"
              bg={SPIRITUAL_COLORS.goldTint}
              color={SPIRITUAL_COLORS.goldIcon}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Badges and challenges</Text>
              <Text style={styles.rowSub}>When you earn one</Text>
            </View>
            <SpiritualToggle
              value={prefs.badgesAndChallenges}
              onValueChange={(v) => void toggle("badgesAndChallenges", v)}
              accessibilityLabel="Badges and challenges alerts"
            />
          </View>
        </SpiritualCard>

        {/* Quiet hours */}
        <SectionTitleRow title="Quiet hours" />
        <SpiritualCard style={styles.singleCard}>
          <IconTile
            icon="notifications-off-outline"
            bg="#EEF0F7"
            color={SPIRITUAL_COLORS.lightInk}
          />
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>11:00 PM to 5:30 AM</Text>
            <Text style={styles.rowSub}>
              Fajr adhan and your risky time still come through
            </Text>
          </View>
          <SpiritualToggle
            value={prefs.quietHoursEnabled}
            onValueChange={(v) => void toggle("quietHoursEnabled", v)}
            accessibilityLabel="Quiet hours"
          />
        </SpiritualCard>

        {/* Lock screen privacy callout */}
        <View style={styles.infoBanner}>
          <Text style={styles.infoBannerText}>
            On the lock screen, urge messages only say "Time for a check-in".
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
  dimmed: {
    opacity: 0.55,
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
  infoBanner: {
    backgroundColor: SPIRITUAL_COLORS.blueTint,
    borderRadius: SPIRITUAL_RADII.callout,
    padding: 16,
  },
  infoBannerText: {
    fontSize: 13.5,
    lineHeight: 20,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.blueDeepText,
  },
});

