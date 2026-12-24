import { Pressable } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

import { PlatformSymbol } from "@/components/PlatformSymbol";
import { coachStyles as styles, useCoachPalette } from "@/components/coach/styles";

export function SendButton({
  onPress,
  enabled,
}: {
  onPress: () => void;
  enabled: boolean;
}) {
  const p = useCoachPalette();
  const scale = useSharedValue(1);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={animStyle}>
      <Pressable
        onPress={() => {
          scale.value = withSpring(0.84, { damping: 8, stiffness: 400 }, () => {
            scale.value = withSpring(1, { damping: 10, stiffness: 200 });
          });
          onPress();
        }}
        disabled={!enabled}
        style={[
          styles.sendBtn,
          {
            backgroundColor: enabled ? p.brand : p.datePillBg,
            opacity: enabled ? 1 : 0.7,
          },
        ]}
      >
        <PlatformSymbol
          ios="arrow.up"
          material="arrow-upward"
          tintColor={enabled ? p.userText : p.textMuted}
          size={20}
        />
      </Pressable>
    </Animated.View>
  );
}
