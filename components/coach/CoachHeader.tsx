import { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

import { PlatformSymbol } from "@/components/PlatformSymbol";
import { Caption, Heading } from "@/components/Typography";
import { coachStyles as styles, useCoachPalette } from "@/components/coach/styles";
import { spacing } from "@/theme/spacing";

export function CoachHeader() {
  const p = useCoachPalette();
  const pulse = useSharedValue(1);

  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(1.08, { duration: 1500 }),
        withTiming(1, { duration: 1500 }),
      ),
      -1,
      true,
    );
  }, []);

  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));

  return (
    <Animated.View
      entering={FadeInDown.duration(400)}
      style={styles.chatHeader}
    >
      <Animated.View style={pulseStyle}>
        <View
          style={[styles.coachAvatarOuter, { borderColor: p.brandSoft }]}
        >
          <View style={[styles.coachAvatar, { backgroundColor: p.brandSoft }]}>
            <PlatformSymbol
              ios="brain.head.profile.fill"
              material="psychology"
              tintColor={p.brand}
              size={26}
            />
          </View>
        </View>
      </Animated.View>

      <Heading variant="title3" style={{ color: p.textPrimary }}>
        AI Coach
      </Heading>

      <View style={[styles.onlineBadge, { backgroundColor: p.todayBadgeBg }]}>
        <View style={[styles.onlineDot, { backgroundColor: p.onlineDot }]} />
        <Caption
          variant="caption2"
          color={p.onlineText}
          style={{ fontWeight: "700" }}
        >
          Online
        </Caption>
      </View>

      <Caption
        variant="footnote"
        color={p.textMuted}
        style={{ textAlign: "center", maxWidth: 260 }}
      >
        Direct. No excuses. Action only.
      </Caption>

      <View
        style={[
          styles.headerDivider,
          { backgroundColor: p.surfaceBorder, marginBottom: spacing.xs },
        ]}
      />
    </Animated.View>
  );
}

