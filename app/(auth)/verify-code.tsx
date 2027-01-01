/**
 * Forgot Password Step 2 ("Check your email")
 * - Tells the user to open the Firebase reset link that was emailed to them
 * - Live countdown timer ("Send again in 0:30") → clickable "Send again"
 */

import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EmailEnvelopeIllustration } from "@/components/auth/AuthIllustrations";
import {
  AUTH_COLORS,
  AuthBackButton,
  MintPrimaryButton,
} from "@/components/auth/AuthPrimitives";
import { requestPasswordReset } from "@/lib/auth/authService";

export default function VerifyCodeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string }>();

  const email = params.email ? decodeURIComponent(params.email) : "";
  const [secondsLeft, setSecondsLeft] = useState(30);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const id = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [secondsLeft]);

  const formattedTimer = `0:${String(secondsLeft).padStart(2, "0")}`;

  const onResend = useCallback(async () => {
    if (secondsLeft > 0 || resending || !email) return;
    setError(null);
    setResending(true);
    try {
      await requestPasswordReset(email);
      setSecondsLeft(30);
      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success,
      ).catch(() => {});
    } catch {
      setError("Couldn't send it again. Please try again.");
    } finally {
      setResending(false);
    }
  }, [email, resending, secondsLeft]);

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <StatusBar barStyle="dark-content" />
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: Math.max(insets.top, 14) + 8 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <AuthBackButton onPress={() => router.back()} />

        <View style={styles.hero}>
          <EmailEnvelopeIllustration />
          <Text style={styles.title}>Check your email</Text>
          <Text style={styles.subtitle}>We sent a link to</Text>
          <Text style={styles.emailText}>{email || "your email"}</Text>
        </View>

        <Text style={styles.spamText}>
          Open the link to choose a new password, then come back and log in.
        </Text>

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        <View style={styles.resendWrap}>
          {secondsLeft > 0 ? (
            <Text style={styles.timerText}>Send again in {formattedTimer}</Text>
          ) : (
            <Pressable onPress={onResend} disabled={resending} hitSlop={8}>
              <Text style={styles.resendLink}>
                {resending ? "Sending..." : "Send again"}
              </Text>
            </Pressable>
          )}

          <Text style={styles.spamText}>
            Nothing there? Look in your spam folder.
          </Text>
        </View>
      </ScrollView>

      <View
        style={[
          styles.footer,
          { paddingBottom: Math.max(insets.bottom, 16) + 10 },
        ]}
      >
        <MintPrimaryButton
          title="Back to log in"
          onPress={() => router.replace("/(auth)/login" as any)}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: AUTH_COLORS.bg,
  },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 22,
    paddingBottom: 24,
  },
  hero: {
    alignItems: "center",
    marginTop: 18,
    marginBottom: 28,
  },
  title: {
    marginTop: 14,
    fontSize: 29,
    fontWeight: "800",
    color: AUTH_COLORS.ink,
    letterSpacing: -0.6,
  },
  subtitle: {
    marginTop: 6,
    fontSize: 14.5,
    color: AUTH_COLORS.muted,
    fontWeight: "500",
  },
  emailText: {
    marginTop: 2,
    fontSize: 15,
    fontWeight: "800",
    color: AUTH_COLORS.ink,
  },
  errorText: {
    textAlign: "center",
    fontSize: 13,
    fontWeight: "600",
    color: AUTH_COLORS.error,
    marginBottom: 8,
  },
  resendWrap: {
    alignItems: "center",
    marginTop: 10,
    gap: 12,
  },
  timerText: {
    fontSize: 14,
    fontWeight: "600",
    color: AUTH_COLORS.muted,
  },
  resendLink: {
    fontSize: 14.5,
    fontWeight: "700",
    color: AUTH_COLORS.violet,
  },
  spamText: {
    fontSize: 13,
    color: AUTH_COLORS.muted,
    textAlign: "center",
  },
  footer: {
    paddingHorizontal: 22,
    paddingTop: 8,
    backgroundColor: AUTH_COLORS.bg,
  },
});

