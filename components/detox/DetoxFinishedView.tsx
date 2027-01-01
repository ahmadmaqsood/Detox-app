/**
 * Detox 4 · Finished ("You did it") Celebration Card.
 * Shown in Control Center when a Detox session completes.
 */

import * as Haptics from "expo-haptics";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { AuthAvatar } from "@/components/auth/AuthIllustrations";
import { formatDurationHM } from "@/lib/detox/detoxEngine";
import type { ActiveDetoxSession } from "@/lib/detox/types";
import { SPIRITUAL_CARD_SHADOW } from "@/lib/spiritual/spiritualTheme";

export interface DetoxFinishedViewProps {
  session: ActiveDetoxSession;
  onBackToDay: () => void;
}

export function DetoxFinishedView({
  session,
  onBackToDay,
}: DetoxFinishedViewProps) {
  const actualMs = Math.max(
    60_000,
    (session.completedAtMs ?? session.endsAtMs) - session.startedAtMs,
  );
  const durationLabel = formatDurationHM(actualMs);
  const tasksDone = session.tasks.filter((t) => t.done).length;

  return (
    <View style={styles.card}>
      <View style={styles.avatarRing}>
        <AuthAvatar mood="celebrate" size={96} />
      </View>

      <Text style={styles.title}>You did it</Text>
      <Text style={styles.subtitle}>{durationLabel} without the scroll.</Text>

      <View style={styles.statsRow}>
        <View style={styles.statTile}>
          <Text style={styles.statVal}>{session.opensBlocked}</Text>
          <Text style={styles.statLabel}>opens{"\n"}blocked</Text>
        </View>

        <View style={styles.statTile}>
          <Text style={styles.statVal}>
            {tasksDone} of {session.tasks.length}
          </Text>
          <Text style={styles.statLabel}>tasks done</Text>
        </View>

        <View style={styles.statTile}>
          <Text style={styles.statVal}>+{session.xpEarned}</Text>
          <Text style={styles.statLabel}>XP earned</Text>
        </View>
      </View>

      <Pressable
        onPress={() => {
          Haptics.notificationAsync(
            Haptics.NotificationFeedbackType.Success,
          ).catch(() => {});
          onBackToDay();
        }}
        style={({ pressed }) => [
          styles.ctaBtn,
          pressed && { opacity: 0.9, transform: [{ scale: 0.99 }] },
        ]}
      >
        <Text style={styles.ctaText}>Back to my day</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#0A5A45",
    borderRadius: 28,
    paddingHorizontal: 18,
    paddingVertical: 28,
    alignItems: "center",
    ...SPIRITUAL_CARD_SHADOW,
  },
  avatarRing: {
    marginBottom: 4,
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    color: "#FFFFFF",
    letterSpacing: -0.5,
  },
  subtitle: {
    marginTop: 5,
    fontSize: 14.5,
    color: "rgba(255,255,255,0.85)",
    fontWeight: "500",
  },
  statsRow: {
    flexDirection: "row",
    gap: 10,
    width: "100%",
    marginTop: 22,
    marginBottom: 22,
  },
  statTile: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.12)",
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  statVal: {
    fontSize: 18,
    fontWeight: "800",
    color: "#FFFFFF",
  },
  statLabel: {
    fontSize: 11.5,
    color: "rgba(255,255,255,0.8)",
    textAlign: "center",
    lineHeight: 15,
  },
  ctaBtn: {
    width: "100%",
    height: 52,
    borderRadius: 26,
    backgroundColor: "#7CF2C8",
    alignItems: "center",
    justifyContent: "center",
  },
  ctaText: {
    fontSize: 16,
    fontWeight: "800",
    color: "#06261B",
  },
});
