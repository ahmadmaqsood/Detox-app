/**
 * Password Changed Celebration Screen ("Password changed")
 * - Bursting confetti rays + joyful laughing avatar
 * - "Password changed" / "Your streak and badges are safe."
 * - Bottom Mint CTA ("Log in") → `/(auth)/login`
 */

import { useRouter } from "expo-router";
import React from "react";
import { StatusBar, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AuthAvatar } from "@/components/auth/AuthIllustrations";
import {
  AUTH_COLORS,
  MintPrimaryButton,
} from "@/components/auth/AuthPrimitives";

export default function PasswordChangedScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.center}>
        <AuthAvatar mood="celebrate" size={118} />
        <Text style={styles.title}>Password changed</Text>
        <Text style={styles.subtitle}>Your streak and badges are safe.</Text>
      </View>

      <View
        style={[
          styles.footer,
          { paddingBottom: Math.max(insets.bottom, 16) + 12 },
        ]}
      >
        <MintPrimaryButton
          title="Log in"
          onPress={() => router.replace("/(auth)/login" as any)}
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
    fontSize: 30,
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
  footer: {
    paddingHorizontal: 22,
  },
});

