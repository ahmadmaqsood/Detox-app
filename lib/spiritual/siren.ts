/** The fasting siren inside the app: sound (also on silent), vibration and a way to stop it. */

import { requireOptionalNativeModule } from "expo";
import { Linking, Platform, Vibration } from "react-native";

export const SIREN_SECONDS = 29;

/** Starts the siren. Resolves with its stop function, or null when this build has no sound. */
export async function playSiren(): Promise<(() => void) | null> {
  if (Platform.OS === "web" || !requireOptionalNativeModule("ExpoAudio")) return null;
  try {
    const { createAudioPlayer, setAudioModeAsync } = await import("expo-audio");
    await setAudioModeAsync({ playsInSilentMode: true, interruptionMode: "doNotMix" });
    const player = createAudioPlayer(require("@/assets/sounds/fasting_siren.wav"));
    player.play();
    Vibration.vibrate([0, 700, 600], true);
    let stopped = false;
    return () => {
      if (stopped) return;
      stopped = true;
      Vibration.cancel();
      try {
        player.pause();
        player.remove();
      } catch {
        // already released
      }
    };
  } catch (e) {
    console.warn("The siren could not play:", e);
    return null;
  }
}

/** Android only rings on the exact minute with "Alarms & reminders" allowed. */
export async function openExactAlarmSettings(): Promise<void> {
  try {
    await Linking.sendIntent("android.settings.REQUEST_SCHEDULE_EXACT_ALARM");
  } catch {
    await Linking.openSettings();
  }
}
