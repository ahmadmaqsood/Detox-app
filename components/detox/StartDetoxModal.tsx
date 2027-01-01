/**
 * Detox 1 · Start ("Start a detox") Modal.
 * Opens over Control Center when user toggles Detox ON.
 */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { SpiritualToggle } from "@/components/spiritual/SpiritualPrimitives";
import { DETOX_DURATION_OPTIONS } from "@/lib/detox/detoxEngine";
import type { DetoxDurationPreset } from "@/lib/detox/types";

export interface StartDetoxModalProps {
  visible: boolean;
  onClose: () => void;
  onStart: (
    preset: DetoxDurationPreset,
    blocked: { videos: boolean; social: boolean; games: boolean },
  ) => void;
}

const DARK_TEAL = "#0A644D";
const MINT = "#7CF2C8";
const MINT_INK = "#06261B";

export function StartDetoxModal({
  visible,
  onClose,
  onStart,
}: StartDetoxModalProps) {
  const [preset, setPreset] = useState<DetoxDurationPreset>("until_10pm");
  const [videos, setVideos] = useState(true);
  const [social, setSocial] = useState(true);
  const [games, setGames] = useState(true);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <View style={styles.card}>
          {/* Header */}
          <View style={styles.headerRow}>
            <View style={styles.shieldBox}>
              <Ionicons
                name="shield-checkmark-outline"
                size={22}
                color={DARK_TEAL}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Start a detox</Text>
              <Text style={styles.sub}>How long do you want?</Text>
            </View>
          </View>

          {/* 2x2 Duration pills */}
          <View style={styles.durationGrid}>
            {DETOX_DURATION_OPTIONS.map((opt) => {
              const selected = preset === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setPreset(opt.id);
                  }}
                  style={[
                    styles.durationPill,
                    selected && styles.durationPillSelected,
                  ]}
                >
                  <Text
                    style={[
                      styles.durationText,
                      selected && styles.durationTextSelected,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Block these */}
          <Text style={styles.sectionLabel}>Block these</Text>
          <View style={styles.toggleList}>
            <View style={styles.toggleRow}>
              <View style={styles.toggleLeft}>
                <Ionicons name="play-circle-outline" size={20} color="#334155" />
                <Text style={styles.toggleText}>Short videos</Text>
              </View>
              <SpiritualToggle value={videos} onValueChange={setVideos} />
            </View>

            <View style={styles.toggleRow}>
              <View style={styles.toggleLeft}>
                <Ionicons name="people-outline" size={20} color="#334155" />
                <Text style={styles.toggleText}>Social apps</Text>
              </View>
              <SpiritualToggle value={social} onValueChange={setSocial} />
            </View>

            <View style={styles.toggleRow}>
              <View style={styles.toggleLeft}>
                <Ionicons
                  name="game-controller-outline"
                  size={20}
                  color="#334155"
                />
                <Text style={styles.toggleText}>Games</Text>
              </View>
              <SpiritualToggle value={games} onValueChange={setGames} />
            </View>
          </View>

          <Text style={styles.caption}>
            Calls, prayer times and urge help always work.
          </Text>

          <Pressable
            onPress={() => {
              Haptics.notificationAsync(
                Haptics.NotificationFeedbackType.Success,
              ).catch(() => {});
              onStart(preset, { videos, social, games });
            }}
            style={({ pressed }) => [
              styles.startBtn,
              pressed && { opacity: 0.9, transform: [{ scale: 0.99 }] },
            ]}
          >
            <Text style={styles.startBtnText}>Start detox</Text>
          </Pressable>

          <Pressable onPress={onClose} style={styles.notNowBtn} hitSlop={8}>
            <Text style={styles.notNowText}>Not now</Text>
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
    paddingHorizontal: 18,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 28,
    padding: 20,
    gap: 14,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  shieldBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#DCF6EA",
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 21,
    fontWeight: "800",
    color: "#0F172A",
    letterSpacing: -0.4,
  },
  sub: {
    fontSize: 13.5,
    color: "#475569",
    marginTop: 1,
  },
  durationGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 10,
  },
  durationPill: {
    width: "48.2%",
    height: 44,
    borderRadius: 22,
    backgroundColor: "#EEF2F8",
    alignItems: "center",
    justifyContent: "center",
  },
  durationPillSelected: {
    backgroundColor: DARK_TEAL,
  },
  durationText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0F172A",
  },
  durationTextSelected: {
    color: "#FFFFFF",
  },
  sectionLabel: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#0F172A",
    marginTop: 2,
  },
  toggleList: {
    gap: 12,
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  toggleLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  toggleText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#0F172A",
  },
  caption: {
    fontSize: 12.5,
    color: "#475569",
    textAlign: "center",
    marginTop: 2,
  },
  startBtn: {
    height: 52,
    borderRadius: 26,
    backgroundColor: MINT,
    alignItems: "center",
    justifyContent: "center",
  },
  startBtnText: {
    fontSize: 16,
    fontWeight: "800",
    color: MINT_INK,
  },
  notNowBtn: {
    alignItems: "center",
    paddingVertical: 4,
  },
  notNowText: {
    fontSize: 14.5,
    fontWeight: "700",
    color: "#0F172A",
  },
});
