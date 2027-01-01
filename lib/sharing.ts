import { Alert } from "react-native";

import { getAppSettings } from "@/lib/settings/settingsStorage";

/** Checks "Allow share cards" and tells the user where to turn it back on. */
export async function isSharingAllowed(): Promise<boolean> {
  const { privacy } = await getAppSettings();
  if (privacy.allowShareCards) return true;
  Alert.alert(
    "Sharing is off",
    "Turn on “Allow share cards” in Settings → Privacy and lock to share this.",
  );
  return false;
}
