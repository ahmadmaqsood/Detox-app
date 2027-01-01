/**
 * Offline-first Spiritual / Deen & Ramadan Storage Layer.
 *
 * Architecture:
 * - Instant local persistence via `expo-sqlite/kv-store` (zero offline crashes or UI lag).
 * - Non-blocking background mirror to Firestore under `users/{uid}/spiritual_v2/*`
 *   once the account's cloud copy has reached this phone (compact document partitioning: `settings`, `quran`, `tasbih`, `fasting`,
 *    `ramadan_plan`, `ramadan`, `zakat`, `prayers_{YYYY-MM}`, `adhkar_{YYYY-MM}`).
 * - ZERO dummy user data for brand-new users: every screen starts truly clean & empty!
 */

import Storage from "@/lib/userScopedStorage";
import { collection, deleteField, doc, getDocsFromServer, onSnapshot, setDoc } from "firebase/firestore";

import { addCalendarDays, todayISO } from "@/lib/dateUtils";
import { getCurrentFirebaseUser, getFirestoreDb } from "@/lib/firebase";
import { ADHKAR_CATALOG, CITIES_CATALOG, findCityById, PRAYERS_META, surahForPage } from "./spiritualCatalog";
import { computeRamadanFastStats } from "./spiritualCalculations";
import { gregorianToHijri, ramadanSeasonYear } from "./prayerMath";
import type {
  AdhkarDayRecord,
  AdhkarPeriod,
  DailyPrayerRecord,
  DeenSettings,
  FastDayStatus,
  FastingState,
  FidyaRecord,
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

/** Fails when the storage can't be read: an unreadable list saved over would be lost. */
async function readJson<T>(key: string, fallback: T): Promise<T> {
  const raw = await Storage.getItem(key).catch(() => Storage.getItem(key));
  if (!raw) return fallback;
  try {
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

type AnyDoc = Record<string, any>;

let queue: Promise<unknown> = Promise.resolve();

/** Changes run one after another, so quick taps never overwrite each other. */
function inOrder<T>(work: () => Promise<T>): Promise<T> {
  const run = queue.then(work, work);
  queue = run.catch(() => {});
  return run;
}

/** Reads what is saved, applies `next` and saves it. */
function change<T extends AnyDoc>(
  key: string,
  docId: string,
  load: () => Promise<T>,
  next: (current: T) => Partial<T>,
): Promise<T> {
  return inOrder(async () => {
    await noteIfFresh(key);
    const current = await load();
    const value = { ...current, ...next(current), updatedAt: Date.now() } as T;
    await writeJson(key, value);
    await sendToCloud(docId, value);
    return value;
  });
}

/** Same for the maps that keep one record per day and one cloud document per month. */
function changeDay<T extends AnyDoc>(
  key: string,
  bucket: string,
  isoDate: string,
  empty: T,
  next: (current: T) => Partial<T>,
  removed?: AnyDoc,
): Promise<T> {
  return inOrder(async () => {
    await noteIfFresh(key);
    const map = await readJson<Record<string, T>>(key, {});
    const current = map[isoDate] ?? empty;
    const value = { ...current, ...next(current), date: isoDate, updatedAt: Date.now() } as T;
    map[isoDate] = value;
    await writeJson(key, map);
    await sendToCloud(
      `${bucket}_${isoDate.slice(0, 7)}`,
      { [isoDate]: value, updatedAt: value.updatedAt },
      removed && { [isoDate]: removed },
    );
    return value;
  });
}

// ─── Cloud copy ───────────────────────────────────────────────

const CLOUD_DOCS: Record<string, string> = {
  settings: KEYS.settings,
  quran: KEYS.quran,
  tasbih: KEYS.tasbih,
  fasting: KEYS.fasting,
  ramadan_plan: KEYS.ramadanPlan,
  ramadan: KEYS.ramadan,
  zakat: KEYS.zakat,
};
const CLOUD_MONTHS: Record<string, string> = {
  prayers: KEYS.prayersMap,
  adhkar: KEYS.adhkarMap,
};

/** Set once this phone has the account's cloud copy. Until then nothing is sent, so it can't be overwritten. */
const RESTORED_KEY = "@detox_deen_restored_v1";
/** Keys first written on this phone before the cloud copy arrived; the cloud copy wins over them. */
const FRESH_KEY = "@detox_deen_fresh_v1";
/** Cloud documents still waiting to be sent. */
const UNSENT_KEY = "@detox_deen_unsent_v1";

async function noteIfFresh(key: string): Promise<void> {
  if ((await Storage.getItem(key)) || (await Storage.getItem(RESTORED_KEY))) return;
  const fresh = await readJson<string[]>(FRESH_KEY, []);
  if (!fresh.includes(key)) await writeJson(FRESH_KEY, [...fresh, key]);
}

let sendNumber = 0;

/** Notes the document as unsent, then sends it in the background. Never blocks the screen. */
async function sendToCloud(docId: string, data: AnyDoc, removed?: AnyDoc): Promise<void> {
  const uid = getCurrentFirebaseUser()?.uid;
  if (!uid) return;
  const ticket = ++sendNumber;
  const unsent = await readJson<Record<string, number>>(UNSENT_KEY, {});
  await writeJson(UNSENT_KEY, { ...unsent, [docId]: ticket });
  // Before the restore, joining both copies decides what is sent; this value may be out of date by then
  if (await Storage.getItem(RESTORED_KEY)) void upload(uid, docId, data, ticket, removed);
  void restoreFromCloud();
}

async function upload(
  uid: string,
  docId: string,
  data: AnyDoc,
  ticket: number,
  removed?: AnyDoc,
): Promise<void> {
  const db = getFirestoreDb();
  if (!db || getCurrentFirebaseUser()?.uid !== uid) return;
  try {
    const ref = doc(db, "users", uid, "spiritual_v2", docId);
    // Privacy rule: Zakat financial amounts never leave the phone; Firestore stores only the boolean flag.
    const payload =
      docId === "zakat"
        ? {
            zakatGiven: Boolean(data.paidThisYear || data.zakatGiven),
            updatedAt: Date.now(),
          }
        : JSON.parse(JSON.stringify(data));
    const write = setDoc(ref, payload, { merge: true });
    if (removed && docId !== "zakat") {
      await Promise.all([write, setDoc(ref, removed, { merge: true })]);
    } else {
      await write;
    }
    await inOrder(async () => {
      if (getCurrentFirebaseUser()?.uid !== uid) return;
      const unsent = await readJson<Record<string, number>>(UNSENT_KEY, {});
      if (unsent[docId] !== ticket) return; // changed again meanwhile
      delete unsent[docId];
      await writeJson(UNSENT_KEY, unsent);
    });
  } catch {
    // stays on the unsent list for the next launch
  }
}

/** What this phone holds for one cloud document. */
async function localCloudDoc(docId: string): Promise<AnyDoc | null> {
  if (CLOUD_DOCS[docId]) return readJson<AnyDoc | null>(CLOUD_DOCS[docId], null);
  const [bucket, month] = docId.split("_");
  const map = await readJson<Record<string, AnyDoc>>(CLOUD_MONTHS[bucket], {});
  const days = Object.entries(map).filter(([day]) => day.startsWith(month));
  return days.length ? { ...Object.fromEntries(days), updatedAt: Date.now() } : null;
}

async function resendUnsent(uid: string): Promise<void> {
  const unsent = await readJson<Record<string, number>>(UNSENT_KEY, {});
  for (const docId of Object.keys(unsent)) {
    const data = await localCloudDoc(docId);
    if (!data) continue;
    const ticket = ++sendNumber;
    unsent[docId] = ticket;
    await writeJson(UNSENT_KEY, unsent);
    void upload(uid, docId, data, ticket);
  }
}

const isPlain = (v: unknown): v is AnyDoc =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** Joins a phone's copy with the cloud's. A copy started before the restore never wins. */
function joinDocs(local: AnyDoc | undefined, cloud: AnyDoc, fresh: boolean): AnyDoc {
  if (!local) return cloud;
  if (local.updatedAt === cloud.updatedAt) return local;
  if (!fresh) return (local.updatedAt ?? 0) > (cloud.updatedAt ?? 0) ? local : cloud;
  const joined: AnyDoc = { ...local, ...cloud };
  for (const field of Object.keys(joined)) {
    const a = local[field];
    const b = cloud[field];
    if (isPlain(a) && isPlain(b)) {
      joined[field] = { ...a, ...b };
      for (const k of Object.keys(a)) {
        if (typeof a[k] === "number" && typeof b[k] === "number") {
          joined[field][k] = Math.max(a[k], b[k]);
        } else if ((a[k]?.loggedAt ?? 0) > (b[k]?.loggedAt ?? 0)) {
          joined[field][k] = a[k];
        }
      }
    } else if (Array.isArray(a) && Array.isArray(b) && a.every((x) => typeof x === "string")) {
      joined[field] = Array.from(new Set([...b, ...a]));
    }
  }
  joined.updatedAt = Date.now();
  return joined;
}

async function joinWithCloud(uid: string): Promise<boolean> {
  const db = getFirestoreDb();
  if (!db) return false;
  if (await Storage.getItem(RESTORED_KEY)) {
    await inOrder(() => resendUnsent(uid));
    return true;
  }
  const snap = await getDocsFromServer(collection(db, "users", uid, "spiritual_v2"));
  return inOrder(async () => {
    if (getCurrentFirebaseUser()?.uid !== uid) return false;
    const fresh = await readJson<string[]>(FRESH_KEY, []);
    const toSend = new Set(Object.keys(await readJson<AnyDoc>(UNSENT_KEY, {})));
    const cloudIds = new Set(snap.docs.map((d) => d.id));

    for (const cloudDoc of snap.docs) {
      const key = CLOUD_DOCS[cloudDoc.id];
      if (key) {
        const local = await readJson<AnyDoc | undefined>(key, undefined);
        const joined = joinDocs(local, cloudDoc.data(), fresh.includes(key));
        await writeJson(key, joined);
        if (joined !== local && local) toSend.add(cloudDoc.id);
        continue;
      }
      const monthKey = CLOUD_MONTHS[cloudDoc.id.split("_")[0]];
      if (!monthKey) continue;
      const map = await readJson<Record<string, AnyDoc>>(monthKey, {});
      for (const [day, record] of Object.entries(cloudDoc.data())) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) continue;
        map[day] = joinDocs(map[day], record, fresh.includes(monthKey));
      }
      await writeJson(monthKey, map);
    }
    // Saved on this phone by an older version but never sent
    for (const [docId, key] of Object.entries(CLOUD_DOCS)) {
      if (!cloudIds.has(docId) && (await Storage.getItem(key))) toSend.add(docId);
    }
    for (const [bucket, key] of Object.entries(CLOUD_MONTHS)) {
      const map = await readJson<Record<string, AnyDoc>>(key, {});
      for (const day of Object.keys(map)) toSend.add(`${bucket}_${day.slice(0, 7)}`);
    }
    await writeJson(
      UNSENT_KEY,
      Object.fromEntries(Array.from(toSend, (docId) => [docId, 0])),
    );
    await Storage.setItem(RESTORED_KEY, "1");
    await Storage.removeItem(FRESH_KEY);
    await resendUnsent(uid);
    return true;
  });
}

let restore: { uid: string; done: Promise<boolean> } | null = null;

/** Once per launch: brings the account's Deen record to this phone and sends what was waiting. */
function restoreFromCloud(): Promise<boolean> {
  const uid = getCurrentFirebaseUser()?.uid;
  if (!uid) return Promise.resolve(false);
  if (restore?.uid !== uid) {
    const attempt = {
      uid,
      done: joinWithCloud(uid)
        .catch(() => false)
        .then((ok) => {
          if (!ok && restore === attempt) restore = null; // offline: try again later
          return ok;
        }),
    };
    restore = attempt;
  }
  return restore.done;
}

const RESTORE_WAIT_MS = 5000;

/** Waits for the restore on a new phone, but never keeps an offline user waiting long. */
export async function hydrateSpiritualFromCloudIfEmpty(): Promise<void> {
  const done = restoreFromCloud();
  if (await Storage.getItem(RESTORED_KEY)) return;
  await Promise.race([done, new Promise((resolve) => setTimeout(resolve, RESTORE_WAIT_MS))]);
}

// ─── Changes made on another phone ────────────────────────────

/** Follows the account's Deen record while the app is open, once this phone has its copy. */
export function followSpiritualCloud(uid: string, onChange: () => void): () => void {
  let stopped = false;
  let stop: (() => void) | null = null;
  void restoreFromCloud(); // sends what was waiting
  void (async () => {
    // A new phone on a slow connection shows Deen before the record is here
    if (!(await Storage.getItem(RESTORED_KEY))) {
      while (!(await restoreFromCloud())) {
        await new Promise((resolve) => setTimeout(resolve, 60_000));
        if (stopped) return;
      }
      if (!stopped) onChange();
    }
    const db = getFirestoreDb();
    if (stopped || !db) return;
    stop = onSnapshot(
      collection(db, "users", uid, "spiritual_v2"),
      { includeMetadataChanges: true },
      (snap) => {
        if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) return;
        const docs = snap.docs.map((d) => [d.id, d.data() as AnyDoc] as const);
        void inOrder(() => takeFromCloud(uid, docs))
          .then((changed) => changed && !stopped && onChange())
          .catch(() => {});
      },
      () => {},
    );
  })().catch(() => {});
  return () => {
    stopped = true;
    stop?.();
  };
}

/** The cloud is right, except where this phone has a change still to send. */
async function takeFromCloud(
  uid: string,
  docs: (readonly [string, AnyDoc])[],
): Promise<boolean> {
  if (getCurrentFirebaseUser()?.uid !== uid) return false;
  const unsent = await readJson<Record<string, number>>(UNSENT_KEY, {});
  let changed = false;
  for (const [id, cloud] of docs) {
    if (unsent[id] !== undefined) continue;
    const key = CLOUD_DOCS[id];
    if (key) {
      const own = await readJson<AnyDoc | null>(key, null);
      if (sameContent(own, cloud)) continue;
      await writeJson(key, cloud);
      changed = true;
      continue;
    }
    const monthKey = CLOUD_MONTHS[id.split("_")[0]];
    if (!monthKey) continue;
    const map = await readJson<Record<string, AnyDoc>>(monthKey, {});
    const newer = Object.entries(cloud).filter(
      ([day, record]) => /^\d{4}-\d{2}-\d{2}$/.test(day) && !sameContent(map[day], record),
    );
    if (newer.length === 0) continue;
    await writeJson(monthKey, { ...map, ...Object.fromEntries(newer) });
    changed = true;
  }
  return changed;
}

/** Same content, whatever the order of the fields. */
function sameContent(a: unknown, b: unknown): boolean {
  const flat = (v: unknown): unknown =>
    Array.isArray(v)
      ? v.map(flat)
      : isPlain(v)
        ? Object.keys(v)
            .sort()
            .filter((k) => v[k] !== undefined)
            .map((k) => [k, flat(v[k])])
        : v;
  return JSON.stringify(flat(a)) === JSON.stringify(flat(b));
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
    excusedRanges: [],
    prayerAdjustMin: {},
    useMyLocation: false,
    sehriSirenEnabled: true,
    iftarSirenEnabled: true,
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
    habitPagesByDate: {},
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
  return {
    seasonYear: ramadanSeasonYear(todayIso),
    moonConfirmed: false,
    startDateIso: null,
    fastDays: {}, // clean empty 30-day grid
    dailyChecklists: {},
    waterByDate: {},
    sehriAlarmEnabled: true,
    sehriMinutesBefore: 45,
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

export function updateDeenSettings(
  patch: Partial<DeenSettings> | ((current: DeenSettings) => Partial<DeenSettings>),
): Promise<DeenSettings> {
  return change(KEYS.settings, "settings", getDeenSettings, (current) =>
    typeof patch === "function" ? patch(current) : patch,
  );
}

/** Turns Excused days on or off and remembers which days they were, for the habit score. */
export async function setExcusedDays(on: boolean): Promise<DeenSettings> {
  const today = todayISO();
  const next = await updateDeenSettings((current) => {
    const ranges = current.excusedRanges.filter((r) => r.to !== null);
    const open = current.excusedRanges.find((r) => r.to === null);
    if (on) return { excusedDaysEnabled: true, excusedRanges: [...ranges, open ?? { from: today, to: null }] };
    // Prayers resume today, so the last excused day was yesterday
    const to = addCalendarDays(today, -1);
    return {
      excusedDaysEnabled: false,
      excusedRanges: open && open.from <= to ? [...ranges, { from: open.from, to }] : ranges,
    };
  });
  import("@/lib/firestoreDatabase").then((m) => m.recountToday()).catch(() => { });
  return next;
}

/** Was Namaz excused that day? Switched on by an older version, it counts from today. */
export function isExcusedDay(settings: DeenSettings, day: string): boolean {
  if (settings.excusedRanges.some((r) => day >= r.from && day <= (r.to ?? todayISO()))) return true;
  return settings.excusedDaysEnabled && day === todayISO();
}

export async function selectDeenCity(cityId: string): Promise<DeenSettings> {
  const city = findCityById(cityId);
  return updateDeenSettings({
    cityId: city.id,
    useMyLocation: false,
    prayerAdjustMin: {},
    customCityName: null,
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
  const next = await changeDay<DailyPrayerRecord>(
    KEYS.prayersMap,
    "prayers",
    isoDate,
    { date: isoDate, prayers: {}, updatedAt: 0 },
    // Always written: a missing value would leave an old one in the cloud
    (day) => ({
      prayers: { ...day.prayers, [entry.prayer]: { ...entry, fromHabit: entry.fromHabit ?? false } },
    }),
  );
  import("@/lib/habitAutoTick").then((m) => m.autoTickSoon(isoDate, entry.status === "missed")).catch(() => { });
  return next;
}

export async function removePrayerLogEntry(
  isoDate: string,
  prayer: PrayerName,
): Promise<DailyPrayerRecord> {
  const next = await changeDay<DailyPrayerRecord>(
    KEYS.prayersMap,
    "prayers",
    isoDate,
    { date: isoDate, prayers: {}, updatedAt: 0 },
    (day) => {
      const prayers = { ...day.prayers };
      delete prayers[prayer];
      return { prayers };
    },
    { prayers: { [prayer]: deleteField() } },
  );
  import("@/lib/habitAutoTick").then((m) => m.autoTickSoon(isoDate, true)).catch(() => { });
  return next;
}

/** Marks the oldest missed prayer as made up. Returns null when none is waiting. */
export async function makeUpOldestPrayer(): Promise<{ date: string; prayer: PrayerName } | null> {
  const map = await getAllPrayerRecordsMap();
  for (const date of Object.keys(map).sort()) {
    for (const { key } of PRAYERS_META) {
      const entry = map[date].prayers[key];
      if (entry?.status !== "missed") continue;
      await savePrayerLogEntry(date, { ...entry, status: "qaza", loggedAt: Date.now() });
      return { date, prayer: key };
    }
  }
  return null;
}

// ─── Quran ────────────────────────────────────────────────────

export async function getQuranState(): Promise<QuranState> {
  const stored = await readJson<Partial<QuranState> | null>(KEYS.quran, null);
  return { ...createDefaultQuranState(), ...(stored ?? {}) };
}

export function updateQuranState(
  patch: Partial<QuranState> | ((current: QuranState) => Partial<QuranState>),
): Promise<QuranState> {
  return change(KEYS.quran, "quran", getQuranState, (current) =>
    typeof patch === "function" ? patch(current) : patch,
  );
}

export async function logQuranPages(
  pagesAdded: number,
  isoDate: string = todayISO(),
): Promise<QuranState> {
  const delta = Math.round(pagesAdded);
  const next = await updateQuranState((current) => {
    const page = Math.max(0, Math.min(604, (current.currentPage || 0) + delta));
    const surah = surahForPage(page);
    return {
      currentPage: page,
      currentSurahNumber: surah.number,
      currentSurahName: surah.name,
      currentSurahArabic: surah.arabic,
      pagesByDate: {
        ...current.pagesByDate,
        [isoDate]: Math.max(0, (current.pagesByDate[isoDate] ?? 0) + delta),
      },
    };
  });
  import("@/lib/habitAutoTick").then((m) => m.autoTickSoon(isoDate, delta < 0)).catch(() => { });
  return next;
}

/**
 * A Quran habit was ticked for `pages` pages. Adds what is missing for that day, or takes
 * back pages a habit added earlier. Pages logged in Deen itself stay.
 */
export async function setQuranPagesFromHabit(pages: number, isoDate: string): Promise<void> {
  const current = await getQuranState();
  const read = current.pagesByDate[isoDate] ?? 0;
  const fromHabit = current.habitPagesByDate[isoDate] ?? 0;
  const delta = pages > read ? pages - read : -Math.min(fromHabit, read - pages);
  if (delta === 0) return;
  await updateQuranState((q) => ({
    habitPagesByDate: { ...q.habitPagesByDate, [isoDate]: Math.max(0, fromHabit + delta) },
  }));
  await logQuranPages(delta, isoDate);
}

export async function addQuranBookmark(
  bookmark: Omit<QuranBookmark, "id" | "createdAt">,
): Promise<QuranState> {
  const entry: QuranBookmark = {
    ...bookmark,
    id: makeId("qbm"),
    createdAt: Date.now(),
  };
  return updateQuranState((current) => ({
    bookmarks: [entry, ...current.bookmarks].slice(0, 50),
  }));
}

export async function removeQuranBookmark(bookmarkId: string): Promise<QuranState> {
  return updateQuranState((current) => ({
    bookmarks: current.bookmarks.filter((b) => b.id !== bookmarkId),
  }));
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
  nextCount: number | ((count: number) => number),
  isoDate: string = todayISO(),
): Promise<TasbihState> {
  return change(KEYS.tasbih, "tasbih", () => getTasbihState(isoDate), (current) => {
    const wanted = typeof nextCount === "function" ? nextCount(current.totalCount) : nextCount;
    const count = Math.max(0, Math.min(100, Math.round(wanted)));
    return {
      date: isoDate,
      totalCount: count,
      lifetimeTotal: Math.max(0, current.lifetimeTotal + Math.max(0, count - current.totalCount)),
      completedDates:
        count >= 100
          ? Array.from(new Set([...current.completedDates, isoDate]))
          : current.completedDates,
    };
  });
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
  const key = `${period}:${itemId}`;
  return changeDay<AdhkarDayRecord>(
    KEYS.adhkarMap,
    "adhkar",
    isoDate,
    { date: isoDate, counts: {}, updatedAt: 0 },
    (day) => {
      const prev = day.counts[key] ?? 0;
      return { counts: { ...day.counts, [key]: Math.min(target, prev + 1) } };
    },
  );
}

export async function toggleAdhkarItemComplete(
  period: AdhkarPeriod,
  itemId: string,
  target: number,
  isoDate: string = todayISO(),
): Promise<AdhkarDayRecord> {
  const key = `${period}:${itemId}`;
  return changeDay<AdhkarDayRecord>(
    KEYS.adhkarMap,
    "adhkar",
    isoDate,
    { date: isoDate, counts: {}, updatedAt: 0 },
    (day) => {
      const prev = day.counts[key] ?? 0;
      return { counts: { ...day.counts, [key]: prev >= target ? 0 : target } };
    },
  );
}

const flip = (dates: string[], day: string) =>
  dates.includes(day) ? dates.filter((d) => d !== day) : [...dates, day];

// ─── Fasting ──────────────────────────────────────────────────

export async function getFastingState(): Promise<FastingState> {
  const stored = await readJson<Partial<FastingState> | null>(KEYS.fasting, null);
  return { ...createDefaultFastingState(), ...(stored ?? {}) };
}

export function updateFastingState(
  patch: Partial<FastingState> | ((current: FastingState) => Partial<FastingState>),
): Promise<FastingState> {
  return change(KEYS.fasting, "fasting", getFastingState, (current) =>
    typeof patch === "function" ? patch(current) : patch,
  );
}

export async function togglePlannedFastDate(isoDate: string): Promise<FastingState> {
  return updateFastingState((current) => ({ plannedSunnahDates: flip(current.plannedSunnahDates, isoDate) }));
}

export async function toggleExcusedFastDate(isoDate: string): Promise<FastingState> {
  return updateFastingState((current) => ({ excusedFastDates: flip(current.excusedFastDates, isoDate) }));
}

/** Marks a fast outside Ramadan as kept, or takes that back. */
export async function toggleCompletedFastDate(isoDate: string): Promise<FastingState> {
  return updateFastingState((current) => ({
    completedFastDates: flip(current.completedFastDates, isoDate),
  }));
}

/** Fidya was given: those days come off the make-up list, without counting as fasts kept. */
export function giveFidya(record: FidyaRecord): Promise<FastingState> {
  return updateFastingState((f) => {
    const lowered = Math.max(0, Math.min(record.days, f.makeupTotal - f.makeupDone));
    return { makeupTotal: f.makeupTotal - lowered, fidya: { ...record, given: true, lowered } };
  });
}

export function undoFidya(): Promise<FastingState> {
  return updateFastingState((f) =>
    f.fidya?.given
      ? {
          makeupTotal: f.makeupTotal + f.fidya.lowered,
          fidya: { ...f.fidya, given: false, lowered: 0 },
        }
      : {},
  );
}

// ─── Ramadan 6-Week Plan ──────────────────────────────────────

export async function getRamadanPlanState(
  todayIso: string = todayISO(),
): Promise<RamadanPlanState> {
  const stored = await readJson<Partial<RamadanPlanState> | null>(KEYS.ramadanPlan, null);
  const clean = createDefaultRamadanPlanState(todayIso);
  // The plan for a Ramadan that has passed is done; start the next one empty
  if (!stored || (stored.seasonYear ?? clean.seasonYear) < clean.seasonYear) return clean;
  return { ...clean, ...stored };
}

export async function toggleRamadanPlanStep(
  weekIdx: number,
  stepIdx: number,
): Promise<RamadanPlanState> {
  const key = `${weekIdx}-${stepIdx}`;
  return change(KEYS.ramadanPlan, "ramadan_plan", () => getRamadanPlanState(), (current) => ({
    completedStepKeys: { ...current.completedStepKeys, [key]: !current.completedStepKeys[key] },
  }));
}

// ─── Ramadan Mode State ───────────────────────────────────────

const countDone = (list: Record<string, boolean>, suffix: string) =>
  Object.entries(list).filter(([k, v]) => v && k.endsWith(suffix)).length;

function ramadanTotals(r: RamadanState): NonNullable<RamadanState["past"]> {
  return {
    fasts:
      (r.past?.fasts ?? 0) +
      computeRamadanFastStats(r.fastDays).kept +
      r.shawwalFastsDone.filter(Boolean).length,
    tahajjud: (r.past?.tahajjud ?? 0) + countDone(r.lastTenChecklists, "-1"),
    sadaqah:
      (r.past?.sadaqah ?? 0) +
      Object.values(r.dailyChecklists).filter((c) => c[3]).length +
      countDone(r.lastTenChecklists, "-4"),
  };
}

export async function getRamadanState(todayIso: string = todayISO()): Promise<RamadanState> {
  const stored = await readJson<Partial<RamadanState> | null>(KEYS.ramadan, null);
  const clean = createDefaultRamadanState(todayIso);
  if (!stored) return clean;
  const state = { ...clean, ...stored };
  if (state.seasonYear >= clean.seasonYear) return state;
  // A new year: empty grid and checklists, same preferences
  return {
    ...clean,
    sehriAlarmEnabled: state.sehriAlarmEnabled,
    sehriMinutesBefore: state.sehriMinutesBefore,
    customMeals: state.customMeals,
    taraweehTarget: state.taraweehTarget,
    duaList: state.duaList,
    past: ramadanTotals(state),
  };
}

export function updateRamadanState(
  patch: Partial<RamadanState> | ((current: RamadanState) => Partial<RamadanState>),
): Promise<RamadanState> {
  return change(KEYS.ramadan, "ramadan", () => getRamadanState(), (current) =>
    typeof patch === "function" ? patch(current) : patch,
  );
}

/** Unmarked (0) -> Kept (1) -> Excused (2) -> Missed (3) -> Unmarked (0) */
export function cycleRamadanFastDay(dayNumber: number): Promise<RamadanState> {
  return setRamadanFastDay(dayNumber, (prev) => ((prev + 1) % 4) as FastDayStatus);
}

export async function setRamadanFastDay(
  dayNumber: number,
  statusOf: (prev: FastDayStatus) => FastDayStatus,
): Promise<RamadanState> {
  let owed = 0;
  const next = await updateRamadanState((current) => {
    const prev = current.fastDays[dayNumber] ?? 0;
    const status = statusOf(prev);
    owed = (status >= 2 ? 1 : 0) - (prev >= 2 ? 1 : 0);
    return { fastDays: { ...current.fastDays, [dayNumber]: status } };
  });
  // Excused and missed days go on the make-up list by themselves
  if (owed !== 0) {
    await updateFastingState((f) => ({
      makeupTotal: Math.max(0, f.makeupTotal + owed),
      makeupDone: Math.min(f.makeupDone, Math.max(0, f.makeupTotal + owed)),
    }));
  }
  return next;
}

export async function toggleRamadanChecklistItem(
  itemIndex: number,
  isoDate: string = todayISO(),
): Promise<RamadanState> {
  return updateRamadanState((current) => {
    const day = current.dailyChecklists[isoDate] ?? {};
    return {
      dailyChecklists: {
        ...current.dailyChecklists,
        [isoDate]: { ...day, [itemIndex]: !day[itemIndex] },
      },
    };
  });
}

export async function setRamadanTaraweeh(
  rakat: number | ((prayed: number) => number),
  isoDate: string = todayISO(),
): Promise<RamadanState> {
  return updateRamadanState((current) => {
    const wanted =
      typeof rakat === "function" ? rakat(current.taraweehByDate[isoDate] ?? 0) : rakat;
    return {
      taraweehByDate: {
        ...current.taraweehByDate,
        [isoDate]: Math.max(0, Math.min(current.taraweehTarget, Math.round(wanted))),
      },
    };
  });
}

export async function toggleRamadanJuzSlot(
  slotIdx: number,
  isoDate: string = todayISO(),
): Promise<RamadanState> {
  return updateRamadanState((current) => {
    const slots = [...(current.juzSlotsByDate[isoDate] ?? [false, false, false, false, false])];
    slots[slotIdx] = !slots[slotIdx];
    return { juzSlotsByDate: { ...current.juzSlotsByDate, [isoDate]: slots } };
  });
}

export async function toggleLastTenItem(
  night: number,
  itemIndex: number,
): Promise<RamadanState> {
  const key = `${night}-${itemIndex}`;
  return updateRamadanState((current) => ({
    lastTenChecklists: { ...current.lastTenChecklists, [key]: !current.lastTenChecklists[key] },
  }));
}

export async function toggleEidChecklistItem(itemIndex: number): Promise<RamadanState> {
  return updateRamadanState((current) => ({
    eidChecklist: { ...current.eidChecklist, [itemIndex]: !current.eidChecklist[itemIndex] },
  }));
}

export async function toggleShawwalFastSlot(slotIdx: number): Promise<RamadanState> {
  return updateRamadanState((current) => ({
    shawwalFastsDone: current.shawwalFastsDone.map((done, i) => (i === slotIdx ? !done : done)),
  }));
}

export async function saveRamadanMeals(meals: RamadanMealSlot[]): Promise<RamadanState> {
  return updateRamadanState({ customMeals: meals });
}

// ─── Zakat & Fitrana ──────────────────────────────────────────

export async function getZakatState(): Promise<ZakatState> {
  const stored = await readJson<Partial<ZakatState> | null>(KEYS.zakat, null);
  return { ...createDefaultZakatState(), ...(stored ?? {}) };
}

export function updateZakatState(
  patch: Partial<ZakatState> | ((current: ZakatState) => Partial<ZakatState>),
): Promise<ZakatState> {
  return change(KEYS.zakat, "zakat", getZakatState, (current) =>
    typeof patch === "function" ? patch(current) : patch,
  );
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

// ─── Achievement & Life Hub Live Stats Bridge ─────────────────

export interface SpiritualAchievementMetrics {
  fajrDays: number;
  /** Fajr prayed in its time. A made-up Fajr isn't counted here. */
  fajrOnTimeDays: number;
  allFivePrayerDays: number;
  anyPrayerDays: number;
  quranDays: number;
  tasbihDays: number;
  adhkarDays: number;
  alKahfFridays: number;
  tahajjudNights: number;
  sadaqahDays: number;
  fastingDays: number;
  mondayThursdayFasts: number;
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
  let fajrOnTimeDays = 0;
  let allFivePrayerDays = 0;
  let anyPrayerDays = 0;

  for (const rec of Object.values(prayersMap)) {
    const prayed = (["fajr", "dhuhr", "asr", "maghrib", "isha"] as PrayerName[]).filter((p) => {
      const st = rec.prayers[p]?.status;
      return st === "jamaat" || st === "on_time" || st === "qaza";
    });
    if (prayed.includes("fajr")) fajrDays++;
    if (prayed.includes("fajr") && rec.prayers.fajr?.status !== "qaza") fajrOnTimeDays++;
    if (prayed.length === 5) allFivePrayerDays++;
    if (prayed.length > 0) anyPrayerDays++;
  }

  const quranDays = Object.values(quran.pagesByDate).filter((p) => p > 0).length;
  const tasbihDays = tasbih.completedDates.length;
  const adhkarDays = Object.values(adhkarMap).filter((rec) =>
    (["morning", "evening"] as const).every((period) =>
      ADHKAR_CATALOG[period].every((item) => (rec.counts[`${period}:${item.id}`] ?? 0) >= item.target),
    ),
  ).length;
  const alKahfFridays = quran.alKahfDoneDates.length;

  const { fasts, tahajjud: tahajjudNights, sadaqah: sadaqahDays } = ramadanTotals(ramadan);
  const mondayThursdayFasts = fasting.completedFastDates.filter((iso) =>
    [1, 4].includes(new Date(`${iso}T12:00:00`).getDay()),
  ).length;
  const fastingDays = fasting.completedFastDates.length + fasting.makeupDone + fasts;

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
    fajrOnTimeDays,
    allFivePrayerDays,
    anyPrayerDays,
    quranDays,
    tasbihDays,
    adhkarDays,
    alKahfFridays,
    tahajjudNights,
    sadaqahDays,
    fastingDays,
    mondayThursdayFasts,
    todayScore0to100,
  };
}

