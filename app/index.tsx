import { useEffect } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";

import { HabitLoader } from "@/components/HabitLoader";

import { getLocalOnboardingComplete } from "@/lib/onboardingLocal";
import { useAuth } from "@/store/AuthContext";
import { useAppTheme } from "@/theme";

export default function Index() {
  const router = useRouter();
  const t = useAppTheme();
  const { ready, user } = useAuth();

  useEffect(() => {
    if (!ready) return;

    let cancelled = false;
    void (async () => {
      if (user) {
        if (!cancelled) router.replace("/(drawer)/(tabs)/today");
        return;
      }

      const completed = await getLocalOnboardingComplete();
      if (!cancelled) {
        if (completed) {
          router.replace("/(auth)/login");
        } else {
          router.replace("/onboarding");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [ready, user, router]);

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: t.background,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <HabitLoader size={124} />
    </View>
  );
}
