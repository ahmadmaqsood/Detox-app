/**
 * Per-account local storage.
 *
 * Every key is prefixed with the signed-in user's uid, so accounts sharing one phone
 * never see each other's data. Data written while signed out (onboarding) goes to a
 * guest space and is handed to the next account that signs in.
 *
 * Older builds stored these keys without a uid. They are moved once, to the account that
 * was already signed in when this version first started. If nobody was signed in, the owner
 * is unknown, so the old values stay on the device untouched and are not shown to anyone.
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import KvStorage from "expo-sqlite/kv-store";

import { getFirebaseAuth } from "@/lib/firebase";

interface StorageBackend {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
  getAllKeys(): Promise<readonly string[]>;
}

const MIGRATION_KEY = "@detox_user_scope_migration_v1";
const GUEST_PREFIX = "guest:";

/** Device-wide keys that must stay shared by all accounts. */
const DEVICE_KEYS = ["@detox_appearance", "@detox_auth_", MIGRATION_KEY];
const LEGACY_ASYNC_PREFIXES = [
  "detox_steps_daily_",
  "detox_app_timers_config",
  "detox_water_",
  "@detox/deep_work_active_session_v1",
];

/** What onboarding may save before an account exists. */
const GUEST_HANDOVER_KEYS = [
  "@detox_onboarding_answers_v2",
  "@detox_places_prefs_v2",
  "@detox_deen_settings_v2",
  "@detox_app_settings_v2",
  "@detox_urge_gentle_reminder_v1",
];

const userPrefix = (uid: string) => `u:${uid}:`;

async function moveKey(
  backend: StorageBackend,
  from: string,
  to: string,
): Promise<void> {
  const value = await backend.getItem(from);
  if (value === null) return;
  if ((await backend.getItem(to)) === null) await backend.setItem(to, value);
  await backend.removeItem(from);
}

function isLegacyKvKey(key: string): boolean {
  return (
    key.startsWith("@detox_") && !DEVICE_KEYS.some((k) => key.startsWith(k))
  );
}

function isLegacyAsyncKey(key: string): boolean {
  return LEGACY_ASYNC_PREFIXES.some((p) => key.startsWith(p));
}

async function migrateLegacyKeys(currentUid: string | null): Promise<void> {
  const raw = await KvStorage.getItem(MIGRATION_KEY);
  const state = raw
    ? (JSON.parse(raw) as { owner: string | null; done: boolean })
    : { owner: currentUid, done: false };
  if (state.done) return;

  // Record the owner first: if the app is killed midway, the retry uses the same account.
  await KvStorage.setItem(MIGRATION_KEY, JSON.stringify(state));
  if (state.owner) {
    const prefix = userPrefix(state.owner);
    const [kvKeys, asyncKeys] = await Promise.all([
      KvStorage.getAllKeys(),
      AsyncStorage.getAllKeys(),
    ]);
    for (const key of kvKeys.filter(isLegacyKvKey)) {
      await moveKey(KvStorage, key, prefix + key);
    }
    for (const key of asyncKeys.filter(isLegacyAsyncKey)) {
      await moveKey(AsyncStorage, key, prefix + key);
    }
  }
  await KvStorage.setItem(
    MIGRATION_KEY,
    JSON.stringify({ owner: state.owner, done: true }),
  );
}

async function handOverGuestData(uid: string): Promise<void> {
  for (const key of GUEST_HANDOVER_KEYS) {
    await moveKey(KvStorage, GUEST_PREFIX + key, userPrefix(uid) + key);
  }
}

let migration: Promise<void> | null = null;
let handover: { uid: string; done: Promise<void> } | null = null;

/** Resolves the key prefix for whoever is signed in right now. */
async function resolvePrefix(): Promise<string> {
  const auth = getFirebaseAuth();
  await auth?.authStateReady();

  migration ??= migrateLegacyKeys(auth?.currentUser?.uid ?? null).catch((err) => {
    migration = null; // retry on the next call
    throw err;
  });
  await migration;

  const uid = auth?.currentUser?.uid ?? null;
  if (!uid) {
    handover = null;
    return GUEST_PREFIX;
  }
  if (handover?.uid !== uid) {
    handover = { uid, done: handOverGuestData(uid) };
  }
  await handover.done;
  return userPrefix(uid);
}

/** Call once at startup, so old data is matched to the account that was signed in. */
export async function prepareUserStorage(): Promise<void> {
  await resolvePrefix();
}

function createScopedStorage(backend: StorageBackend) {
  return {
    async getItem(key: string): Promise<string | null> {
      return backend.getItem((await resolvePrefix()) + key);
    },
    async setItem(key: string, value: string): Promise<void> {
      await backend.setItem((await resolvePrefix()) + key, value);
    },
    async removeItem(key: string): Promise<void> {
      await backend.removeItem((await resolvePrefix()) + key);
    },
    /** Keys of the current account only, returned without the account prefix. */
    async getAllKeys(): Promise<string[]> {
      const prefix = await resolvePrefix();
      const keys = await backend.getAllKeys();
      return keys
        .filter((k) => k.startsWith(prefix))
        .map((k) => k.slice(prefix.length));
    },
  };
}

/** Drop-in for `expo-sqlite/kv-store`. */
const UserStorage = createScopedStorage(KvStorage);
export default UserStorage;

/** Drop-in for `AsyncStorage`. */
export const UserAsyncStorage = createScopedStorage(AsyncStorage);
