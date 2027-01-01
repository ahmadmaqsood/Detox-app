/**
 * Forgot Password Step 3 · New password ("Make a new password")
 * - Opened with the `oobCode` from a Firebase reset link
 * - New password input + live "8 characters" & "1 number" pills, typed twice
 * - Bottom sticky Mint CTA ("Save password") → routes to `/(auth)/password-changed`.
 *
 * Firebase's own web page handles the link by default. This screen is used when the
 * Firebase email template's action URL points at the app.
 */

import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useMemo, useState } from "react";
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
  PasswordRulePills,
} from "@/components/auth/AuthPrimitives";
import { saveNewPassword, validatePasswordRules } from "@/lib/auth/authService";

export default function ResetPasswordScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ oobCode?: string }>();

  const resetCode = params.oobCode ?? "";

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pwRules = useMemo(
    () => validatePasswordRules(newPassword),
    [newPassword],
  );

  const onSave = useCallback(async () => {
    setError(null);
    if (!resetCode) {
      setError("Open the link in your reset email first, or ask for a new one.");
      return;
    }
    if (!pwRules.isValid) {
      setError("Password needs at least 8 characters and 1 number.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords don't match. Type the same password again.");
      return;
    }

    setBusy(true);
    try {
      const res = await saveNewPassword(resetCode, newPassword);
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
      router.replace("/(auth)/password-changed" as any);
    } catch {
      setError("Could not save password right now. Please try again.");
    } finally {
      setBusy(false);
    }
  }, [confirmPassword, newPassword, pwRules.isValid, resetCode, router]);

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
          <AuthAvatar mood="happy" size={96} />
          <Text style={styles.title}>Make a new password</Text>
          <Text style={styles.subtitle}>
            Pick one you don't use anywhere else.
          </Text>
        </View>

        <View style={styles.form}>
          <AuthInput
            label="New password"
            value={newPassword}
            onChangeText={(v) => {
              setNewPassword(v);
              if (error) setError(null);
            }}
            placeholder="New password"
            secureTextEntry={!showPassword}
            showPasswordToggle
            passwordVisible={showPassword}
            onTogglePassword={() => setShowPassword((s) => !s)}
            returnKeyType="next"
          />

          <PasswordRulePills
            hasMinLength={pwRules.hasMinLength}
            hasNumber={pwRules.hasNumber}
          />

          <AuthInput
            label="Type it again"
            value={confirmPassword}
            onChangeText={(v) => {
              setConfirmPassword(v);
              if (error) setError(null);
            }}
            placeholder="Same password"
            secureTextEntry={!showPassword}
            hasError={
              confirmPassword.length > 0 && confirmPassword !== newPassword
            }
            returnKeyType="done"
            onSubmitEditing={onSave}
          />

          <Text style={styles.toggleLabel}>
            Saving logs you out on your other phones.
          </Text>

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
          title="Save password"
          onPress={onSave}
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
    marginTop: 8,
    marginBottom: 22,
  },
  title: {
    marginTop: 16,
    fontSize: 28,
    fontWeight: "800",
    color: AUTH_COLORS.ink,
    letterSpacing: -0.6,
    textAlign: "center",
  },
  subtitle: {
    marginTop: 5,
    fontSize: 14.5,
    color: AUTH_COLORS.muted,
    fontWeight: "500",
    textAlign: "center",
  },
  form: {
    gap: 13,
  },
  toggleLabel: {
    fontSize: 15,
    fontWeight: "700",
    color: AUTH_COLORS.ink,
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
