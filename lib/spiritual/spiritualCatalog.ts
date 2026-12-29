/**
 * Static authentic Islamic content catalogs for the Spiritual module.
 * Contains ONLY static reference data (prayers, adhkar, tasbih, 14-step salah guide,
 * daily ayahs, cities, calculation methods, 6-week Ramadan plan & Eid sunnah checklist).
 * ZERO user progress / dummy personal data is stored here.
 */

import type {
  AdhkarPeriod,
  CalculationMethodId,
  CityLocation,
  PrayerName,
  RamadanMealSlot,
} from "./types";

// ─── Prayers ──────────────────────────────────────────────────

export interface PrayerMeta {
  key: PrayerName;
  label: string;
  fardRakat: number;
  qasrRakat: number;
  sunnahBeforeRakat: number;
  sunnahLabel: string;
  canShorten: boolean;
}

export const PRAYERS_META: PrayerMeta[] = [
  {
    key: "fajr",
    label: "Fajr",
    fardRakat: 2,
    qasrRakat: 2,
    sunnahBeforeRakat: 2,
    sunnahLabel: "Confirmed sunnah before Fajr",
    canShorten: false,
  },
  {
    key: "dhuhr",
    label: "Dhuhr",
    fardRakat: 4,
    qasrRakat: 2,
    sunnahBeforeRakat: 4,
    sunnahLabel: "Sunnah before Dhuhr",
    canShorten: true,
  },
  {
    key: "asr",
    label: "Asr",
    fardRakat: 4,
    qasrRakat: 2,
    sunnahBeforeRakat: 4,
    sunnahLabel: "Optional before Asr",
    canShorten: true,
  },
  {
    key: "maghrib",
    label: "Maghrib",
    fardRakat: 3,
    qasrRakat: 3,
    sunnahBeforeRakat: 2,
    sunnahLabel: "Optional before Maghrib",
    canShorten: false,
  },
  {
    key: "isha",
    label: "Isha",
    fardRakat: 4,
    qasrRakat: 2,
    sunnahBeforeRakat: 4,
    sunnahLabel: "Optional before Isha",
    canShorten: true,
  },
];

export const PRAYER_MAP: Record<PrayerName, PrayerMeta> = Object.fromEntries(
  PRAYERS_META.map((p) => [p.key, p]),
) as Record<PrayerName, PrayerMeta>;

// ─── Cities & Calculation Methods ─────────────────────────────

export interface CalculationMethodMeta {
  id: CalculationMethodId;
  name: string;
  shortName: string;
  fajrAngle: number;
  ishaAngle: number; // if > 0 angle in degrees; if 0 use ishaIntervalMin
  ishaIntervalMin?: number;
}

export const CALCULATION_METHODS: CalculationMethodMeta[] = [
  {
    id: "karachi",
    name: "University of Islamic Sciences, Karachi",
    shortName: "Karachi",
    fajrAngle: 18,
    ishaAngle: 18,
  },
  {
    id: "mwl",
    name: "Muslim World League",
    shortName: "MWL",
    fajrAngle: 18,
    ishaAngle: 17,
  },
  {
    id: "isna",
    name: "Islamic Society of North America",
    shortName: "ISNA",
    fajrAngle: 15,
    ishaAngle: 15,
  },
  {
    id: "umm_al_qura",
    name: "Umm al-Qura University, Makkah",
    shortName: "Umm al-Qura",
    fajrAngle: 18.5,
    ishaAngle: 0,
    ishaIntervalMin: 90,
  },
  {
    id: "egypt",
    name: "Egyptian General Authority of Survey",
    shortName: "Egyptian",
    fajrAngle: 19.5,
    ishaAngle: 17.5,
  },
  {
    id: "dubai",
    name: "Dubai / Gulf Region",
    shortName: "Dubai",
    fajrAngle: 18.2,
    ishaAngle: 18.2,
  },
];

export const CITIES_CATALOG: CityLocation[] = [
  { id: "karachi", name: "Karachi", country: "Pakistan", lat: 24.8607, lng: 67.0011, timezoneOffsetHours: 5, defaultMethod: "karachi", defaultAsr: "hanafi" },
  { id: "lahore", name: "Lahore", country: "Pakistan", lat: 31.5204, lng: 74.3587, timezoneOffsetHours: 5, defaultMethod: "karachi", defaultAsr: "hanafi" },
  { id: "islamabad", name: "Islamabad", country: "Pakistan", lat: 33.6844, lng: 73.0479, timezoneOffsetHours: 5, defaultMethod: "karachi", defaultAsr: "hanafi" },
  { id: "faisalabad", name: "Faisalabad", country: "Pakistan", lat: 31.4504, lng: 73.135, timezoneOffsetHours: 5, defaultMethod: "karachi", defaultAsr: "hanafi" },
  { id: "multan", name: "Multan", country: "Pakistan", lat: 30.1575, lng: 71.5249, timezoneOffsetHours: 5, defaultMethod: "karachi", defaultAsr: "hanafi" },
  { id: "peshawar", name: "Peshawar", country: "Pakistan", lat: 34.0151, lng: 71.5249, timezoneOffsetHours: 5, defaultMethod: "karachi", defaultAsr: "hanafi" },
  { id: "quetta", name: "Quetta", country: "Pakistan", lat: 30.1798, lng: 66.975, timezoneOffsetHours: 5, defaultMethod: "karachi", defaultAsr: "hanafi" },
  { id: "makkah", name: "Makkah", country: "Saudi Arabia", lat: 21.4225, lng: 39.8262, timezoneOffsetHours: 3, defaultMethod: "umm_al_qura", defaultAsr: "standard" },
  { id: "madinah", name: "Madinah", country: "Saudi Arabia", lat: 24.5247, lng: 39.5692, timezoneOffsetHours: 3, defaultMethod: "umm_al_qura", defaultAsr: "standard" },
  { id: "riyadh", name: "Riyadh", country: "Saudi Arabia", lat: 24.7136, lng: 46.6753, timezoneOffsetHours: 3, defaultMethod: "umm_al_qura", defaultAsr: "standard" },
  { id: "dubai", name: "Dubai", country: "UAE", lat: 25.2048, lng: 55.2708, timezoneOffsetHours: 4, defaultMethod: "dubai", defaultAsr: "standard" },
  { id: "istanbul", name: "Istanbul", country: "Turkey", lat: 41.0082, lng: 28.9784, timezoneOffsetHours: 3, defaultMethod: "mwl", defaultAsr: "hanafi" },
  { id: "cairo", name: "Cairo", country: "Egypt", lat: 30.0444, lng: 31.2357, timezoneOffsetHours: 2, defaultMethod: "egypt", defaultAsr: "standard" },
  { id: "london", name: "London", country: "UK", lat: 51.5072, lng: -0.1276, timezoneOffsetHours: 0, defaultMethod: "mwl", defaultAsr: "hanafi" },
  { id: "new_york", name: "New York", country: "USA", lat: 40.7128, lng: -74.006, timezoneOffsetHours: -5, defaultMethod: "isna", defaultAsr: "standard" },
  { id: "toronto", name: "Toronto", country: "Canada", lat: 43.6532, lng: -79.3832, timezoneOffsetHours: -5, defaultMethod: "isna", defaultAsr: "standard" },
  { id: "kuala_lumpur", name: "Kuala Lumpur", country: "Malaysia", lat: 3.139, lng: 101.6869, timezoneOffsetHours: 8, defaultMethod: "mwl", defaultAsr: "standard" },
  { id: "jakarta", name: "Jakarta", country: "Indonesia", lat: -6.2088, lng: 106.8456, timezoneOffsetHours: 7, defaultMethod: "mwl", defaultAsr: "standard" },
  { id: "dhaka", name: "Dhaka", country: "Bangladesh", lat: 23.8103, lng: 90.4125, timezoneOffsetHours: 6, defaultMethod: "karachi", defaultAsr: "hanafi" },
  { id: "delhi", name: "New Delhi", country: "India", lat: 28.6139, lng: 77.209, timezoneOffsetHours: 5.5, defaultMethod: "karachi", defaultAsr: "hanafi" },
];

export function findCityById(id: string): CityLocation {
  return CITIES_CATALOG.find((c) => c.id === id) ?? CITIES_CATALOG[0];
}

export function findMethodById(id: CalculationMethodId): CalculationMethodMeta {
  return CALCULATION_METHODS.find((m) => m.id === id) ?? CALCULATION_METHODS[0];
}

// ─── Daily Ayahs (rotates by day of year) ─────────────────────

export interface DailyAyah {
  arabic: string;
  english: string;
  ref: string;
}

export const DAILY_AYAHS: DailyAyah[] = [
  {
    arabic: "أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ",
    english: "Hearts find rest in the remembrance of Allah.",
    ref: "Ar-Ra'd 13:28",
  },
  {
    arabic: "فَإِنَّ مَعَ الْعُسْرِ يُسْرًا",
    english: "Indeed, with every hardship comes ease.",
    ref: "Ash-Sharh 94:5",
  },
  {
    arabic: "وَمَن يَتَوَكَّلْ عَلَى اللَّهِ فَهُوَ حَسْبُهُ",
    english: "Whoever puts their trust in Allah, He is enough for them.",
    ref: "At-Talaq 65:3",
  },
  {
    arabic: "وَاصْبِرْ فَإِنَّ اللَّهَ لَا يُضِيعُ أَجْرَ الْمُحْسِنِينَ",
    english: "Be patient. Allah never wastes the reward of those who do good.",
    ref: "Hud 11:115",
  },
  {
    arabic: "فَاذْكُرُونِي أَذْكُرْكُمْ وَاشْكُرُوا لِي وَلَا تَكْفُرُونِ",
    english: "Remember Me and I will remember you. Be grateful to Me.",
    ref: "Al-Baqarah 2:152",
  },
  {
    arabic: "لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا",
    english: "Allah does not burden any soul beyond what it can bear.",
    ref: "Al-Baqarah 2:286",
  },
  {
    arabic: "وَقُل رَّبِّ زِدْنِي عِلْمًا",
    english: "And say: My Lord, increase me in knowledge.",
    ref: "Ta-Ha 20:114",
  },
];

export function getDailyAyahForDate(isoDate: string): DailyAyah {
  const parts = isoDate.split("-").map(Number);
  const seed = (parts[0] || 2026) * 372 + (parts[1] || 1) * 31 + (parts[2] || 1);
  return DAILY_AYAHS[Math.abs(seed) % DAILY_AYAHS.length];
}

// ─── Two Rakat Interactive Salah Guide (14 Steps) ────────────

export type SalahPoseKey = "stand" | "bow" | "rise" | "sujud" | "sit";

export interface SalahStep {
  rakat: 1 | 2;
  pose: SalahPoseKey;
  title: string;
  dhikr: string;
  tip: string;
}

export const TWO_RAKAT_STEPS: SalahStep[] = [
  {
    rakat: 1,
    pose: "stand",
    title: "Standing",
    dhikr: "Al-Fatihah, then a surah",
    tip: "Right hand over left, eyes on the place of sujud.",
  },
  {
    rakat: 1,
    pose: "bow",
    title: "Ruku",
    dhikr: "Subhana Rabbiyal Azeem, 3 times",
    tip: "Back flat, hands on the knees.",
  },
  {
    rakat: 1,
    pose: "rise",
    title: "Standing up",
    dhikr: "Rabbana lakal hamd",
    tip: "Stand fully still before you go down.",
  },
  {
    rakat: 1,
    pose: "sujud",
    title: "Sujud",
    dhikr: "Subhana Rabbiyal A‘la, 3 times",
    tip: "Forehead, nose, hands, knees and toes on the mat.",
  },
  {
    rakat: 1,
    pose: "sit",
    title: "Sitting",
    dhikr: "Rabbighfir li",
    tip: "Pause and let the body settle.",
  },
  {
    rakat: 1,
    pose: "sujud",
    title: "Second sujud",
    dhikr: "Subhana Rabbiyal A‘la, 3 times",
    tip: "The closest you are to your Lord. Take your time.",
  },
  {
    rakat: 2,
    pose: "stand",
    title: "Standing",
    dhikr: "Al-Fatihah, then a surah",
    tip: "Right hand over left, eyes on the place of sujud.",
  },
  {
    rakat: 2,
    pose: "bow",
    title: "Ruku",
    dhikr: "Subhana Rabbiyal Azeem, 3 times",
    tip: "Back flat, hands on the knees.",
  },
  {
    rakat: 2,
    pose: "rise",
    title: "Standing up",
    dhikr: "Rabbana lakal hamd",
    tip: "Stand fully still before you go down.",
  },
  {
    rakat: 2,
    pose: "sujud",
    title: "Sujud",
    dhikr: "Subhana Rabbiyal A‘la, 3 times",
    tip: "Forehead, nose, hands, knees and toes on the mat.",
  },
  {
    rakat: 2,
    pose: "sit",
    title: "Sitting",
    dhikr: "Rabbighfir li",
    tip: "Pause and let the body settle.",
  },
  {
    rakat: 2,
    pose: "sujud",
    title: "Second sujud",
    dhikr: "Subhana Rabbiyal A‘la, 3 times",
    tip: "The closest you are to your Lord. Take your time.",
  },
  {
    rakat: 2,
    pose: "sit",
    title: "Tashahhud",
    dhikr: "At-tahiyyat, durood, then a dua",
    tip: "Stay seated after the last sujud.",
  },
  {
    rakat: 2,
    pose: "sit",
    title: "Salam",
    dhikr: "Assalamu alaikum wa rahmatullah",
    tip: "Turn to the right, then to the left.",
  },
];

// ─── Tasbih 3-Phase Catalog ───────────────────────────────────

export interface TasbihPhase {
  index: 0 | 1 | 2;
  label: string;
  arabic: string;
  meaning: string;
  target: number;
  startAt: number; // inclusive
}

export const TASBIH_PHASES: TasbihPhase[] = [
  {
    index: 0,
    label: "SubhanAllah",
    arabic: "سُبْحَانَ اللَّهِ",
    meaning: "Glory be to Allah",
    target: 33,
    startAt: 0,
  },
  {
    index: 1,
    label: "Alhamdulillah",
    arabic: "الْحَمْدُ لِلَّهِ",
    meaning: "All praise is for Allah",
    target: 33,
    startAt: 33,
  },
  {
    index: 2,
    label: "Allahu Akbar",
    arabic: "اللَّهُ أَكْبَرُ",
    meaning: "Allah is the greatest",
    target: 34,
    startAt: 66,
  },
];

// ─── Adhkar (Morning, Evening, Sleep) ─────────────────────────

export interface AdhkarItem {
  id: string;
  title: string;
  subtitle: string;
  focusLabel: string;
  arabic: string;
  translation: string;
  source: string;
  target: number;
  estMinutes: number;
}

const SHARED_AYAT_AL_KURSI: AdhkarItem = {
  id: "ayat_kursi",
  title: "Ayat al-Kursi",
  subtitle: "Al-Baqarah 2:255",
  focusLabel: "Verse of the Throne",
  arabic:
    "اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ ۚ لَّهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ",
  translation:
    "Allah — there is no deity except Him, the Ever-Living, the Sustainer of all existence. Neither drowsiness overtakes Him nor sleep.",
  source: "Al-Baqarah 2:255 · Nasai",
  target: 1,
  estMinutes: 1.5,
};

const SHARED_THREE_QULS: AdhkarItem = {
  id: "three_quls",
  title: "The three Quls",
  subtitle: "Al-Ikhlas, Al-Falaq, An-Nas",
  focusLabel: "Shield of the heart",
  arabic:
    "قُلْ هُوَ اللَّهُ أَحَدٌ ۝ اللَّهُ الصَّمَدُ ۝ لَمْ يَلِدْ وَلَمْ يُولَدْ ۝ وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ",
  translation:
    "Recite Surah Al-Ikhlas, Al-Falaq, and An-Nas three times each — they suffice you against everything.",
  source: "Abu Dawud, Tirmidhi",
  target: 3,
  estMinutes: 2,
};

const SHARED_PROTECTION: AdhkarItem = {
  id: "bismillah_protection",
  title: "For protection",
  subtitle: "Three times for safety",
  focusLabel: "For protection",
  arabic:
    "بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ",
  translation:
    "In the name of Allah, with whose name nothing on earth or in the sky can cause harm. He hears all and knows all.",
  source: "Abu Dawud, Tirmidhi",
  target: 3,
  estMinutes: 1.5,
};

const SHARED_SAYYID_ISTIGHFAR: AdhkarItem = {
  id: "sayyid_istighfar",
  title: "Sayyid al-Istighfar",
  subtitle: "The best way to ask forgiveness",
  focusLabel: "Master supplication of forgiveness",
  arabic:
    "اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَٰهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي",
  translation:
    "O Allah, You are my Lord, none has the right to be worshipped except You. You created me and I am Your servant... forgive me, for none forgives sins except You.",
  source: "Sahih al-Bukhari",
  target: 1,
  estMinutes: 2,
};

const SHARED_SALAWAT: AdhkarItem = {
  id: "salawat",
  title: "Salawat",
  subtitle: "Blessings on the Prophet ﷺ",
  focusLabel: "Peace and blessings",
  arabic:
    "اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ",
  translation:
    "O Allah, send peace and blessings upon our Prophet Muhammad ﷺ.",
  source: "Tabarani · Sahih al-Jami",
  target: 10,
  estMinutes: 2,
};

export const ADHKAR_CATALOG: Record<AdhkarPeriod, AdhkarItem[]> = {
  morning: [
    SHARED_AYAT_AL_KURSI,
    SHARED_THREE_QULS,
    SHARED_PROTECTION,
    SHARED_SAYYID_ISTIGHFAR,
    SHARED_SALAWAT,
  ],
  evening: [
    SHARED_AYAT_AL_KURSI,
    SHARED_THREE_QULS,
    SHARED_PROTECTION,
    SHARED_SAYYID_ISTIGHFAR,
    SHARED_SALAWAT,
  ],
  sleep: [
    SHARED_AYAT_AL_KURSI,
    SHARED_THREE_QULS,
    {
      id: "bismika_sleep",
      title: "Before closing your eyes",
      subtitle: "In Your name I sleep and wake",
      focusLabel: "Peaceful rest",
      arabic: "بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا",
      translation: "In Your name, O Allah, I die and I live.",
      source: "Sahih al-Bukhari",
      target: 1,
      estMinutes: 1,
    },
    {
      id: "baqarah_last_two",
      title: "Last two ayat of Al-Baqarah",
      subtitle: "Al-Baqarah 2:285–286",
      focusLabel: "Sufficient for the night",
      arabic:
        "آمَنَ الرَّسُولُ بِمَا أُنزِلَ إِلَيْهِ مِن رَّبِّهِ وَالْمُؤْمِنُونَ ۚ كُلٌّ آمَنَ بِاللَّهِ وَمَلَائِكَتِهِ وَكُتُبِهِ وَرُسُلِهِ",
      translation:
        "Whoever recites the last two verses of Surah Al-Baqarah at night, they will be sufficient for them.",
      source: "Sahih al-Bukhari, Muslim",
      target: 1,
      estMinutes: 2,
    },
    {
      id: "tasbih_fatimah",
      title: "Tasbih before sleep",
      subtitle: "33 SubhanAllah, 33 Alhamdulillah, 34 Allahu Akbar",
      focusLabel: "Strength for tomorrow",
      arabic: "سُبْحَانَ اللَّهِ · الْحَمْدُ لِلَّهِ · اللَّهُ أَكْبَرُ",
      translation:
        "Glorify Allah 33 times, praise Him 33 times, and magnify Him 34 times before resting.",
      source: "Sahih al-Bukhari, Muslim",
      target: 1,
      estMinutes: 2,
    },
  ],
};

// ─── Surah Reference List (for Quran screen & picker) ─────────

export interface SurahInfo {
  number: number;
  name: string;
  arabic: string;
  startPage: number;
  ayatCount: number;
}

export const POPULAR_SURAHS: SurahInfo[] = [
  { number: 1, name: "Al-Fatiha", arabic: "الفاتحة", startPage: 1, ayatCount: 7 },
  { number: 2, name: "Al-Baqarah", arabic: "البقرة", startPage: 2, ayatCount: 286 },
  { number: 3, name: "Aal-E-Imran", arabic: "آل عمران", startPage: 50, ayatCount: 200 },
  { number: 12, name: "Yusuf", arabic: "يوسف", startPage: 235, ayatCount: 111 },
  { number: 13, name: "Ar-Ra'd", arabic: "الرعد", startPage: 249, ayatCount: 43 },
  { number: 18, name: "Al-Kahf", arabic: "الكهف", startPage: 293, ayatCount: 110 },
  { number: 19, name: "Maryam", arabic: "مريم", startPage: 305, ayatCount: 98 },
  { number: 36, name: "Ya-Sin", arabic: "يس", startPage: 440, ayatCount: 83 },
  { number: 55, name: "Ar-Rahman", arabic: "الرحمن", startPage: 531, ayatCount: 78 },
  { number: 56, name: "Al-Waqi'ah", arabic: "الواقعة", startPage: 534, ayatCount: 96 },
  { number: 67, name: "Al-Mulk", arabic: "الملك", startPage: 562, ayatCount: 30 },
  { number: 78, name: "An-Naba", arabic: "النبأ", startPage: 582, ayatCount: 40 },
  { number: 112, name: "Al-Ikhlas", arabic: "الإخلاص", startPage: 604, ayatCount: 4 },
];

export function surahForPage(page: number): SurahInfo {
  const clamped = Math.max(1, Math.min(604, page));
  let chosen = POPULAR_SURAHS[0];
  for (const s of POPULAR_SURAHS) {
    if (s.startPage <= clamped) chosen = s;
  }
  return chosen;
}

// ─── 6-Week Ramadan Preparation Plan (18 Steps) ───────────────

export interface RamadanPlanStep {
  title: string;
  subtitle: string;
}

export interface RamadanPlanWeek {
  weekNumber: number;
  title: string;
  rangeLabel: string;
  steps: RamadanPlanStep[];
}

export const RAMADAN_6_WEEK_PLAN: RamadanPlanWeek[] = [
  {
    weekNumber: 1,
    title: "Clear the past",
    rangeLabel: "Week 1 · 6 weeks out",
    steps: [
      { title: "Set your city and Asr time", subtitle: "So sehri and iftar are exact" },
      { title: "Fast on Thursday", subtitle: "Clear a make-up or sunnah fast" },
      { title: "Read your daily Quran pages", subtitle: "Build rhythm before day 1" },
    ],
  },
  {
    weekNumber: 2,
    title: "Fix your sleep",
    rangeLabel: "Week 2 · 5 weeks out",
    steps: [
      { title: "In bed by 11 PM", subtitle: "Fajr gets easier within days" },
      { title: "Pray Fajr on time, 7 days", subtitle: "Your Early Riser habit counts too" },
      { title: "Fast on Thursday", subtitle: "Keep building fasting stamina" },
    ],
  },
  {
    weekNumber: 3,
    title: "Cut the scroll",
    rangeLabel: "Week 3 · 4 weeks out",
    steps: [
      { title: "Turn on Detox after Isha", subtitle: "The hour you will need for taraweeh" },
      { title: "Wake once for tahajjud", subtitle: "Two rakat is enough" },
      { title: "Fast on Thursday", subtitle: "Steady weekly sunnah rhythm" },
    ],
  },
  {
    weekNumber: 4,
    title: "Eat for fasting",
    rangeLabel: "Week 4 · 3 weeks out",
    steps: [
      { title: "Tea and coffee down to one cup", subtitle: "Avoids headaches in the first days" },
      { title: "Choose 3 sehri meals", subtitle: "Saved in your Diet plan" },
      { title: "Fast on Thursday", subtitle: "Finish any remaining make-up fasts" },
    ],
  },
  {
    weekNumber: 5,
    title: "Money and home",
    rangeLabel: "Week 5 · 2 weeks out",
    steps: [
      { title: "Work out your zakat", subtitle: "The calculator is ready" },
      { title: "Shop for dates and basics", subtitle: "Before the rush" },
      { title: "Pick a masjid for taraweeh", subtitle: "And who you will go with" },
    ],
  },
  {
    weekNumber: 6,
    title: "Arrive ready",
    rangeLabel: "Week 6 · Final week",
    steps: [
      { title: "Finish your Quran reading", subtitle: "Then start fresh on day 1" },
      { title: "Move workouts to after iftar", subtitle: "Fitness does this for you" },
      { title: "Write your dua list", subtitle: "Keep it for the last ten nights" },
    ],
  },
];

// ─── Ramadan Daily Checklist (6 Items) ────────────────────────

export const RAMADAN_DAILY_CHECKLIST = [
  { title: "Fast", subtitle: "Intention made before sehri ended" },
  { title: "Prayers so far", subtitle: "Fajr, Dhuhr and Asr" },
  { title: "20 pages of Quran", subtitle: "4 pages after each prayer" },
  { title: "Give something today", subtitle: "Any amount counts" },
  { title: "Taraweeh", subtitle: "After Isha" },
  { title: "Lights out by 11 PM", subtitle: "Up again early for sehri" },
];

// ─── Last Ten Nights Checklist (5 Items) ──────────────────────

export const LAST_TEN_CHECKLIST = [
  { title: "Isha and taraweeh", subtitle: "In jamaat if you can" },
  { title: "Tahajjud", subtitle: "Even two rakat before sehri" },
  { title: "Quran", subtitle: "One page, slowly, with meaning" },
  { title: "My dua list", subtitle: "The one you wrote before Ramadan" },
  { title: "Give sadaqah", subtitle: "A small amount every night" },
];

// ─── Eid Morning Checklist (6 Items) ──────────────────────────

export const EID_MORNING_CHECKLIST = [
  { title: "Fitrana given", subtitle: "Before the prayer" },
  { title: "Ghusl and best clothes", subtitle: "Something clean, not always new" },
  { title: "Eat a few dates", subtitle: "An odd number, before leaving" },
  { title: "Takbeer on the way", subtitle: "Out loud, with family" },
  { title: "Eid prayer", subtitle: "Go by one road, return by another" },
  { title: "Call your parents and friends", subtitle: "Start with the one you miss" },
];

// ─── Authentic Ramadan Duas ───────────────────────────────────

export const IFTAR_DUA = {
  label: "When you break your fast",
  arabic: "ذَهَبَ الظَّمَأُ وَابْتَلَّتِ الْعُرُوقُ وَثَبَتَ الْأَجْرُ إِنْ شَاءَ اللَّهُ",
  english: "The thirst is gone, the veins are moist, and the reward is certain, if Allah wills.",
  ref: "Abu Dawud",
};

export const LAYLATUL_QADR_DUA = {
  label: "The dua for these nights",
  arabic: "اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي",
  english: "O Allah, You are most forgiving and You love to forgive, so forgive me.",
  ref: "Tirmidhi",
};

export const EID_TAKBEER = {
  line1: "اللَّهُ أَكْبَرُ اللَّهُ أَكْبَرُ لَا إِلَهَ إِلَّا اللَّهُ",
  line2: "وَاللَّهُ أَكْبَرُ اللَّهُ أَكْبَرُ وَلِلَّهِ الْحَمْدُ",
};

// ─── Default Suggested Meal Structure (scales dynamically to user's calorie goal) ───

export function buildSuggestedRamadanMeals(
  dailyCalorieTarget: number,
  maghribLabel: string,
  sehriTimeLabel: string,
): RamadanMealSlot[] {
  const safeTarget = Math.max(1200, Math.min(4000, Math.round(dailyCalorieTarget || 1870)));
  const iftarSnack = 70;
  const remaining = Math.max(900, safeTarget - iftarSnack);
  const dinnerKcal = Math.round(remaining * 0.38);
  const postWorkoutKcal = Math.round(remaining * 0.34);
  const sehriKcal = Math.max(250, remaining - dinnerKcal - postWorkoutKcal);

  return [
    {
      id: "break_fast",
      title: "Break the fast",
      description: "3 dates and water, then Maghrib",
      timeLabel: maghribLabel,
      kcal: iftarSnack,
      iconKey: "sunset",
    },
    {
      id: "dinner",
      title: "Dinner",
      description: "Balanced protein, grains and vegetables",
      timeLabel: "After Maghrib",
      kcal: dinnerKcal,
      iconKey: "soup",
    },
    {
      id: "post_workout",
      title: "After the gym",
      description: "High-protein recovery meal",
      timeLabel: "10:15 PM",
      kcal: postWorkoutKcal,
      iconKey: "utensils",
    },
    {
      id: "sehri",
      title: "Sehri",
      description: "Slow-release oats, eggs or wholegrain roti",
      timeLabel: sehriTimeLabel,
      kcal: sehriKcal,
      iconKey: "moon",
    },
  ];
}
