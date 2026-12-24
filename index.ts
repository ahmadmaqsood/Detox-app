import { LogBox } from "react-native";

// Ignore Expo Go push notification deprecation error from expo-notifications
LogBox.ignoreLogs([
  "expo-notifications: Android Push notifications (remote notifications) functionality provided by expo-notifications was removed from Expo Go",
  "`expo-notifications` functionality is not fully supported in Expo Go",
  "@firebase/firestore: Firestore",
  "Could not reach Cloud Firestore backend",
  "Failed to get document because the client is offline",
]);

function isOfflineNoise(args: any[]): boolean {
  const joined = args
    .map((a) => (typeof a === "string" ? a : a?.message ?? ""))
    .join(" ");
  return (
    joined.includes("Could not reach Cloud Firestore backend") ||
    joined.includes("client is offline") ||
    joined.includes("auth/network-request-failed")
  );
}

if (__DEV__) {
  const originalError = console.error;
  console.error = (...args: any[]) => {
    const first = args[0];
    if (
      typeof first === "string" &&
      first.includes(
        "expo-notifications: Android Push notifications (remote notifications)",
      )
    ) {
      return;
    }
    if (isOfflineNoise(args)) {
      // Log offline notice as a plain terminal message instead of blocking the UI with a red LogBox toast
      console.log("[Offline]", ...args);
      return;
    }
    originalError(...args);
  };

  const originalWarn = console.warn;
  console.warn = (...args: any[]) => {
    const first = args[0];
    if (
      typeof first === "string" &&
      (first.includes(
        "expo-notifications: Android Push notifications (remote notifications)",
      ) ||
        first.includes(
          "`expo-notifications` functionality is not fully supported in Expo Go",
        ))
    ) {
      return;
    }
    originalWarn(...args);
  };
}

import "expo-router/entry";
