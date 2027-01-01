/** Edit profile: the account's email, whether it is verified, and a way to send the link again. */

import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import React, { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import {
  refreshEmailStatus,
  resendCurrentUserVerificationEmail,
  type EmailStatus,
} from "@/lib/auth/authService";
import { SPIRITUAL_COLORS } from "@/lib/spiritual/spiritualTheme";

export function EmailStatusField() {
  const [status, setStatus] = useState<EmailStatus | null>(null);
  const [send, setSend] = useState<"idle" | "sending" | "sent" | "failed">("idle");

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void refreshEmailStatus().then((next) => {
        if (active) setStatus(next);
      });
      return () => {
        active = false;
      };
    }, []),
  );

  if (!status) return null;

  const onSend = async () => {
    setSend("sending");
    const ok = await resendCurrentUserVerificationEmail().catch(() => false);
    setSend(ok ? "sent" : "failed");
  };

  return (
    <View style={styles.group}>
      <Text style={styles.label}>Email</Text>
      <View style={styles.box}>
        <Text style={styles.email} numberOfLines={1}>
          {status.email}
        </Text>
        {status.verified ? (
          <View style={styles.verified}>
            <Ionicons
              name="checkmark-circle"
              size={17}
              color={SPIRITUAL_COLORS.emeraldIcon}
            />
            <Text style={styles.verifiedText}>Verified</Text>
          </View>
        ) : send === "sent" ? null : (
          <Pressable onPress={onSend} disabled={send === "sending"} hitSlop={10}>
            <Text style={styles.link}>
              {send === "sending" ? "Sending..." : "Verify"}
            </Text>
          </Pressable>
        )}
      </View>
      {send === "sent" && !status.verified ? (
        <Text style={styles.note}>
          Link sent. Open it from your inbox or spam folder, then come back here.
        </Text>
      ) : null}
      {send === "failed" ? (
        <Text style={styles.note}>
          {"Couldn't send the link. Wait a minute and try again."}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 8 },
  label: {
    fontSize: 13.5,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  box: {
    minHeight: 52,
    borderRadius: 18,
    backgroundColor: "#FFFFFF",
    borderWidth: 1.5,
    borderColor: SPIRITUAL_COLORS.lightInputBorder,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  email: {
    flex: 1,
    fontSize: 15,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.lightInk,
  },
  verified: { flexDirection: "row", alignItems: "center", gap: 5 },
  verifiedText: {
    fontSize: 13.5,
    fontWeight: "700",
    color: SPIRITUAL_COLORS.emeraldIcon,
  },
  link: {
    fontSize: 13.5,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.violet,
  },
  note: {
    fontSize: 13,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.lightMuted,
  },
});
