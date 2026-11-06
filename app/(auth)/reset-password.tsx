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
import { Link, useLocalSearchParams, useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Card } from "@/components/Card";
import { PlatformSymbol } from "@/components/PlatformSymbol";
import { Body, Caption, Heading } from "@/components/Typography";
import { verifyAndResetPassword } from "@/lib/firestoreDatabase";
import { useAppTheme } from "@/theme";
import { radius, spacing } from "@/theme/spacing";

export default function ResetPasswordScreen() {
  const t = useAppTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string }>();

  const [email, setEmail] = useState(params.email ? decodeURIComponent(params.email) : "");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onReset = useCallback(async () => {
    setError(null);
    const sanitizedEmail = email.trim().toLowerCase();
    const cleanOtp = otp.trim();

    if (!sanitizedEmail) {
      setError("Please enter your email address.");
      return;
    }
    if (!cleanOtp) {
      setError("Please enter the 6-digit verification code.");
      return;
    }
    if (cleanOtp.length < 6) {
      setError("The verification code must be 6 digits.");
      return;
    }
    if (!newPassword) {
      setError("Please enter your new password.");
      return;
    }
    if (newPassword.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setBusy(true);
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const res = await verifyAndResetPassword(sanitizedEmail, cleanOtp, newPassword);

      if (!res.success) {
        setError(res.message);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        return;
      }

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(
        "Password Reset Successful",
        "Your password has been successfully updated. You can now log in with your new credentials.",
        [
          {
            text: "Sign in",
            onPress: () => {
              router.replace("/(auth)/login");
            },
          },
        ],
      );
    } catch (e: any) {
      console.error("Failed to reset password:", e);
      setError(e?.message || "Could not reset password. Please check your details and try again.");
    } finally {
      setBusy(false);
    }
  }, [email, otp, newPassword, confirmPassword, router]);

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
          Reset password
        </Heading>
        <Body variant="body" color={t.textSecondary} style={styles.sub}>
          Enter the 6-digit OTP code sent to your email and create a new password.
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

          <Caption variant="caption2" color={t.textMuted} style={[styles.label, styles.labelSp]}>
            6-Digit OTP verification code
          </Caption>
          <TextInput
            value={otp}
            onChangeText={(text) => setOtp(text.replace(/[^0-9]/g, "").slice(0, 6))}
            keyboardType="number-pad"
            maxLength={6}
            placeholder="123456"
            placeholderTextColor={t.textMuted}
            style={[
              styles.input,
              styles.otpInput,
              { color: t.textPrimary, borderColor: t.border },
            ]}
          />

          <Caption variant="caption2" color={t.textMuted} style={[styles.label, styles.labelSp]}>
            New password
          </Caption>
          <TextInput
            value={newPassword}
            onChangeText={setNewPassword}
            secureTextEntry
            placeholder="At least 6 characters"
            placeholderTextColor={t.textMuted}
            style={[styles.input, { color: t.textPrimary, borderColor: t.border }]}
          />

          <Caption variant="caption2" color={t.textMuted} style={[styles.label, styles.labelSp]}>
            Confirm new password
          </Caption>
          <TextInput
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry
            placeholder="Repeat new password"
            placeholderTextColor={t.textMuted}
            style={[styles.input, { color: t.textPrimary, borderColor: t.border }]}
          />

          {error ? (
            <Caption variant="caption1" style={{ color: t.warning, marginTop: spacing.sm }}>
              {error}
            </Caption>
          ) : null}

          <Pressable
            onPress={onReset}
            disabled={busy}
            style={[styles.primaryBtn, { backgroundColor: t.accent, opacity: busy ? 0.7 : 1 }]}
          >
            {busy ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Body variant="bodyMedium" style={{ color: "#fff", fontWeight: "700" }}>
                Reset password
              </Body>
            )}
          </Pressable>

          <Link href="/(auth)/forgot-password" asChild>
            <Pressable style={styles.linkRow}>
              <Caption variant="caption1" color={t.accent}>
                Didn't receive code? Send again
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
  labelSp: {
    marginTop: spacing.md,
  },
  input: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: Platform.OS === "ios" ? spacing.md : spacing.sm,
    marginTop: spacing.xs,
    fontSize: 16,
  },
  otpInput: {
    fontSize: 20,
    letterSpacing: 6,
    fontWeight: "700",
    textAlign: "center",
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
