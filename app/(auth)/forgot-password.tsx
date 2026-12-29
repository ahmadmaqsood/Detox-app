/**
 * Forgot Password Step 1 · Email ("Forgot your password?")
 * - Back button + Smiling Avatar
 * - Email input
 * - Discreet privacy banner ("The email only says 'Your code'. It never mentions urges or habits.")
 * - Bottom sticky Mint CTA ("Send me a code") → saves 6-digit OTP in Firestore, emails discreet code,
 *   and pushes to Step 2 (`/(auth)/verify-code`).
 */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AuthAvatar } from "@/components/auth/AuthIllustrations";
import {
  AUTH_COLORS,
  AuthBackButton,
  AuthInput,
  MintPrimaryButton,
} from "@/components/auth/AuthPrimitives";
import { requestDiscreetResetCode } from "@/lib/auth/authService";

export default function ForgotPasswordScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSendCode = useCallback(async () => {
    setError(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@") || !cleanEmail.includes(".")) {
      setError("Please enter a valid email address.");
      return;
    }

    setBusy(true);
    try {
      const { otp, provider } = await requestDiscreetResetCode(cleanEmail);
      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success,
      ).catch(() => {});

      router.push({
        pathname: "/(auth)/verify-code" as any,
        params: {
          email: cleanEmail,
          // In dev/sandbox fallback without Brevo/Resend key, pass hint so tester can verify smoothly
          devHint: provider === "firebase_and_otp" ? otp : "",
        },
      });
    } catch {
      setError("Could not send code right now. Check your connection and try again.");
      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Error,
      ).catch(() => {});
    } finally {
      setBusy(false);
    }
  }, [email, router]);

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
          <AuthAvatar mood="happy" size={102} />
          <Text style={styles.title}>Forgot your password?</Text>
          <Text style={styles.subtitle}>
            It happens. We'll email you a 6-digit code.
          </Text>
        </View>

        <View style={styles.form}>
          <AuthInput
            label="Email"
            value={email}
            onChangeText={(v) => {
              setEmail(v);
              if (error) setError(null);
            }}
            placeholder="name@example.com"
            keyboardType="email-address"
            returnKeyType="done"
            onSubmitEditing={onSendCode}
          />

          <View style={styles.privacyBanner}>
            <Ionicons
              name="lock-closed-outline"
              size={18}
              color={AUTH_COLORS.mintDark}
              style={{ marginTop: 1 }}
            />
            <Text style={styles.privacyText}>
              The email only says "Your code". It never mentions urges or habits.
            </Text>
          </View>

          {error ? <Text style={styles.errorText}>{error}</Text> : null}
        </View>
      </ScrollView>

      <View
        style={[
          styles.footer,
          { paddingBottom: Math.max(insets.bottom, 16) + 10 },
        ]}
      >
        <MintPrimaryButton
          title="Send me a code"
          onPress={onSendCode}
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
    marginTop: 12,
    marginBottom: 26,
  },
  title: {
    marginTop: 18,
    fontSize: 28,
    fontWeight: "800",
    color: AUTH_COLORS.ink,
    letterSpacing: -0.6,
    textAlign: "center",
  },
  subtitle: {
    marginTop: 6,
    fontSize: 14.5,
    color: AUTH_COLORS.muted,
    fontWeight: "500",
    textAlign: "center",
  },
  form: {
    gap: 16,
  },
  privacyBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    backgroundColor: AUTH_COLORS.mintSoft,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  privacyText: {
    flex: 1,
    fontSize: 13.5,
    lineHeight: 19,
    fontWeight: "600",
    color: AUTH_COLORS.mintDark,
  },
  errorText: {
    fontSize: 13,
    fontWeight: "600",
    color: AUTH_COLORS.error,
  },
  footer: {
    paddingHorizontal: 22,
    paddingTop: 8,
    backgroundColor: AUTH_COLORS.bg,
  },
});
