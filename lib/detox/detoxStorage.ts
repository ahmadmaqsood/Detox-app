/**
 * Offline-first + Firestore Database Layer for Detox Mode Sessions.
 *
 * - Instant local reads/writes via user-scoped `Storage`
 * - Non-blocking Firestore sync to:
 *   1. `users/{uid}/detox/current` (active session snapshot)
 *   2. `users/{uid}/detox_sessions/{sessionId}` (permanent history log)
 */

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";

import { todayISO } from "@/lib/dateUtils";
import { getCurrentFirebaseUser, getFirestoreDb } from "@/lib/firebase";
import { setDetoxEnabled } from "@/lib/firestoreDatabase";
import Storage from "@/lib/userScopedStorage";
import {
  computeDetoxXp,
  computeEndsAtMs,
  createDefaultDetoxTasks,
} from "./detoxEngine";
import type {
  ActiveDetoxSession,
  DetoxDurationPreset,
  DetoxSessionHistoryDoc,
  DetoxTaskId,
} from "./types";

const ACTIVE_SESSION_KEY = "@detox_active_session_v2";
const FINISHED_SESSION_KEY = "@detox_pending_finished_v2";

async function saveLocalActive(session: ActiveDetoxSession | null): Promise<void> {
  if (!session) {
    await Storage.removeItem(ACTIVE_SESSION_KEY).catch(() => {});
  } else {
    await Storage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(session)).catch(
      () => {},
    );
  }
}

async function saveLocalFinished(
  session: ActiveDetoxSession | null,
): Promise<void> {
  if (!session) {
    await Storage.removeItem(FINISHED_SESSION_KEY).catch(() => {});
  } else {
    await Storage.setItem(FINISHED_SESSION_KEY, JSON.stringify(session)).catch(
      () => {},
    );
  }
}

function syncActiveToFirestore(session: ActiveDetoxSession | null): void {
  const user = getCurrentFirebaseUser();
  const db = getFirestoreDb();
  if (!user || !db) return;

  const ref = doc(db, "users", user.uid, "detox", "current");
  if (!session) {
    void deleteDoc(ref).catch(() => {});
    return;
  }
  void setDoc(
    ref,
    {
      ...session,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  ).catch(() => {});
}

function saveHistoryToFirestore(record: DetoxSessionHistoryDoc): void {
  const user = getCurrentFirebaseUser();
  const db = getFirestoreDb();
  if (!user || !db) return;

  const ref = doc(db, "users", user.uid, "detox_sessions", record.id);
  void setDoc(
    ref,
    {
      ...record,
      createdAt: serverTimestamp(),
    },
    { merge: true },
  ).catch(() => {});
}

export async function loadActiveDetoxSession(): Promise<ActiveDetoxSession | null> {
  try {
    const raw = await Storage.getItem(ACTIVE_SESSION_KEY);
    if (raw) return JSON.parse(raw) as ActiveDetoxSession;
  } catch {
    // fallback to remote
  }

  const user = getCurrentFirebaseUser();
  const db = getFirestoreDb();
  if (!user || !db) return null;

  try {
    const snap = await getDoc(doc(db, "users", user.uid, "detox", "current"));
    if (!snap.exists()) return null;
    const remote = snap.data() as ActiveDetoxSession;
    if (remote?.status === "active") {
      await saveLocalActive(remote);
      return remote;
    }
  } catch {
    // offline safe
  }
  return null;
}

export async function loadPendingFinishedSession(): Promise<ActiveDetoxSession | null> {
  try {
    const raw = await Storage.getItem(FINISHED_SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as ActiveDetoxSession;
  } catch {
    return null;
  }
}

export async function startDetoxSession(
  preset: DetoxDurationPreset,
  blockedCategories: { videos: boolean; social: boolean; games: boolean },
): Promise<ActiveDetoxSession> {
  const nowMs = Date.now();
  const endsAtMs = computeEndsAtMs(preset, nowMs);
  const session: ActiveDetoxSession = {
    id: `detox_${nowMs}`,
    startedAtMs: nowMs,
    endsAtMs,
    durationPreset: preset,
    blockedCategories,
    opensBlocked: 0,
    tasks: createDefaultDetoxTasks(),
    status: "active",
    xpEarned: 0,
    localDate: todayISO(),
  };

  await saveLocalFinished(null);
  await saveLocalActive(session);
  syncActiveToFirestore(session);
  void setDetoxEnabled(true).catch(() => {});
  return session;
}

export async function toggleDetoxSessionTask(
  session: ActiveDetoxSession,
  taskId: DetoxTaskId,
): Promise<ActiveDetoxSession> {
  const updated: ActiveDetoxSession = {
    ...session,
    tasks: session.tasks.map((t) =>
      t.id === taskId ? { ...t, done: !t.done } : t,
    ),
  };
  await saveLocalActive(updated);
  syncActiveToFirestore(updated);
  return updated;
}

export async function recordBlockedAppAttempt(
  session: ActiveDetoxSession,
): Promise<ActiveDetoxSession> {
  const updated: ActiveDetoxSession = {
    ...session,
    opensBlocked: session.opensBlocked + 1,
  };
  await saveLocalActive(updated);
  syncActiveToFirestore(updated);
  return updated;
}

export async function finishDetoxSession(
  session: ActiveDetoxSession,
  stoppedEarly: boolean,
): Promise<ActiveDetoxSession> {
  const completedAtMs = Date.now();
  const status: "completed" | "stopped_early" = stoppedEarly
    ? "stopped_early"
    : "completed";

  const finalizedDraft: ActiveDetoxSession = {
    ...session,
    status,
    completedAtMs,
  };
  const xpEarned = computeDetoxXp(finalizedDraft, completedAtMs);
  const finalized: ActiveDetoxSession = {
    ...finalizedDraft,
    xpEarned,
  };

  const historyDoc: DetoxSessionHistoryDoc = {
    id: finalized.id,
    startedAtMs: finalized.startedAtMs,
    endsAtMs: finalized.endsAtMs,
    completedAtMs,
    plannedMinutes: Math.max(
      1,
      Math.round((finalized.endsAtMs - finalized.startedAtMs) / 60_000),
    ),
    actualMinutes: Math.max(
      0,
      Math.round((completedAtMs - finalized.startedAtMs) / 60_000),
    ),
    durationPreset: finalized.durationPreset,
    blockedCategories: finalized.blockedCategories,
    opensBlocked: finalized.opensBlocked,
    tasksDone: finalized.tasks.filter((t) => t.done).length,
    totalTasks: finalized.tasks.length,
    xpEarned,
    status,
    localDate: finalized.localDate,
  };

  await saveLocalActive(null);
  syncActiveToFirestore(null);
  saveHistoryToFirestore(historyDoc);
  void setDetoxEnabled(false).catch(() => {});

  // Keep finished celebration banner when completed naturally (or stopped after >= 1 min)
  if (!stoppedEarly) {
    await saveLocalFinished(finalized);
  } else {
    await saveLocalFinished(null);
  }

  return finalized;
}

export async function clearPendingFinishedSession(): Promise<void> {
  await saveLocalFinished(null);
}

export async function getRecentDetoxSessions(
  maxItems: number = 15,
): Promise<DetoxSessionHistoryDoc[]> {
  const user = getCurrentFirebaseUser();
  const db = getFirestoreDb();
  if (!user || !db) return [];
  try {
    const q = query(
      collection(db, "users", user.uid, "detox_sessions"),
      orderBy("completedAtMs", "desc"),
      limit(maxItems),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as DetoxSessionHistoryDoc);
  } catch {
    return [];
  }
}
