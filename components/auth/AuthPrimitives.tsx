/**
 * Shared UI Primitives for the Auth Module:
 * - AuthBackButton (circular white back button)
 * - AuthInput (rounded white field, optional eye toggle, red error border)
 * - PasswordRulePills ("8 characters" & "1 number" live badges)
 * - MintPrimaryButton (full-width #7CF2C8 pill button)
 * - OtpCodeBoxes (6-digit segmented OTP input with active violet border)
 */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useRef } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type TextInputProps,
} from "react-native";

import { SPIRITUAL_CARD_SHADOW } from "@/lib/spiritual/spiritualTheme";

export const AUTH_COLORS = {
  bg: "#F1F3F8",
  card: "#FFFFFF",
  ink: "#0F172A",
  muted: "#475569",
  subtle: "#94A3B8",
  border: "#D8DFEC",
  violet: "#4F3FF0",
  mint: "#7CF2C8",
  mintInk: "#06261B",
  mintSoft: "#DCF6EA",
  mintDark: "#0B3D2B",
  error: "#C8281D",
  errorBorder: "#D92D20",
  pillBg: "#E6EBF4",
};

export function AuthBackButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      onPress={() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        onPress();
      }}
      style={styles.backBtn}
      hitSlop={10}
    >
      <Ionicons name="chevron-back" size={20} color={AUTH_COLORS.ink} />
    </Pressable>
  );
}

export function AuthInput({
  label,
  rightAction,
  value,
  onChangeText,
  placeholder,
  secureTextEntry,
  showPasswordToggle,
  passwordVisible,
  onTogglePassword,
  keyboardType,
  autoCapitalize = "none",
  hasError,
  returnKeyType,
  onSubmitEditing,
}: {
  label: string;
  rightAction?: React.ReactNode;
  value: string;
  onChangeText: (v: string) => void;
  placeholder: string;
  secureTextEntry?: boolean;
  showPasswordToggle?: boolean;
  passwordVisible?: boolean;
  onTogglePassword?: () => void;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: TextInputProps["autoCapitalize"];
  hasError?: boolean;
  returnKeyType?: TextInputProps["returnKeyType"];
  onSubmitEditing?: () => void;
}) {
  return (
    <View style={styles.fieldWrap}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>{label}</Text>
        {rightAction}
      </View>
      <View
        style={[
          styles.inputBox,
          hasError && styles.inputBoxError,
        ]}
      >
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={AUTH_COLORS.subtle}
          secureTextEntry={secureTextEntry}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmitEditing}
          style={styles.input}
        />
        {showPasswordToggle ? (
          <Pressable
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
                () => {},
              );
              onTogglePassword?.();
            }}
            hitSlop={10}
            style={styles.eyeBtn}
          >
            <Ionicons
              name={passwordVisible ? "eye-outline" : "eye-off-outline"}
              size={19}
              color="#334155"
            />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

export function PasswordRulePills({
  hasMinLength,
  hasNumber,
}: {
  hasMinLength: boolean;
  hasNumber: boolean;
}) {
  const renderPill = (ok: boolean, label: string) => (
    <View style={[styles.rulePill, ok && styles.rulePillOk]}>
      <Ionicons
        name={ok ? "checkmark-circle" : "ellipse-outline"}
        size={14}
        color={ok ? "#0B7A57" : "#475569"}
      />
      <Text style={[styles.ruleText, ok && styles.ruleTextOk]}>{label}</Text>
    </View>
  );

  return (
    <View style={styles.ruleRow}>
      {renderPill(hasMinLength, "8 characters")}
      {renderPill(hasNumber, "1 number")}
    </View>
  );
}

export function MintPrimaryButton({
  title,
  onPress,
  loading,
  disabled,
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      disabled={loading || disabled}
      onPress={() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(
          () => {},
        );
        onPress();
      }}
      style={({ pressed }) => [
        styles.mintBtn,
        pressed && !loading && !disabled && { opacity: 0.9, transform: [{ scale: 0.99 }] },
        (loading || disabled) && { opacity: 0.7 },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={AUTH_COLORS.mintInk} />
      ) : (
        <Text style={styles.mintBtnText}>{title}</Text>
      )}
    </Pressable>
  );
}

export function OtpCodeBoxes({
  code,
  onChangeCode,
  hasError,
}: {
  code: string;
  onChangeCode: (next: string) => void;
  hasError?: boolean;
}) {
  const inputRefs = useRef<Array<TextInput | null>>([]);
  const digits = Array.from({ length: 6 }, (_, i) => code[i] ?? "");
  const activeIdx = Math.min(code.length, 5);

  const handleDigitChange = (index: number, raw: string) => {
    const cleaned = raw.replace(/[^0-9]/g, "");
    if (!cleaned) {
      // Deletion
      const arr = digits.slice();
      arr[index] = "";
      onChangeCode(arr.join(""));
      return;
    }

    // Handle full paste (e.g. "482910")
    if (cleaned.length > 1) {
      const pasted = cleaned.slice(0, 6);
      onChangeCode(pasted);
      const target = Math.min(pasted.length, 5);
      inputRefs.current[target]?.focus();
      return;
    }

    const arr = digits.slice();
    arr[index] = cleaned;
    const joined = arr.join("");
    onChangeCode(joined);
    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (index: number, key: string) => {
    if (key === "Backspace" && !digits[index] && index > 0) {
      const arr = digits.slice();
      arr[index - 1] = "";
      onChangeCode(arr.join(""));
      inputRefs.current[index - 1]?.focus();
    }
  };

  return (
    <View style={styles.otpRow}>
      {digits.map((digit, i) => {
        const isActive = i === activeIdx;
        return (
          <TextInput
            key={i}
            ref={(el) => {
              inputRefs.current[i] = el;
            }}
            value={digit}
            onChangeText={(txt) => handleDigitChange(i, txt)}
            onKeyPress={({ nativeEvent }) => handleKeyPress(i, nativeEvent.key)}
            keyboardType="number-pad"
            maxLength={6}
            textAlign="center"
            selectTextOnFocus
            style={[
              styles.otpBox,
              isActive && styles.otpBoxActive,
              hasError && styles.otpBoxError,
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    ...SPIRITUAL_CARD_SHADOW,
  },
  fieldWrap: {
    gap: 6,
  },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  label: {
    fontSize: 13.5,
    fontWeight: "700",
    color: AUTH_COLORS.ink,
  },
  inputBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: AUTH_COLORS.card,
    borderRadius: 16,
    borderWidth: 1.25,
    borderColor: AUTH_COLORS.border,
    paddingHorizontal: 16,
    height: 52,
  },
  inputBoxError: {
    borderColor: AUTH_COLORS.errorBorder,
    borderWidth: 1.5,
  },
  input: {
    flex: 1,
    fontSize: 15.5,
    color: AUTH_COLORS.ink,
    paddingVertical: 0,
  },
  eyeBtn: {
    paddingLeft: 10,
  },
  ruleRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 2,
  },
  rulePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: AUTH_COLORS.pillBg,
  },
  rulePillOk: {
    backgroundColor: AUTH_COLORS.mintSoft,
  },
  ruleText: {
    fontSize: 12.5,
    fontWeight: "600",
    color: "#334155",
  },
  ruleTextOk: {
    color: AUTH_COLORS.mintDark,
  },
  mintBtn: {
    height: 54,
    borderRadius: 27,
    backgroundColor: AUTH_COLORS.mint,
    alignItems: "center",
    justifyContent: "center",
  },
  mintBtnText: {
    fontSize: 16,
    fontWeight: "800",
    color: AUTH_COLORS.mintInk,
  },
  otpRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
    width: "100%",
  },
  otpBox: {
    flex: 1,
    height: 62,
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    borderWidth: 1.25,
    borderColor: AUTH_COLORS.border,
    fontSize: 24,
    fontWeight: "800",
    color: AUTH_COLORS.ink,
  },
  otpBoxActive: {
    borderColor: AUTH_COLORS.violet,
    borderWidth: 2,
  },
  otpBoxError: {
    borderColor: AUTH_COLORS.errorBorder,
  },
});

