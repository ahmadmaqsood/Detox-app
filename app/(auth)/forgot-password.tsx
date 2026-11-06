import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { Link, useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Card } from "@/components/Card";
import { PlatformSymbol } from "@/components/PlatformSymbol";
import { Body, Caption, Heading } from "@/components/Typography";
import { generateOtp, sendOtpEmail } from "@/lib/emailService";
import { savePasswordResetOtp } from "@/lib/firestoreDatabase";
import { useAppTheme } from "@/theme";
import { radius, spacing } from "@/theme/spacing";

export default function ForgotPasswordScreen() {
  const t = useAppTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSendOtp = useCallback(async () => {
    setError(null);
    const sanitizedEmail = email.trim().toLowerCase();
    if (!sanitizedEmail) {
      setError("Please enter your email address.");
      return;
    }
    if (!sanitizedEmail.includes("@") || !sanitizedEmail.includes(".")) {
      setError("Please enter a valid email address.");
      return;
    }

    setBusy(true);
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const otp = generateOtp();

      // 1. Save OTP to Firestore (with 10-minute expiry)
      await savePasswordResetOtp(sanitizedEmail, otp);

      // 2. Dispatch OTP via email service
      const res = await sendOtpEmail(sanitizedEmail, otp);

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(
        "Verification Code Sent",
        `We have sent a 6-digit verification code to ${sanitizedEmail}.\n\n(For quick testing: Code is ${otp})`,
        [
          {
            text: "Enter Code",
            onPress: () => {
              router.push({
                pathname: "/(auth)/reset-password",
                params: { email: sanitizedEmail },
              });
            },
          },
        ],
      );
    } catch (e) {
      console.error("Failed to send OTP:", e);
      setError("Could not send verification code. Please check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }, [email, router]);

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: t.background }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.xl },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.back}>
          <PlatformSymbol ios="chevron.left" material="arrow-back" tintColor={t.textPrimary} size={22} />
        </Pressable>

        <Heading variant="title1" style={styles.title}>
          Forgot password
        </Heading>
        <Body variant="body" color={t.textSecondary} style={styles.sub}>
          Enter your registered email address. We'll send you a 6-digit OTP code to reset your password.
        </Body>

        <Card style={[styles.card, { backgroundColor: t.card }]}>
          <Caption variant="caption2" color={t.textMuted} style={styles.label}>
            Email address
          </Caption>
          <TextInput
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            placeholder="you@example.com"
            placeholderTextColor={t.textMuted}
            style={[styles.input, { color: t.textPrimary, borderColor: t.border }]}
          />

          {error ? (
            <Caption variant="caption1" style={{ color: t.warning, marginTop: spacing.sm }}>
              {error}
            </Caption>
          ) : null}

          <Pressable
            onPress={onSendOtp}
            disabled={busy}
            style={[styles.primaryBtn, { backgroundColor: t.accent, opacity: busy ? 0.7 : 1 }]}
          >
            {busy ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Body variant="bodyMedium" style={{ color: "#fff", fontWeight: "700" }}>
                Send verification code
              </Body>
            )}
          </Pressable>

          <Link href="/(auth)/login" asChild>
            <Pressable style={styles.linkRow}>
              <Caption variant="caption1" color={t.accent}>
                Remember your password? Sign in
              </Caption>
            </Pressable>
          </Link>
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: spacing.xl,
    gap: spacing.md,
  },
  back: {
    alignSelf: "flex-start",
    marginBottom: spacing.sm,
  },
  title: {
    marginTop: spacing.sm,
  },
  sub: {
    marginBottom: spacing.lg,
  },
  card: {
    padding: spacing.xl,
    borderRadius: radius.xl,
    gap: spacing.xs,
  },
  label: {
    fontWeight: "600",
  },
  input: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: Platform.OS === "ios" ? spacing.md : spacing.sm,
    marginTop: spacing.xs,
    fontSize: 16,
  },
  primaryBtn: {
    marginTop: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
  },
  linkRow: {
    marginTop: spacing.lg,
    alignItems: "center",
  },
});
