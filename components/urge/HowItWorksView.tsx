/**
 * Urge 4 · How the plan works ("Your answers build the plan").
 * Explains transparently how Strength, Place, and Feeling shape the user's Urge Plan.
 * Respects both dark & light `UrgePalette` and dynamically shows the user's support contact name.
 */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { UrgePalette } from "./urgeTheme";

export interface HowItWorksViewProps {
  supportContactName: string;
  p: UrgePalette;
  onBack: () => void;
}

const PLACE_ROWS: Array<{ place: string; rule: string }> = [
  { place: "Home", rule: "Everything is possible" },
  { place: "Hostel", rule: "Sitting with people comes up" },
  { place: "Office", rule: "Walk and water. No pushups or squats" },
  { place: "Travel", rule: "Breathing, dhikr, water. No exercise" },
];

const FEELING_ROWS: Array<{ feeling: string; picks: string }> = [
  { feeling: "Bored", picks: "Pushups, walk" },
  { feeling: "Lonely", picks: "Call, text, sit near people" },
  { feeling: "Stressed", picks: "Breathing, walk" },
  { feeling: "Tired", picks: "Wudu, cold water" },
  { feeling: "Late night", picks: "Phone away, wudu, nafl. No walk outside" },
  { feeling: "Anxious", picks: "Breathing, dhikr" },
  { feeling: "Angry", picks: "Wudu, breathing" },
  { feeling: "Scrolling", picks: "Phone away" },
];

export function HowItWorksView({
  supportContactName,
  p,
  onBack,
}: HowItWorksViewProps) {
  const insets = useSafeAreaInsets();
  const contact = supportContactName.trim() || "a friend";

  const strengthRows = [
    {
      dot: "#5CE1B8",
      range: "1 to 4",
      count: "1 or 2",
      desc: "Mild. Only quick steps, 1 to 2 minutes each.",
    },
    {
      dot: "#F5B94C",
      range: "5 to 7",
      count: "3",
      desc: "Medium. Adds breathing. Focus lock for 10 min.",
    },
    {
      dot: "#F2746B",
      range: "8 to 10",
      count: "5",
      desc: `Strong. Adds a call to ${contact}. Focus lock for 20 min.`,
    },
  ];

  return (
    <Animated.View entering={FadeIn.duration(220)} style={styles.root}>
      {/* Top Bar */}
      <View
        style={[
          styles.topBar,
          { paddingTop: Math.max(insets.top, 12) + 6 },
        ]}
      >
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            onBack();
          }}
          hitSlop={12}
          style={[
            styles.circleBtn,
            { backgroundColor: p.iconBtnBg, borderColor: p.iconBtnBorder },
          ]}
        >
          <Ionicons name="chevron-back" size={20} color={p.textPrimary} />
        </Pressable>
        <Text style={[styles.topTitle, { color: p.textPrimary }]}>
          How it works
        </Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: Math.max(insets.bottom, 20) + 20 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.heading, { color: p.textPrimary }]}>
          Your answers build the plan
        </Text>

        {/* Card 1: Strength */}
        <View
          style={[
            styles.card,
            { backgroundColor: p.card, borderColor: p.cardBorder },
          ]}
        >
          <Text style={[styles.cardTitle, { color: p.textPrimary }]}>
            1. Strength sets how many steps
          </Text>

          <View style={styles.strengthList}>
            {strengthRows.map((row) => (
              <View key={row.range} style={styles.strengthRow}>
                <View style={styles.strengthLeft}>
                  <View style={[styles.dot, { backgroundColor: row.dot }]} />
                  <Text style={[styles.rangeText, { color: p.textPrimary }]}>
                    {row.range}
                  </Text>
                  <Text style={[styles.countText, { color: p.textPrimary }]}>
                    {row.count}
                  </Text>
                </View>
                <Text style={[styles.descText, { color: p.textSecondary }]}>
                  {row.desc}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* Card 2: Place */}
        <View
          style={[
            styles.card,
            { backgroundColor: p.card, borderColor: p.cardBorder },
          ]}
        >
          <Text style={[styles.cardTitle, { color: p.textPrimary }]}>
            2. Place removes what won't work
          </Text>

          <View style={styles.tableList}>
            {PLACE_ROWS.map((row, idx) => (
              <View
                key={row.place}
                style={[
                  styles.tableRow,
                  idx < PLACE_ROWS.length - 1 && {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: p.cardBorder,
                  },
                ]}
              >
                <Text style={[styles.rowKey, { color: p.textPrimary }]}>
                  {row.place}
                </Text>
                <Text style={[styles.rowVal, { color: p.textSecondary }]}>
                  {row.rule}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* Card 3: Feeling */}
        <View
          style={[
            styles.card,
            { backgroundColor: p.card, borderColor: p.cardBorder },
          ]}
        >
          <Text style={[styles.cardTitle, { color: p.textPrimary }]}>
            3. The feeling picks the steps
          </Text>

          <View style={styles.tableList}>
            {FEELING_ROWS.map((row, idx) => (
              <View
                key={row.feeling}
                style={[
                  styles.tableRow,
                  idx < FEELING_ROWS.length - 1 && {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: p.cardBorder,
                  },
                ]}
              >
                <Text style={[styles.rowKey, { color: p.textPrimary }]}>
                  {row.feeling}
                </Text>
                <Text style={[styles.rowVal, { color: p.textSecondary }]}>
                  {row.picks}
                </Text>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  topTitle: {
    fontSize: 16,
    fontWeight: "700",
  },
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 6,
    gap: 14,
  },
  heading: {
    fontSize: 24,
    fontWeight: "800",
    letterSpacing: -0.4,
    marginBottom: 4,
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  cardTitle: {
    fontSize: 15.5,
    fontWeight: "800",
  },
  strengthList: {
    gap: 14,
  },
  strengthRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  strengthLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    width: 112,
    paddingTop: 1,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  rangeText: {
    fontSize: 13,
    fontWeight: "700",
    width: 44,
  },
  countText: {
    fontSize: 13,
    fontWeight: "800",
  },
  descText: {
    flex: 1,
    fontSize: 13.5,
    lineHeight: 19,
  },
  tableList: {
    gap: 0,
  },
  tableRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: 10,
    gap: 12,
  },
  rowKey: {
    width: 86,
    fontSize: 13.5,
    fontWeight: "700",
  },
  rowVal: {
    flex: 1,
    fontSize: 13.5,
    lineHeight: 19,
  },
});
