/**
 * Sign up Screen ("Save your plan")
 * - Back button + Smiling Avatar
 * - First name, Email, Password with live "8 characters" & "1 number" rule pills
 * - Creates Firebase Auth user, sends email verification link, writes users/{uid},
 *   syncs onboarding profile + starter habits, and opens "You're in" celebration screen.
 */

import * as Haptics from "expo-haptics";
import { Link, useRouter } from "expo-router";
import React, { useCallback, useMemo, useState } from "react";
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
  AuthBackButton,
  AuthInput,
  MintPrimaryButton,
  PasswordRulePills,
} from "@/components/auth/AuthPrimitives";
import {
  mapSignupError,
  performEmailSignup,
  performGoogleSignIn,
  validatePasswordRules,
} from "@/lib/auth/authService";
import { showDeactivatedAccountAlert } from "@/lib/emailService";
import { holdAuthUpdates } from "@/lib/firebase";
import { SPIRITUAL_CARD_SHADOW } from "@/lib/spiritual/spiritualTheme";

export default function SignupScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [firstName, setFirstName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pwRules = useMemo(() => validatePasswordRules(password), [password]);

  const onSubmit = useCallback(async () => {
    setError(null);
    if (!firstName.trim()) {
      setError("Please tell us what to call you.");
      return;
    }
    if (!email.trim() || !email.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!pwRules.isValid) {
      setError("Use at least 8 characters and 1 number for your password.");
      return;
    }

    setBusy(true);
    try {
      // Leave this screen before the app sees the new user, or it would open Today first
      await holdAuthUpdates(async () => {
        const res = await performEmailSignup(firstName, email, password);
        void Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success,
        ).catch(() => {});
        router.replace({
          pathname: "/(auth)/account-created" as any,
          params: {
            email: res.email,
            verificationSent: res.verificationSent ? "1" : "0",
          },
        });
      });
    } catch (e) {
      setError(mapSignupError(e));
      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Error,
      ).catch(() => {});
    } finally {
      setBusy(false);
    }
  }, [firstName, email, password, pwRules.isValid, router]);

  const onGooglePress = useCallback(async () => {
    setError(null);
    setBusy(true);
    try {
      const res = await holdAuthUpdates(async () => {
        const result = await performGoogleSignIn();
        if (result.status === "ok") {
          // Google has already verified the address, so there is no email to mention
          router.replace("/(auth)/account-created" as any);
        }
        return result;
      });
      if (res.status === "deactivated") {
        showDeactivatedAccountAlert({
          email: res.email ?? "",
          firstName: res.firstName,
          uid: res.uid,
        });
      } else if (res.status === "needs_native_setup") {
        Alert.alert(
          "Google Sign-In",
          "Google OAuth requires a native dev build with your Google client IDs. Create your account with email & password right now.",
        );
      }
    } catch {
      setError("Google sign-up was cancelled or unavailable.");
    } finally {
      setBusy(false);
    }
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
            paddingTop: Math.max(insets.top, 14) + 8,
            paddingBottom: Math.max(insets.bottom, 16) + 16,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topRow}>
          <AuthBackButton
            onPress={() =>
              router.canGoBack()
                ? router.back()
                : router.replace("/(auth)/login" as any)
            }
          />
        </View>

        <View style={styles.hero}>
          <AuthAvatar mood="happy" size={88} />
          <Text style={styles.title}>Save your plan</Text>
          <Text style={styles.subtitle}>
            One account, so you never lose a day.
          </Text>
        </View>

        <View style={styles.form}>
          <AuthInput
            label="First name"
            value={firstName}
            onChangeText={(v) => {
              setFirstName(v);
              if (error) setError(null);
            }}
            placeholder="What should we call you?"
            autoCapitalize="words"
            returnKeyType="next"
          />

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
            value={password}
            onChangeText={(v) => {
              setPassword(v);
              if (error) setError(null);
            }}
            placeholder="Make one up"
            secureTextEntry={!showPassword}
            showPasswordToggle
            passwordVisible={showPassword}
            onTogglePassword={() => setShowPassword((s) => !s)}
            returnKeyType="done"
            onSubmitEditing={onSubmit}
          />

          <PasswordRulePills
            hasMinLength={pwRules.hasMinLength}
            hasNumber={pwRules.hasNumber}
          />

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <View style={{ marginTop: 4 }}>
            <MintPrimaryButton
              title="Create my account"
              onPress={onSubmit}
              loading={busy}
            />
          </View>

          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>or</Text>
            <View style={styles.dividerLine} />
          </View>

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

          <Text style={styles.termsText}>
            Your urges and notes stay private. By joining you agree to the{" "}
            <Text
              style={styles.termsLink}
              onPress={() =>
                Alert.alert(
                  "Terms & Privacy",
                  "Your urges, notes, and habits stay strictly private to your account. We never sell or share your personal recovery data.",
                )
              }
            >
              terms and privacy policy
            </Text>
            .
          </Text>
        </View>

        <View style={styles.bottomRow}>
          <Text style={styles.bottomMuted}>Have an account? </Text>
          <Link href="/(auth)/login" asChild>
            <Pressable hitSlop={8}>
              <Text style={styles.bottomLink}>Log in</Text>
            </Pressable>
          </Link>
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
  topRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  hero: {
    alignItems: "center",
    marginTop: -6,
    marginBottom: 18,
  },
  title: {
    marginTop: 14,
    fontSize: 29,
    fontWeight: "800",
    color: AUTH_COLORS.ink,
    letterSpacing: -0.6,
  },
  subtitle: {
    marginTop: 5,
    fontSize: 14.5,
    color: AUTH_COLORS.muted,
    fontWeight: "500",
  },
  form: {
    gap: 12,
  },
  errorText: {
    fontSize: 13,
    fontWeight: "600",
    color: AUTH_COLORS.error,
  },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginVertical: 2,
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
  googleBtn: {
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
  termsText: {
    marginTop: 4,
    fontSize: 12.5,
    lineHeight: 18,
    color: AUTH_COLORS.muted,
    textAlign: "center",
  },
  termsLink: {
    color: AUTH_COLORS.violet,
    fontWeight: "700",
  },
  bottomRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 22,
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
