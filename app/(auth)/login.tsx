/**
 * Log in Screen ("Welcome back")
 * Features:
 * - Dynamic SVG avatar (switches to worried expression on wrong password)
 * - Email & Password inputs with show/hide toggle + "Forgot it?" link
 * - Red inline mismatch error matching design ("That password doesn't match. Try again, or reset it.")
 * - Deactivated accounts stay logged out and are told how to contact us
 * - Mint "Log in" button and "Continue with Google"
 */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { Link, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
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

import { AuthAvatar } from "@/components/auth/AuthIllustrations";
import {
  AUTH_COLORS,
  AuthInput,
  MintPrimaryButton,
} from "@/components/auth/AuthPrimitives";
import {
  getLastSignedInEmail,
  mapLoginError,
  performEmailLogin,
  performGoogleSignIn,
  saveReactivationRequest,
} from "@/lib/auth/authService";
import { showDeactivatedAccountAlert } from "@/lib/emailService";
import { getSavedOnboardingAnswers } from "@/lib/onboarding/savedAnswers";
import { SPIRITUAL_CARD_SHADOW } from "@/lib/spiritual/spiritualTheme";

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [passwordMismatch, setPasswordMismatch] = useState(false);

  useEffect(() => {
    void getLastSignedInEmail().then((saved) => {
      if (saved) setEmail(saved);
    });
  }, []);

  const onSubmit = useCallback(async () => {
    setError(null);
    setPasswordMismatch(false);

    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }

    setBusy(true);
    try {
      const result = await performEmailLogin(email, password);
      if (result.status === "deactivated") {
        // The email is what counts; this only puts the request on record too.
        showDeactivatedAccountAlert(result, () =>
          saveReactivationRequest(result.email, password, result.firstName).catch(
            (e) => console.warn("Saving the reactivation request failed:", e),
          ),
        );
        return;
      }

      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success,
      ).catch(() => {});
      router.replace("/(drawer)/(tabs)/today" as any);
    } catch (e) {
      const mapped = mapLoginError(e);
      setError(mapped.message);
      setPasswordMismatch(mapped.isPasswordMismatch);
      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Error,
      ).catch(() => {});
    } finally {
      setBusy(false);
    }
  }, [email, password, router]);

  const onGooglePress = useCallback(async () => {
    setError(null);
    setBusy(true);
    try {
      const res = await performGoogleSignIn();
      if (res.status === "ok") {
        router.replace("/(drawer)/(tabs)/today" as any);
      } else if (res.status === "deactivated") {
        showDeactivatedAccountAlert({
          email: res.email ?? "",
          firstName: res.firstName,
          uid: res.uid,
        });
      } else {
        Alert.alert(
          "Google Sign-In",
          "Google OAuth requires a native dev build with your Google client IDs. You can sign in right now with email & password.",
        );
      }
    } catch {
      setError("Google sign-in was cancelled or unavailable.");
    } finally {
      setBusy(false);
    }
  }, [router]);

  /** The questions decide a new account's place and habits, so they come first. */
  const onCreateAccount = useCallback(async () => {
    const answers = await getSavedOnboardingAnswers();
    router.push((answers ? "/(auth)/signup" : "/onboarding") as any);
  }, [router]);

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <StatusBar barStyle="dark-content" />
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          {
            paddingTop: Math.max(insets.top, 16) + 24,
            paddingBottom: Math.max(insets.bottom, 16) + 16,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.hero}>
          <AuthAvatar mood={passwordMismatch ? "worried" : "happy"} size={104} />
          <Text style={styles.title}>Welcome back</Text>
          <Text style={styles.subtitle}>Your streak is waiting for you.</Text>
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
            returnKeyType="next"
          />

          <AuthInput
            label="Password"
            rightAction={
              <Link href="/(auth)/forgot-password" asChild>
                <Pressable hitSlop={8}>
                  <Text style={styles.forgotLink}>Forgot it?</Text>
                </Pressable>
              </Link>
            }
            value={password}
            onChangeText={(v) => {
              setPassword(v);
              if (error) {
                setError(null);
                setPasswordMismatch(false);
              }
            }}
            placeholder="Your password"
            secureTextEntry={!showPassword}
            showPasswordToggle
            passwordVisible={showPassword}
            onTogglePassword={() => setShowPassword((s) => !s)}
            hasError={passwordMismatch}
            returnKeyType="done"
            onSubmitEditing={onSubmit}
          />

          {error ? (
            <View style={styles.errorRow}>
              <Ionicons
                name="alert-circle-outline"
                size={16}
                color={AUTH_COLORS.error}
                style={{ marginTop: 1 }}
              />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <View style={{ marginTop: 6 }}>
            <MintPrimaryButton
              title="Log in"
              onPress={onSubmit}
              loading={busy}
            />
          </View>

          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>or</Text>
            <View style={styles.dividerLine} />
          </View>

          <View style={styles.socialRow}>
            <Pressable
              onPress={onGooglePress}
              disabled={busy}
              style={({ pressed }) => [
                styles.googleBtn,
                pressed && { opacity: 0.85 },
              ]}
            >
              <Text style={styles.googleBtnText}>Continue with Google</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.bottomRow}>
          <Text style={styles.bottomMuted}>New here? </Text>
          <Pressable onPress={onCreateAccount} hitSlop={8}>
            <Text style={styles.bottomLink}>Create an account</Text>
          </Pressable>
        </View>
      </ScrollView>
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
    justifyContent: "space-between",
  },
  hero: {
    alignItems: "center",
    marginBottom: 24,
  },
  title: {
    marginTop: 18,
    fontSize: 30,
    fontWeight: "800",
    color: AUTH_COLORS.ink,
    letterSpacing: -0.6,
  },
  subtitle: {
    marginTop: 6,
    fontSize: 15,
    color: AUTH_COLORS.muted,
    fontWeight: "500",
  },
  form: {
    gap: 14,
  },
  forgotLink: {
    fontSize: 13.5,
    fontWeight: "700",
    color: AUTH_COLORS.violet,
  },
  errorRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    marginTop: -4,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    fontWeight: "600",
    color: AUTH_COLORS.error,
    lineHeight: 18,
  },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginVertical: 4,
  },
  dividerLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: "#CBD5E1",
  },
  dividerText: {
    fontSize: 13,
    fontWeight: "600",
    color: AUTH_COLORS.muted,
  },
  socialRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  googleBtn: {
    flex: 1,
    height: 52,
    borderRadius: 26,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    ...SPIRITUAL_CARD_SHADOW,
  },
  googleBtnText: {
    fontSize: 15,
    fontWeight: "700",
    color: AUTH_COLORS.ink,
  },
  bottomRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 32,
  },
  bottomMuted: {
    fontSize: 14,
    color: AUTH_COLORS.muted,
    fontWeight: "500",
  },
  bottomLink: {
    fontSize: 14,
    color: AUTH_COLORS.violet,
    fontWeight: "700",
  },
});
