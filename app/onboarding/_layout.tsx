import { Stack } from "expo-router";
import { SPIRITUAL_COLORS } from "@/lib/spiritual/spiritualTheme";

export default function OnboardingLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: SPIRITUAL_COLORS.lightBg },
        animation: "fade",
      }}
    />
  );
}
