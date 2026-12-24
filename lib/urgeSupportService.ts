import * as Notifications from "expo-notifications";
import Storage from "expo-sqlite/kv-store";
import { Alert, Linking, Platform, Share } from "react-native";

import { getFirebaseAuth } from "@/lib/firebase";
import {
  getSupportContactFromFirestore,
  getUrgeReminderPrefFromFirestore,
  setSupportContactInFirestore,
  setUrgeReminderPrefInFirestore,
} from "@/lib/firestoreDatabase";
import { ensureNotificationHandler, requestNotificationPermissions } from "@/lib/smartNotifications";
import type {
  UrgeGentleReminderPref,
  UrgeLog,
  UrgeSessionRecord,
  UrgeSharePrefs,
  UrgeSupportContact,
} from "@/lib/types";
import { TRIGGER_LABEL_MAP } from "@/lib/urgeModeEngine";

export const DEFAULT_SUPPORT_CONTACT: UrgeSupportContact = {
  name: "Ramzan",
  phone: "03217275747",
};

export const DEFAULT_SHARE_PREFS: UrgeSharePrefs = {
  steps: true,
  strength: true,
  time: false,
  why: false,
};

const CONTACT_STORAGE_KEY = "@detox_urge_support_contact_v1";
const REMINDER_STORAGE_KEY = "@detox_urge_gentle_reminder_v1";
const REMINDER_NOTIF_ID_KEY = "@detox_urge_gentle_reminder_notif_id_v1";
const SHARE_PREFS_STORAGE_KEY = "@detox_urge_share_prefs_v1";
const LOCAL_SESSIONS_KEY = "@detox_urge_sessions_local_v1";
const LOCAL_LOGS_KEY = "@detox_urge_logs_local_v1";

export async function saveLocalUrgeSession(session: UrgeSessionRecord): Promise<void> {
  try {
    const existing = await getLocalUrgeSessions();
    const filtered = existing.filter((s) => s.id !== session.id);
    const updated = [session, ...filtered]
      .sort((a, b) => b.id - a.id)
      .slice(0, 120);
    await Storage.setItem(LOCAL_SESSIONS_KEY, JSON.stringify(updated));
  } catch {
    // ignore storage errors
  }
}

export async function getLocalUrgeSessions(): Promise<UrgeSessionRecord[]> {
  try {
    const raw = await Storage.getItem(LOCAL_SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as UrgeSessionRecord[]) : [];
  } catch {
    return [];
  }
}

export async function deleteLocalUrgeSession(id: number): Promise<void> {
  try {
    const existing = await getLocalUrgeSessions();
    const next = existing.filter((s) => s.id !== id);
    await Storage.setItem(LOCAL_SESSIONS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

export async function saveLocalUrgeLog(log: UrgeLog): Promise<void> {
  try {
    const existing = await getLocalUrgeLogs();
    const filtered = existing.filter((l) => l.id !== log.id);
    const updated = [log, ...filtered]
      .sort((a, b) => b.id - a.id)
      .slice(0, 150);
    await Storage.setItem(LOCAL_LOGS_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
}

export async function getLocalUrgeLogs(): Promise<UrgeLog[]> {
  try {
    const raw = await Storage.getItem(LOCAL_LOGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as UrgeLog[]) : [];
  } catch {
    return [];
  }
}

export async function deleteLocalUrgeLog(id: number): Promise<void> {
  try {
    const existing = await getLocalUrgeLogs();
    const next = existing.filter((l) => l.id !== id);
    await Storage.setItem(LOCAL_LOGS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

/**
 * Merges remote Firestore sessions with locally cached sessions (deduped by id)
 * so offline recordings are always immediately visible in Urge History.
 */
export function mergeUrgeSessions(
  remote: UrgeSessionRecord[],
  local: UrgeSessionRecord[],
): UrgeSessionRecord[] {
  const map = new Map<number, UrgeSessionRecord>();
  for (const s of local) map.set(s.id, s);
  for (const s of remote) map.set(s.id, s);
  return Array.from(map.values()).sort((a, b) => b.id - a.id);
}

export function mergeUrgeLogs(remote: UrgeLog[], local: UrgeLog[]): UrgeLog[] {
  const map = new Map<number, UrgeLog>();
  for (const l of local) map.set(l.id, l);
  for (const l of remote) map.set(l.id, l);
  return Array.from(map.values()).sort((a, b) => b.id - a.id);
}

export function normalizeDialNumber(phone: string): string {
  const trimmed = phone.trim();
  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");
  return hasPlus ? `+${digits}` : digits;
}

export function formatPhoneDisplay(phone: string): string {
  const clean = normalizeDialNumber(phone);
  if (clean.length === 11 && clean.startsWith("03")) {
    return `${clean.slice(0, 4)}-${clean.slice(4)}`;
  }
  return phone.trim();
}

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

export async function getSupportContact(): Promise<UrgeSupportContact> {
  // Prefer local cache for instant opening during an urge
  let local: UrgeSupportContact | null = null;
  try {
    const raw = await Storage.getItem(CONTACT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UrgeSupportContact>;
      if (parsed.name?.trim() && parsed.phone?.trim()) {
        local = { name: parsed.name.trim(), phone: parsed.phone.trim() };
      }
    }
  } catch {
    // ignore storage errors
  }

  if (getFirebaseAuth()?.currentUser) {
    try {
      const remote = await withTimeout(
        getSupportContactFromFirestore(),
        1500,
        null,
      );
      if (remote && remote.name?.trim() && remote.phone?.trim()) {
        await Storage.setItem(CONTACT_STORAGE_KEY, JSON.stringify(remote)).catch(() => {});
        return remote;
      }
    } catch {
      // fall back to local / default
    }
  }

  return local ?? DEFAULT_SUPPORT_CONTACT;
}

export async function saveSupportContact(
  contact: UrgeSupportContact,
): Promise<UrgeSupportContact> {
  const clean: UrgeSupportContact = {
    name: contact.name.trim() || DEFAULT_SUPPORT_CONTACT.name,
    phone: contact.phone.trim() || DEFAULT_SUPPORT_CONTACT.phone,
  };
  await Storage.setItem(CONTACT_STORAGE_KEY, JSON.stringify(clean)).catch(() => {});
  if (getFirebaseAuth()?.currentUser) {
    try {
      await setSupportContactInFirestore(clean);
    } catch {
      // local cache still saved
    }
  }
  return clean;
}

/**
 * Auto-opens the phone dialer with the support contact's number (default: Ramzan / 03217275747).
 * Falls back to a clear alert if the device/simulator/web cannot place phone calls.
 */
export async function callSupportContact(
  contact: UrgeSupportContact,
): Promise<boolean> {
  const dialNumber = normalizeDialNumber(contact.phone);
  if (!dialNumber) {
    Alert.alert("No Number Saved", "Add a support contact phone number in Settings first.");
    return false;
  }

  const telUrl = `tel:${dialNumber}`;
  try {
    if (Platform.OS === "web") {
      await Linking.openURL(telUrl);
      return true;
    }
    const supported = await Linking.canOpenURL(telUrl);
    if (supported) {
      await Linking.openURL(telUrl);
      return true;
    }
    Alert.alert(
      `Call ${contact.name}`,
      `This device cannot open the phone dialer directly.\n\nNumber: ${contact.phone}`,
      [{ text: "OK" }],
    );
    return false;
  } catch {
    Alert.alert(
      `Call ${contact.name}`,
      `Dial ${contact.name} directly from your phone:\n\n${contact.phone}`,
      [{ text: "OK" }],
    );
    return false;
  }
}

/**
 * Opens SMS prefilled with a victory message to Ramzan (or Share sheet as fallback).
 */
export async function sendSupportVictoryMessage(
  contact: UrgeSupportContact,
  opts: { startIntensity: number; endIntensity: number; minutes: number },
): Promise<boolean> {
  const dialNumber = normalizeDialNumber(contact.phone);
  const message = `Assalam o Alaikum ${contact.name}, Alhamdulillah I just rode out a tough urge (${opts.startIntensity}/10 down to ${opts.endIntensity}/10) in ${Math.max(1, opts.minutes)} min on Detox App. Thanks for being my support!`;
  const sep = Platform.OS === "ios" ? "&" : "?";
  const smsUrl = `sms:${dialNumber}${sep}body=${encodeURIComponent(message)}`;

  try {
    if (dialNumber && (await Linking.canOpenURL(smsUrl))) {
      await Linking.openURL(smsUrl);
      return true;
    }
  } catch {
    // fall through to Share sheet
  }

  try {
    await Share.share({ message });
    return true;
  } catch {
    return false;
  }
}

/**
 * Opens a calm quick-help text message to the support contact while struggling.
 */
export async function sendSupportQuickText(
  contact: UrgeSupportContact,
): Promise<boolean> {
  const dialNumber = normalizeDialNumber(contact.phone);
  const message = `Assalam o Alaikum ${contact.name}, I'm having a tough urge right now and trying to stay strong. Free for a quick 2-minute call?`;
  const sep = Platform.OS === "ios" ? "&" : "?";
  const smsUrl = `sms:${dialNumber}${sep}body=${encodeURIComponent(message)}`;

  try {
    if (dialNumber && (await Linking.canOpenURL(smsUrl))) {
      await Linking.openURL(smsUrl);
      return true;
    }
  } catch {
    // fall through to Share
  }

  try {
    await Share.share({ message });
    return true;
  } catch {
    return false;
  }
}

// ─── Gentle Urge-Window Reminder Persistence & Scheduling ──────

export async function getUrgeReminderPref(): Promise<UrgeGentleReminderPref | null> {
  try {
    const raw = await Storage.getItem(REMINDER_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as UrgeGentleReminderPref;
      if (typeof parsed.hour === "number" && typeof parsed.minute === "number") {
        return parsed;
      }
    }
  } catch {
    // ignore
  }

  if (getFirebaseAuth()?.currentUser) {
    try {
      const remote = await withTimeout(
        getUrgeReminderPrefFromFirestore(),
        1500,
        null,
      );
      if (remote) {
        await Storage.setItem(REMINDER_STORAGE_KEY, JSON.stringify(remote)).catch(() => {});
        return remote;
      }
    } catch {
      // ignore
    }
  }

  return null;
}

export async function cancelScheduledUrgeReminder(): Promise<void> {
  if (Platform.OS === "web") return;
  try {
    const prevId = await Storage.getItem(REMINDER_NOTIF_ID_KEY);
    if (prevId) {
      await Notifications.cancelScheduledNotificationAsync(prevId).catch(() => {});
      await Storage.removeItem(REMINDER_NOTIF_ID_KEY).catch(() => {});
    }
  } catch {
    // ignore
  }
}

export async function scheduleUrgeGentleReminder(
  pref: UrgeGentleReminderPref,
): Promise<void> {
  await Storage.setItem(REMINDER_STORAGE_KEY, JSON.stringify(pref)).catch(() => {});
  if (getFirebaseAuth()?.currentUser) {
    await setUrgeReminderPrefInFirestore(pref).catch(() => {});
  }

  if (Platform.OS === "web") return;

  await cancelScheduledUrgeReminder();
  if (!pref.enabled) return;

  try {
    ensureNotificationHandler();
    const granted = await requestNotificationPermissions();
    if (!granted) return;

    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("detox-default", {
        name: "Detox reminders",
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#6EE7B7",
      });
    }

    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: "Gentle check-in",
        body: "Your toughest urge window is coming up soon. Put the phone away early and protect your streak.",
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: pref.hour,
        minute: pref.minute,
        channelId: Platform.OS === "android" ? "detox-default" : undefined,
      },
    });
    await Storage.setItem(REMINDER_NOTIF_ID_KEY, id).catch(() => {});
  } catch (err) {
    console.warn("scheduleUrgeGentleReminder failed:", err);
  }
}

// ─── Share Privacy Prefs & Formatting ──────────────────────────

export async function getUrgeSharePrefs(): Promise<UrgeSharePrefs> {
  try {
    const raw = await Storage.getItem(SHARE_PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_SHARE_PREFS;
    const parsed = JSON.parse(raw) as Partial<UrgeSharePrefs>;
    return {
      steps: typeof parsed.steps === "boolean" ? parsed.steps : DEFAULT_SHARE_PREFS.steps,
      strength:
        typeof parsed.strength === "boolean"
          ? parsed.strength
          : DEFAULT_SHARE_PREFS.strength,
      time: typeof parsed.time === "boolean" ? parsed.time : DEFAULT_SHARE_PREFS.time,
      why: typeof parsed.why === "boolean" ? parsed.why : DEFAULT_SHARE_PREFS.why,
    };
  } catch {
    return DEFAULT_SHARE_PREFS;
  }
}

export async function saveUrgeSharePrefs(prefs: UrgeSharePrefs): Promise<void> {
  await Storage.setItem(SHARE_PREFS_STORAGE_KEY, JSON.stringify(prefs)).catch(() => {});
}

export function formatSessionShareDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const weekday = d.toLocaleDateString("en-US", { weekday: "short" });
  const day = d.getDate();
  const month = d.toLocaleDateString("en-US", { month: "short" });
  const time = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  return `${weekday} ${day} ${month}, ${time}`;
}

export function buildShareVictoryText(
  session: UrgeSessionRecord,
  prefs: UrgeSharePrefs,
): string {
  const minutes = Math.max(1, Math.round(session.durationSeconds / 60));
  const lines: string[] = [
    "Urge resisted — Detox App",
    `I rode it out in ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`,
  ];

  if (prefs.strength) {
    lines.push(
      `Urge strength: ${session.startIntensity} at the start → ${session.endIntensity} at the end`,
    );
  }
  if (prefs.time) {
    lines.push(`When: ${formatSessionShareDate(session.startedAt)}`);
  }
  if (prefs.why) {
    const trigs = session.triggers
      .map((k) => TRIGGER_LABEL_MAP[k] ?? k.replace(/_/g, " "))
      .join(", ");
    const loc = session.location
      ? session.location.charAt(0).toUpperCase() + session.location.slice(1)
      : "";
    const meta = [trigs, loc].filter(Boolean).join(", ");
    if (meta) lines.push(`What pulled me: ${meta}`);
  }
  if (prefs.steps) {
    const doneLogs = session.stepLogs?.filter((s) => s.status === "done") ?? [];
    if (doneLogs.length > 0) {
      lines.push("", "What I did:");
      for (const st of doneLogs) {
        lines.push(`• ${st.title} (${st.durationLabel})`);
      }
    } else if (session.completedSteps.length > 0) {
      lines.push("", "What I did:");
      for (const title of session.completedSteps) {
        lines.push(`• ${title}`);
      }
    }
  }

  lines.push("", "Still in control.");
  return lines.join("\n");
}

export async function sendFriendReplyMessage(
  contact: UrgeSupportContact,
  replyText: string,
): Promise<boolean> {
  const dialNumber = normalizeDialNumber(contact.phone);
  const sep = Platform.OS === "ios" ? "&" : "?";
  const smsUrl = `sms:${dialNumber}${sep}body=${encodeURIComponent(replyText)}`;
  try {
    if (dialNumber && (await Linking.canOpenURL(smsUrl))) {
      await Linking.openURL(smsUrl);
      return true;
    }
  } catch {
    // fall through
  }
  try {
    await Share.share({ message: replyText });
    return true;
  } catch {
    return false;
  }
}

