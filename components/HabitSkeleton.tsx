import { useEffect } from "react";
import { Platform, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

import { useAppearance } from "@/store/AppearanceContext";
import { useAppTheme } from "@/theme";
import { radius, spacing } from "@/theme/spacing";

function useSkeletonColors(tone: "auto" | "light") {
  const t = useAppTheme();
  const { scheme } = useAppearance();
  const useLight = tone === "light" || scheme === "light";

  if (useLight) {
    return {
      cardBg: "#FFFFFF",
      cardBorder: "#E8ECF3",
      bone: "#E4E9F2",
      boneSoft: "#EEF2F7",
    };
  }

  return {
    cardBg: t.card,
    cardBorder: t.border,
    bone: t.borderLight,
    boneSoft: t.border,
  };
}

function usePulseStyle() {
  const pulse = useSharedValue(0.45);

  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(0.95, { duration: 750, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.45, { duration: 750, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      true,
    );
  }, [pulse]);

  return useAnimatedStyle(() => ({
    opacity: pulse.value,
  }));
}

export function HabitGridCardSkeleton({
  tone = "light",
}: {
  tone?: "auto" | "light";
}) {
  const c = useSkeletonColors(tone);
  const pulseStyle = usePulseStyle();

  return (
    <View
      style={[
        styles.gridCard,
        { backgroundColor: c.cardBg, borderColor: c.cardBorder },
      ]}
    >
      {/* Top row: Icon box (left) + Check circle (right) */}
      <View style={styles.gridCardTop}>
        <Animated.View
          style={[styles.gridIconBox, { backgroundColor: c.bone }, pulseStyle]}
        />
        <Animated.View
          style={[
            styles.gridCheckCircle,
            { backgroundColor: c.boneSoft },
            pulseStyle,
          ]}
        />
      </View>

      {/* Title & subtitle bones */}
      <View style={styles.gridTextCol}>
        <Animated.View
          style={[styles.gridTitleLine, { backgroundColor: c.bone }, pulseStyle]}
        />
        <Animated.View
          style={[
            styles.gridSubLine,
            { backgroundColor: c.boneSoft },
            pulseStyle,
          ]}
        />
      </View>

      {/* Bottom progress bar bone */}
      <Animated.View
        style={[
          styles.gridProgressBar,
          { backgroundColor: c.boneSoft },
          pulseStyle,
        ]}
      />
    </View>
  );
}

export function HabitCardSkeleton({
  showProgress = true,
  minimal = false,
  tone = "auto",
}: {
  showProgress?: boolean;
  minimal?: boolean;
  tone?: "auto" | "light";
}) {
  const c = useSkeletonColors(tone);
  const pulseStyle = usePulseStyle();

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: c.cardBg, borderColor: c.cardBorder },
      ]}
    >
      <View style={styles.row}>
        <Animated.View
          style={[styles.iconBox, { backgroundColor: c.bone }, pulseStyle]}
        />

        <View style={styles.titleCol}>
          <Animated.View
            style={[styles.titleLine, { backgroundColor: c.bone }, pulseStyle]}
          />
          {!minimal && (
            <Animated.View
              style={[
                styles.subtitleLine,
                { backgroundColor: c.boneSoft },
                pulseStyle,
              ]}
            />
          )}
        </View>

        <Animated.View
          style={[styles.checkbox, { backgroundColor: c.boneSoft }, pulseStyle]}
        />
      </View>

      {showProgress && (
        <View style={styles.progressBlock}>
          <Animated.View
            style={[
              styles.progressBar,
              { backgroundColor: c.boneSoft },
              pulseStyle,
            ]}
          />
          <Animated.View
            style={[
              styles.captionLine,
              { backgroundColor: c.boneSoft },
              pulseStyle,
            ]}
          />
        </View>
      )}
    </View>
  );
}

export function HabitsLoadingSkeleton({
  count = 4,
  showProgress = true,
  minimal = false,
  variant = "list",
  tone = "auto",
}: {
  count?: number;
  showProgress?: boolean;
  minimal?: boolean;
  variant?: "grid" | "list";
  tone?: "auto" | "light";
}) {
  const items = Array.from({ length: count }, (_, i) => i);

  if (variant === "grid") {
    const pairs: number[][] = [];
    for (let i = 0; i < items.length; i += 2) {
      pairs.push(items.slice(i, i + 2));
    }
    return (
      <Animated.View entering={FadeIn.duration(200)} style={styles.gridContainer}>
        {pairs.map((pair, rowIdx) => (
          <View key={rowIdx} style={styles.gridRow}>
            {pair.map((key) => (
              <HabitGridCardSkeleton key={key} tone={tone} />
            ))}
            {pair.length === 1 && <View style={{ flex: 1 }} />}
          </View>
        ))}
      </Animated.View>
    );
  }

  return (
    <Animated.View entering={FadeIn.duration(200)} style={styles.list}>
      {items.map((key) => (
        <HabitCardSkeleton
          key={key}
          showProgress={showProgress}
          minimal={minimal}
          tone={tone}
        />
      ))}
    </Animated.View>
  );
}

const cardShadow = Platform.select({
  ios: {
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
  },
  android: { elevation: 2 },
  default: {},
});

const styles = StyleSheet.create({
  // 2-Column Grid Skeleton (Today Control Center)
  gridContainer: {
    gap: 12,
  },
  gridRow: {
    flexDirection: "row",
    gap: 12,
  },
  gridCard: {
    flex: 1,
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    gap: 14,
    minHeight: 146,
    justifyContent: "space-between",
    ...cardShadow,
  },
  gridCardTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  gridIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
  },
  gridCheckCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
  },
  gridTextCol: {
    gap: 7,
  },
  gridTitleLine: {
    height: 15,
    borderRadius: 6,
    width: "78%",
  },
  gridSubLine: {
    height: 11,
    borderRadius: 5,
    width: "52%",
  },
  gridProgressBar: {
    height: 5,
    borderRadius: 3,
    width: "100%",
  },

  // List Skeleton (Habits Management Screen)
  list: {
    gap: spacing.sm,
  },
  card: {
    borderRadius: radius.xl,
    padding: spacing.lg,
    gap: spacing.sm,
    borderWidth: 1,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
  },
  titleCol: {
    flex: 1,
    gap: spacing.xs,
    justifyContent: "center",
  },
  titleLine: {
    height: 16,
    borderRadius: radius.sm,
    width: "70%",
  },
  subtitleLine: {
    height: 12,
    borderRadius: radius.sm,
    width: "42%",
  },
  checkbox: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  progressBlock: {
    gap: spacing.xs,
    marginTop: 2,
  },
  progressBar: {
    height: 4,
    borderRadius: 2,
    width: "100%",
  },
  captionLine: {
    height: 10,
    borderRadius: radius.sm,
    width: 50,
  },
});
