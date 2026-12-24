import { Platform } from "react-native";

import type { AchievementDefV2 } from "@/lib/firestoreAchievements";
import {
  MASTER_ACHIEVEMENTS,
  MASTER_CHALLENGES,
  type MasterAchievementSeed,
  type SeedAchievementCategory,
} from "@/lib/seed/masterCatalog";
import { useAppearance } from "@/store/AppearanceContext";

// ─── Palette ───────────────────────────────────────────────────

export interface AchievementPalette {
  isDark: boolean;
  screenBg: string;
  surface: string;
  surfaceBorder: string;
  brand: string;
  brandSoft: string;
  brandText: string;
  mintBright: string;
  mintBrightText: string;
  xpBg: string;
  xpText: string;
  xpStar: string;
  chipActiveBg: string;
  chipActiveText: string;
  chipBg: string;
  chipText: string;
  progressTrack: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  divider: string;
}

const LIGHT: AchievementPalette = {
  isDark: false,
  screenBg: "#F3F5F9",
  surface: "#FFFFFF",
  surfaceBorder: "#E8ECF3",
  brand: "#5243F0",
  brandSoft: "#ECEBFF",
  brandText: "#4F46E5",
  mintBright: "#5EEAD4",
  mintBrightText: "#064E3B",
  xpBg: "#FEF3C7",
  xpText: "#92400E",
  xpStar: "#D97706",
  chipActiveBg: "#111827",
  chipActiveText: "#FFFFFF",
  chipBg: "#FFFFFF",
  chipText: "#1F2937",
  progressTrack: "#E5EAF1",
  textPrimary: "#111827",
  textSecondary: "#4B5563",
  textMuted: "#6B7280",
  divider: "#EEF1F6",
};

const DARK: AchievementPalette = {
  isDark: true,
  screenBg: "#0B0F14",
  surface: "#141B26",
  surfaceBorder: "#1F2937",
  brand: "#5B4CF5",
  brandSoft: "rgba(99,102,241,0.20)",
  brandText: "#A5B4FC",
  mintBright: "#34D399",
  mintBrightText: "#064E3B",
  xpBg: "rgba(245,158,11,0.18)",
  xpText: "#FCD34D",
  xpStar: "#FBBF24",
  chipActiveBg: "#F3F4F6",
  chipActiveText: "#111827",
  chipBg: "#141B26",
  chipText: "#E5E7EB",
  progressTrack: "#1F2937",
  textPrimary: "#F3F4F6",
  textSecondary: "#9CA3AF",
  textMuted: "#6B7280",
  divider: "#1F2937",
};

export function useAchievementPalette(): AchievementPalette {
  const { scheme } = useAppearance();
  return scheme === "light" ? LIGHT : DARK;
}

export const softCardShadow = Platform.select({
  ios: {
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 9,
  },
  android: { elevation: 2 },
  default: {},
});

export const brandHeroShadow = Platform.select({
  ios: {
    shadowColor: "#5243F0",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.28,
    shadowRadius: 18,
  },
  android: { elevation: 8 },
  default: {},
});

// ─── 6 Custom Badge Categories (Mental, Spiritual, Physical, Discipline, Gym, Diet) ──

export type AchievementCategoryKey = SeedAchievementCategory;
export type AchievementTabKey = "all" | AchievementCategoryKey;

export interface CategoryThemeConfig {
  key: AchievementCategoryKey;
  label: string;
  badgeTag: string;
  tagline: string;
  iconIos: string;
  iconMaterial: string;
  heroBg: string;
  heroFill: string;
  accent: string;
  softBgLight: string;
  softBgDark: string;
  /** Whether hero card shows the animated M-S 7-day weekly strip */
  showWeeklyStrip?: boolean;
  howToEarn: [string, string, string];
}

export const CATEGORY_CONFIGS: Record<AchievementCategoryKey, CategoryThemeConfig> = {
  discipline: {
    key: "discipline",
    label: "Discipline",
    badgeTag: "DISCIPLINE",
    tagline: "Do it when you don't feel like it. That's the whole secret.",
    iconIos: "shield.checkered",
    iconMaterial: "security",
    heroBg: "#4F46E5",
    heroFill: "#A5B4FC",
    accent: "#4F46E5",
    softBgLight: "#ECEBFF",
    softBgDark: "rgba(99,102,241,0.20)",
    howToEarn: [
      "Get up on your first alarm and complete your morning tasks.",
      "Keep your daily checklist above 50% without making excuses.",
      "Protect your streak to unlock Iron Will.",
    ],
  },
  mental: {
    key: "mental",
    label: "Mental",
    badgeTag: "MENTAL",
    tagline: "A calm mind is your superpower. Train it daily.",
    iconIos: "brain.head.profile",
    iconMaterial: "psychology",
    heroBg: "#0891B2",
    heroFill: "#67E8F9",
    accent: "#0891B2",
    softBgLight: "#CFFAFE",
    softBgDark: "rgba(8,145,178,0.20)",
    howToEarn: [
      "Take 5 quiet minutes to meditate, breathe, or journal.",
      "Finish focused sessions with your phone put away.",
      "Turn off screens 1 hour before sleep to rewire your mind.",
    ],
  },
  spiritual: {
    key: "spiritual",
    label: "Spiritual",
    badgeTag: "SPIRITUAL",
    tagline: "Nourish your soul. Stay close to Allah, one habit at a time.",
    iconIos: "moon.stars.fill",
    iconMaterial: "nights-stay",
    heroBg: "#B7791F",
    heroFill: "#FDE68A",
    accent: "#B7791F",
    softBgLight: "#FEF3C7",
    softBgDark: "rgba(183,121,31,0.22)",
    howToEarn: [
      "Pray all 5 salah on time and tick each one off.",
      "Read at least 1 page of Quran and do daily dhikr & azkar.",
      "Stay consistent through Jummah, Tahajjud, and sadaqah.",
    ],
  },
  physical: {
    key: "physical",
    label: "Physical",
    badgeTag: "PHYSICAL",
    tagline: "Your body is an amanah. Move it, feed it, rest it.",
    iconIos: "figure.run",
    iconMaterial: "directions-run",
    heroBg: "#EA580C",
    heroFill: "#FDBA74",
    accent: "#EA580C",
    softBgLight: "#FFEDD5",
    softBgDark: "rgba(234,88,12,0.20)",
    howToEarn: [
      "Hit your daily steps, hydration, and stretching goals.",
      "Get quality sleep and natural morning sunlight.",
      "Stay active every day to complete your 30-day Body Reboot.",
    ],
  },
  gym: {
    key: "gym",
    label: "Gym",
    badgeTag: "GYM",
    tagline: "Iron never lies. Show up, lift, repeat.",
    iconIos: "dumbbell.fill",
    iconMaterial: "fitness-center",
    heroBg: "#DB2777",
    heroFill: "#F9A8D4",
    accent: "#DB2777",
    softBgLight: "#FCE7F3",
    softBgDark: "rgba(219,39,119,0.20)",
    howToEarn: [
      "Warm up properly and log every workout session.",
      "Show up 3x a week and never skip leg day or Mondays.",
      "Track progressive overload and hit your protein target.",
    ],
  },
  diet: {
    key: "diet",
    label: "Diet",
    badgeTag: "DIET",
    tagline: "Eat clean. Small bites, big change.",
    iconIos: "leaf.fill",
    iconMaterial: "eco",
    heroBg: "#3F7D18",
    heroFill: "#BEF264",
    accent: "#4D9A1E",
    softBgLight: "#ECFCCB",
    softBgDark: "rgba(101,163,13,0.20)",
    showWeeklyStrip: true,
    howToEarn: [
      "Skip added sugar, sweets and soft drinks.",
      "Fill half your plate with veggies and protein.",
      "Log your meals. A slip resets the streak.",
    ],
  },
};

export const ACHIEVEMENT_CATEGORIES: CategoryThemeConfig[] = [
  CATEGORY_CONFIGS.discipline,
  CATEGORY_CONFIGS.mental,
  CATEGORY_CONFIGS.spiritual,
  CATEGORY_CONFIGS.physical,
  CATEGORY_CONFIGS.gym,
  CATEGORY_CONFIGS.diet,
];

// ─── Domain Helpers ────────────────────────────────────────────

const SEED_BY_ID = new Map<string, MasterAchievementSeed>(
  MASTER_ACHIEVEMENTS.map((a) => [a.id, a]),
);
const CHALLENGE_BY_DEF_ID = new Map(
  MASTER_CHALLENGES.map((c) => [c.defId, c]),
);

export function getAchievementSeed(id: string): MasterAchievementSeed | null {
  return SEED_BY_ID.get(id) ?? null;
}

export function getAchievementCategory(id: string): AchievementCategoryKey {
  const seed = SEED_BY_ID.get(id);
  if (seed) return seed.category;
  if (id.startsWith("mental_")) return "mental";
  if (id.startsWith("spiritual_")) return "spiritual";
  if (id.startsWith("physical_")) return "physical";
  if (id.startsWith("gym_")) return "gym";
  if (id.startsWith("diet_")) return "diet";
  return "discipline";
}

export function getCategoryLabel(key: AchievementCategoryKey): string {
  return CATEGORY_CONFIGS[key]?.label ?? "Discipline";
}

export function parseTargetFromId(id: string): number | null {
  const seed = SEED_BY_ID.get(id);
  if (seed) return seed.target;
  const m = id.match(/_(\d+)$/);
  return m ? Number(m[1]) : null;
}

export interface AchievementMeta {
  challengeNumber: number | null;
  target: number;
  unit: string;
  difficulty: string;
  rarity: string;
  xp: number;
  tagline: string;
  howToEarn: string[];
  category: AchievementCategoryKey;
}

export function getAchievementMeta(id: string): AchievementMeta {
  const seed = SEED_BY_ID.get(id);
  const ch = CHALLENGE_BY_DEF_ID.get(id);
  if (seed) {
    return {
      challengeNumber: ch?.id ?? null,
      target: seed.target,
      unit: seed.unit,
      difficulty: seed.difficulty,
      rarity: seed.rarity,
      xp: seed.xp,
      tagline: seed.tagline,
      howToEarn: seed.howToEarn,
      category: seed.category,
    };
  }
  const category = getAchievementCategory(id);
  return {
    challengeNumber: ch?.id ?? null,
    target: 7,
    unit: "days",
    difficulty: "Easy",
    rarity: "common",
    xp: 25,
    tagline: "",
    howToEarn: CATEGORY_CONFIGS[category].howToEarn,
    category,
  };
}

export function computeTotalEarnedXp(
  defs: AchievementDefV2[],
  unlocked: Set<string>,
): number {
  let sum = 0;
  for (const d of defs) {
    if (unlocked.has(d.id)) {
      sum += getAchievementMeta(d.id).xp;
    }
  }
  return sum;
}

/**
 * Sliding window of at most `windowSize` (default 6) achievements:
 * Keeps up to 2 most-recent unlocked before the active in-progress item,
 * then fills remaining slots with upcoming locked items.
 */
export function selectVisibleWindow(
  items: AchievementDefV2[],
  unlocked: Set<string>,
  windowSize = 6,
): AchievementDefV2[] {
  if (items.length <= windowSize) return items;
  const firstLockedIdx = items.findIndex((item) => !unlocked.has(item.id));
  if (firstLockedIdx === -1) {
    return items.slice(items.length - windowSize);
  }
  let start = Math.max(0, firstLockedIdx - 2);
  if (start + windowSize > items.length) {
    start = Math.max(0, items.length - windowSize);
  }
  return items.slice(start, start + windowSize);
}

export function normalizeMaterialName(name?: string): string {
  return (name ?? "emoji_events").replace(/_/g, "-");
}

export function formatShortSubtitle(def: AchievementDefV2): string {
  const seed = SEED_BY_ID.get(def.id);
  if (seed) {
    return `${seed.target} ${seed.unit}`;
  }
  return def.description.trim();
}
