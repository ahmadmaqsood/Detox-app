import { Stack } from "expo-router";
import { AUTH_COLORS } from "@/components/auth/AuthPrimitives";

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: "fade",
        contentStyle: { backgroundColor: AUTH_COLORS.bg },
      }}
    />
  );
}
