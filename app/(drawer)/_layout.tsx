/**
 * Screen 1 — Redesigned App Drawer (`app/(drawer)/_layout.tsx`)
 * Exact match to the clean white rounded-right Menu drawer:
 * - Profile header (mint initial avatar, display name, live streak & XP)
 * - Primary live modules: Deen, Diet, Fitness, Focus
 * - Secondary modules: Insights, Urge history, Achievements, Life Hub, Time blocks, App Timers
 * - Bottom pinned actions: Coral-red "I feel an urge" pill + Soft gray "Settings" pill
 */

import { Ionicons } from "@expo/vector-icons";
import {
  DrawerContentScrollView,
  useDrawerStatus,
  type DrawerContentComponentProps,
} from "@react-navigation/drawer";
import * as Haptics from "expo-haptics";
import { usePathname, useRouter } from "expo-router";
import { Drawer } from "expo-router/drawer";
import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { loadDrawerLiveSummary } from "@/lib/profile/profileStorage";
import type { DrawerLiveSummary } from "@/lib/profile/types";
import { getAppSettings } from "@/lib/settings/settingsStorage";
import type { ModulesPrefs } from "@/lib/settings/types";
import { SPIRITUAL_COLORS } from "@/lib/spiritual/spiritualTheme";

interface MenuRowDef {
  key: string;
  label: string;
  subtitle: string;
  route: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconBg: string;
  iconColor: string;
  matchPaths: string[];
}

function CustomDrawerContent(props: DrawerContentComponentProps) {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const drawerStatus = useDrawerStatus();

  const [summary, setSummary] = useState<DrawerLiveSummary>({
    displayName: "",
    avatarColor: "#7CF2C8",
    streak: 0,
    xp: 0,
    prayersDoneToday: 0,
    kcalLeft: null,
    fitnessSubtitle: "Steps, workout & sleep",
    focusMinToday: 0,
    urgesResisted: 0,
    badgesUnlocked: 0,
    badgesTotal: 60,
  });

  const [modules, setModules] = useState<ModulesPrefs>({
    deen: true,
    diet: true,
    fitness: true,
    focus: true,
    challenges: true,
    coach: true,
  });

  useEffect(() => {
    if (drawerStatus !== "open") return;
    let cancelled = false;
    void Promise.all([loadDrawerLiveSummary(), getAppSettings()])
      .then(([data, appSet]) => {
        if (!cancelled) {
          setSummary(data);
          setModules(appSet.modules);
        }
      })
      .catch(() => { });
    return () => {
      cancelled = true;
    };
  }, [drawerStatus]);

  const navigate = (route: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { });
    props.navigation.closeDrawer();
    if (route.startsWith("/(drawer)")) {
      router.navigate(route as any);
    } else {
      router.push(route as any);
    }
  };

  const displayName = summary.displayName.trim() || "Your name";
  const initial = displayName.charAt(0).toUpperCase() || "U";

  const primaryItems: MenuRowDef[] = [
    ...(modules.deen
      ? [
        {
          key: "deen",
          label: "Deen",
          subtitle: `${summary.prayersDoneToday} of 5 prayers today`,
          route: "/(drawer)/spiritualChallenges",
          icon: "moon-outline" as keyof typeof Ionicons.glyphMap,
          iconBg: SPIRITUAL_COLORS.emeraldTint,
          iconColor: SPIRITUAL_COLORS.emeraldIcon,
          matchPaths: ["/spiritualChallenges"],
        },
      ]
      : []),
    ...(modules.diet
      ? [
        {
          key: "diet",
          label: "Diet",
          subtitle:
            summary.kcalLeft !== null
              ? `${summary.kcalLeft.toLocaleString("en-US")} kcal left`
              : "Set daily calorie target",
          route: "/(drawer)/diet",
          icon: "restaurant-outline" as keyof typeof Ionicons.glyphMap,
          iconBg: SPIRITUAL_COLORS.goldTint,
          iconColor: SPIRITUAL_COLORS.goldIcon,
          matchPaths: ["/diet"],
        },
      ]
      : []),
    ...(modules.fitness
      ? [
        {
          key: "fitness",
          label: "Fitness",
          subtitle: summary.fitnessSubtitle,
          route: "/(drawer)/body",
          icon: "barbell-outline" as keyof typeof Ionicons.glyphMap,
          iconBg: SPIRITUAL_COLORS.blueTint,
          iconColor: SPIRITUAL_COLORS.blueIcon,
          matchPaths: ["/body"],
        },
      ]
      : []),
    ...(modules.focus
      ? [
        {
          key: "focus",
          label: "Focus",
          subtitle:
            summary.focusMinToday > 0
              ? `${summary.focusMinToday} min done today`
              : "Deep work sessions",
          route: "/(drawer)/focusMode",
          icon: "timer-outline" as keyof typeof Ionicons.glyphMap,
          iconBg: SPIRITUAL_COLORS.violetTint,
          iconColor: SPIRITUAL_COLORS.violet,
          matchPaths: ["/focusMode"],
        },
      ]
      : []),
  ];

  const secondaryItems: MenuRowDef[] = [
    {
      key: "insights",
      label: "Insights",
      subtitle: "How the last weeks went",
      route: "/(drawer)/(tabs)/streaks",
      icon: "stats-chart-outline",
      iconBg: "#EEF0F7",
      iconColor: SPIRITUAL_COLORS.lightInk,
      matchPaths: ["/streaks"],
    },
    {
      key: "urgeHistory",
      label: "Urge history",
      subtitle: `${summary.urgesResisted} resisted`,
      route: "/urgeHistory",
      icon: "refresh-circle-outline",
      iconBg: "#EEF0F7",
      iconColor: SPIRITUAL_COLORS.lightInk,
      matchPaths: ["/urgeHistory"],
    },
    {
      key: "relapseLog",
      label: "Log a slip",
      subtitle: "Be honest, then start again",
      route: "/relapseLog",
      icon: "create-outline",
      iconBg: "#EEF0F7",
      iconColor: SPIRITUAL_COLORS.lightInk,
      matchPaths: ["/relapseLog"],
    },
    ...(modules.challenges
      ? [
        {
          key: "challengeHistory",
          label: "Challenge history",
          subtitle: "Milestones you finished",
          route: "/(drawer)/(tabs)/history",
          icon: "trophy-outline" as keyof typeof Ionicons.glyphMap,
          iconBg: SPIRITUAL_COLORS.goldTint,
          iconColor: SPIRITUAL_COLORS.goldIcon,
          matchPaths: ["/history"],
        },
      ]
      : []),
    {
      key: "achievements",
      label: "Badges",
      subtitle: `${summary.badgesUnlocked} of ${summary.badgesTotal} unlocked`,
      route: "/(drawer)/achievements",
      icon: "ribbon-outline",
      iconBg: SPIRITUAL_COLORS.goldTint,
      iconColor: SPIRITUAL_COLORS.goldIcon,
      matchPaths: ["/achievements"],
    },
    {
      key: "lifeHub",
      label: "Life Hub",
      subtitle: "Discipline, health & deen",
      route: "/(drawer)/lifeDashboard",
      icon: "grid-outline",
      iconBg: SPIRITUAL_COLORS.violetTint,
      iconColor: SPIRITUAL_COLORS.violet,
      matchPaths: ["/lifeDashboard"],
    },
    {
      key: "timeBlocks",
      label: "Time blocks",
      subtitle: "Plan your daily blocks",
      route: "/(drawer)/timeBlocks",
      icon: "calendar-outline",
      iconBg: "#EEF0F7",
      iconColor: SPIRITUAL_COLORS.lightChipText,
      matchPaths: ["/timeBlocks"],
    },
    {
      key: "appTimers",
      label: "App timers",
      subtitle: "Track screen time limits",
      route: "/(drawer)/appUsage",
      icon: "hourglass-outline",
      iconBg: "#EEF0F7",
      iconColor: SPIRITUAL_COLORS.lightChipText,
      matchPaths: ["/appUsage"],
    },
  ];

  const renderRow = (item: MenuRowDef) => {
    const active = item.matchPaths.some((p) => pathname === p || pathname.endsWith(p));
    return (
      <Pressable
        key={item.key}
        onPress={() => navigate(item.route)}
        style={({ pressed }) => [
          styles.row,
          active && styles.rowActive,
          pressed && { opacity: 0.82 },
        ]}
      >
        <View style={[styles.iconTile, { backgroundColor: item.iconBg }]}>
          <Ionicons name={item.icon} size={20} color={item.iconColor} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.rowTitle}>{item.label}</Text>
          <Text numberOfLines={1} style={styles.rowSub}>
            {item.subtitle}
          </Text>
        </View>
      </Pressable>
    );
  };

  return (
    <View style={styles.drawerContainer}>
      <DrawerContentScrollView
        {...props}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: Math.max(insets.top, 16) + 12 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Top User Profile Header */}
        <View style={styles.profileRow}>
          <Pressable
            onPress={() => navigate("/(drawer)/(tabs)/profile")}
            style={styles.profileTap}
          >
            <View
              style={[
                styles.avatar,
                { backgroundColor: summary.avatarColor || SPIRITUAL_COLORS.mint },
              ]}
            >
              <Text style={styles.avatarLetter}>{initial}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={styles.profileName}>
                {displayName}
              </Text>
              <Text style={styles.profileMeta}>
                {summary.streak} day streak, {summary.xp} XP
              </Text>
            </View>
          </Pressable>

          <Pressable
            onPress={() => props.navigation.closeDrawer()}
            hitSlop={10}
            accessibilityLabel="Close menu"
            style={styles.closeBtn}
          >
            <Ionicons name="close" size={18} color={SPIRITUAL_COLORS.lightMuted} />
          </Pressable>
        </View>

        <View style={styles.divider} />

        {/* Primary Modules */}
        <View style={styles.section}>{primaryItems.map(renderRow)}</View>

        <View style={styles.divider} />

        {/* Secondary Modules */}
        <View style={styles.section}>{secondaryItems.map(renderRow)}</View>
      </DrawerContentScrollView>

      {/* Bottom Pinned Actions */}
      <View
        style={[
          styles.footerActions,
          { paddingBottom: Math.max(insets.bottom, 16) + 10 },
        ]}
      >
        <Pressable
          onPress={() => navigate("/urgeMode")}
          style={({ pressed }) => [
            styles.urgeBtn,
            pressed && { opacity: 0.9, transform: [{ scale: 0.985 }] },
          ]}
        >
          <Ionicons name="shield-outline" size={20} color="#FFFFFF" />
          <Text style={styles.urgeBtnText}>I feel an urge</Text>
        </Pressable>

        <Pressable
          onPress={() => navigate("/(drawer)/settings")}
          style={({ pressed }) => [
            styles.settingsBtn,
            pressed && { opacity: 0.86 },
          ]}
        >
          <Ionicons
            name="settings-outline"
            size={19}
            color={SPIRITUAL_COLORS.lightInk}
          />
          <Text style={styles.settingsBtnText}>Settings</Text>
        </Pressable>
      </View>
    </View>
  );
}

export default function DrawerLayout() {
  return (
    <Drawer
      drawerContent={(props) => <CustomDrawerContent {...props} />}
      screenOptions={{
        headerShown: false,
        drawerType: "front",
        drawerStyle: {
          backgroundColor: "#FFFFFF",
          width: 304,
          borderTopRightRadius: 28,
          borderBottomRightRadius: 28,
        },
        overlayColor: "rgba(18, 24, 38, 0.56)",
        swipeEdgeWidth: 50,
        swipeMinDistance: 10,
      }}
    >
      <Drawer.Screen name="(tabs)" options={{ drawerItemStyle: { display: "none" } }} />
      <Drawer.Screen name="coach" options={{ drawerItemStyle: { display: "none" } }} />
      <Drawer.Screen name="settings" options={{ drawerItemStyle: { display: "none" } }} />
      <Drawer.Screen name="timeBlocks" options={{ drawerItemStyle: { display: "none" } }} />
      <Drawer.Screen name="focusMode" options={{ drawerItemStyle: { display: "none" } }} />
      <Drawer.Screen name="appUsage" options={{ drawerItemStyle: { display: "none" } }} />
      <Drawer.Screen name="body" options={{ drawerItemStyle: { display: "none" } }} />
      <Drawer.Screen
        name="spiritualChallenges"
        options={{ drawerItemStyle: { display: "none" } }}
      />
      <Drawer.Screen name="lifeDashboard" options={{ drawerItemStyle: { display: "none" } }} />
      <Drawer.Screen name="diet" options={{ drawerItemStyle: { display: "none" } }} />
      <Drawer.Screen name="habits" options={{ drawerItemStyle: { display: "none" } }} />
      <Drawer.Screen name="achievements" options={{ drawerItemStyle: { display: "none" } }} />
    </Drawer>
  );
}

const styles = StyleSheet.create({
  drawerContainer: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderTopRightRadius: 28,
    borderBottomRightRadius: 28,
    overflow: "hidden",
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 16,
  },
  profileRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 16,
  },
  profileTap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarLetter: {
    fontSize: 22,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.mintInk,
  },
  profileName: {
    fontSize: 18,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
    letterSpacing: -0.3,
  },
  profileMeta: {
    fontSize: 13,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.lightMuted,
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#EEF0F7",
    alignItems: "center",
    justifyContent: "center",
  },
  divider: {
    height: 1,
    backgroundColor: SPIRITUAL_COLORS.lightDivider,
    marginVertical: 12,
  },
  section: {
    gap: 4,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 16,
  },
  rowActive: {
    backgroundColor: "#F4F5FB",
  },
  iconTile: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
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
    marginTop: 1,
  },
  footerActions: {
    paddingHorizontal: 18,
    paddingTop: 10,
    gap: 10,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: SPIRITUAL_COLORS.lightDivider,
  },
  urgeBtn: {
    height: 54,
    borderRadius: 27,
    backgroundColor: "#C2381D",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },
  urgeBtnText: {
    fontSize: 15.5,
    fontWeight: "800",
    color: "#FFFFFF",
  },
  settingsBtn: {
    height: 52,
    borderRadius: 26,
    backgroundColor: "#EEF0F7",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },
  settingsBtnText: {
    fontSize: 15.5,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
});
