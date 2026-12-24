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

import { coachStyles as styles, useCoachPalette } from "@/components/coach/styles";

function TypingDot({ delay, color }: { delay: number; color: string }) {
  const translateY = useSharedValue(0);

  useEffect(() => {
    const timeout = setTimeout(() => {
      translateY.value = withRepeat(
        withSequence(
          withTiming(-4, { duration: 300 }),
          withTiming(0, { duration: 300 }),
        ),
        -1,
        false,
      );
    }, delay);
    return () => clearTimeout(timeout);
  }, [delay]);

  const dotStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <Animated.View style={[styles.dot, { backgroundColor: color }, dotStyle]} />
  );
}

export function TypingIndicator() {
  const p = useCoachPalette();
  return (
    <Animated.View
      entering={FadeInDown.springify().damping(18)}
      style={[styles.bubbleRow, styles.bubbleRowCoach]}
    >
      <View
        style={[
          styles.bubble,
          styles.bubbleCoach,
          {
            minWidth: 76,
            paddingVertical: 14,
            backgroundColor: p.surface,
            borderColor: p.surfaceBorder,
          },
        ]}
      >
        <View style={styles.typingDots}>
          <TypingDot delay={0} color={p.brand} />
          <TypingDot delay={150} color={p.brand} />
          <TypingDot delay={300} color={p.brand} />
        </View>
      </View>
    </Animated.View>
  );
}
