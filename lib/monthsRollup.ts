/**
 * Monthly Rollup (`users/{uid}/months/{YYYY-MM}`) — 1 document per month.
 * Lets Calendar & Insights screens load 30–60 days in 1–2 reads instead of 60+ daily reads.
 *
 * Schema (v: 1):
 * {
 *   v: 1,
 *   month: "2026-10",
 *   days: { "19": { d: 6, t: 8, pl: "hostel" } },
 *   marks: { "42": "110111..." }, // 1 char per day (1..31): '1' done, '0' missed/open, 'x' off/excused
 *   updatedAt: serverTimestamp()
 * }
 */

import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";

import { getCurrentFirebaseUser, getFirestoreDb } from "@/lib/firebase";
import type { Mode } from "@/lib/types";
import Storage from "@/lib/userScopedStorage";

export interface MonthDaySummary {
  d: number; // done habits
  t: number; // total habits
  pl?: Mode; // place
}

export interface MonthRollupDoc {
  v: 1;
  month: string; // YYYY-MM
  days: Record<string, MonthDaySummary>;
  marks: Record<string, string>; // habitId -> 31-char string ('0' | '1' | 'x')
  updatedAt?: unknown;
}

const LOCAL_MONTH_PREFIX = "@detox_month_rollup_v1_";

function emptyMonthMarks(year: number, monthIndex0: number): string {
  const daysInMonth = new Date(year, monthIndex0 + 1, 0).getDate();
  return "0".repeat(daysInMonth);
}

export function setMarkAtDay(
  existing: string | undefined,
  dayOfMonth: number, // 1..31
  daysInMonth: number,
  mark: "0" | "1" | "x",
): string {
  const base = (existing ?? "").padEnd(daysInMonth, "0").slice(0, daysInMonth);
  const idx = dayOfMonth - 1;
  if (idx < 0 || idx >= daysInMonth) return base;
  return base.slice(0, idx) + mark + base.slice(idx + 1);
}

export async function loadMonthRollup(
  month: string, // YYYY-MM
): Promise<MonthRollupDoc | null> {
  // 1. Try local cache first
  let local: MonthRollupDoc | null = null;
  try {
    const raw = await Storage.getItem(`${LOCAL_MONTH_PREFIX}${month}`);
    if (raw) local = JSON.parse(raw) as MonthRollupDoc;
  } catch {
    local = null;
  }

  const user = getCurrentFirebaseUser();
  const db = getFirestoreDb();
  if (!user || !db) return local;

  try {
    const snap = await Promise.race([
      getDoc(doc(db, "users", user.uid, "months", month)),
      new Promise<null>((r) => setTimeout(() => r(null), 1800)),
    ]);
    if (snap && snap.exists()) {
      const remote = snap.data() as MonthRollupDoc;
      await Storage.setItem(
        `${LOCAL_MONTH_PREFIX}${month}`,
        JSON.stringify(remote),
      ).catch(() => {});
      return remote;
    }
  } catch {
    // offline safe
  }
  return local;
}

/**
 * Updates a single habit's mark in `users/{uid}/months/{YYYY-MM}` (offline-first + dot-notation Firestore write).
 */
export async function recordHabitMonthMark(args: {
  habitId: number;
  isoDate: string; // YYYY-MM-DD
  done: boolean;
  excused?: boolean;
  place?: Mode;
}): Promise<void> {
  const [yStr, mStr, dStr] = args.isoDate.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  if (!y || !m || !d) return;

  const month = `${yStr}-${mStr}`;
  const daysInMonth = new Date(y, m, 0).getDate();
  const mark: "0" | "1" | "x" = args.excused ? "x" : args.done ? "1" : "0";
  const key = String(args.habitId);

  const existing = (await loadMonthRollup(month)) ?? {
    v: 1 as const,
    month,
    days: {},
    marks: {},
  };

  const nextMarksStr = setMarkAtDay(
    existing.marks[key] ?? emptyMonthMarks(y, m - 1),
    d,
    daysInMonth,
    mark,
  );

  const updated: MonthRollupDoc = {
    v: 1,
    month,
    days: existing.days ?? {},
    marks: {
      ...(existing.marks ?? {}),
      [key]: nextMarksStr,
    },
  };

  await Storage.setItem(
    `${LOCAL_MONTH_PREFIX}${month}`,
    JSON.stringify(updated),
  ).catch(() => {});

  const user = getCurrentFirebaseUser();
  const db = getFirestoreDb();
  if (!user || !db) return;

  // Non-blocking single-field dot-notation merge (never overwrites other habits/devices)
  void setDoc(
    doc(db, "users", user.uid, "months", month),
    {
      v: 1,
      month,
      marks: { [key]: nextMarksStr },
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  ).catch(() => {});
}
