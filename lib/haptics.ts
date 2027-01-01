/**
 * `expo-haptics` with the "Vibration" setting applied.
 *
 * metro.config.js points every app import of "expo-haptics" here, so screens keep
 * using the normal package name and all of them respect the switch.
 */

import * as ExpoHaptics from "expo-haptics";

export * from "expo-haptics";

let enabled = true;

export function setHapticsEnabled(on: boolean): void {
  enabled = on;
}

export async function impactAsync(
  style?: ExpoHaptics.ImpactFeedbackStyle,
): Promise<void> {
  if (enabled) await ExpoHaptics.impactAsync(style);
}

export async function notificationAsync(
  type?: ExpoHaptics.NotificationFeedbackType,
): Promise<void> {
  if (enabled) await ExpoHaptics.notificationAsync(type);
}

export async function selectionAsync(): Promise<void> {
  if (enabled) await ExpoHaptics.selectionAsync();
}
