/**
 * Pure deterministic calculations for the Spiritual (Deen & Ramadan) module.
 * Zero I/O, zero side effects — easily unit-tested and safe across empty states.
 */

import { addCalendarDays } from "@/lib/dateUtils";
import { ADHKAR_CATALOG, PRAYERS_META, TASBIH_PHASES } from "./spiritualCatalog";
import { formatDayMonth } from "./prayerMath";
import type {
  AdhkarDayRecord,
  AdhkarPeriod,
  DailyPrayerRecord,
  FastDayStatus,
  FastingState,
  PrayerName,
  QuranState,
  RamadanState,
  TasbihState,
  ZakatState,
} from "./types";

// ─── Prayer Helpers ───────────────────────────────────────────

export function isPrayerDone(record: DailyPrayerRecord, prayer: PrayerName): boolean {
  const entry = record.prayers[prayer];
  if (!entry) return false;
  return entry.status === "jamaat" || entry.status === "on_time" || entry.status === "qaza";
}

export function countPrayersDone(record: DailyPrayerRecord): number {
  let count = 0;
  for (const p of PRAYERS_META) {
    if (isPrayerDone(record, p.key)) count++;
  }
  return count;
}

export function countQazaBacklog(records: DailyPrayerRecord[]): number {
  let missed = 0;
  for (const rec of records) {
    for (const p of PRAYERS_META) {
      const entry = rec.prayers[p.key];
      if (entry?.status === "missed") missed++;
    }
  }
  return missed;
}

export function computeTotalRakat(params: {
  prayer: PrayerName;
  sunnahBefore: boolean;
  isTravelling: boolean;
}): { fard: number; sunnah: number; total: number } {
  const meta = PRAYERS_META.find((p) => p.key === params.prayer) ?? PRAYERS_META[2];
  const fard = params.isTravelling && meta.canShorten ? meta.qasrRakat : meta.fardRakat;
  const sunnah = params.sunnahBefore ? meta.sunnahBeforeRakat : 0;
  return { fard, sunnah, total: fard + sunnah };
}

export function formatMinutesDuration(totalMinutes: number): string {
  const mins = Math.max(0, Math.round(totalMinutes));
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

// ─── Quran Calculations ───────────────────────────────────────

export interface QuranSevenDayBar {
  isoDate: string;
  label: string; // "Tue", ..., "Today"
  pages: number;
  metGoal: boolean;
}

const SHORT_WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function buildQuranSevenDayBars(
  quran: QuranState,
  todayDateIso: string,
): { bars: QuranSevenDayBar[]; totalPages: number } {
  const goal = Math.max(1, quran.dailyPageGoal || 9);
  const bars: QuranSevenDayBar[] = [];
  let totalPages = 0;

  for (let offset = -6; offset <= 0; offset++) {
    const iso = addCalendarDays(todayDateIso, offset);
    const [y, m, d] = iso.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    const pages = Math.max(0, Math.round(quran.pagesByDate[iso] ?? 0));
    totalPages += pages;
    bars.push({
      isoDate: iso,
      label: offset === 0 ? "Today" : SHORT_WD[dt.getDay()],
      pages,
      metGoal: pages >= goal,
    });
  }

  return { bars, totalPages };
}

export function computeKhatamEstimate(
  quran: QuranState,
  todayDateIso: string,
): {
  currentPage: number;
  pagesLeft: number;
  pct: number;
  finishIso: string;
  estimatedFinishLabel: string;
  dailyGoal: number;
} {
  const currentPage = Math.max(0, Math.min(604, Math.round(quran.currentPage || 0)));
  const pagesLeft = Math.max(0, 604 - currentPage);
  const pct = Math.round((currentPage / 604) * 1000) / 10;
  const dailyGoal = Math.max(1, quran.dailyPageGoal || 9);
  const daysNeeded = Math.ceil(pagesLeft / dailyGoal);
  const finishIso = addCalendarDays(todayDateIso, daysNeeded);

  return {
    currentPage,
    pagesLeft,
    pct,
    finishIso,
    estimatedFinishLabel: pagesLeft === 0 ? "Complete" : formatDayMonth(finishIso),
    dailyGoal,
  };
}

// ─── Tasbih Calculations ──────────────────────────────────────

export interface TasbihViewModel {
  total: number;
  phaseIndex: 0 | 1 | 2;
  phaseLabel: string;
  arabic: string;
  meaning: string;
  phaseCount: number;
  phaseMax: number;
  phaseCounts: [number, number, number];
  remainingTo100: number;
  isComplete: boolean;
}

export function computeTasbihView(state: TasbihState): TasbihViewModel {
  const t = Math.max(0, Math.floor(state.totalCount || 0));
  const clamped = Math.min(100, t);
  const phaseIndex: 0 | 1 | 2 = clamped < 33 ? 0 : clamped < 66 ? 1 : 2;
  const phase = TASBIH_PHASES[phaseIndex];
  const phaseCount = Math.min(phase.target, Math.max(0, clamped - phase.startAt));

  const c0 = Math.min(33, clamped);
  const c1 = Math.min(33, Math.max(0, clamped - 33));
  const c2 = Math.min(34, Math.max(0, clamped - 66));

  return {
    total: clamped,
    phaseIndex,
    phaseLabel: phase.label,
    arabic: phase.arabic,
    meaning: phase.meaning,
    phaseCount,
    phaseMax: phase.target,
    phaseCounts: [c0, c1, c2],
    remainingTo100: Math.max(0, 100 - clamped),
    isComplete: clamped >= 100,
  };
}

// ─── Adhkar Calculations ──────────────────────────────────────

export function getDefaultAdhkarPeriod(now: Date = new Date()): AdhkarPeriod {
  const h = now.getHours();
  if (h >= 4 && h < 13) return "morning";
  if (h >= 13 && h < 21) return "evening";
  return "sleep";
}

export function computeAdhkarSummary(
  record: AdhkarDayRecord,
  period: AdhkarPeriod,
): {
  doneCount: number;
  totalCount: number;
  pct: number;
  minutesLeft: number;
  activeItemId: string | null;
} {
  const items = ADHKAR_CATALOG[period];
  let doneCount = 0;
  let minutesLeft = 0;
  let activeItemId: string | null = null;

  for (const item of items) {
    const key = `${period}:${item.id}`;
    const current = record.counts[key] ?? 0;
    if (current >= item.target) {
      doneCount++;
    } else {
      if (activeItemId === null) activeItemId = item.id;
      const fracLeft = (item.target - current) / item.target;
      minutesLeft += item.estMinutes * fracLeft;
    }
  }

  return {
    doneCount,
    totalCount: items.length,
    pct: items.length ? Math.round((doneCount / items.length) * 100) : 0,
    minutesLeft: Math.ceil(minutesLeft),
    activeItemId,
  };
}

// ─── Fasting & Ramadan Calculations ───────────────────────────

export function computeMakeupFastsSummary(fasting: FastingState): {
  total: number;
  done: number;
  remaining: number;
  pct: number;
} {
  const total = Math.max(0, Math.round(fasting.makeupTotal || 0));
  const done = Math.max(0, Math.min(total, Math.round(fasting.makeupDone || 0)));
  const remaining = Math.max(0, total - done);
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  return { total, done, remaining, pct };
}

export function computeRamadanFastStats(fastDays: Record<number, FastDayStatus>): {
  kept: number;
  excused: number;
  missed: number;
  makeupNeeded: number;
} {
  let kept = 0;
  let excused = 0;
  let missed = 0;
  for (let day = 1; day <= 30; day++) {
    const status = fastDays[day] ?? 0;
    if (status === 1) kept++;
    else if (status === 2) excused++;
    else if (status === 3) missed++;
  }
  return { kept, excused, missed, makeupNeeded: excused + missed };
}

export function computeRamadanPlanProgress(
  completedStepKeys: Record<string, boolean>,
): { done: number; total: number; pct: number } {
  const total = 18;
  let done = 0;
  for (let w = 0; w < 6; w++) {
    for (let s = 0; s < 3; s++) {
      if (completedStepKeys[`${w}-${s}`]) done++;
    }
  }
  return { done, total, pct: Math.round((done / total) * 100) };
}

export function computeRamadanSummaryStats(
  ramadan: RamadanState,
  quran: QuranState,
  startIso: string,
): {
  fastsKept: number;
  taraweehNights: number;
  quranCompletions: number;
} {
  const fastStats = computeRamadanFastStats(ramadan.fastDays);
  const taraweehNights = Object.values(ramadan.taraweehByDate).filter((r) => r >= 2).length;
  const endIso = addCalendarDays(startIso, 30);
  const pagesInRamadan = Object.entries(quran.pagesByDate)
    .filter(([day]) => day >= startIso && day < endIso)
    .reduce((sum, [, pages]) => sum + pages, 0);
  // Thirty days of 20 pages is a full Quran, though the mushaf has 604
  const quranCompletions = Math.floor(pagesInRamadan / 600);

  return {
    fastsKept: fastStats.kept,
    taraweehNights,
    quranCompletions,
  };
}

// ─── Zakat & Fitrana Calculations (Exact Artifact Formula) ────

export function parseNumericInput(raw: string): number {
  const cleaned = String(raw || "").replace(/[^0-9.]/g, "");
  const n = parseFloat(cleaned);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

export function formatCurrencyAmount(symbol: string, amount: number): string {
  const rounded = Math.round(Math.max(0, amount));
  return `${symbol} ${rounded.toLocaleString("en-US")}`;
}

export interface ZakatCalculationResult {
  netWealth: number;
  silverRate: number;
  nisab: number;
  zakatDue: number;
  hasAnyAssetInput: boolean;
  status: "empty" | "no_silver_rate" | "below_nisab" | "due";
  headline: string;
  amountLabel: string;
  note: string;
  fitranaRate: number;
  fitranaTotal: number;
  fitranaLabel: string;
}

export function calculateZakatAndFitrana(zakat: ZakatState): ZakatCalculationResult {
  const sym = zakat.currencySymbol || "Rs";
  const cash = parseNumericInput(zakat.cashAndBank);
  const gold = parseNumericInput(zakat.goldAndSilver);
  const biz = parseNumericInput(zakat.businessStock);
  const debt = parseNumericInput(zakat.debtsOwed);
  const silverRate = parseNumericInput(zakat.silverPricePerGram);
  const hasAnyAssetInput = cash > 0 || gold > 0 || biz > 0 || debt > 0;

  const netWealth = Math.max(0, cash + gold + biz - debt);
  const nisab = silverRate > 0 ? silverRate * 612.36 : 0;
  const rawZakat = netWealth * 0.025;

  let status: ZakatCalculationResult["status"] = "empty";
  let headline = "Enter your savings below";
  let amountLabel = formatCurrencyAmount(sym, 0);
  let note = "Add your cash, gold, stock and debts to see what is due.";
  let zakatDue = 0;

  if (hasAnyAssetInput) {
    if (silverRate === 0) {
      status = "no_silver_rate";
      headline = "Zakat, if you are above nisab";
      zakatDue = Math.round(rawZakat);
      amountLabel = formatCurrencyAmount(sym, zakatDue);
      note = "Add today's silver price below to check nisab.";
    } else if (netWealth < nisab) {
      status = "below_nisab";
      headline = "No zakat due";
      zakatDue = 0;
      amountLabel = formatCurrencyAmount(sym, 0);
      note = `You have ${formatCurrencyAmount(sym, netWealth)}. Nisab today is ${formatCurrencyAmount(sym, nisab)}.`;
    } else {
      status = "due";
      headline = "Zakat due";
      zakatDue = Math.round(rawZakat);
      amountLabel = formatCurrencyAmount(sym, zakatDue);
      note = `You have ${formatCurrencyAmount(sym, netWealth)}. Nisab today is ${formatCurrencyAmount(sym, nisab)}.`;
    }
  }

  const people = Math.max(1, Math.round(zakat.fitranaPeople || 1));
  const fitranaRate = parseNumericInput(zakat.fitranaAmountPerPerson);
  const fitranaTotal = Math.round(fitranaRate * people);
  const fitranaLabel =
    fitranaRate > 0 ? formatCurrencyAmount(sym, fitranaTotal) : "Add the amount";

  return {
    netWealth,
    silverRate,
    nisab: Math.round(nisab),
    zakatDue,
    hasAnyAssetInput,
    status,
    headline,
    amountLabel,
    note,
    fitranaRate,
    fitranaTotal,
    fitranaLabel,
  };
}

