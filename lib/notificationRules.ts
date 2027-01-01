/**
 * Turns the switches in Settings → Notifications and Settings → Privacy into rules
 * that every notification scheduler follows.
 */

import { getAppSettings } from "@/lib/settings/settingsStorage";
import type { AppSettingsState } from "@/lib/settings/types";

/** Neutral wording used while "Discreet notifications" is on. */
export const DISCREET_CHECK_IN = {
  title: "Time for a check-in",
  body: "Tap to open.",
};

export function parseClock(value: string): { hour: number; minute: number } {
  const [hour, minute] = value.split(":").map(Number);
  return { hour: hour || 0, minute: minute || 0 };
}

export function formatClock(hour: number, minute: number): string {
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour >= 12 ? "PM" : "AM"}`;
}

export function isInQuietHours(
  settings: AppSettingsState,
  hour: number,
  minute: number,
): boolean {
  const n = settings.notifications;
  if (!n.quietHoursEnabled) return false;
  const toMinutes = (v: string) => {
    const c = parseClock(v);
    return c.hour * 60 + c.minute;
  };
  const start = toMinutes(n.quietStart);
  const end = toMinutes(n.quietEnd);
  const at = hour * 60 + minute;
  if (start === end) return false;
  return start > end ? at >= start || at < end : at >= start && at < end;
}

/** Badge and challenge alerts fire at once, so they check the rules when they happen. */
export async function shouldNotifyBadges(): Promise<boolean> {
  const settings = await getAppSettings();
  const now = new Date();
  return (
    settings.notifications.allowNotifications &&
    settings.notifications.badgesAndChallenges &&
    !isInQuietHours(settings, now.getHours(), now.getMinutes())
  );
}
