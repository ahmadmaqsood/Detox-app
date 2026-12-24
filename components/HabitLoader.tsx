import { useEffect, useMemo } from "react";
import { Platform, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  interpolateColor,
  type SharedValue,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

import { useAppearance } from "@/store/AppearanceContext";

const AnimatedPath = Animated.createAnimatedComponent(Path);

const SEGMENT_COUNT = 8;
const RADIUS = 70;
const CYCLE_MS = 2400;

const VIOLET = "#4F3FF0";
const MINT = "#12B886";

function buildSegmentPath(index: number): string {
  const a0 = ((-90 + index * 45 + 6.5) * Math.PI) / 180;
  const a1 = a0 + (32 * Math.PI) / 180;
  const x0 = RADIUS * Math.cos(a0);
  const y0 = RADIUS * Math.sin(a0);
  const x1 = RADIUS * Math.cos(a1);
  const y1 = RADIUS * Math.sin(a1);
  return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${RADIUS} ${RADIUS} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

function LoaderSegment({
  index,
  d,
  progress,
  trackColor,
}: {
  index: number;
  d: string;
  progress: SharedValue<number>;
  trackColor: string;
}) {
  const animatedProps = useAnimatedProps(() => {
    "worklet";
    const t = progress.value;
    const clamp = (x: number) => Math.max(0, Math.min(1, x));
    const ease = (x: number) => 1 - Math.pow(1 - x, 3);

    const q = clamp((t - (0.04 + index * 0.085)) / 0.07);
    const e = ease(q);
    const dMint = ease(clamp((t - 0.78) / 0.07));
    const fReset = clamp((t - 0.93) / 0.07);

    // 3-stage color blend: track -> violet -> mint -> track
    let stroke: string;
    if (fReset > 0) {
      stroke = interpolateColor(fReset, [0, 1], [MINT, trackColor]);
    } else if (dMint > 0) {
      const base = interpolateColor(e, [0, 1], [trackColor, VIOLET]);
      stroke = interpolateColor(dMint, [0, 1], [base, MINT]);
    } else {
      stroke = interpolateColor(e, [0, 1], [trackColor, VIOLET]);
    }

    const strokeWidth = 14 + 4 * Math.sin(Math.PI * q);

    return {
      stroke,
      strokeWidth,
    };
  });

  return (
    <AnimatedPath
      d={d}
      fill="none"
      strokeLinecap="round"
      animatedProps={animatedProps}
    />
  );
}

export function HabitLoader({ size = 120 }: { size?: number }) {
  const { scheme } = useAppearance();
  const isDark = scheme === "dark";

  const trackColor = isDark ? "#263044" : "#DDE1EC";
  const tileBaseColor = isDark ? "#1B2333" : "#FFFFFF";
  const tileMintColor = isDark ? "#12352C" : "#E1F6EC";

  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = 0;
    progress.value = withRepeat(
      withTiming(1, { duration: CYCLE_MS, easing: Easing.linear }),
      -1,
      false,
    );
  }, [progress]);

  const segments = useMemo(
    () => Array.from({ length: SEGMENT_COUNT }, (_, i) => buildSegmentPath(i)),
    [],
  );

  // Tile dimensions scaled proportionally to SVG viewBox (-100..100 => 200 units)
  const tileSize = Math.round(size * (54 / 200));
  const tileRadius = Math.round(size * (17 / 200));
  const iconSize = Math.round(size * (32 / 200));

  const tileStyle = useAnimatedStyle(() => {
    "worklet";
    const t = progress.value;
    const clamp = (x: number) => Math.max(0, Math.min(1, x));
    const ease = (x: number) => 1 - Math.pow(1 - x, 3);
    const dMint = ease(clamp((t - 0.78) / 0.07));
    const fReset = clamp((t - 0.93) / 0.07);
    const d2 = dMint * (1 - fReset);

    return {
      backgroundColor: interpolateColor(
        d2,
        [0, 1],
        [tileBaseColor, tileMintColor],
      ),
    };
  });

  const flameStyle = useAnimatedStyle(() => {
    "worklet";
    const t = progress.value;
    const clamp = (x: number) => Math.max(0, Math.min(1, x));
    const ease = (x: number) => 1 - Math.pow(1 - x, 3);
    const dMint = ease(clamp((t - 0.78) / 0.07));
    const fReset = clamp((t - 0.93) / 0.07);
    const d2 = dMint * (1 - fReset);
    const pulse = 1 + 0.05 * Math.sin(2 * Math.PI * 2 * t) * (1 - d2);

    return {
      opacity: 1 - d2,
      transform: [{ scale: pulse * (1 - d2 * 0.4) }],
    };
  });

  const checkStyle = useAnimatedStyle(() => {
    "worklet";
    const t = progress.value;
    const clamp = (x: number) => Math.max(0, Math.min(1, x));
    const ease = (x: number) => 1 - Math.pow(1 - x, 3);
    const dMint = ease(clamp((t - 0.78) / 0.07));
    const fReset = clamp((t - 0.93) / 0.07);
    const d2 = dMint * (1 - fReset);
    const over = d2 < 1 ? d2 * (1 + 0.25 * Math.sin(Math.PI * d2)) : d2;

    return {
      opacity: d2,
      transform: [{ scale: over }],
    };
  });

  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      <Svg
        width={size}
        height={size}
        viewBox="-100 -100 200 200"
        accessibilityRole="progressbar"
        accessibilityLabel="Loading"
      >
        {segments.map((d, i) => (
          <LoaderSegment
            key={i}
            index={i}
            d={d}
            progress={progress}
            trackColor={trackColor}
          />
        ))}
      </Svg>

      {/* Center elevated rounded tile with Flame -> Check morph */}
      <Animated.View
        style={[
          styles.tile,
          {
            width: tileSize,
            height: tileSize,
            borderRadius: tileRadius,
          },
          tileStyle,
        ]}
      >
        <Animated.View style={[styles.iconOverlay, flameStyle]}>
          <Svg width={iconSize} height={iconSize} viewBox="0 0 24 24">
            <Path
              d="M12 3c1 4 5 5 5 10a5 5 0 01-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-6 1-9z"
              fill="none"
              stroke="#E8590C"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        </Animated.View>

        <Animated.View style={[styles.iconOverlay, checkStyle]}>
          <Svg width={iconSize} height={iconSize} viewBox="0 0 24 24">
            <Path
              d="M5 12l5 5 9-10"
              fill="none"
              stroke="#0B8F66"
              strokeWidth={2.8}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    justifyContent: "center",
  },
  tile: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
    ...Platform.select({
      ios: {
        shadowColor: "#121826",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.16,
        shadowRadius: 8,
      },
      android: {
        elevation: 6,
      },
      default: {},
    }),
  },
  iconOverlay: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
});
