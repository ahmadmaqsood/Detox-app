import { useAppearance } from "@/store/AppearanceContext";
import type { ChallengeCategory } from "@/lib/types";
import { Platform } from "react-native";

export interface ChallengePalette {
  isDark: boolean;
  screenBg: string;
  surface: string;
  surfaceBorder: string;
  brand: string;
  brandDeep: string;
  brandSoft: string;
  brandSoftText: string;
  lockedHeroBg: string;
  lockedHeroBadgeBg: string;
  lockedHeroTrack: string;
  completedHeroBg: string;
  mintBadgeBg: string;
  mintBadgeText: string;
  mintBright: string;
  mintBrightText: string;
  xpBg: string;
  xpText: string;
  amberSoftBg: string;
  amberSoftText: string;
  amberIcon: string;
  coralSoftBg: string;
  coralIcon: string;
  slateSoftBg: string;
  slateSoftText: string;
  statActive: string;
  statCompleted: string;
  statDays: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  divider: string;
  inputBg: string;
  inputBorder: string;
}

const LIGHT_PALETTE: ChallengePalette = {
  isDark: false,
  screenBg: "#F3F5F9",
  surface: "#FFFFFF",
  surfaceBorder: "#E8ECF3",
  brand: "#5243F0",
  brandDeep: "#4338CA",
  brandSoft: "#ECEBFF",
  brandSoftText: "#3730A3",
  lockedHeroBg: "#111827",
  lockedHeroBadgeBg: "rgba(255,255,255,0.12)",
  lockedHeroTrack: "rgba(255,255,255,0.18)",
  completedHeroBg: "#059669",
  mintBadgeBg: "#DFF6EA",
  mintBadgeText: "#047857",
  mintBright: "#5EEAD4",
  mintBrightText: "#064E3B",
  xpBg: "#FBBF24",
  xpText: "#1F2937",
  amberSoftBg: "#FEF3C7",
  amberSoftText: "#92400E",
  amberIcon: "#D97706",
  coralSoftBg: "#FEE2E2",
  coralIcon: "#DC2626",
  slateSoftBg: "#EEF1F6",
  slateSoftText: "#475569",
  statActive: "#059669",
  statCompleted: "#B45309",
  statDays: "#2563EB",
  textPrimary: "#111827",
  textSecondary: "#4B5563",
  textMuted: "#6B7280",
  divider: "#E5E7EB",
  inputBg: "#FFFFFF",
  inputBorder: "#E5E7EB",
};

const DARK_PALETTE: ChallengePalette = {
  isDark: true,
  screenBg: "#0B0F14",
  surface: "#141B26",
  surfaceBorder: "#1F2937",
  brand: "#5B4CF5",
  brandDeep: "#4338CA",
  brandSoft: "rgba(99,102,241,0.18)",
  brandSoftText: "#C7D2FE",
  lockedHeroBg: "#161E2E",
  lockedHeroBadgeBg: "rgba(255,255,255,0.10)",
  lockedHeroTrack: "rgba(255,255,255,0.16)",
  completedHeroBg: "#047857",
  mintBadgeBg: "rgba(16,185,129,0.16)",
  mintBadgeText: "#34D399",
  mintBright: "#34D399",
  mintBrightText: "#064E3B",
  xpBg: "#FBBF24",
  xpText: "#111827",
  amberSoftBg: "rgba(245,158,11,0.16)",
  amberSoftText: "#FCD34D",
  amberIcon: "#FBBF24",
  coralSoftBg: "rgba(239,68,68,0.16)",
  coralIcon: "#F87171",
  slateSoftBg: "#1E293B",
  slateSoftText: "#94A3B8",
  statActive: "#34D399",
  statCompleted: "#FBBF24",
  statDays: "#60A5FA",
  textPrimary: "#F3F4F6",
  textSecondary: "#9CA3AF",
  textMuted: "#6B7280",
  divider: "#1F2937",
  inputBg: "#141B26",
  inputBorder: "#253345",
};

export function useChallengePalette(): ChallengePalette {
  const { scheme } = useAppearance();
  return scheme === "light" ? LIGHT_PALETTE : DARK_PALETTE;
}

export const cardShadow = Platform.select({
  ios: {
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
  },
  android: { elevation: 2 },
  default: {},
});

export const heroBrandShadow = Platform.select({
  ios: {
    shadowColor: "#5243F0",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.28,
    shadowRadius: 18,
  },
  android: { elevation: 8 },
  default: {},
});

export const heroDarkShadow = Platform.select({
  ios: {
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.24,
    shadowRadius: 16,
  },
  android: { elevation: 6 },
  default: {},
});

export const CATEGORY_LABELS: Record<ChallengeCategory, string> = {
  discipline: "Discipline",
  physical: "Physical",
  mental: "Mental",
  spiritual: "Spiritual",
  detox: "Detox",
  streak: "Streak",
  consistency: "Consistency",
  special: "Special",
};

export function categoryVisual(cat: ChallengeCategory) {
  switch (cat) {
    case "discipline":
      return {
        color: "#4F46E5",
        ios: "shield.checkered" as const,
        material: "shield-check",
      };
    case "physical":
      return {
        color: "#10B981",
        ios: "figure.run" as const,
        material: "run",
      };
    case "mental":
      return {
        color: "#8B5CF6",
        ios: "brain.head.profile" as const,
        material: "head-cog",
      };
    case "spiritual":
      return {
        color: "#F59E0B",
        ios: "hands.sparkles.fill" as const,
        material: "hands-pray",
      };
    case "detox":
      return {
        color: "#10B981",
        ios: "leaf.fill" as const,
        material: "eco",
      };
    case "streak":
      return {
        color: "#EA580C",
        ios: "flame.fill" as const,
        material: "whatshot",
      };
    case "consistency":
      return {
        color: "#0284C7",
        ios: "chart.line.uptrend.xyaxis" as const,
        material: "trending-up",
      };
    case "special":
      return {
        color: "#E11D48",
        ios: "sparkles" as const,
        material: "auto-awesome",
      };
    default:
      return {
        color: "#4F46E5",
        ios: "star.fill" as const,
        material: "star",
      };
  }
}

export function challengeTier(duration: number): string {
  if (duration <= 7) return "Starter";
  if (duration <= 30) return "Warrior";
  return "Legend";
}

export function formatDifficulty(d?: string): string {
  if (!d) return "Easy";
  return d.charAt(0).toUpperCase() + d.slice(1).toLowerCase();
}

export function buildChallengeMilestones(duration: number): number[] {
  if (duration <= 7) return [1, 3, 5, 7];
  if (duration <= 14) return [3, 7, 10, duration];
  if (duration <= 30) return [7, 14, 21, duration];
  const step = Math.round(duration / 4);
  return [step, step * 2, step * 3, duration];
}

