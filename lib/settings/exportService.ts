/**
 * Real Data Export Engine (PDF Report via `expo-print` + `expo-sharing`, or CSV Spreadsheet via `Share`).
 * Respects selected modules & date range (`30d` | `3m` | `all`), works completely offline.
 */

import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { Share } from "react-native";

import { addCalendarDays, todayISO } from "@/lib/dateUtils";
import {
  getAllHabits,
  getGlobalLongestStreak,
  getGlobalStreak,
  getRecentDailyEntries,
  getUrgeSessions,
} from "@/lib/firestoreDatabase";
import {
  getAllMeals,
  getAllWeightLogs,
  getAllWorkouts,
} from "@/lib/health/healthStorage";
import {
  getAllPrayerRecordsMap,
  getFastingState,
  getQuranState,
} from "@/lib/spiritual/spiritualStorage";
import {
  getLocalUrgeSessions,
  mergeUrgeSessions,
} from "@/lib/urgeSupportService";
import type { ExportSelection } from "./types";

function getCutoffIso(range: ExportSelection["range"], today: string): string {
  if (range === "30d") return addCalendarDays(today, -30);
  if (range === "3m") return addCalendarDays(today, -90);
  return "2000-01-01";
}

function escapeHtml(raw: string): string {
  return String(raw)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export async function generateAndShareExport(
  selection: ExportSelection,
): Promise<{ success: boolean; message: string }> {
  const today = todayISO();
  const cutoff = getCutoffIso(selection.range, today);
  const rangeLabel =
    selection.range === "30d"
      ? "Last 30 days"
      : selection.range === "3m"
        ? "Last 3 months"
        : "All time";

  const sectionsHtml: string[] = [];
  const csvLines: string[] = [
    `Detox App Export,${rangeLabel},Generated ${today}`,
    "",
  ];

  // 1. Habits & streaks
  if (selection.habits) {
    const [streak, best, habits, entries] = await Promise.all([
      getGlobalStreak().catch(() => 0),
      getGlobalLongestStreak().catch(() => 0),
      getAllHabits().catch(() => []),
      getRecentDailyEntries(120).catch(() => []),
    ]);
    const filtered = entries.filter((e) => e.date >= cutoff);
    sectionsHtml.push(`
      <h2>Habits & Streaks</h2>
      <p>Current streak: <b>${streak} days</b> &middot; Best streak: <b>${best} days</b> &middot; Active habits: <b>${habits.filter((h) => !h.archived).length}</b></p>
      <table>
        <tr><th>Date</th><th>Place</th><th>Completed</th><th>Rate</th></tr>
        ${
          filtered.length === 0
            ? `<tr><td colspan="4">No habit entries recorded in this range.</td></tr>`
            : filtered
                .slice(0, 60)
                .map(
                  (e) =>
                    `<tr><td>${escapeHtml(e.date)}</td><td>${escapeHtml(e.mode)}</td><td>${e.checkedHabits}/${e.totalHabits}</td><td>${e.completionPercentage}%</td></tr>`,
                )
                .join("")
        }
      </table>
    `);
    csvLines.push("HABITS AND STREAKS", "Date,Place,Completed,Total,Percent");
    for (const e of filtered) {
      csvLines.push(`${e.date},${e.mode},${e.checkedHabits},${e.totalHabits},${e.completionPercentage}%`);
    }
    csvLines.push("");
  }

  // 2. Prayers, Quran & fasts
  if (selection.deen) {
    const [prayersMap, quran, fasting] = await Promise.all([
      getAllPrayerRecordsMap().catch(() => ({})),
      getQuranState().catch(() => null),
      getFastingState().catch(() => null),
    ]);
    const prayerRows = Object.values(prayersMap)
      .filter((r) => r.date >= cutoff)
      .sort((a, b) => b.date.localeCompare(a.date));

    sectionsHtml.push(`
      <h2>Prayers, Quran & Fasts</h2>
      <p>Quran current page: <b>${quran?.currentPage ?? 0}/604</b> &middot; Make-up fasts done: <b>${fasting?.makeupDone ?? 0}/${fasting?.makeupTotal ?? 0}</b></p>
      <table>
        <tr><th>Date</th><th>Prayers Logged</th></tr>
        ${
          prayerRows.length === 0
            ? `<tr><td colspan="2">No prayer records in this range.</td></tr>`
            : prayerRows
                .slice(0, 60)
                .map((r) => {
                  const list = Object.entries(r.prayers)
                    .map(([k, v]) => `${k}: ${v?.status ?? ""}`)
                    .join(", ");
                  return `<tr><td>${escapeHtml(r.date)}</td><td>${escapeHtml(list || "—")}</td></tr>`;
                })
                .join("")
        }
      </table>
    `);
    csvLines.push("PRAYERS QURAN AND FASTS", "Date,Prayers");
    for (const r of prayerRows) {
      const list = Object.entries(r.prayers)
        .map(([k, v]) => `${k}:${v?.status ?? ""}`)
        .join(" | ");
      csvLines.push(`${r.date},"${list}"`);
    }
    csvLines.push("");
  }

  // 3. Meals & weight
  if (selection.diet) {
    const [meals, weights] = await Promise.all([
      getAllMeals().catch(() => []),
      getAllWeightLogs().catch(() => []),
    ]);
    const fMeals = meals.filter((m) => m.localDate >= cutoff);
    const fWeights = weights.filter((w) => w.localDate >= cutoff);
    sectionsHtml.push(`
      <h2>Meals & Weight</h2>
      <p>Meals logged: <b>${fMeals.length}</b> &middot; Weigh-ins: <b>${fWeights.length}</b></p>
      <table>
        <tr><th>Date</th><th>Meal</th><th>Calories</th><th>Protein</th></tr>
        ${
          fMeals.length === 0
            ? `<tr><td colspan="4">No meals logged in this range.</td></tr>`
            : fMeals
                .slice(0, 60)
                .map(
                  (m) =>
                    `<tr><td>${escapeHtml(m.localDate)}</td><td>${escapeHtml(m.title)}</td><td>${Math.round(m.kcal)} kcal</td><td>${Math.round(m.proteinG)} g</td></tr>`,
                )
                .join("")
        }
      </table>
    `);
    csvLines.push("MEALS AND WEIGHT", "Date,Meal,Calories,ProteinG");
    for (const m of fMeals) {
      csvLines.push(`${m.localDate},"${m.title.replace(/"/g, '""')}",${Math.round(m.kcal)},${Math.round(m.proteinG)}`);
    }
    csvLines.push("");
  }

  // 4. Workouts
  if (selection.workouts) {
    const workouts = await getAllWorkouts().catch(() => []);
    const fWorkouts = workouts.filter((w) => w.localDate >= cutoff);
    sectionsHtml.push(`
      <h2>Workouts</h2>
      <table>
        <tr><th>Date</th><th>Type</th><th>Minutes</th><th>Est. Calories</th></tr>
        ${
          fWorkouts.length === 0
            ? `<tr><td colspan="4">No workouts logged in this range.</td></tr>`
            : fWorkouts
                .slice(0, 60)
                .map(
                  (w) =>
                    `<tr><td>${escapeHtml(w.localDate)}</td><td>${escapeHtml(w.type)}</td><td>${w.minutes} min</td><td>${Math.round(w.kcal)} kcal</td></tr>`,
                )
                .join("")
        }
      </table>
    `);
    csvLines.push("WORKOUTS", "Date,Type,Minutes,Calories");
    for (const w of fWorkouts) {
      csvLines.push(`${w.localDate},${w.type},${w.minutes},${Math.round(w.kcal)}`);
    }
    csvLines.push("");
  }

  // 5. Urges & slips (off by default — private)
  if (selection.urges) {
    const [remoteU, localU] = await Promise.all([
      getUrgeSessions(120).catch(() => []),
      getLocalUrgeSessions().catch(() => []),
    ]);
    const merged = mergeUrgeSessions(remoteU, localU).filter(
      (u) => (u.startedAt || "").slice(0, 10) >= cutoff,
    );
    sectionsHtml.push(`
      <h2>Urges & Slips (Private)</h2>
      <table>
        <tr><th>Date</th><th>Status</th><th>Intensity</th><th>Duration</th></tr>
        ${
          merged.length === 0
            ? `<tr><td colspan="4">No urge sessions in this range.</td></tr>`
            : merged
                .slice(0, 60)
                .map(
                  (u) =>
                    `<tr><td>${escapeHtml((u.startedAt || "").slice(0, 10))}</td><td>${escapeHtml(u.status)}</td><td>${u.startIntensity} &rarr; ${u.endIntensity}</td><td>${Math.round((u.durationSeconds || 0) / 60)} min</td></tr>`,
                )
                .join("")
        }
      </table>
    `);
    csvLines.push("URGES AND SLIPS", "Date,Status,StartIntensity,EndIntensity,Minutes");
    for (const u of merged) {
      csvLines.push(
        `${(u.startedAt || "").slice(0, 10)},${u.status},${u.startIntensity},${u.endIntensity},${Math.round((u.durationSeconds || 0) / 60)}`,
      );
    }
    csvLines.push("");
  }

  if (selection.format === "csv") {
    const csvText = csvLines.join("\n");
    await Share.share({
      title: `Detox Export (${rangeLabel})`,
      message: csvText,
    });
    return { success: true, message: "Spreadsheet data ready to save or share." };
  }

  // Generate clean PDF report via expo-print + expo-sharing
  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #121826; padding: 28px; }
          h1 { font-size: 24px; margin-bottom: 4px; color: #4F3FF0; }
          h2 { font-size: 16px; margin-top: 24px; margin-bottom: 8px; border-bottom: 1px solid #EEF0F7; padding-bottom: 4px; }
          p { font-size: 13px; color: #4B5568; margin: 4px 0 10px; }
          table { width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 12px; }
          th, td { text-align: left; padding: 7px 8px; border-bottom: 1px solid #EEF0F7; }
          th { background: #F1F3F8; font-weight: 700; }
        </style>
      </head>
      <body>
        <h1>Detox — Personal Report</h1>
        <p>${escapeHtml(rangeLabel)} &middot; Generated ${escapeHtml(today)}</p>
        ${sectionsHtml.join("")}
      </body>
    </html>
  `;

  const { uri } = await Print.printToFileAsync({ html });
  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(uri, {
      mimeType: "application/pdf",
      dialogTitle: "Save or send your Detox PDF report",
    });
  } else {
    await Share.share({ url: uri, message: `Detox Report (${rangeLabel})` });
  }
  return { success: true, message: "PDF report created." };
}

