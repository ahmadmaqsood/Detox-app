import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, SlideInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { UrgePalette } from "./urgeTheme";

export function LeaveUrgeSheet({
  visible,
  startIntensity,
  currentIntensity,
  remainingMinutes,
  completedSteps,
  totalSteps,
  supportName,
  p,
  onKeepGoing,
  onCallSupport,
  onLeaveAnyway,
}: {
  visible: boolean;
  startIntensity: number;
  currentIntensity: number;
  remainingMinutes: number;
  completedSteps: number;
  totalSteps: number;
  supportName: string;
  p: UrgePalette;
  onKeepGoing: () => void;
  onCallSupport: () => void;
  onLeaveAnyway: () => void;
}) {
  const insets = useSafeAreaInsets();
  const dropped = startIntensity > currentIntensity;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onKeepGoing}
      statusBarTranslucent
    >
      <View style={styles.root}>
        <Animated.View
          entering={FadeIn.duration(200)}
          style={[StyleSheet.absoluteFill, { backgroundColor: p.backdropOverlay }]}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={onKeepGoing} />
        </Animated.View>

        <Animated.View
          entering={SlideInDown.springify().damping(22).stiffness(240)}
          style={[
            styles.sheet,
            {
              backgroundColor: p.sheetBg,
              borderColor: p.cardBorder,
              paddingBottom: Math.max(insets.bottom, 18) + 14,
            },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: p.sheetHandle }]} />

          <View style={styles.titleRow}>
            <View style={[styles.clockBadge, { backgroundColor: p.amberSoft }]}>
              <Ionicons name="time-outline" size={24} color={p.amber} />
            </View>
            <Text style={[styles.title, { color: p.textPrimary }]}>
              Leave Urge Mode?
            </Text>
          </View>

          <Text style={[styles.body, { color: p.textSecondary }]}>
            {dropped ? (
              <>
                Your urge dropped from{" "}
                <Text style={{ color: p.coral, fontWeight: "700" }}>
                  {startIntensity}
                </Text>{" "}
                to{" "}
                <Text style={{ color: p.mint, fontWeight: "700" }}>
                  {currentIntensity}
                </Text>{" "}
                and should fade in about{" "}
                <Text style={{ color: p.textPrimary, fontWeight: "700" }}>
                  {remainingMinutes} more{" "}
                  {remainingMinutes === 1 ? "minute" : "minutes"}
                </Text>
                . You have finished{" "}
                <Text style={{ color: p.textPrimary, fontWeight: "700" }}>
                  {completedSteps} of {totalSteps}
                </Text>{" "}
                steps.
              </>
            ) : (
              <>
                This wave should fade in about{" "}
                <Text style={{ color: p.textPrimary, fontWeight: "700" }}>
                  {remainingMinutes} more{" "}
                  {remainingMinutes === 1 ? "minute" : "minutes"}
                </Text>
                . You have finished{" "}
                <Text style={{ color: p.textPrimary, fontWeight: "700" }}>
                  {completedSteps} of {totalSteps}
                </Text>{" "}
                steps.
              </>
            )}
          </Text>

          <View style={styles.actions}>
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                onKeepGoing();
              }}
              style={({ pressed }) => [
                styles.primaryBtn,
                {
                  backgroundColor: p.mintSolid,
                  opacity: pressed ? 0.9 : 1,
                },
              ]}
            >
              <Text style={[styles.primaryBtnText, { color: p.mintTextOnSolid }]}>
                Keep going
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                onCallSupport();
              }}
              style={({ pressed }) => [
                styles.secondaryBtn,
                {
                  backgroundColor: p.cardSubtle,
                  borderColor: p.cardBorder,
                  opacity: pressed ? 0.82 : 1,
                },
              ]}
            >
              <Ionicons name="call-outline" size={18} color={p.textPrimary} />
              <Text style={[styles.secondaryBtnText, { color: p.textPrimary }]}>
                Call {supportName}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                onLeaveAnyway();
              }}
              style={styles.leaveLink}
              hitSlop={8}
            >
              <Text style={[styles.leaveLinkText, { color: p.textMuted }]}>
                Leave anyway
              </Text>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: "flex-end",
  },
  sheet: {
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderTopWidth: 1,
    paddingHorizontal: 22,
    paddingTop: 12,
    gap: 18,
  },
  handle: {
    width: 44,
    height: 4.5,
    borderRadius: 3,
    alignSelf: "center",
    marginBottom: 4,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  clockBadge: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 23,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  body: {
    fontSize: 15.5,
    lineHeight: 23,
  },
  actions: {
    gap: 11,
    marginTop: 4,
  },
  primaryBtn: {
    height: 54,
    borderRadius: 27,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: {
    fontSize: 16.5,
    fontWeight: "800",
  },
  secondaryBtn: {
    height: 54,
    borderRadius: 27,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  secondaryBtnText: {
    fontSize: 16,
    fontWeight: "700",
  },
  leaveLink: {
    alignItems: "center",
    paddingVertical: 10,
  },
  leaveLinkText: {
    fontSize: 15,
    fontWeight: "600",
  },
});

