/**
 * Forgot Password Step 2 · Code ("Check your email")
 * - Back button + Animated purple envelope illustration
 * - 6 individual OTP digit boxes with active violet border & paste support
 * - Live countdown timer ("Send again in 0:30") → clickable "Send again"
 * - Verifies code against Firestore `password_resets/{email}` and routes to Step 3 (`reset-password`).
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
  OtpCodeBoxes,
} from "@/components/auth/AuthPrimitives";
import {
  requestDiscreetResetCode,
  verifyResetCodeStep,
} from "@/lib/auth/authService";

export default function VerifyCodeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string; devHint?: string }>();

  const email = params.email ? decodeURIComponent(params.email) : "";
  const [devHint, setDevHint] = useState(params.devHint ?? "");
  const [code, setCode] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(30);
  const [busy, setBusy] = useState(false);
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
      const { otp, provider } = await requestDiscreetResetCode(email);
      if (provider === "firebase_and_otp") setDevHint(otp);
      setSecondsLeft(30);
      setCode("");
      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success,
      ).catch(() => {});
    } catch {
      setError("Couldn't resend code. Please try again.");
    } finally {
      setResending(false);
    }
  }, [email, resending, secondsLeft]);

  const onContinue = useCallback(async () => {
    setError(null);
    if (code.trim().length !== 6) {
      setError("Enter all 6 digits from your email.");
      return;
    }

    setBusy(true);
    try {
      const res = await verifyResetCodeStep(email, code);
      if (!res.success) {
        setError(res.message);
        void Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Error,
        ).catch(() => {});
        return;
      }

      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success,
      ).catch(() => {});
      router.push({
        pathname: "/(auth)/reset-password" as any,
        params: { email, code: code.trim() },
      });
    } catch {
      setError("Could not verify code right now. Try again.");
    } finally {
      setBusy(false);
    }
  }, [code, email, router]);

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
          <Text style={styles.subtitle}>We sent a code to</Text>
          <Text style={styles.emailText}>{email || "your email"}</Text>
        </View>

        <View style={styles.otpWrap}>
          <OtpCodeBoxes
            code={code}
            onChangeCode={(next) => {
              setCode(next);
              if (error) setError(null);
            }}
            hasError={Boolean(error)}
          />
        </View>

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

          {devHint ? (
            <Text style={styles.devHint}>Test code: {devHint}</Text>
          ) : null}
        </View>
      </ScrollView>

      <View
        style={[
          styles.footer,
          { paddingBottom: Math.max(insets.bottom, 16) + 10 },
        ]}
      >
        <MintPrimaryButton
          title="Continue"
          onPress={onContinue}
          loading={busy}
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
  otpWrap: {
    marginBottom: 14,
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
  devHint: {
    marginTop: 4,
    fontSize: 12,
    fontWeight: "700",
    color: AUTH_COLORS.violet,
    backgroundColor: "#EAE7FF",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  footer: {
    paddingHorizontal: 22,
    paddingTop: 8,
    backgroundColor: AUTH_COLORS.bg,
  },
});

