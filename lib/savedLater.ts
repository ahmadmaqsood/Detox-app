import { Alert } from "react-native";

import { SavePendingError } from "@/lib/firestoreDatabase";

const NOTICE_GAP_MS = 60_000;
let lastNoticeAt = 0;

/** True, with a message, when a change couldn't reach the server yet but will be sent later. */
export function noticeSavedLater(error: unknown): boolean {
  if (!(error instanceof SavePendingError)) return false;
  // Several quick changes offline need one message, not one each
  if (Date.now() - lastNoticeAt < NOTICE_GAP_MS) return true;
  lastNoticeAt = Date.now();
  Alert.alert(
    "You're offline",
    error.keptOnPhone
      ? "Saved on this phone. It will be sent when you're back online."
      : "Your change will be saved when you're back online. Keep the app open until then.",
  );
  return true;
}
