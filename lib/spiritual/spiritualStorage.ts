/**
 * Offline-first Spiritual / Deen & Ramadan Storage Layer.
 *
 * Architecture:
 * - Instant local persistence via `expo-sqlite/kv-store` (zero offline crashes or UI lag).
 * - Non-blocking background mirror to Firestore under `users/{uid}/spiritual_v2/*`
 *   (uses compact document partitioning: `settings`, `quran`, `tasbih`, `fasting`,
 *    `ramadan_plan`, `ramadan`, `zakat`, `prayers_{YYYY-MM}`, `adhkar_{YYYY-MM}`).
 * - ZERO dummy user data for brand-new users: every screen starts truly clean & empty!
 */

import Storage from "expo-sqlite/kv-store";
import { doc, getDoc, setDoc } from "firebase/firestore";

import { addCalendarDays, todayISO } from "@/lib/dateUtils";
import { getCurrentFirebaseUser, getFirestoreDb } from "@/lib/firebase";
import { CITIES_CATALOG, findCityById, surahForPage } from "./spiritualCatalog";
import { gregorianToHijri } from "./prayerMath";
import type {
  AdhkarDayRecord,
  AdhkarPeriod,
  DailyPrayerRecord,
  DeenSettings,
  FastDayStatus,
  FastingState,
  PrayerLogEntry,
  PrayerName,
  QuranBookmark,
  QuranState,
  RamadanMealSlot,
  RamadanPlanState,
  RamadanState,
  SpiritualBundle,
  TasbihState,
  ZakatState,
} from "./types";

const KEYS = {
  settings: "@detox_deen_settings_v2",
  prayersMap: "@detox_deen_prayers_map_v2", // Record<isoDate, DailyPrayerRecord>
  quran: "@detox_deen_quran_v2",
  tasbih: "@detox_deen_tasbih_v2",
  adhkarMap: "@detox_deen_adhkar_map_v2", // Record<isoDate, AdhkarDayRecord>
  fasting: "@detox_deen_fasting_v2",
  ramadanPlan: "@detox_deen_ramadan_plan_v2",
  ramadan: "@detox_deen_ramadan_v2",
  zakat: "@detox_deen_zakat_v2",
};

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await Storage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function writeJson<T>(key: string, value: T): Promise<void> {
  try {
    await Storage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage errors
  }
}

/**
 * Non-blocking Firestore background sync — never blocks UI on offline emulators.
 */
function syncSpiritualDocBackground(docId: string, data: Record<string, any>): void {
  const user = getCurrentFirebaseUser();
  const db = getFirestoreDb();
  if (!user || !db) return;
  try {
    const ref = doc(db, "users", user.uid, "spiritual_v2", docId);
    void setDoc(ref, JSON.parse(JSON.stringify(data)), { merge: true }).catch(() => {});
  } catch {
    // offline safe
  }
}

// ─── Clean Defaults (Zero Dummy Personal Progress!) ───────────

export function createDefaultDeenSettings(): DeenSettings {
  const defaultCity = CITIES_CATALOG[0]; // Karachi (user can change anytime in Settings/Qibla)
  return {
    muslimModeEnabled: true,
    cityId: defaultCity.id,
    lat: defaultCity.lat,
    lng: defaultCity.lng,
    timezoneOffsetHours: defaultCity.timezoneOffsetHours,
    calculationMethod: defaultCity.defaultMethod,
    asrJuristic: defaultCity.defaultAsr,
    adhanEnabled: true,
    beforeEndReminderEnabled: true,
    beforeEndMinutes: 30,
    quietPhoneEnabled: true,
    quietPhoneMinutes: 10,
    hijriOffsetDays: 0,
    ramadanModeEnabled: false,
    ramadanStartIso: null,
    excusedDaysEnabled: false,
    keepWorshipPrivate: true,
    travelModeEnabled: false,
    updatedAt: 0,
  };
}

export function createDefaultQuranState(): QuranState {
  return {
    currentPage: 0, // 0 => clean empty start ("Start reading from page 1")
    currentSurahNumber: 1,
    currentSurahName: "Al-Fatiha",
    currentSurahArabic: "الفاتحة",
    currentAyah: 1,
    dailyPageGoal: 9,
    khatamTargetIso: null,
    pagesByDate: {},
    memorisingSurah: "",
    memorisingDoneAyat: 0,
    memorisingTotalAyat: 0,
    alKahfReminderEnabled: true,
    alKahfDoneDates: [],
    bookmarks: [],
    updatedAt: 0,
  };
}

export function createDefaultTasbihState(date: string = todayISO()): TasbihState {
  return {
    date,
    totalCount: 0,
    lifetimeTotal: 0,
    completedDates: [],
    updatedAt: 0,
  };
}

export function createDefaultFastingState(): FastingState {
  return {
    makeupTotal: 0, // zero fake owed fasts for new user
    makeupDone: 0,
    plannedSunnahDates: [],
    completedFastDates: [],
    excusedFastDates: [],
    sehriMealNote: "",
    iftarMealNote: "",
    updatedAt: 0,
  };
}

export function createDefaultRamadanPlanState(todayIso: string = todayISO()): RamadanPlanState {
  const h = gregorianToHijri(todayIso);
  return {
    seasonYear: h.month > 9 ? h.year + 1 : h.year,
    completedStepKeys: {}, // 0 of 18 done for brand-new user
    updatedAt: 0,
  };
}

export function createDefaultRamadanState(todayIso: string = todayISO()): RamadanState {
  const h = gregorianToHijri(todayIso);
  return {
    seasonYear: h.month > 9 ? h.year + 1 : h.year,
    moonConfirmed: false,
    startDateIso: null,
    fastDays: {}, // clean empty 30-day grid
    dailyChecklists: {},
    waterByDate: {},
    sehriAlarmEnabled: true,
    sehriAlarmTime: "05:00",
    workoutTimeLabel: "9:15 PM",
    customMeals: [],
    taraweehTarget: 20,
    taraweehByDate: {},
    juzSlotsByDate: {},
    lastTenChecklists: {},
    itikafModeEnabled: false,
    duaList: [],
    eidChecklist: {},
    shawwalFastsDone: [false, false, false, false, false, false],
    updatedAt: 0,
  };
}

export function createDefaultZakatState(): ZakatState {
  return {
    currencySymbol: "Rs",
    cashAndBank: "",
    goldAndSilver: "",
    businessStock: "",
    debtsOwed: "",
    silverPricePerGram: "",
    fitranaPeople: 1,
    fitranaAmountPerPerson: "",
    fitranaPaid: false,
    updatedAt: 0,
  };
}

// ─── Settings ─────────────────────────────────────────────────

export async function getDeenSettings(): Promise<DeenSettings> {
  const stored = await readJson<Partial<DeenSettings> | null>(KEYS.settings, null);
  return { ...createDefaultDeenSettings(), ...(stored ?? {}) };
}

export async function updateDeenSettings(
  patch: Partial<DeenSettings>,
): Promise<DeenSettings> {
  const current = await getDeenSettings();
  const next: DeenSettings = {
    ...current,
    ...patch,
    updatedAt: Date.now(),
  };
  await writeJson(KEYS.settings, next);
  syncSpiritualDocBackground("settings", next);
  return next;
}

export async function selectDeenCity(cityId: string): Promise<DeenSettings> {
  const city = findCityById(cityId);
  return updateDeenSettings({
    cityId: city.id,
    customCityName: undefined,
    lat: city.lat,
    lng: city.lng,
    timezoneOffsetHours: city.timezoneOffsetHours,
    calculationMethod: city.defaultMethod,
    asrJuristic: city.defaultAsr,
  });
}

// ─── Daily Prayers ────────────────────────────────────────────

export async function getAllPrayerRecordsMap(): Promise<Record<string, DailyPrayerRecord>> {
  return readJson<Record<string, DailyPrayerRecord>>(KEYS.prayersMap, {});
}

export async function getDailyPrayerRecord(
  isoDate: string = todayISO(),
): Promise<DailyPrayerRecord> {
  const map = await getAllPrayerRecordsMap();
  return (
    map[isoDate] ?? {
      date: isoDate,
      prayers: {},
      updatedAt: 0,
    }
  );
}

export async function getRecentPrayerRecords(
  days: number = 60,
  todayDateIso: string = todayISO(),
): Promise<DailyPrayerRecord[]> {
  const map = await getAllPrayerRecordsMap();
  const cutoff = addCalendarDays(todayDateIso, -days);
  return Object.values(map)
    .filter((r) => r.date >= cutoff)
    .sort((a, b) => b.date.localeCompare(a.date));
}

export async function savePrayerLogEntry(
  isoDate: string,
  entry: PrayerLogEntry,
): Promise<DailyPrayerRecord> {
  const map = await getAllPrayerRecordsMap();
  const existing = map[isoDate] ?? { date: isoDate, prayers: {}, updatedAt: 0 };
  const next: DailyPrayerRecord = {
    date: isoDate,
    prayers: {
      ...existing.prayers,
      [entry.prayer]: entry,
    },
    updatedAt: Date.now(),
  };
  map[isoDate] = next;
  await writeJson(KEYS.prayersMap, map);

  // Compact monthly bucket doc in Firestore
  const monthBucket = isoDate.slice(0, 7);
  syncSpiritualDocBackground(`prayers_${monthBucket}`, {
    [isoDate]: next,
    updatedAt: Date.now(),
  });
  return next;
}

export async function removePrayerLogEntry(
  isoDate: string,
  prayer: PrayerName,
): Promise<DailyPrayerRecord> {
  const map = await getAllPrayerRecordsMap();
  const existing = map[isoDate] ?? { date: isoDate, prayers: {}, updatedAt: 0 };
  const nextPrayers = { ...existing.prayers };
  delete nextPrayers[prayer];
  const next: DailyPrayerRecord = {
    date: isoDate,
    prayers: nextPrayers,
    updatedAt: Date.now(),
  };
  map[isoDate] = next;
  await writeJson(KEYS.prayersMap, map);

  const monthBucket = isoDate.slice(0, 7);
  syncSpiritualDocBackground(`prayers_${monthBucket}`, {
    [isoDate]: next,
    updatedAt: Date.now(),
  });
  return next;
}

// ─── Quran ────────────────────────────────────────────────────

export async function getQuranState(): Promise<QuranState> {
  const stored = await readJson<Partial<QuranState> | null>(KEYS.quran, null);
  return { ...createDefaultQuranState(), ...(stored ?? {}) };
}

export async function updateQuranState(patch: Partial<QuranState>): Promise<QuranState> {
  const current = await getQuranState();
  const next: QuranState = {
    ...current,
    ...patch,
    updatedAt: Date.now(),
  };
  await writeJson(KEYS.quran, next);
  syncSpiritualDocBackground("quran", next);
  return next;
}

export async function logQuranPages(
  pagesAdded: number,
  isoDate: string = todayISO(),
): Promise<QuranState> {
  const current = await getQuranState();
  const delta = Math.round(pagesAdded);
  const prevToday = current.pagesByDate[isoDate] ?? 0;
  const nextToday = Math.max(0, prevToday + delta);
  const nextPage = Math.max(0, Math.min(604, (current.currentPage || 0) + delta));
  const surah = surahForPage(Math.max(1, nextPage));

  return updateQuranState({
    currentPage: nextPage,
    currentSurahNumber: surah.number,
    currentSurahName: surah.name,
    currentSurahArabic: surah.arabic,
    pagesByDate: {
      ...current.pagesByDate,
      [isoDate]: nextToday,
    },
  });
}

export async function addQuranBookmark(
  bookmark: Omit<QuranBookmark, "id" | "createdAt">,
): Promise<QuranState> {
  const current = await getQuranState();
  const entry: QuranBookmark = {
    ...bookmark,
    id: makeId("qbm"),
    createdAt: Date.now(),
  };
  return updateQuranState({
    bookmarks: [entry, ...current.bookmarks].slice(0, 50),
  });
}

export async function removeQuranBookmark(bookmarkId: string): Promise<QuranState> {
  const current = await getQuranState();
  return updateQuranState({
    bookmarks: current.bookmarks.filter((b) => b.id !== bookmarkId),
  });
}

// ─── Tasbih ───────────────────────────────────────────────────

export async function getTasbihState(isoDate: string = todayISO()): Promise<TasbihState> {
  const stored = await readJson<Partial<TasbihState> | null>(KEYS.tasbih, null);
  const base = createDefaultTasbihState(isoDate);
  if (!stored) return base;
  // Daily counter resets gracefully on a new local day while preserving lifetimeTotal & completedDates
  if (stored.date !== isoDate) {
    return {
      ...base,
      lifetimeTotal: stored.lifetimeTotal ?? 0,
      completedDates: stored.completedDates ?? [],
      date: isoDate,
      totalCount: 0,
    };
  }
  return { ...base, ...stored };
}

export async function setTasbihCount(
  nextCount: number,
  isoDate: string = todayISO(),
): Promise<TasbihState> {
  const current = await getTasbihState(isoDate);
  const clamped = Math.max(0, Math.min(100, Math.round(nextCount)));
  const diff = clamped - current.totalCount;
  const completedDates = new Set(current.completedDates);
  if (clamped >= 100) completedDates.add(isoDate);

  const next: TasbihState = {
    date: isoDate,
    totalCount: clamped,
    lifetimeTotal: Math.max(0, current.lifetimeTotal + (diff > 0 ? diff : 0)),
    completedDates: Array.from(completedDates),
    updatedAt: Date.now(),
  };
  await writeJson(KEYS.tasbih, next);
  syncSpiritualDocBackground("tasbih", next);
  return next;
}

// ─── Adhkar ───────────────────────────────────────────────────

export async function getAllAdhkarMap(): Promise<Record<string, AdhkarDayRecord>> {
  return readJson<Record<string, AdhkarDayRecord>>(KEYS.adhkarMap, {});
}

export async function getAdhkarForDate(
  isoDate: string = todayISO(),
): Promise<AdhkarDayRecord> {
  const map = await getAllAdhkarMap();
  return map[isoDate] ?? { date: isoDate, counts: {}, updatedAt: 0 };
}

export async function incrementAdhkarItem(
  period: AdhkarPeriod,
  itemId: string,
  target: number,
  isoDate: string = todayISO(),
): Promise<AdhkarDayRecord> {
  const map = await getAllAdhkarMap();
  const existing = map[isoDate] ?? { date: isoDate, counts: {}, updatedAt: 0 };
  const key = `${period}:${itemId}`;
  const prev = existing.counts[key] ?? 0;
  const nextVal = Math.min(target, prev + 1);

  const next: AdhkarDayRecord = {
    date: isoDate,
    counts: { ...existing.counts, [key]: nextVal },
    updatedAt: Date.now(),
  };
  map[isoDate] = next;
  await writeJson(KEYS.adhkarMap, map);
  syncSpiritualDocBackground(`adhkar_${isoDate.slice(0, 7)}`, {
    [isoDate]: next,
    updatedAt: Date.now(),
  });
  return next;
}

export async function toggleAdhkarItemComplete(
  period: AdhkarPeriod,
  itemId: string,
  target: number,
  isoDate: string = todayISO(),
): Promise<AdhkarDayRecord> {
  const map = await getAllAdhkarMap();
  const existing = map[isoDate] ?? { date: isoDate, counts: {}, updatedAt: 0 };
  const key = `${period}:${itemId}`;
  const prev = existing.counts[key] ?? 0;
  const nextVal = prev >= target ? 0 : target;

  const next: AdhkarDayRecord = {
    date: isoDate,
    counts: { ...existing.counts, [key]: nextVal },
    updatedAt: Date.now(),
  };
  map[isoDate] = next;
  await writeJson(KEYS.adhkarMap, map);
  syncSpiritualDocBackground(`adhkar_${isoDate.slice(0, 7)}`, {
    [isoDate]: next,
    updatedAt: Date.now(),
  });
  return next;
}

// ─── Fasting ──────────────────────────────────────────────────

export async function getFastingState(): Promise<FastingState> {
  const stored = await readJson<Partial<FastingState> | null>(KEYS.fasting, null);
  return { ...createDefaultFastingState(), ...(stored ?? {}) };
}

export async function updateFastingState(
  patch: Partial<FastingState>,
): Promise<FastingState> {
  const current = await getFastingState();
  const next: FastingState = {
    ...current,
    ...patch,
    updatedAt: Date.now(),
  };
  await writeJson(KEYS.fasting, next);
  syncSpiritualDocBackground("fasting", next);
  return next;
}

export async function togglePlannedFastDate(isoDate: string): Promise<FastingState> {
  const current = await getFastingState();
  const set = new Set(current.plannedSunnahDates);
  if (set.has(isoDate)) set.delete(isoDate);
  else set.add(isoDate);
  return updateFastingState({ plannedSunnahDates: Array.from(set) });
}

export async function toggleExcusedFastDate(isoDate: string): Promise<FastingState> {
  const current = await getFastingState();
  const set = new Set(current.excusedFastDates);
  if (set.has(isoDate)) set.delete(isoDate);
  else set.add(isoDate);
  return updateFastingState({ excusedFastDates: Array.from(set) });
}

// ─── Ramadan 6-Week Plan ──────────────────────────────────────

export async function getRamadanPlanState(
  todayIso: string = todayISO(),
): Promise<RamadanPlanState> {
  const stored = await readJson<Partial<RamadanPlanState> | null>(KEYS.ramadanPlan, null);
  return { ...createDefaultRamadanPlanState(todayIso), ...(stored ?? {}) };
}

export async function toggleRamadanPlanStep(
  weekIdx: number,
  stepIdx: number,
): Promise<RamadanPlanState> {
  const current = await getRamadanPlanState();
  const key = `${weekIdx}-${stepIdx}`;
  const nextMap = { ...current.completedStepKeys, [key]: !current.completedStepKeys[key] };
  const next: RamadanPlanState = {
    ...current,
    completedStepKeys: nextMap,
    updatedAt: Date.now(),
  };
  await writeJson(KEYS.ramadanPlan, next);
  syncSpiritualDocBackground("ramadan_plan", next);
  return next;
}

// ─── Ramadan Mode State ───────────────────────────────────────

export async function getRamadanState(todayIso: string = todayISO()): Promise<RamadanState> {
  const stored = await readJson<Partial<RamadanState> | null>(KEYS.ramadan, null);
  return { ...createDefaultRamadanState(todayIso), ...(stored ?? {}) };
}

export async function updateRamadanState(
  patch: Partial<RamadanState>,
): Promise<RamadanState> {
  const current = await getRamadanState();
  const next: RamadanState = {
    ...current,
    ...patch,
    updatedAt: Date.now(),
  };
  await writeJson(KEYS.ramadan, next);
  syncSpiritualDocBackground("ramadan", next);
  return next;
}

export async function cycleRamadanFastDay(dayNumber: number): Promise<RamadanState> {
  const current = await getRamadanState();
  const prev: FastDayStatus = current.fastDays[dayNumber] ?? 0;
  // Unmarked (0) -> Kept (1) -> Excused (2) -> Missed (3) -> Kept (1)
  const nextStatus: FastDayStatus = prev === 0 ? 1 : (((prev % 3) + 1) as FastDayStatus);
  return updateRamadanState({
    fastDays: { ...current.fastDays, [dayNumber]: nextStatus },
  });
}

export async function toggleRamadanChecklistItem(
  itemIndex: number,
  isoDate: string = todayISO(),
): Promise<RamadanState> {
  const current = await getRamadanState(isoDate);
  const dayMap = { ...(current.dailyChecklists[isoDate] ?? {}) };
  dayMap[itemIndex] = !dayMap[itemIndex];
  return updateRamadanState({
    dailyChecklists: { ...current.dailyChecklists, [isoDate]: dayMap },
  });
}

export async function setRamadanWaterGlasses(
  glasses: number,
  isoDate: string = todayISO(),
): Promise<RamadanState> {
  const current = await getRamadanState(isoDate);
  const clamped = Math.max(0, Math.min(8, Math.round(glasses)));
  return updateRamadanState({
    waterByDate: { ...current.waterByDate, [isoDate]: clamped },
  });
}

export async function setRamadanTaraweeh(
  rakat: number,
  isoDate: string = todayISO(),
): Promise<RamadanState> {
  const current = await getRamadanState(isoDate);
  const clamped = Math.max(0, Math.min(current.taraweehTarget, Math.round(rakat)));
  return updateRamadanState({
    taraweehByDate: { ...current.taraweehByDate, [isoDate]: clamped },
  });
}

export async function toggleRamadanJuzSlot(
  slotIdx: number,
  isoDate: string = todayISO(),
): Promise<RamadanState> {
  const current = await getRamadanState(isoDate);
  const prev = current.juzSlotsByDate[isoDate] ?? [false, false, false, false, false];
  const nextSlots = [...prev];
  nextSlots[slotIdx] = !nextSlots[slotIdx];
  return updateRamadanState({
    juzSlotsByDate: { ...current.juzSlotsByDate, [isoDate]: nextSlots },
  });
}

export async function toggleLastTenItem(
  night: number,
  itemIndex: number,
): Promise<RamadanState> {
  const current = await getRamadanState();
  const key = `${night}-${itemIndex}`;
  return updateRamadanState({
    lastTenChecklists: {
      ...current.lastTenChecklists,
      [key]: !current.lastTenChecklists[key],
    },
  });
}

export async function toggleEidChecklistItem(itemIndex: number): Promise<RamadanState> {
  const current = await getRamadanState();
  return updateRamadanState({
    eidChecklist: {
      ...current.eidChecklist,
      [itemIndex]: !current.eidChecklist[itemIndex],
    },
  });
}

export async function toggleShawwalFastSlot(slotIdx: number): Promise<RamadanState> {
  const current = await getRamadanState();
  const next = [...(current.shawwalFastsDone ?? [false, false, false, false, false, false])];
  next[slotIdx] = !next[slotIdx];
  return updateRamadanState({ shawwalFastsDone: next });
}

export async function saveRamadanMeals(meals: RamadanMealSlot[]): Promise<RamadanState> {
  return updateRamadanState({ customMeals: meals });
}

// ─── Zakat & Fitrana ──────────────────────────────────────────

export async function getZakatState(): Promise<ZakatState> {
  const stored = await readJson<Partial<ZakatState> | null>(KEYS.zakat, null);
  return { ...createDefaultZakatState(), ...(stored ?? {}) };
}

export async function updateZakatState(patch: Partial<ZakatState>): Promise<ZakatState> {
  const current = await getZakatState();
  const next: ZakatState = {
    ...current,
    ...patch,
    updatedAt: Date.now(),
  };
  await writeJson(KEYS.zakat, next);
  syncSpiritualDocBackground("zakat", next);
  return next;
}

// ─── Full Bundle Loader & Cloud Hydration ─────────────────────

export async function loadSpiritualBundle(
  isoDate: string = todayISO(),
): Promise<SpiritualBundle> {
  const [
    settings,
    todayPrayers,
    recentPrayerRecords,
    quran,
    tasbih,
    adhkarToday,
    fasting,
    ramadanPlan,
    ramadan,
    zakat,
  ] = await Promise.all([
    getDeenSettings(),
    getDailyPrayerRecord(isoDate),
    getRecentPrayerRecords(90, isoDate),
    getQuranState(),
    getTasbihState(isoDate),
    getAdhkarForDate(isoDate),
    getFastingState(),
    getRamadanPlanState(isoDate),
    getRamadanState(isoDate),
    getZakatState(),
  ]);

  return {
    settings,
    todayPrayers,
    recentPrayerRecords,
    quran,
    tasbih,
    adhkarToday,
    fasting,
    ramadanPlan,
    ramadan,
    zakat,
  };
}

/**
 * Optional one-shot background cloud pull if local device is fresh (e.g. reinstalled / new phone).
 * Never throws when offline.
 */
export async function hydrateSpiritualFromCloudIfEmpty(): Promise<void> {
  const user = getCurrentFirebaseUser();
  const db = getFirestoreDb();
  if (!user || !db) return;

  try {
    const localSettings = await readJson<DeenSettings | null>(KEYS.settings, null);
    if (localSettings && localSettings.updatedAt > 0) return;

    const docNames = ["settings", "quran", "tasbih", "fasting", "ramadan_plan", "ramadan", "zakat"] as const;
    const keyMap: Record<(typeof docNames)[number], string> = {
      settings: KEYS.settings,
      quran: KEYS.quran,
      tasbih: KEYS.tasbih,
      fasting: KEYS.fasting,
      ramadan_plan: KEYS.ramadanPlan,
      ramadan: KEYS.ramadan,
      zakat: KEYS.zakat,
    };

    await Promise.all(
      docNames.map(async (name) => {
        const snap = await getDoc(doc(db, "users", user.uid, "spiritual_v2", name));
        if (snap.exists()) {
          await writeJson(keyMap[name], snap.data());
        }
      }),
    );
  } catch {
    // offline safe
  }
}

// ─── Achievement & Life Hub Live Stats Bridge ─────────────────

export interface SpiritualAchievementMetrics {
  fajrDays: number;
  allFivePrayerDays: number;
  anyPrayerDays: number;
  quranDays: number;
  tasbihDays: number;
  adhkarDays: number;
  alKahfFridays: number;
  tahajjudNights: number;
  sadaqahDays: number;
  fastingDays: number;
  todayScore0to100: number;
}

export async function computeSpiritualAchievementMetrics(
  todayDateIso: string = todayISO(),
): Promise<SpiritualAchievementMetrics> {
  const [prayersMap, quran, tasbih, adhkarMap, fasting, ramadan] = await Promise.all([
    getAllPrayerRecordsMap(),
    getQuranState(),
    getTasbihState(todayDateIso),
    getAllAdhkarMap(),
    getFastingState(),
    getRamadanState(todayDateIso),
  ]);

  let fajrDays = 0;
  let allFivePrayerDays = 0;
  let anyPrayerDays = 0;

  for (const rec of Object.values(prayersMap)) {
    const prayed = (["fajr", "dhuhr", "asr", "maghrib", "isha"] as PrayerName[]).filter((p) => {
      const st = rec.prayers[p]?.status;
      return st === "jamaat" || st === "on_time" || st === "qaza";
    });
    if (prayed.includes("fajr")) fajrDays++;
    if (prayed.length === 5) allFivePrayerDays++;
    if (prayed.length > 0) anyPrayerDays++;
  }

  const quranDays = Object.values(quran.pagesByDate).filter((p) => p > 0).length;
  const tasbihDays = tasbih.completedDates.length + (tasbih.totalCount > 0 && !tasbih.completedDates.includes(todayDateIso) ? 1 : 0);
  const adhkarDays = Object.values(adhkarMap).filter((rec) =>
    Object.values(rec.counts).some((c) => c > 0),
  ).length;
  const alKahfFridays = quran.alKahfDoneDates.length;

  const tahajjudNights = Object.entries(ramadan.lastTenChecklists).filter(
    ([k, v]) => v && k.endsWith("-1"),
  ).length;

  const sadaqahDays =
    Object.values(ramadan.dailyChecklists).filter((c) => c[3]).length +
    Object.entries(ramadan.lastTenChecklists).filter(([k, v]) => v && k.endsWith("-4")).length;

  const ramadanKept = Object.values(ramadan.fastDays).filter((s) => s === 1).length;
  const shawwalKept = (ramadan.shawwalFastsDone ?? []).filter(Boolean).length;
  const fastingDays =
    fasting.completedFastDates.length + fasting.makeupDone + ramadanKept + shawwalKept;

  // Today's composite spiritual score (0..100) for Life Hub
  const todayRec = prayersMap[todayDateIso];
  const todayPrayersDone = todayRec
    ? (["fajr", "dhuhr", "asr", "maghrib", "isha"] as PrayerName[]).filter((p) => {
        const st = todayRec.prayers[p]?.status;
        return st === "jamaat" || st === "on_time" || st === "qaza";
      }).length
    : 0;
  const quranTodayPct = Math.min(1, (quran.pagesByDate[todayDateIso] ?? 0) / Math.max(1, quran.dailyPageGoal || 9));
  const tasbihPct = Math.min(1, tasbih.totalCount / 100);
  const adhkarRec = adhkarMap[todayDateIso];
  const adhkarDone = adhkarRec ? Object.values(adhkarRec.counts).filter((c) => c > 0).length : 0;
  const adhkarPct = Math.min(1, adhkarDone / 5);

  const todayScore0to100 = Math.round(
    (todayPrayersDone / 5) * 60 + quranTodayPct * 15 + adhkarPct * 15 + tasbihPct * 10,
  );

  return {
    fajrDays,
    allFivePrayerDays,
    anyPrayerDays,
    quranDays,
    tasbihDays,
    adhkarDays,
    alKahfFridays,
    tahajjudNights,
    sadaqahDays,
    fastingDays,
    todayScore0to100,
  };
}

