/**
 * Typed Client Wrapper for Detox App Firebase Cloud Functions.
 * Calls server-only endpoints (`requestDelete`, `cancelDelete`, `coachForget`, `createShare`)
 * using the signed-in user's Firebase ID token, with safe fallback when Functions URL is not configured yet.
 */

import { getCurrentFirebaseUser } from "@/lib/firebase";

const FUNCTIONS_BASE = (process.env.EXPO_PUBLIC_FUNCTIONS_BASE_URL ?? "").trim().replace(/\/+$/, "");

async function callFunction<T>(
  name: string,
  body: Record<string, unknown> = {},
): Promise<T | null> {
  if (!FUNCTIONS_BASE) return null;
  const user = getCurrentFirebaseUser();
  if (!user) return null;
  const token = await user.getIdToken();
  const res = await fetch(`${FUNCTIONS_BASE}/${name}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(`Function ${name} failed (${res.status})`);
  }
  return (await res.json()) as T;
}

export async function serverRequestAccountDelete(now: boolean = false): Promise<boolean> {
  try {
    const res = await callFunction<{ ok: boolean }>("requestDelete", { now });
    return Boolean(res?.ok);
  } catch {
    return false;
  }
}

export async function serverCancelAccountDelete(): Promise<boolean> {
  try {
    const res = await callFunction<{ ok: boolean }>("cancelDelete");
    return Boolean(res?.ok);
  } catch {
    return false;
  }
}

export async function serverForgetCoachMemory(): Promise<boolean> {
  try {
    const res = await callFunction<{ ok: boolean }>("coachForget");
    return Boolean(res?.ok);
  } catch {
    return false;
  }
}

export async function serverCreateShareCard(payload: {
  title: string;
  subtitle: string;
  stats: Array<{ label: string; value: string }>;
}): Promise<{ id: string; expiresAt: number } | null> {
  try {
    const res = await callFunction<{ ok: boolean; id: string; expiresAt: number }>(
      "createShare",
      payload,
    );
    return res?.ok ? { id: res.id, expiresAt: res.expiresAt } : null;
  } catch {
    return null;
  }
}

export async function serverCoachSend(payload: {
  message: string;
  history: Array<{ role: "user" | "assistant"; content: string }>;
}): Promise<{
  reply: string;
  habitSuggestion: { name: string; when?: string } | null;
  urgent: boolean;
} | null> {
  try {
    return await callFunction("coachSend", payload);
  } catch {
    return null;
  }
}

export async function serverRebuildProgress(): Promise<boolean> {
  try {
    const res = await callFunction<{ ok: boolean }>("rebuildProgress");
    return Boolean(res?.ok);
  } catch {
    return false;
  }
}

export async function serverResetData(
  scope: "streaks" | "history" | "all",
): Promise<boolean> {
  try {
    const res = await callFunction<{ ok: boolean }>("resetData", { scope });
    return Boolean(res?.ok);
  } catch {
    return false;
  }
}
