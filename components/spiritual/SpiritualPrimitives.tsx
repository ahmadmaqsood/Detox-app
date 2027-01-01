/**
 * Shared Spiritual UI Primitives — exact 1:1 visual tokens & dimensions.
 * Light & dark mode support matching the Deen (Light) and Night/Ramadan (Dark) screens.
 */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useEffect } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { HabitLoader } from "@/components/HabitLoader";
import { LightStatusBar } from "@/components/spiritual/LightStatusBar";
import {
  SPIRITUAL_BTN_SHADOW,
  SPIRITUAL_CARD_SHADOW,
  SPIRITUAL_COLORS,
  SPIRITUAL_RADII,
} from "@/lib/spiritual/spiritualTheme";

// ─── Full-Screen Loading View ─────────────────────────────────

export function SpiritualLoadingView({
  dark = false,
  label = "Loading your spiritual rhythm...",
}: {
  dark?: boolean;
  label?: string;
}) {
  return (
    <View
      style={[
        styles.loadingWrap,
        { backgroundColor: dark ? SPIRITUAL_COLORS.darkBg : SPIRITUAL_COLORS.lightBg },
      ]}
    >
      <HabitLoader size={112} />
      <Text
        style={[
          styles.loadingText,
          { color: dark ? SPIRITUAL_COLORS.darkMuted : SPIRITUAL_COLORS.lightMuted },
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

// ─── Round 44x44 Icon Button (.rb) ────────────────────────────

export function RoundIconBtn({
  icon,
  onPress,
  dark = false,
  accessibilityLabel,
  iconColor,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  dark?: boolean;
  accessibilityLabel: string;
  iconColor?: string;
}) {
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        styles.roundBtn,
        dark ? styles.roundBtnDark : styles.roundBtnLight,
        pressed && { opacity: 0.82, transform: [{ scale: 0.95 }] },
      ]}
    >
      <Ionicons
        name={icon}
        size={20}
        color={iconColor ?? (dark ? SPIRITUAL_COLORS.darkInk : SPIRITUAL_COLORS.lightInk)}
      />
    </Pressable>
  );
}

// ─── Sub-screen Header (Back + Title + Optional Right) ────────

export function SpiritualScreenHeader({
  title,
  onBack,
  dark = false,
  right,
}: {
  title: string;
  onBack: () => void;
  dark?: boolean;
  right?: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.subHeader,
        { paddingTop: Math.max(insets.top, 12) + 10 },
      ]}
    >
      {dark ? <LightStatusBar /> : null}
      <View style={styles.subHeaderLeft}>
        <RoundIconBtn
          icon="chevron-back"
          onPress={onBack}
          dark={dark}
          accessibilityLabel="Go back"
        />
        <Text
          numberOfLines={1}
          style={[
            styles.subHeaderTitle,
            { color: dark ? SPIRITUAL_COLORS.darkInk : SPIRITUAL_COLORS.lightInk },
          ]}
        >
          {title}
        </Text>
      </View>
      {right ? <View style={styles.subHeaderRight}>{right}</View> : null}
    </View>
  );
}

// ─── Card Surface (.card) ─────────────────────────────────────

export function SpiritualCard({
  children,
  dark = false,
  style,
}: {
  children: React.ReactNode;
  dark?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      style={[
        styles.cardBase,
        dark ? styles.cardDark : styles.cardLight,
        style,
      ]}
    >
      {children}
    </View>
  );
}

// ─── Colored 42x42 Icon Tile (.ic) ────────────────────────────

export function IconTile({
  icon,
  bg,
  color,
  size = 42,
  iconSize = 20,
  radius = SPIRITUAL_RADII.tile,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  bg: string;
  color: string;
  size?: number;
  iconSize?: number;
  radius?: number;
}) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        backgroundColor: bg,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Ionicons name={icon} size={iconSize} color={color} />
    </View>
  );
}

// ─── Primary Pill CTA Button (height: 56, radius: 28) ─────────

export function SpiritualButton({
  label,
  onPress,
  variant = "violet",
  icon,
  disabled = false,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: "violet" | "mint" | "darkGlass" | "ink" | "softViolet";
  icon?: keyof typeof Ionicons.glyphMap;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const palette = {
    violet: { bg: SPIRITUAL_COLORS.violet, fg: SPIRITUAL_COLORS.white },
    mint: { bg: SPIRITUAL_COLORS.mint, fg: SPIRITUAL_COLORS.mintInk },
    darkGlass: { bg: SPIRITUAL_COLORS.darkGlass, fg: SPIRITUAL_COLORS.darkInk },
    ink: { bg: SPIRITUAL_COLORS.lightInk, fg: SPIRITUAL_COLORS.white },
    softViolet: { bg: SPIRITUAL_COLORS.violetTint, fg: SPIRITUAL_COLORS.violetAltText },
  }[variant];

  return (
    <Pressable
      onPress={() => {
        if (disabled) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        onPress();
      }}
      disabled={disabled}
      style={({ pressed }) => [
        styles.btn,
        { backgroundColor: palette.bg },
        disabled && { opacity: 0.45 },
        pressed && !disabled && { opacity: 0.88, transform: [{ scale: 0.985 }] },
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={18} color={palette.fg} /> : null}
      <Text style={[styles.btnText, { color: palette.fg }]}>{label}</Text>
    </Pressable>
  );
}

// ─── Custom Exact 50x30 Animated Toggle Switch ────────────────

export function SpiritualToggle({
  value,
  onValueChange,
  accessibilityLabel,
}: {
  value: boolean;
  onValueChange: (next: boolean) => void;
  accessibilityLabel?: string;
}) {
  const pos = useSharedValue(value ? 1 : 0);

  useEffect(() => {
    pos.value = withSpring(value ? 1 : 0, { damping: 18, stiffness: 260 });
  }, [value, pos]);

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: pos.value * 20 }],
  }));

  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onValueChange(!value);
      }}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.toggleTrack,
        {
          backgroundColor: value
            ? SPIRITUAL_COLORS.emerald
            : SPIRITUAL_COLORS.lightToggleOff,
        },
      ]}
    >
      <Animated.View style={[styles.toggleThumb, thumbStyle]} />
    </Pressable>
  );
}

// ─── Segmented Control Pill ───────────────────────────────────

export function SpiritualSegmentedControl<T extends string>({
  options,
  value,
  onChange,
  dark = false,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (next: T) => void;
  dark?: boolean;
}) {
  return (
    <View
      style={[
        styles.segWrap,
        {
          backgroundColor: dark
            ? SPIRITUAL_COLORS.darkGlass
            : SPIRITUAL_COLORS.lightTrack,
        },
      ]}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => {
              if (active) return;
              Haptics.selectionAsync().catch(() => {});
              onChange(opt.value);
            }}
            style={[
              styles.segItem,
              active && styles.segItemActive,
            ]}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              style={[
                styles.segLabel,
                {
                  color: active
                    ? SPIRITUAL_COLORS.lightInk
                    : dark
                      ? SPIRITUAL_COLORS.darkInk
                      : SPIRITUAL_COLORS.lightMuted,
                },
              ]}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ─── Section Heading (.h2) ────────────────────────────────────

export function SectionTitleRow({
  title,
  right,
  dark = false,
}: {
  title: string;
  right?: React.ReactNode;
  dark?: boolean;
}) {
  return (
    <View style={styles.sectionRow}>
      <Text
        style={[
          styles.sectionTitle,
          { color: dark ? SPIRITUAL_COLORS.darkInk : SPIRITUAL_COLORS.lightInk },
        ]}
      >
        {title}
      </Text>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  loadingWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    paddingHorizontal: 32,
  },
  loadingText: {
    fontSize: 14,
    fontWeight: "600",
    textAlign: "center",
  },
  roundBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  roundBtnLight: {
    backgroundColor: SPIRITUAL_COLORS.white,
    ...SPIRITUAL_BTN_SHADOW,
  },
  roundBtnDark: {
    backgroundColor: SPIRITUAL_COLORS.darkGlass,
  },
  subHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 12,
    gap: 12,
  },
  subHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  subHeaderTitle: {
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.5,
    flexShrink: 1,
  },
  subHeaderRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  cardBase: {
    borderRadius: SPIRITUAL_RADII.card,
    padding: 18,
  },
  cardLight: {
    backgroundColor: SPIRITUAL_COLORS.lightCard,
    ...SPIRITUAL_CARD_SHADOW,
  },
  cardDark: {
    backgroundColor: SPIRITUAL_COLORS.darkGlassSoft,
  },
  btn: {
    height: 56,
    borderRadius: SPIRITUAL_RADII.button,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 20,
  },
  btnText: {
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: -0.2,
  },
  toggleTrack: {
    width: 50,
    height: 30,
    borderRadius: 15,
    padding: 3,
    justifyContent: "center",
  },
  toggleThumb: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: SPIRITUAL_COLORS.white,
  },
  segWrap: {
    flexDirection: "row",
    borderRadius: 24,
    padding: 4,
    gap: 4,
  },
  segItem: {
    flex: 1,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  segItemActive: {
    backgroundColor: SPIRITUAL_COLORS.white,
    ...SPIRITUAL_BTN_SHADOW,
  },
  segLabel: {
    fontSize: 14,
    fontWeight: "700",
  },
  sectionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
});

