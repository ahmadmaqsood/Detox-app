import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { HEALTH_COLORS } from "@/lib/health/healthTheme";

export type HealthNavModule = "diet" | "fitness";
export type DietTabKey = "today" | "plan" | "water" | "history";
export type FitTabKey = "today" | "sleep" | "weight" | "history";

interface TabDef {
  key: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  route: string;
}

const DIET_TABS: TabDef[] = [
  { key: "today", label: "Today", icon: "home-outline", route: "/(drawer)/diet" },
  { key: "plan", label: "Plan", icon: "time-outline", route: "/dietPlan" },
  { key: "water", label: "Water", icon: "water-outline", route: "/dietWater" },
  { key: "history", label: "History", icon: "stats-chart-outline", route: "/healthTrends?metric=calories&source=diet" },
];

const FIT_TABS: TabDef[] = [
  { key: "today", label: "Today", icon: "home-outline", route: "/(drawer)/body" },
  { key: "sleep", label: "Sleep", icon: "moon-outline", route: "/fitSleep" },
  { key: "weight", label: "Weight", icon: "scale-outline", route: "/fitWeight" },
  { key: "history", label: "History", icon: "stats-chart-outline", route: "/healthTrends?metric=steps&source=fitness" },
];

/**
 * Exact floating dark pill bottom navigation (#111725, 70px) + mint FAB (58x58, #7AF1C7).
 */
export function HealthBottomNav({
  module,
  active,
  onFabPress,
}: {
  module: HealthNavModule;
  active: DietTabKey | FitTabKey;
  onFabPress: () => void;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const tabs = module === "diet" ? DIET_TABS : FIT_TABS;

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.container,
        { paddingBottom: Math.max(insets.bottom, 12) + 4 },
      ]}
    >
      <View style={styles.pillBar}>
        {tabs.map((tab) => {
          const isActive = tab.key === active;
          return (
            <Pressable
              key={tab.key}
              onPress={() => {
                if (isActive) return;
                Haptics.selectionAsync().catch(() => {});
                if (tab.key === "today") {
                  router.replace(tab.route as any);
                } else {
                  router.push(tab.route as any);
                }
              }}
              accessibilityRole="tab"
              accessibilityLabel={tab.label}
              style={[styles.tabItem, isActive && styles.tabItemActive]}
            >
              <Ionicons
                name={tab.icon}
                size={20}
                color={isActive ? HEALTH_COLORS.ink : "rgba(255,255,255,0.72)"}
              />
              {isActive && <Text style={styles.tabLabel}>{tab.label}</Text>}
            </Pressable>
          );
        })}
      </View>

      <Pressable
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          onFabPress();
        }}
        accessibilityLabel={module === "diet" ? "Add a meal" : "Start a workout"}
        style={({ pressed }) => [styles.fab, pressed && { opacity: 0.88, transform: [{ scale: 0.96 }] }]}
      >
        <Ionicons name="add" size={28} color={HEALTH_COLORS.actionInk} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  pillBar: {
    flex: 1,
    height: 70,
    borderRadius: 999,
    backgroundColor: HEALTH_COLORS.navDark,
    padding: 6,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 10,
  },
  tabItem: {
    flex: 1,
    height: "100%",
    borderRadius: 999,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  tabItemActive: {
    flex: 1.55,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 14,
  },
  tabLabel: {
    fontSize: 13.5,
    fontWeight: "800",
    color: HEALTH_COLORS.ink,
  },
  fab: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: HEALTH_COLORS.action,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: HEALTH_COLORS.action,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 8,
  },
});

