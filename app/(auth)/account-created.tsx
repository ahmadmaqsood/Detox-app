/**
 * Account Created Celebration Screen ("You're in")
 * - Bursting confetti rays + joyful laughing avatar
 * - "You're in" / "Your habits are on your home screen."
 * - Subtle email verification link reminder with Resend option
 * - Bottom Mint CTA ("Start my first day") → `/(drawer)/(tabs)/today`
 */

import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useState } from "react";
import { Pressable, StatusBar, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AuthAvatar } from "@/components/auth/AuthIllustrations";
import {
  AUTH_COLORS,
  MintPrimaryButton,
} from "@/components/auth/AuthPrimitives";
import { resendCurrentUserVerificationEmail } from "@/lib/auth/authService";

export default function AccountCreatedScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{
    email?: string;
    verificationSent?: string;
  }>();

  const firstSendFailed = params.verificationSent !== "1";
  const [resend, setResend] = useState<"idle" | "sending" | "sent" | "failed">("idle");

  const onResendVerification = async () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setResend("sending");
    const ok = await resendCurrentUserVerificationEmail().catch(() => false);
    setResend(ok ? "sent" : "failed");
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.center}>
        <AuthAvatar mood="celebrate" size={118} />
        <Text style={styles.title}>You're in</Text>
        <Text style={styles.subtitle}>
          Your habits are on your home screen.
        </Text>

        {params.email ? (
          <View style={styles.verifyPill}>
            <Text style={styles.verifyText}>
              {resend === "sent"
                ? `Verification link sent to ${params.email}. Check spam too.`
                : resend === "failed"
                  ? "Couldn't send the link. Wait a minute and try again."
                  : firstSendFailed
                    ? `We couldn't email ${params.email} yet`
                    : `Check ${params.email} to verify your email`}
            </Text>
            {resend !== "sent" ? (
              <Pressable
                onPress={onResendVerification}
                disabled={resend === "sending"}
                hitSlop={8}
              >
                <Text style={styles.resendLink}>
                  {resend === "sending" ? "Sending..." : firstSendFailed ? "Send" : "Resend"}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>

      <View
        style={[
          styles.footer,
          { paddingBottom: Math.max(insets.bottom, 16) + 12 },
        ]}
      >
        <MintPrimaryButton
          title="Start my first day"
          onPress={() => router.replace("/(drawer)/(tabs)/today" as any)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: AUTH_COLORS.bg,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
  },
  title: {
    marginTop: 18,
    fontSize: 32,
    fontWeight: "800",
    color: AUTH_COLORS.ink,
    letterSpacing: -0.6,
    textAlign: "center",
  },
  subtitle: {
    marginTop: 8,
    fontSize: 15,
    color: AUTH_COLORS.muted,
    fontWeight: "500",
    textAlign: "center",
  },
  verifyPill: {
    marginTop: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: AUTH_COLORS.mintSoft,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
  verifyText: {
    flexShrink: 1,
    fontSize: 12.5,
    fontWeight: "600",
    color: AUTH_COLORS.mintDark,
  },
  resendLink: {
    fontSize: 12.5,
    fontWeight: "800",
    color: AUTH_COLORS.violet,
  },
  footer: {
    paddingHorizontal: 22,
  },
});

