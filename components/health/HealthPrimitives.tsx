import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";

import { HEALTH_COLORS, HEALTH_RADIUS, TOUCH_MIN } from "@/lib/health/healthTheme";

/**
 * Exact 2-layer prototype dark backdrop used on Workout, SleepNight, MealAlarm, MealScan, MealLogged, and Nudges:
 * radial-gradient #4a42a0 (45% -> 0%) atop 5-stop #26255a -> #0b0e1d.
 */
export function DarkStageBg({ idPrefix = "healthDark" }: { idPrefix?: string }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={`${idPrefix}Vert`} x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor="#26255a" stopOpacity="1" />
            <Stop offset="24%" stopColor="#1f1f45" stopOpacity="1" />
            <Stop offset="36%" stopColor="#181937" stopOpacity="1" />
            <Stop offset="54%" stopColor="#0e1021" stopOpacity="1" />
            <Stop offset="100%" stopColor="#0b0e1d" stopOpacity="1" />
          </LinearGradient>
          <RadialGradient id={`${idPrefix}Glow`} cx="50%" cy="0%" r="55%">
            <Stop offset="0%" stopColor="#4a42a0" stopOpacity="0.45" />
            <Stop offset="100%" stopColor="#4a42a0" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${idPrefix}Vert)`} />
        <Rect width="100%" height="100%" fill={`url(#${idPrefix}Glow)`} />
      </Svg>
    </View>
  );
}

export function HealthHeader({
  title,
  subtitle,
  dark = false,
  leftIcon = "menu",
  onLeftPress,
  rightNode,
}: {
  title: string;
  subtitle?: string;
  dark?: boolean;
  leftIcon?: keyof typeof Ionicons.glyphMap;
  onLeftPress?: () => void;
  rightNode?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const textCol = dark ? HEALTH_COLORS.darkInk : HEALTH_COLORS.ink;
  const mutedCol = dark ? HEALTH_COLORS.darkMuted : HEALTH_COLORS.muted;
  const btnBg = dark ? "rgba(255,255,255,0.12)" : HEALTH_COLORS.card;
  const btnBorder = dark ? "rgba(255,255,255,0.12)" : HEALTH_COLORS.border;

  return (
    <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
      <Pressable
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          onLeftPress?.();
        }}
        hitSlop={10}
        style={[styles.circleBtn, { backgroundColor: btnBg, borderColor: btnBorder }]}
      >
        <Ionicons name={leftIcon} size={20} color={textCol} />
      </Pressable>

      <View style={styles.headerCenter}>
        <Text style={[styles.headerTitle, { color: textCol }]} numberOfLines={1}>
          {title}
        </Text>
        {!!subtitle && (
          <Text style={[styles.headerSub, { color: mutedCol }]} numberOfLines={1}>
            {subtitle}
          </Text>
        )}
      </View>

      <View style={styles.headerRight}>{rightNode ?? <View style={{ width: TOUCH_MIN }} />}</View>
    </View>
  );
}

export function HealthCard({
  children,
  dark = false,
  hero = false,
  style,
}: {
  children: ReactNode;
  dark?: boolean;
  hero?: boolean;
  style?: ViewStyle;
}) {
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: hero
            ? HEALTH_COLORS.primary
            : dark
              ? HEALTH_COLORS.darkCard
              : HEALTH_COLORS.card,
          borderColor: hero
            ? "rgba(255,255,255,0.14)"
            : dark
              ? HEALTH_COLORS.darkBorder
              : HEALTH_COLORS.border,
          borderWidth: hero ? 0 : 1,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function ActionButton({
  label,
  onPress,
  variant = "primary",
  icon,
  disabled = false,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: "primary" | "indigo" | "outline" | "darkOutline" | "danger";
  icon?: keyof typeof Ionicons.glyphMap;
  disabled?: boolean;
  style?: ViewStyle;
}) {
  const bg =
    variant === "primary"
      ? HEALTH_COLORS.action
      : variant === "indigo"
        ? HEALTH_COLORS.primary
        : variant === "danger"
          ? HEALTH_COLORS.danger
          : "transparent";
  const fg =
    variant === "primary"
      ? HEALTH_COLORS.actionInk
      : variant === "indigo" || variant === "danger"
        ? "#FFFFFF"
        : variant === "darkOutline"
          ? HEALTH_COLORS.darkInk
          : HEALTH_COLORS.ink;
  const borderColor =
    variant === "outline"
      ? HEALTH_COLORS.border
      : variant === "darkOutline"
        ? "rgba(255,255,255,0.22)"
        : "transparent";

  return (
    <Pressable
      disabled={disabled}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        onPress();
      }}
      style={({ pressed }) => [
        styles.btn,
        {
          backgroundColor: bg,
          borderColor,
          borderWidth: variant === "outline" || variant === "darkOutline" ? 1 : 0,
          opacity: disabled ? 0.45 : pressed ? 0.88 : 1,
        },
        style,
      ]}
    >
      {icon && <Ionicons name={icon} size={18} color={fg} />}
      <Text style={[styles.btnText, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

export function ProgressRing({
  progress,
  size = 96,
  stroke = 10,
  color = HEALTH_COLORS.action,
  trackColor = "rgba(255,255,255,0.20)",
  children,
}: {
  progress: number;
  size?: number;
  stroke?: number;
  color?: string;
  trackColor?: string;
  children?: ReactNode;
}) {
  const pct = Math.max(0, Math.min(1, progress));
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - pct);

  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={trackColor} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${circ} ${circ}`}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      {children}
    </View>
  );
}

export function MacroBar({
  label,
  value,
  target,
  color,
  unit = "g",
  dark = false,
}: {
  label: string;
  value: number;
  target: number;
  color: string;
  unit?: string;
  dark?: boolean;
}) {
  const ratio = target > 0 ? Math.min(1, Math.max(0, value / target)) : 0;
  return (
    <View style={styles.macroCol}>
      <View style={styles.macroTop}>
        <Text style={[styles.macroLabel, { color: dark ? HEALTH_COLORS.darkMuted : HEALTH_COLORS.muted }]}>
          {label}
        </Text>
        <Text style={[styles.macroVal, { color: dark ? "#FFFFFF" : HEALTH_COLORS.ink }]}>
          {Math.round(value)}
          <Text style={{ color: dark ? "rgba(255,255,255,0.62)" : HEALTH_COLORS.subtle }}>
            /{Math.round(target)}{unit}
          </Text>
        </Text>
      </View>
      <View
        style={[
          styles.macroTrack,
          { backgroundColor: dark ? "rgba(255,255,255,0.18)" : "#ECEEF5" },
        ]}
      >
        <View style={[styles.macroFill, { width: `${ratio * 100}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingBottom: 10,
    gap: 10,
  },
  circleBtn: {
    width: TOUCH_MIN,
    height: TOUCH_MIN,
    borderRadius: TOUCH_MIN / 2,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  headerCenter: {
    flex: 1,
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: "800",
    letterSpacing: -0.2,
  },
  headerSub: {
    fontSize: 12,
    fontWeight: "600",
  },
  headerRight: {
    minWidth: TOUCH_MIN,
    alignItems: "flex-end",
  },
  card: {
    borderRadius: HEALTH_RADIUS.card,
    padding: 18,
  },
  btn: {
    height: 54,
    borderRadius: 27,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 20,
  },
  btnText: {
    fontSize: 16,
    fontWeight: "800",
  },
  macroCol: {
    flex: 1,
    gap: 5,
  },
  macroTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
  },
  macroLabel: {
    fontSize: 11.5,
    fontWeight: "700",
  },
  macroVal: {
    fontSize: 12,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  macroTrack: {
    height: 6,
    borderRadius: 3,
    overflow: "hidden",
  },
  macroFill: {
    height: 6,
    borderRadius: 3,
  },
});

