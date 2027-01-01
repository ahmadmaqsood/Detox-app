/**
 * Canonical Firestore Sync Helpers:
 * - Always stamps `v: 1` and `updatedAt: serverTimestamp()`
 * - Throttles `lastActiveAt` to at most 1 write per local day
 * - Keeps `users/{uid}` (root profile + settings + modules + coachAccess + live),
 *   `users/{uid}/days/{YYYY-MM-DD}`, `users/{uid}/data/{8}`, `users/{uid}/devices/{id}`,
 *   and `feedback/{id}` aligned with the exact 15-collection schema.
 */

import Constants from "expo-constants";
import {
  addDoc,
  collection,
  doc,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import { Platform } from "react-native";

import { todayISO } from "@/lib/dateUtils";
import { getCurrentFirebaseUser, getFirestoreDb } from "@/lib/firebase";
import Storage from "@/lib/userScopedStorage";
import {
  SCHEMA_VERSION,
  type CanonicalDayDoc,
  type CanonicalUserDoc,
  type DataBucketName,
} from "./firestoreSchema";
import {
  flushAllDebouncedWrites,
  queueDebouncedDocWrite,
} from "./writeDebounce";

export { flushAllDebouncedWrites };

const LAST_ACTIVE_DAY_KEY = "@detox_last_active_day_v1";
const INSTALL_ID_KEY = "@detox_device_install_id_v1";

export function getDeviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Karachi";
  } catch {
    return "Asia/Karachi";
  }
}

/**
 * Merges canonical fields into root `users/{uid}` (never touches server-only `plan` or `status`).
 */
export function syncCanonicalUserDoc(
  patch: Partial<Omit<CanonicalUserDoc, "plan" | "status" | "v" | "updatedAt">>,
): void {
  const user = getCurrentFirebaseUser();
  const db = getFirestoreDb();
  if (!user || !db) return;

  void setDoc(
    doc(db, "users", user.uid),
    {
      v: SCHEMA_VERSION,
      tz: getDeviceTimeZone(),
      ...patch,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  ).catch(() => {});
}

/**
 * Updates `users/{uid}.lastActiveAt` at most once per local calendar day.
 */
export async function touchLastActiveOncePerDay(): Promise<void> {
  const user = getCurrentFirebaseUser();
  const db = getFirestoreDb();
  if (!user || !db) return;

  const today = todayISO();
  const last = await Storage.getItem(LAST_ACTIVE_DAY_KEY).catch(() => null);
  if (last === today) return;

  await Storage.setItem(LAST_ACTIVE_DAY_KEY, today).catch(() => {});
  void setDoc(
    doc(db, "users", user.uid),
    {
      v: SCHEMA_VERSION,
      tz: getDeviceTimeZone(),
      lastActiveAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  ).catch(() => {});
}

/**
 * Merges daily fields into `users/{uid}/days/{YYYY-MM-DD}` (non-blocking, dot-merge safe).
 */
export function syncCanonicalDayDoc(
  isoDate: string,
  patch: Partial<Omit<CanonicalDayDoc, "v" | "date" | "tz" | "updatedAt">>,
): void {
  const user = getCurrentFirebaseUser();
  if (!user) return;

  // 3-second debounced write: 5 rapid habit ticks coalesce into 1 Firestore write!
  queueDebouncedDocWrite(["users", user.uid, "days", isoDate], {
    date: isoDate,
    tz: getDeviceTimeZone(),
    ...patch,
  });
}

/**
 * Merges module data into one of the 8 canonical `users/{uid}/data/{name}` documents (3s debounced).
 */
export function syncCanonicalDataBucket(
  bucket: DataBucketName,
  payload: Record<string, unknown>,
): void {
  const user = getCurrentFirebaseUser();
  if (!user) return;

  queueDebouncedDocWrite(["users", user.uid, "data", bucket], payload);
}

/**
 * Registers this phone in `users/{uid}/devices/{installId}` (1 doc per installed phone).
 */
export async function registerCurrentDevice(
  pushToken: string | null = null,
): Promise<void> {
  const user = getCurrentFirebaseUser();
  const db = getFirestoreDb();
  if (!user || !db) return;

  let installId = await Storage.getItem(INSTALL_ID_KEY).catch(() => null);
  if (!installId) {
    installId = `${Platform.OS}_${Date.now().toString(36)}_${Math.random()
      .toString(36)
      .slice(2, 8)}`;
    await Storage.setItem(INSTALL_ID_KEY, installId).catch(() => {});
  }

  const appVersion =
    (Constants.expoConfig as any)?.version ?? "1.0.0";

  void setDoc(
    doc(db, "users", user.uid, "devices", installId),
    {
      v: SCHEMA_VERSION,
      token: pushToken,
      platform: Platform.OS === "ios" || Platform.OS === "android" ? Platform.OS : "web",
      appVersion,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  ).catch(() => {});
}

/**
 * Submits a user bug report / feedback document to top-level `feedback/{autoId}`.
 */
export async function submitUserFeedback(args: {
  message: string;
  category?: string;
}): Promise<boolean> {
  const user = getCurrentFirebaseUser();
  const db = getFirestoreDb();
  if (!user || !db) return false;
  try {
    await addDoc(collection(db, "feedback"), {
      v: SCHEMA_VERSION,
      uid: user.uid,
      email: user.email ?? null,
      category: args.category ?? "general",
      message: args.message.trim().slice(0, 1000),
      platform: Platform.OS,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch {
    return false;
  }
}
