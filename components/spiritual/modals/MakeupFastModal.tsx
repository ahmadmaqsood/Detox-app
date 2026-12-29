/**
 * Modal for configuring Make-up Fasts count or reading Fidya guidance.
 */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useEffect, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";

import { SpiritualButton } from "@/components/spiritual/SpiritualPrimitives";
import { SPIRITUAL_COLORS } from "@/lib/spiritual/spiritualTheme";

export function MakeupFastModal({
  visible,
  mode,
  currentTotal,
  currentDone,
  onSaveMakeup,
  onClose,
}: {
  visible: boolean;
  mode: "makeup" | "fidya";
  currentTotal: number;
  currentDone: number;
  onSaveMakeup: (total: number, done: number) => void;
  onClose: () => void;
}) {
  const [total, setTotal] = useState(currentTotal);
  const [done, setDone] = useState(currentDone);

  useEffect(() => {
    setTotal(currentTotal);
    setDone(currentDone);
  }, [currentTotal, currentDone, visible]);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.head}>
            <Text style={styles.title}>
              {mode === "makeup" ? "Fasts to make up" : "About fidya"}
            </Text>
            <Pressable onPress={onClose} hitSlop={12} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={SPIRITUAL_COLORS.lightInk} />
            </Pressable>
          </View>

          {mode === "makeup" ? (
            <View style={{ gap: 16 }}>
              <Text style={styles.body}>
                Set how many past fasts you want to make up. Tap slots on the Fasting screen as you finish each one.
              </Text>

              <View style={styles.stepperRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>Total fasts owed</Text>
                  <Text style={styles.rowSub}>From previous Ramadan or vows</Text>
                </View>
                <View style={styles.steppers}>
                  <Pressable
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      const next = Math.max(0, total - 1);
                      setTotal(next);
                      setDone(Math.min(done, next));
                    }}
                    style={styles.stepBtn}
                  >
                    <Ionicons name="remove" size={18} color={SPIRITUAL_COLORS.lightInk} />
                  </Pressable>
                  <Text style={styles.stepVal}>{total}</Text>
                  <Pressable
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setTotal(Math.min(30, total + 1));
                    }}
                    style={[styles.stepBtn, styles.stepBtnDark]}
                  >
                    <Ionicons name="add" size={18} color="#FFFFFF" />
                  </Pressable>
                </View>
              </View>

              <View style={styles.stepperRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>Already completed</Text>
                  <Text style={styles.rowSub}>Out of {total}</Text>
                </View>
                <View style={styles.steppers}>
                  <Pressable
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setDone(Math.max(0, done - 1));
                    }}
                    style={styles.stepBtn}
                  >
                    <Ionicons name="remove" size={18} color={SPIRITUAL_COLORS.lightInk} />
                  </Pressable>
                  <Text style={styles.stepVal}>{done}</Text>
                  <Pressable
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setDone(Math.min(total, done + 1));
                    }}
                    style={[styles.stepBtn, styles.stepBtnDark]}
                  >
                    <Ionicons name="add" size={18} color="#FFFFFF" />
                  </Pressable>
                </View>
              </View>

              <SpiritualButton
                label="Save make-up plan"
                variant="violet"
                onPress={() => {
                  onSaveMakeup(total, done);
                  onClose();
                }}
              />
            </View>
          ) : (
            <View style={{ gap: 14 }}>
              <View style={styles.infoBox}>
                <Text style={styles.infoTitle}>When fidya applies</Text>
                <Text style={styles.body}>
                  If someone cannot fast due to a long-term illness with no expectation of recovery, or frailty of old age, they feed one person in need for each missed day (roughly equal to one fitrana per day).
                </Text>
              </View>
              <Text style={styles.body}>
                If the illness, travel, or excuse is temporary, the missed days are made up by fasting later once you are able. Always confirm personal medical or fiqh edge cases with a doctor and a scholar you trust.
              </Text>
              <SpiritualButton label="Got it" variant="violet" onPress={onClose} />
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(18,24,38,0.52)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: SPIRITUAL_COLORS.white,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 34,
    gap: 14,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: SPIRITUAL_COLORS.lightToggleOff,
    alignSelf: "center",
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: {
    fontSize: 19,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: SPIRITUAL_COLORS.lightChipBg,
    alignItems: "center",
    justifyContent: "center",
  },
  body: {
    fontSize: 14,
    lineHeight: 21,
    color: SPIRITUAL_COLORS.lightMuted,
    fontWeight: "500",
  },
  stepperRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: SPIRITUAL_COLORS.lightInk,
  },
  rowSub: {
    fontSize: 12.5,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.lightMuted,
    marginTop: 2,
  },
  steppers: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  stepBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: SPIRITUAL_COLORS.lightChipBg,
    alignItems: "center",
    justifyContent: "center",
  },
  stepBtnDark: {
    backgroundColor: SPIRITUAL_COLORS.lightInk,
  },
  stepVal: {
    minWidth: 26,
    textAlign: "center",
    fontSize: 18,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  infoBox: {
    backgroundColor: SPIRITUAL_COLORS.goldTint,
    borderRadius: 18,
    padding: 16,
    gap: 6,
  },
  infoTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.goldText,
  },
});

