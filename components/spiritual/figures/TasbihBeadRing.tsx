/**
 * Figure 3 — Tasbih 33/33/34 Interactive Bead Ring.
 * Verbatim SVG geometry & polar bead coordinates from DeenTasbih.dc.html (`340×340`).
 */

import * as Haptics from "expo-haptics";
import React, { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";

import { SPIRITUAL_COLORS } from "@/lib/spiritual/spiritualTheme";

export function TasbihBeadRing({
  count,
  max,
  onTap,
  size = 320,
}: {
  count: number;
  max: number;
  onTap: () => void;
  size?: number;
}) {
  const pulse = useSharedValue(1);

  const beads = useMemo(() => {
    return Array.from({ length: max }, (_, j) => {
      const a = (j / max) * 2 * Math.PI - Math.PI / 2;
      return {
        key: j,
        x: +(170 + 146 * Math.cos(a)).toFixed(1),
        y: +(170 + 146 * Math.sin(a)).toFixed(1),
        r: j === count - 1 ? 12 : 9,
        fill:
          j < count
            ? SPIRITUAL_COLORS.mint
            : SPIRITUAL_COLORS.violetBeadIdle,
      };
    });
  }, [count, max]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));

  const handlePress = () => {
    Haptics.impactAsync(
      count + 1 === max
        ? Haptics.ImpactFeedbackStyle.Heavy
        : Haptics.ImpactFeedbackStyle.Light,
    ).catch(() => {});
    pulse.value = withSequence(
      withTiming(0.97, { duration: 70 }),
      withTiming(1, { duration: 140 }),
    );
    onTap();
  };

  return (
    <Pressable
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={`Count tasbih. Currently ${count} of ${max}`}
      style={[styles.wrap, { width: size, height: size }]}
    >
      <Animated.View style={[styles.inner, animStyle]}>
        <Svg width={size} height={size} viewBox="0 0 340 340">
          <Circle
            cx={170}
            cy={170}
            r={146}
            fill="none"
            stroke={SPIRITUAL_COLORS.violetTrack}
            strokeWidth={2}
          />
          <Circle cx={170} cy={170} r={112} fill={SPIRITUAL_COLORS.violet} />
          <Circle
            cx={170}
            cy={170}
            r={98}
            fill="none"
            stroke="rgba(255,255,255,0.18)"
            strokeWidth={2}
          />
          {beads.map((b) => (
            <Circle key={b.key} cx={b.x} cy={b.y} r={b.r} fill={b.fill} />
          ))}
        </Svg>

        <View pointerEvents="none" style={styles.centerText}>
          <Text style={styles.bigNum}>{count}</Text>
          <Text style={styles.ofText}>of {max}</Text>
        </View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignSelf: "center",
    alignItems: "center",
    justifyContent: "center",
  },
  inner: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  centerText: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  bigNum: {
    fontSize: 80,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.white,
    letterSpacing: -3.5,
    lineHeight: 84,
  },
  ofText: {
    fontSize: 15,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.violetLight,
    marginTop: 2,
  },
});

