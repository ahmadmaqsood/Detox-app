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
  | "dubai";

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
  timezoneOffsetHours: number; // e.g. +5 for Pakistan
  defaultMethod: CalculationMethodId;
  defaultAsr: AsrJuristic;
}

export interface DeenSettings {
  muslimModeEnabled: boolean;
  cityId: string;
  customCityName?: string;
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
  ramadanStartIso: string | null; // user-confirmed moon sighting start date YYYY-MM-DD (or null => auto estimate)
  excusedDaysEnabled: boolean;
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

export interface FastingState {
  makeupTotal: number; // user-declared make-up fasts owed (starts 0 for brand-new user)
  makeupDone: number;
  plannedSunnahDates: string[]; // YYYY-MM-DD dates user toggled to fast
  completedFastDates: string[]; // non-Ramadan fasts completed
  excusedFastDates: string[];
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
  fastDays: Record<number, FastDayStatus>; // 1..30 -> 0 | 1 | 2 | 3
  dailyChecklists: Record<string, Record<number, boolean>>; // YYYY-MM-DD -> { 0..5: bool }
  waterByDate: Record<string, number>; // YYYY-MM-DD -> 0..8 glasses
  sehriAlarmEnabled: boolean;
  sehriAlarmTime: string; // "05:00"
  workoutTimeLabel: string; // "9:15 PM"
  customMeals: RamadanMealSlot[];
  taraweehTarget: 20 | 8;
  taraweehByDate: Record<string, number>; // YYYY-MM-DD -> rakat prayed
  juzSlotsByDate: Record<string, boolean[]>; // YYYY-MM-DD -> 5 prayer booleans (4 pages each)
  lastTenChecklists: Record<string, boolean>; // `${night}-${itemIdx}` -> bool
  itikafModeEnabled: boolean;
  duaList: string[];
  eidChecklist: Record<number, boolean>; // 0..5 -> bool
  shawwalFastsDone: boolean[]; // length 6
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

