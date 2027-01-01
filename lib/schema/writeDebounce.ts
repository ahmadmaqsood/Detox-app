/**
 * 3-Second Debounced Firestore Write Coalescer (PDF Page 18: "App halki rakhna").
 *
 * When a user taps 5 habits in 2 seconds, instead of 5 separate Firestore writes,
 * patches to the same document path are merged in memory and flushed once after 3 seconds
 * (or immediately if `flushPendingWrites()` is called on app background).
 */

import { doc, serverTimestamp, setDoc } from "firebase/firestore";

import { getFirestoreDb } from "@/lib/firebase";
import { SCHEMA_VERSION } from "./firestoreSchema";

const DEBOUNCE_MS = 3000;

interface PendingEntry {
  segments: string[];
  payload: Record<string, unknown>;
  timer: ReturnType<typeof setTimeout>;
}

const pending = new Map<string, PendingEntry>();

function deepMerge(
  target: Record<string, unknown>,
  source: Record<string, unknown>,
): Record<string, unknown> {
  const out: Record<string, unknown> = { ...target };
  for (const [k, v] of Object.entries(source)) {
    if (
      v &&
      typeof v === "object" &&
      !Array.isArray(v) &&
      out[k] &&
      typeof out[k] === "object" &&
      !Array.isArray(out[k])
    ) {
      out[k] = deepMerge(
        out[k] as Record<string, unknown>,
        v as Record<string, unknown>,
      );
    } else {
      out[k] = v;
    }
  }
  return out;
}

function commitPath(key: string): void {
  const entry = pending.get(key);
  if (!entry) return;
  pending.delete(key);
  clearTimeout(entry.timer);

  const db = getFirestoreDb();
  if (!db) return;

  const [first, ...rest] = entry.segments;
  if (!first) return;
  const ref = doc(db, first, ...rest);
  void setDoc(
    ref,
    {
      v: SCHEMA_VERSION,
      ...entry.payload,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  ).catch(() => {});
}

/**
 * Schedules a debounced merge-write to `doc(db, ...segments)`.
 * Multiple calls within 3 seconds coalesce into a single Firestore write.
 */
export function queueDebouncedDocWrite(
  segments: string[],
  patch: Record<string, unknown>,
  delayMs: number = DEBOUNCE_MS,
): void {
  const key = segments.join("/");
  const existing = pending.get(key);
  if (existing) {
    clearTimeout(existing.timer);
    existing.payload = deepMerge(existing.payload, patch);
    existing.timer = setTimeout(() => commitPath(key), delayMs);
    return;
  }
  const timer = setTimeout(() => commitPath(key), delayMs);
  pending.set(key, {
    segments,
    payload: { ...patch },
    timer,
  });
}

/** Immediately flushes all queued writes (e.g. when app goes to background). */
export function flushAllDebouncedWrites(): void {
  for (const key of Array.from(pending.keys())) {
    commitPath(key);
  }
}
