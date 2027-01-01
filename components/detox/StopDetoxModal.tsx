/**
 * Detox 3 · Stop early? Modal.
 * Gentle friction sheet showing elapsed & remaining time with "Keep going" vs "Stop the detox".
 */

import * as Haptics from "expo-haptics";
import React from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";

import {
  computeDetoxProgress,
  formatDurationHM,
} from "@/lib/detox/detoxEngine";
import type { ActiveDetoxSession } from "@/lib/detox/types";

export interface StopDetoxModalProps {
  visible: boolean;
  session: ActiveDetoxSession | null;
  onKeepGoing: () => void;
  onStopDetox: () => void;
}

export function StopDetoxModal({
  visible,
  session,
  onKeepGoing,
  onStopDetox,
}: StopDetoxModalProps) {
  if (!session) return null;

  const { elapsedMs, remainingMs, ratio } = computeDetoxProgress(
    session.startedAtMs,
    session.endsAtMs,
  );
  const doneLabel = formatDurationHM(elapsedMs);
  const leftLabel = formatDurationHM(remainingMs);
  const pctWidth = `${Math.max(4, Math.min(100, Math.round(ratio * 100)))}%` as const;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onKeepGoing}
    >
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onKeepGoing} />

        <View style={styles.card}>
          <Text style={styles.title}>Stop early?</Text>
          <Text style={styles.body}>
            You have already done{" "}
            <Text style={styles.bold}>{doneLabel}</Text>. Only{" "}
            <Text style={styles.bold}>{leftLabel}</Text> to go.
          </Text>

          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: pctWidth }]} />
          </View>

          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
                () => {},
              );
              onKeepGoing();
            }}
            style={({ pressed }) => [
              styles.keepBtn,
              pressed && { opacity: 0.9 },
            ]}
          >
            <Text style={styles.keepBtnText}>Keep going</Text>
          </Pressable>

          <Pressable
            onPress={() => {
              Haptics.notificationAsync(
                Haptics.NotificationFeedbackType.Warning,
              ).catch(() => {});
              onStopDetox();
            }}
            style={styles.stopBtn}
            hitSlop={8}
          >
            <Text style={styles.stopBtnText}>Stop the detox</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.56)",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 26,
    padding: 22,
    gap: 14,
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    color: "#0F172A",
    letterSpacing: -0.4,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    color: "#334155",
  },
  bold: {
    fontWeight: "800",
    color: "#0F172A",
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: "#E2E8F0",
    overflow: "hidden",
    marginVertical: 2,
  },
  progressFill: {
    height: "100%",
    borderRadius: 4,
    backgroundColor: "#14A07B",
  },
  keepBtn: {
    height: 52,
    borderRadius: 26,
    backgroundColor: "#7CF2C8",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  keepBtnText: {
    fontSize: 16,
    fontWeight: "800",
    color: "#06261B",
  },
  stopBtn: {
    alignItems: "center",
    paddingVertical: 6,
  },
  stopBtnText: {
    fontSize: 14.5,
    fontWeight: "700",
    color: "#C8281D",
  },
});
