/**
 * Exact floating dark pill bottom navigation for Deen Home.
 * Matches DeenHome.dc.html: Home (Today), Deen (active white pill), Challenges, Coach, and + mint FAB.
 */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { QuickAddSheet } from "@/components/navigation/QuickAddSheet";
import { SPIRITUAL_COLORS } from "@/lib/spiritual/spiritualTheme";

interface DeenNavTab {
  key: "today" | "deen" | "challenges" | "coach";
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  route: string;
}

const TABS: DeenNavTab[] = [
  { key: "today", label: "Today", icon: "home-outline", route: "/(drawer)/(tabs)/today" },
  { key: "deen", label: "Deen", icon: "moon-outline", route: "/(drawer)/spiritualChallenges" },
  { key: "challenges", label: "Challenges", icon: "trophy-outline", route: "/(drawer)/(tabs)/challenges" },
  { key: "coach", label: "Coach", icon: "chatbubble-outline", route: "/(drawer)/(tabs)/coach" },
];

export function DeenBottomNav() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [quickAddOpen, setQuickAddOpen] = useState(false);

  return (
    <>
      <View
        pointerEvents="box-none"
        style={[
          styles.container,
          { paddingBottom: Math.max(insets.bottom, 12) + 4 },
        ]}
      >
        <View style={styles.pillBar}>
          {TABS.map((tab) => {
            const isActive = tab.key === "deen";
            return (
              <Pressable
                key={tab.key}
                onPress={() => {
                  if (isActive) return;
                  Haptics.selectionAsync().catch(() => { });
                  router.navigate(tab.route as any);
                }}
                accessibilityRole="tab"
                accessibilityLabel={tab.label}
                style={[styles.tabItem, isActive && styles.tabItemActive]}
              >
                <Ionicons
                  name={tab.icon}
                  size={20}
                  color={isActive ? SPIRITUAL_COLORS.lightInk : "rgba(255,255,255,0.72)"}
                />
                {isActive ? <Text style={styles.tabLabel}>{tab.label}</Text> : null}
              </Pressable>
            );
          })}

          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => { });
              setQuickAddOpen(true);
            }}
            accessibilityRole="button"
            accessibilityLabel="Quick add"
            style={({ pressed }) => [
              styles.fabInside,
              pressed && { opacity: 0.88, transform: [{ scale: 0.95 }] },
            ]}
          >
            <Ionicons name="add" size={26} color={SPIRITUAL_COLORS.mintInk} />
          </Pressable>
        </View>
      </View>

      <QuickAddSheet
        visible={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 0,
  },
  pillBar: {
    height: 68,
    borderRadius: 34,
    backgroundColor: SPIRITUAL_COLORS.navDark,
    paddingLeft: 7,
    paddingRight: 6,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 4,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.22,
        shadowRadius: 20,
      },
      android: { elevation: 10 },
    }),
  },
  tabItem: {
    flex: 1,
    height: 54,
    borderRadius: 27,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  tabItemActive: {
    flex: 1.85,
    backgroundColor: SPIRITUAL_COLORS.white,
    paddingHorizontal: 18,
  },
  tabLabel: {
    fontSize: 14,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  fabInside: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: SPIRITUAL_COLORS.mint,
    alignItems: "center",
    justifyContent: "center",
  },
});

