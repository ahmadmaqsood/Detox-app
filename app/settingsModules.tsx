/**
 * Screen 2 — Settings > Modules (`app/settingsModules.tsx`)
 * Exact match to the Modules design:
 * - Turn off Deen, Diet, Fitness, Focus, Challenges, or AI coach
 * - Hides disabled modules from the Drawer menu & Quick-Add sheet while preserving all data
 * - Coral reassurance card: Urge help always stays on
 */

import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  IconTile,
  SpiritualCard,
  SpiritualLoadingView,
  SpiritualScreenHeader,
  SpiritualToggle,
} from "@/components/spiritual/SpiritualPrimitives";
import {
  getAppSettings,
  updateModulesPrefs,
} from "@/lib/settings/settingsStorage";
import type { ModulesPrefs } from "@/lib/settings/types";
import {
  SPIRITUAL_COLORS,
  SPIRITUAL_RADII,
} from "@/lib/spiritual/spiritualTheme";

const MODULE_ROWS: Array<{
  key: keyof ModulesPrefs;
  title: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
  bg: string;
  color: string;
}> = [
  {
    key: "deen",
    title: "Deen",
    subtitle: "Prayers, Quran, Ramadan",
    icon: "moon-outline",
    bg: SPIRITUAL_COLORS.emeraldTint,
    color: SPIRITUAL_COLORS.emeraldIcon,
  },
  {
    key: "diet",
    title: "Diet",
    subtitle: "Meals, calories, water",
    icon: "restaurant-outline",
    bg: SPIRITUAL_COLORS.goldTint,
    color: SPIRITUAL_COLORS.goldIcon,
  },
  {
    key: "fitness",
    title: "Fitness",
    subtitle: "Workouts and records",
    icon: "barbell-outline",
    bg: SPIRITUAL_COLORS.blueTint,
    color: SPIRITUAL_COLORS.blueIcon,
  },
  {
    key: "focus",
    title: "Focus",
    subtitle: "Timer, day plan, app limits",
    icon: "timer-outline",
    bg: SPIRITUAL_COLORS.violetTint,
    color: SPIRITUAL_COLORS.violet,
  },
  {
    key: "challenges",
    title: "Challenges",
    subtitle: "Streak goals and badges",
    icon: "trophy-outline",
    bg: SPIRITUAL_COLORS.goldTint,
    color: SPIRITUAL_COLORS.goldIcon,
  },
  {
    key: "coach",
    title: "AI coach",
    subtitle: "Chat and daily tips",
    icon: "chatbubble-outline",
    bg: SPIRITUAL_COLORS.blueTint,
    color: SPIRITUAL_COLORS.blueIcon,
  },
];

export default function SettingsModulesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [modules, setModules] = useState<ModulesPrefs | null>(null);

  const load = useCallback(async () => {
    const appSet = await getAppSettings();
    setModules(appSet.modules);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (!modules) {
    return <SpiritualLoadingView label="Loading modules..." />;
  }

  const handleToggle = async (key: keyof ModulesPrefs, val: boolean) => {
    setModules((prev) => (prev ? { ...prev, [key]: val } : prev));
    const next = await updateModulesPrefs({ [key]: val });
    setModules(next.modules);
  };

  return (
    <View style={styles.root}>
      <SpiritualScreenHeader title="Modules" onBack={() => router.back()} />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + 28 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.helperText}>
          Turn off what you don't need. It leaves the menu, the add button and your notifications. Your data stays.
        </Text>

        <SpiritualCard style={styles.listCard}>
          {MODULE_ROWS.map((row, idx) => (
            <View key={row.key}>
              {idx > 0 ? <View style={styles.divider} /> : null}
              <View style={styles.row}>
                <IconTile icon={row.icon} bg={row.bg} color={row.color} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{row.title}</Text>
                  <Text style={styles.rowSub}>{row.subtitle}</Text>
                </View>
                <SpiritualToggle
                  value={modules[row.key]}
                  onValueChange={(val) => void handleToggle(row.key, val)}
                  accessibilityLabel={`Toggle ${row.title} module`}
                />
              </View>
            </View>
          ))}
        </SpiritualCard>

        <View style={styles.urgeNote}>
          <Text style={styles.urgeNoteText}>
            Urge help always stays on, so it's there when you need it.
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
    gap: 16,
  },
  helperText: {
    fontSize: 13.5,
    lineHeight: 20,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.lightMuted,
  },
  listCard: {
    paddingVertical: 4,
    paddingHorizontal: 16,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    paddingVertical: 14,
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
  },
  urgeNote: {
    backgroundColor: SPIRITUAL_COLORS.coralTint,
    borderRadius: SPIRITUAL_RADII.callout,
    padding: 16,
  },
  urgeNoteText: {
    fontSize: 13.5,
    lineHeight: 20,
    fontWeight: "600",
    color: "#8C2312",
  },
});

