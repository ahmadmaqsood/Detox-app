/**
 * Spiritual / Deen & Ramadan Module — Core TypeScript Domain Models
 * Clean, offline-first schema synced cleanly to Firestore under `users/{uid}/spiritual_v2/*`.
 */

export type PrayerName = "fajr" | "dhuhr" | "asr" | "maghrib" | "isha";

export type PrayerStatus = "jamaat" | "on_time" | "qaza" | "missed";

export type CalculationMethodId =
  | "karachi"
  | "mwl"
  | "isna"
  | "umm_al_qura"
  | "egypt"
  | "dubai"
  | "jafari";

export type AsrJuristic = "hanafi" | "standard";

export type AdhkarPeriod = "morning" | "evening" | "sleep";

export type FastDayStatus = 0 | 1 | 2 | 3; // 0 = unmarked/future, 1 = kept, 2 = excused, 3 = missed

export type OddNightNumber = 21 | 23 | 25 | 27 | 29;

export interface CityLocation {
  id: string;
  name: string;
  country: string;
  lat: number;
  lng: number;
  timezoneOffsetHours: number; // standard time, e.g. +5 for Pakistan
  timeZone: string; // IANA name, for summer time
  magneticDeclination?: number; // degrees east of true north, where it is large
  defaultMethod: CalculationMethodId;
  defaultAsr: AsrJuristic;
}

export interface DeenSettings {
  muslimModeEnabled: boolean;
  cityId: string;
  customCityName?: string | null; // null, not missing: a missing value would stay in the cloud
  lat: number;
  lng: number;
  timezoneOffsetHours: number;
  calculationMethod: CalculationMethodId;
  asrJuristic: AsrJuristic;
  adhanEnabled: boolean;
  beforeEndReminderEnabled: boolean;
  beforeEndMinutes: number; // default 30
  quietPhoneEnabled: boolean;
  quietPhoneMinutes: number; // default 10
  hijriOffsetDays: number; // -2 .. +2
  ramadanModeEnabled: boolean;
  sehriSirenEnabled: boolean; // 30-second siren when sehri ends on a fasting day
  iftarSirenEnabled: boolean; // and when it is time to break the fast
  ramadanStartIso: string | null; // user-confirmed moon sighting start date YYYY-MM-DD (or null => auto estimate)
  excusedDaysEnabled: boolean;
  excusedRanges: { from: string; to: string | null }[]; // days Namaz is left out of the score
  prayerAdjustMin: Partial<Record<PrayerName, number>>; // minutes, to match the user's masjid
  useMyLocation: boolean; // lat/lng are the phone's area, and its clock is used
  keepWorshipPrivate: boolean;
  travelModeEnabled: boolean;
  updatedAt: number;
}

export interface PrayerLogEntry {
  prayer: PrayerName;
  status: PrayerStatus;
  sunnahBefore: boolean;
  sunnahBeforeRakat: number;
  fardRakat: number;
  isQasr: boolean;
  loggedAt: number;
  fromHabit?: boolean; // added by ticking a Namaz habit; unticking it takes this back
}

export interface DailyPrayerRecord {
  date: string; // YYYY-MM-DD (local)
  prayers: Partial<Record<PrayerName, PrayerLogEntry>>;
  updatedAt: number;
}

export interface QuranBookmark {
  id: string;
  surahName: string;
  surahNumber: number;
  ayahNumber: number;
  pageNumber: number;
  note?: string;
  createdAt: number;
}

export interface QuranState {
  currentPage: number; // 1..604 (0 if not started yet)
  currentSurahNumber: number;
  currentSurahName: string;
  currentSurahArabic: string;
  currentAyah: number;
  dailyPageGoal: number; // default 9
  khatamTargetIso: string | null;
  pagesByDate: Record<string, number>; // YYYY-MM-DD -> pages read
  habitPagesByDate: Record<string, number>; // the part of those that came from a Quran habit
  memorisingSurah: string;
  memorisingDoneAyat: number;
  memorisingTotalAyat: number;
  alKahfReminderEnabled: boolean;
  alKahfDoneDates: string[]; // Friday YYYY-MM-DD dates completed
  bookmarks: QuranBookmark[];
  updatedAt: number;
}

export interface TasbihState {
  date: string; // YYYY-MM-DD
  totalCount: number; // 0..100+
  lifetimeTotal: number;
  completedDates: string[]; // dates reaching 100
  updatedAt: number;
}

export interface AdhkarDayRecord {
  date: string; // YYYY-MM-DD
  counts: Record<string, number>; // `${period}:${itemId}` -> current count done
  updatedAt: number;
}

export type FidyaReason = "ill" | "old" | "heal" | "nurse";

/** Fidya the user has given instead of making fasts up. */
export interface FidyaRecord {
  year: number; // Hijri year it was given in
  reason: FidyaReason;
  days: number;
  way: "cash" | "meal";
  rate: string; // money for one day
  given: boolean;
  lowered: number; // how many make-up fasts it took off, to put back if undone
}

export interface FastingState {
  makeupTotal: number; // user-declared make-up fasts owed (starts 0 for brand-new user)
  makeupDone: number;
  plannedSunnahDates: string[]; // YYYY-MM-DD dates user toggled to fast
  completedFastDates: string[]; // non-Ramadan fasts completed
  excusedFastDates: string[];
  fidya?: FidyaRecord;
  sehriMealNote: string;
  iftarMealNote: string;
  updatedAt: number;
}

export interface RamadanPlanState {
  seasonYear: number; // e.g., Hijri year 1448
  completedStepKeys: Record<string, boolean>; // `${weekIndex}-${stepIndex}` -> true
  updatedAt: number;
}

export interface RamadanMealSlot {
  id: string;
  title: string;
  description: string;
  timeLabel: string; // e.g. "6:29 PM"
  kcal: number;
  iconKey: "sunset" | "soup" | "utensils" | "moon";
}

export interface RamadanState {
  seasonYear: number;
  moonConfirmed: boolean;
  startDateIso: string | null;
  finished?: boolean; // the user ended Ramadan mode on Eid
  fastDays: Record<number, FastDayStatus>; // 1..30 -> 0 | 1 | 2 | 3
  dailyChecklists: Record<string, Record<number, boolean>>; // YYYY-MM-DD -> { 0..5: bool }
  waterByDate: Record<string, number>; // YYYY-MM-DD -> 0..8 glasses
  sehriAlarmEnabled: boolean;
  sehriMinutesBefore: number; // the sehri alarm rings this long before Fajr
  customMeals: RamadanMealSlot[];
  taraweehTarget: 20 | 8;
  taraweehByDate: Record<string, number>; // YYYY-MM-DD -> rakat prayed
  juzSlotsByDate: Record<string, boolean[]>; // YYYY-MM-DD -> 5 prayer booleans (4 pages each)
  lastTenChecklists: Record<string, boolean>; // `${night}-${itemIdx}` -> bool
  itikafModeEnabled: boolean;
  itikafStartedDetox?: boolean; // Detox was off before, so switch it off again afterwards
  duaList: string[];
  eidChecklist: Record<number, boolean>; // 0..5 -> bool
  shawwalFastsDone: boolean[]; // length 6
  /** Totals of earlier Ramadans, kept for badges when a new one starts. */
  past?: { fasts: number; tahajjud: number; sadaqah: number };
  updatedAt: number;
}

export interface ZakatState {
  currencySymbol: string; // "Rs"
  cashAndBank: string; // numeric string, starts "" for clean empty state
  goldAndSilver: string;
  businessStock: string;
  debtsOwed: string;
  silverPricePerGram: string;
  fitranaPeople: number; // default 1 for new user
  fitranaAmountPerPerson: string;
  fitranaPaid: boolean;
  updatedAt: number;
}

export interface SpiritualBundle {
  settings: DeenSettings;
  todayPrayers: DailyPrayerRecord;
  recentPrayerRecords: DailyPrayerRecord[];
  quran: QuranState;
  tasbih: TasbihState;
  adhkarToday: AdhkarDayRecord;
  fasting: FastingState;
  ramadanPlan: RamadanPlanState;
  ramadan: RamadanState;
  zakat: ZakatState;
}

export interface PrayerSchedule {
  date: string;
  times: Record<PrayerName, Date>;
  sunrise: Date;
  formatted: Record<PrayerName, string>;
  formattedShort: Record<PrayerName, string>;
  sunriseFormatted: string;
}

export interface ActivePrayerWindow {
  currentPrayer: PrayerName;
  scenePrayer: PrayerName; // Dynamic hero wallpaper matching real sky phase (fajr | dhuhr | asr | maghrib | isha)
  nextPrayer: PrayerName;
  nextPrayerTime: Date;
  windowEndTime: Date;
  endLabel: string; // e.g. "Sunrise", "Asr", "Maghrib", "Isha", "Fajr"
  isBetweenSunriseAndDhuhr: boolean;
  minutesRemaining: number;
  sunProgress: number; // 0..1 across day arc
  isNight: boolean;
}

