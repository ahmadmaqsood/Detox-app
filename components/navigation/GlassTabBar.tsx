/**
 * Floating dark pill bottom tab bar matching the redesigned theme:
 * Home | Challenges | Mint `+` FAB (opens QuickAddSheet) | Coach | Profile
 * Active tab expands cleanly into a crisp white pill with dark icon + label.
 */

import { Ionicons } from "@expo/vector-icons";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { QuickAddSheet } from "@/components/navigation/QuickAddSheet";
import { useAppSettings } from "@/store/AppSettingsContext";
import { SPIRITUAL_COLORS } from "@/lib/spiritual/spiritualTheme";

type TabKey = "today" | "challenges" | "coach" | "profile";

const TAB_ORDER: TabKey[] = ["today", "challenges", "coach", "profile"];

const TAB_META: Record<
  TabKey,
  {
    label: string;
    activeIcon: keyof typeof Ionicons.glyphMap;
    inactiveIcon: keyof typeof Ionicons.glyphMap;
  }
> = {
  today: {
    label: "Home",
    activeIcon: "home",
    inactiveIcon: "home-outline",
  },
  challenges: {
    label: "Challenges",
    activeIcon: "trophy",
    inactiveIcon: "trophy-outline",
  },
  coach: {
    label: "Coach",
    activeIcon: "chatbubble",
    inactiveIcon: "chatbubble-outline",
  },
  profile: {
    label: "Profile",
    activeIcon: "person",
    inactiveIcon: "person-outline",
  },
};

function isTabKey(name: string): name is TabKey {
  return (TAB_ORDER as string[]).includes(name);
}

export function GlassTabBar(props: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const modules = useAppSettings()?.modules;
  const isTabOn = (key: TabKey) =>
    key === "challenges" || key === "coach" ? modules?.[key] !== false : true;

  return (
    <>
      <View
        pointerEvents="box-none"
        style={[
          styles.root,
          { paddingBottom: Math.max(insets.bottom, Platform.OS === "ios" ? 12 : 10) + 4 },
        ]}
      >
        <View style={styles.bar}>
          {TAB_ORDER.slice(0, 2).filter(isTabOn).map((key) => (
            <TabItem key={key} tabKey={key} {...props} />
          ))}

          {/* Center Mint + FAB */}
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => { });
              setQuickAddOpen(true);
            }}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Quick add"
            style={({ pressed }) => [
              styles.plusBtn,
              pressed && { opacity: 0.88, transform: [{ scale: 0.94 }] },
            ]}
          >
            <Ionicons name="add" size={28} color={SPIRITUAL_COLORS.mintInk} />
          </Pressable>

          {TAB_ORDER.slice(2).filter(isTabOn).map((key) => (
            <TabItem key={key} tabKey={key} {...props} />
          ))}
        </View>
      </View>

      <QuickAddSheet
        visible={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
      />
    </>
  );
}

function TabItem({
  tabKey,
  state,
  descriptors,
  navigation,
}: BottomTabBarProps & { tabKey: TabKey }) {
  const route = state.routes.find((r) => r.name === tabKey);
  if (!route || !isTabKey(route.name)) return null;

  const index = state.routes.findIndex((r) => r.key === route.key);
  const focused = state.index === index;
  const meta = TAB_META[tabKey];

  const onPress = () => {
    Haptics.selectionAsync().catch(() => { });
    const event = navigation.emit({
      type: "tabPress",
      target: route.key,
      canPreventDefault: true,
    });
    if (!focused && !event.defaultPrevented) {
      navigation.navigate(route.name);
    }
  };

  const accessibilityLabel =
    descriptors[route.key]?.options?.tabBarAccessibilityLabel ?? meta.label;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={focused ? { selected: true } : {}}
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        styles.item,
        focused && styles.itemFocused,
        pressed && !focused && { opacity: 0.72 },
      ]}
    >
      <Ionicons
        name={focused ? meta.activeIcon : meta.inactiveIcon}
        size={20}
        color={focused ? SPIRITUAL_COLORS.lightInk : "rgba(255,255,255,0.78)"}
      />
      {focused ? (
        <Text numberOfLines={1} style={styles.activeLabel}>
          {meta.label}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 16,
  },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: SPIRITUAL_COLORS.navDark,
    borderRadius: 34,
    height: 68,
    paddingHorizontal: 7,
    gap: 4,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOpacity: 0.22,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: 10 },
      },
      android: { elevation: 12 },
    }),
  },
  item: {
    flex: 1,
    height: 54,
    borderRadius: 27,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  itemFocused: {
    flex: 1.95,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 14,
  },
  activeLabel: {
    fontSize: 13.5,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  plusBtn: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: SPIRITUAL_COLORS.mint,
    alignItems: "center",
    justifyContent: "center",
  },
});
