import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
} from "@react-navigation/native";
import { useFonts } from "expo-font";
import { Stack, usePathname, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useRef } from "react";
import { AppState, type AppStateStatus } from "react-native";
import "react-native-gesture-handler";
import "react-native-reanimated";

import { resolveAuthNavigation } from "@/lib/authNavigation";
import {
  initDB,
  isOnboardingComplete,
  recordLastActiveNow,
  syncOnboardingFromLocalToFirestore,
} from "@/lib/firestoreDatabase";
import { registerHealthNotificationListener } from "@/lib/health/healthNotificationActions";
import {
  ensureNotificationHandler,
  rescheduleSmartNotifications,
} from "@/lib/smartNotifications";
import { AppearanceProvider, useAppearance } from "@/store/AppearanceContext";
import { AuthProvider, useAuth } from "@/store/AuthContext";
import { DetoxProvider } from "@/store/DetoxContext";
import { FocusProvider } from "@/store/FocusContext";
import { HardModeProvider } from "@/store/HardModeContext";
import { ModeProvider } from "@/store/ModeContext";
import { colors } from "@/theme/colors";

export { ErrorBoundary } from "expo-router";

export const unstable_settings = {
  /** Load `app/index.tsx` first so `/` runs auth routing before opening the drawer. */
  initialRouteName: "index",
};

SplashScreen.preventAutoHideAsync().catch(() => { });

export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require("../assets/fonts/SpaceMono-Regular.ttf"),
  });

  useEffect(() => {
    if (loaded || error) {
      SplashScreen.hideAsync().catch(() => { });
    }
  }, [loaded, error]);

  if (!loaded && !error) {
    return null;
  }

  return <RootLayoutNav />;
}

function RootLayoutNav() {
  return (
    <AppearanceProvider>
      <AuthProvider>
        <RootLayoutNavInner />
      </AuthProvider>
    </AppearanceProvider>
  );
}

function RootLayoutNavInner() {
  const router = useRouter();
  const segments = useSegments();
  const pathname = usePathname();
  const { scheme } = useAppearance();
  const { user, ready: authReady } = useAuth();
  const t = scheme === "light" ? colors.light : colors.dark;
  const appStateRef = useRef<AppStateStatus>(AppState.currentState);

  useEffect(() => {
    if (!authReady || !user) return;
    let cancelled = false;
    void (async () => {
      try {
        const { getUserProfile } = await import("@/lib/firestoreDatabase");
        const { signOutUser } = await import("@/lib/firebase");
        const { isLocalSessionStillValid } = await import(
          "@/lib/auth/authService"
        );
        const profile = await getUserProfile(user.uid);
        if (profile && (profile.isDeleted === true || profile.isActive === false)) {
          await signOutUser();
          router.replace("/login");
          return;
        }
        const sessionValid = await isLocalSessionStillValid(
          user.uid,
          (profile as any)?.sessionVersion,
        );
        if (!sessionValid) {
          await signOutUser();
          router.replace("/login");
          return;
        }
        await syncOnboardingFromLocalToFirestore();
        const { syncOnboardingAnswersToFirestore } = await import(
          "@/lib/onboarding/onboardingStorage"
        );
        await syncOnboardingAnswersToFirestore().catch(() => {});
        await initDB();
      } catch (e: any) {
        const msg = String(e?.message ?? e ?? "");
        const isOffline =
          msg.includes("client is offline") ||
          msg.includes("network-request-failed") ||
          e?.code === "unavailable";
        if (!cancelled && !isOffline) console.warn("Post-login init", e);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authReady, user, router]);

  const navigationTheme = useMemo(() => {
    const base = scheme === "light" ? DefaultTheme : DarkTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        background: t.background,
        card: t.card,
        text: t.textPrimary,
        border: t.border,
        primary: t.accent,
      },
    };
  }, [scheme, t]);

  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;
    void (async () => {
      let onboardingDone = false;
      try {
        onboardingDone = await isOnboardingComplete();
      } catch {
        const { getLocalOnboardingComplete } = await import(
          "@/lib/onboardingLocal"
        );
        onboardingDone = await getLocalOnboardingComplete().catch(() => false);
      }
      if (cancelled) return;

      const next = resolveAuthNavigation({
        pathname: pathname ?? "/",
        segments: segments as string[],
        user,
        onboardingDone,
      });
      if (next.action === "replace") {
        router.replace(next.href);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authReady, user, segments, pathname, router]);

  useEffect(() => {
    ensureNotificationHandler();
    const detach = registerHealthNotificationListener(router);
    if (!authReady || !user) return detach;
    void rescheduleSmartNotifications();
    return detach;
  }, [authReady, user, router]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (next: AppStateStatus) => {
      appStateRef.current = next;

      if (next === "active") {
        if (user) {
          void recordLastActiveNow().catch(() => { });
          import("@/lib/pedometerService")
            .then((m) => m.syncPedometerSensorSteps())
            .catch(() => { });
        }
      }
    });
    return () => sub.remove();
  }, [user]);

  return (
    <ThemeProvider value={navigationTheme}>
      <HardModeProvider>
        <ModeProvider>
          <DetoxProvider>
            <FocusProvider>
              <Stack
                screenOptions={{
                  headerStyle: { backgroundColor: t.background },
                  headerTintColor: t.textPrimary,
                  headerShadowVisible: false,
                  contentStyle: { backgroundColor: t.background },
                  animation: "fade_from_bottom",
                  animationDuration: 250,
                }}
              >
                <Stack.Screen
                  name="(drawer)"
                  options={{ headerShown: false, animation: "fade" }}
                />
                <Stack.Screen
                  name="onboarding"
                  options={{ headerShown: false, animation: "fade" }}
                />
                <Stack.Screen
                  name="(auth)"
                  options={{ headerShown: false, animation: "fade" }}
                />
                <Stack.Screen
                  name="addHabit"
                  options={{
                    headerShown: false,
                    presentation: "modal",
                    animation: "slide_from_bottom",
                    animationDuration: 300,
                  }}
                />
                <Stack.Screen
                  name="habitDetail"
                  options={{
                    title: "Habit Detail",
                    animation: "ios_from_right",
                    animationDuration: 300,
                  }}
                />
                <Stack.Screen
                  name="challengeDetail"
                  options={{
                    headerShown: false,
                    animation: "ios_from_right",
                    animationDuration: 300,
                  }}
                />
                <Stack.Screen
                  name="achievementUnlocked"
                  options={{
                    headerShown: false,
                    presentation: "modal",
                    animation: "fade_from_bottom",
                    animationDuration: 280,
                  }}
                />
                <Stack.Screen
                  name="achievementCategory"
                  options={{
                    headerShown: false,
                    animation: "ios_from_right",
                    animationDuration: 300,
                  }}
                />
                <Stack.Screen
                  name="urgeMode"
                  options={{
                    headerShown: false,
                    presentation: "fullScreenModal",
                    animation: "fade_from_bottom",
                    animationDuration: 280,
                    gestureEnabled: false,
                  }}
                />
                <Stack.Screen
                  name="urgeHistory"
                  options={{
                    headerShown: false,
                    animation: "ios_from_right",
                    animationDuration: 280,
                  }}
                />
                <Stack.Screen
                  name="urgeShare"
                  options={{
                    headerShown: false,
                    animation: "ios_from_right",
                    animationDuration: 280,
                  }}
                />
                <Stack.Screen
                  name="urgeSharedPreview"
                  options={{
                    headerShown: false,
                    animation: "ios_from_right",
                    animationDuration: 280,
                  }}
                />
                <Stack.Screen
                  name="dietWater"
                  options={{
                    headerShown: false,
                    animation: "ios_from_right",
                    animationDuration: 260,
                  }}
                />
                <Stack.Screen
                  name="dietPlan"
                  options={{
                    headerShown: false,
                    animation: "ios_from_right",
                    animationDuration: 260,
                  }}
                />
                <Stack.Screen
                  name="mealAlarm"
                  options={{
                    headerShown: false,
                    presentation: "fullScreenModal",
                    animation: "fade_from_bottom",
                    animationDuration: 260,
                  }}
                />
                <Stack.Screen
                  name="dietNudgesPreview"
                  options={{
                    headerShown: false,
                    animation: "ios_from_right",
                    animationDuration: 260,
                  }}
                />
                <Stack.Screen
                  name="fitSteps"
                  options={{
                    headerShown: false,
                    animation: "ios_from_right",
                    animationDuration: 260,
                  }}
                />
                <Stack.Screen
                  name="fitWorkout"
                  options={{
                    headerShown: false,
                    presentation: "fullScreenModal",
                    animation: "fade_from_bottom",
                    animationDuration: 260,
                  }}
                />
                <Stack.Screen
                  name="fitSleep"
                  options={{
                    headerShown: false,
                    animation: "ios_from_right",
                    animationDuration: 260,
                  }}
                />
                <Stack.Screen
                  name="fitWeight"
                  options={{
                    headerShown: false,
                    animation: "ios_from_right",
                    animationDuration: 260,
                  }}
                />
                <Stack.Screen
                  name="fitWeighIn"
                  options={{
                    headerShown: false,
                    animation: "ios_from_right",
                    animationDuration: 260,
                  }}
                />
                <Stack.Screen
                  name="healthTrends"
                  options={{
                    headerShown: false,
                    animation: "ios_from_right",
                    animationDuration: 260,
                  }}
                />
                <Stack.Screen
                  name="healthDayDetail"
                  options={{
                    headerShown: false,
                    animation: "ios_from_right",
                    animationDuration: 260,
                  }}
                />
                <Stack.Screen
                  name="healthCoachReport"
                  options={{
                    headerShown: false,
                    animation: "ios_from_right",
                    animationDuration: 260,
                  }}
                />
                <Stack.Screen
                  name="healthReminders"
                  options={{
                    headerShown: false,
                    animation: "ios_from_right",
                    animationDuration: 260,
                  }}
                />
                <Stack.Screen
                  name="deenPrayerLog"
                  options={{
                    headerShown: false,
                    animation: "ios_from_right",
                    animationDuration: 260,
                  }}
                />
                <Stack.Screen
                  name="deenSalah"
                  options={{
                    headerShown: false,
                    animation: "ios_from_right",
                    animationDuration: 260,
                  }}
                />
                <Stack.Screen
                  name="deenQuran"
                  options={{
                    headerShown: false,
                    animation: "ios_from_right",
                    animationDuration: 260,
                  }}
                />
                <Stack.Screen
                  name="deenTasbih"
                  options={{
                    headerShown: false,
                    animation: "ios_from_right",
                    animationDuration: 260,
                  }}
                />
                <Stack.Screen
                  name="deenAdhkar"
                  options={{
                    headerShown: false,
                    animation: "ios_from_right",
                    animationDuration: 260,
                  }}
                />
                <Stack.Screen
                  name="deenQibla"
                  options={{
                    headerShown: false,
                    animation: "ios_from_right",
                    animationDuration: 260,
                  }}
                />
                <Stack.Screen
                  name="deenRamadan"
                  options={{
                    headerShown: false,
                    animation: "ios_from_right",
                    animationDuration: 260,
                  }}
                />
                <Stack.Screen
                  name="deenSetup"
                  options={{
                    headerShown: false,
                    animation: "ios_from_right",
                    animationDuration: 260,
                  }}
                />
                <Stack.Screen
                  name="ramadanPlan"
                  options={{
                    headerShown: false,
                    animation: "ios_from_right",
                    animationDuration: 260,
                  }}
                />
                <Stack.Screen
                  name="ramadanHome"
                  options={{
                    headerShown: false,
                    animation: "ios_from_right",
                    animationDuration: 260,
                  }}
                />
                <Stack.Screen
                  name="ramadanTracker"
                  options={{
                    headerShown: false,
                    animation: "ios_from_right",
                    animationDuration: 260,
                  }}
                />
                <Stack.Screen
                  name="ramadanMeals"
                  options={{
                    headerShown: false,
                    animation: "ios_from_right",
                    animationDuration: 260,
                  }}
                />
                <Stack.Screen
                  name="ramadanTaraweeh"
                  options={{
                    headerShown: false,
                    animation: "ios_from_right",
                    animationDuration: 260,
                  }}
                />
                <Stack.Screen
                  name="ramadanLastTen"
                  options={{
                    headerShown: false,
                    animation: "ios_from_right",
                    animationDuration: 260,
                  }}
                />
                <Stack.Screen
                  name="ramadanZakat"
                  options={{
                    headerShown: false,
                    animation: "ios_from_right",
                    animationDuration: 260,
                  }}
                />
                <Stack.Screen
                  name="ramadanEid"
                  options={{
                    headerShown: false,
                    animation: "ios_from_right",
                    animationDuration: 260,
                  }}
                />
                <Stack.Screen
                  name="editProfile"
                  options={{
                    headerShown: false,
                    animation: "ios_from_right",
                    animationDuration: 260,
                  }}
                />
                <Stack.Screen
                  name="supportContact"
                  options={{
                    headerShown: false,
                    animation: "ios_from_right",
                    animationDuration: 260,
                  }}
                />
                <Stack.Screen
                  name="places"
                  options={{
                    headerShown: false,
                    animation: "ios_from_right",
                    animationDuration: 260,
                  }}
                />
                <Stack.Screen
                  name="settingsModules"
                  options={{
                    headerShown: false,
                    animation: "ios_from_right",
                    animationDuration: 260,
                  }}
                />
                <Stack.Screen
                  name="settingsNotifications"
                  options={{
                    headerShown: false,
                    animation: "ios_from_right",
                    animationDuration: 260,
                  }}
                />
                <Stack.Screen
                  name="settingsPrivacy"
                  options={{
                    headerShown: false,
                    animation: "ios_from_right",
                    animationDuration: 260,
                  }}
                />
                <Stack.Screen
                  name="settingsExport"
                  options={{
                    headerShown: false,
                    animation: "ios_from_right",
                    animationDuration: 260,
                  }}
                />
                <Stack.Screen
                  name="settingsStartOver"
                  options={{
                    headerShown: false,
                    animation: "ios_from_right",
                    animationDuration: 260,
                  }}
                />
                <Stack.Screen
                  name="settingsDeleteAccount"
                  options={{
                    headerShown: false,
                    animation: "ios_from_right",
                    animationDuration: 260,
                  }}
                />
                <Stack.Screen
                  name="settingsHelp"
                  options={{
                    headerShown: false,
                    animation: "ios_from_right",
                    animationDuration: 260,
                  }}
                />
                <Stack.Screen
                  name="relapseLog"
                  options={{
                    title: "Log relapse",
                    presentation: "modal",
                    animation: "slide_from_bottom",
                    animationDuration: 300,
                  }}
                />
              </Stack>
              <StatusBar style={scheme === "dark" ? "light" : "dark"} />
            </FocusProvider>
          </DetoxProvider>
        </ModeProvider>
      </HardModeProvider>
    </ThemeProvider>
  );
}
