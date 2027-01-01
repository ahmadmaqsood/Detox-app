import { View } from "react-native";

import { SPIRITUAL_COLORS } from "@/lib/spiritual/spiritualTheme";

export function RadioDot({ on }: { on: boolean }) {
  return (
    <View
      style={{
        width: 24,
        height: 24,
        borderRadius: 12,
        borderWidth: on ? 7 : 2,
        borderColor: on ? SPIRITUAL_COLORS.violet : SPIRITUAL_COLORS.lightRingIdle,
      }}
    />
  );
}
